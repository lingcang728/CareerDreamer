import { CAREERS } from '../data/careers';
import { CLUSTERS, CLUSTER_MAP } from '../data/clusters';
import { careerRisks } from '../data/dealbreakers';
import {
  DEALBREAKER_KEYS, DEALBREAKER_META, RIASEC_KEYS, RIASEC_META, VALUE_META, ABILITY_META,
  type AbilityId, type ClusterId, type ClusterResult, type Confidence, type DealbreakerId,
  type Results, type RiasecKey, type ScoredCareer, type ValueId,
} from '../data/types';

// ============================================================================
//  匹配引擎 (v1.1) — 可解释优先：每个分数都能说出"为什么"。
//  匹配度 = 0.52·兴趣同频 + 0.24·价值观契合 + 0.24·能力就绪 + 追问微调
//
//  v1.1 区分度升级：兴趣同频改用「中心化余弦」（皮尔逊相关）。
//  未中心化的余弦在两个非负向量之间天然偏高（0.6–0.95 扎堆），
//  减去各自均值后，相关系数能在 -1 到 1 之间充分展开 ——
//  你的兴趣"形状"与职业画像的形状像不像，比"都不为零"重要得多。
// ============================================================================

export interface QuizAnswers {
  riasecRatings: number[];                 // 24 题，0–4（2 = 中立）
  values: ValueId[];                       // 按优先级排序的 top3
  abilities: Record<AbilityId, number>;    // 1–5 自评
  clusterBoosts: Partial<Record<ClusterId, number>>; // 星轨追问累计权重
  /** 避雷罗盘：0 = 可接受，1 = 有点介意，2 = 无法忍受（负数视为未答 = 0） */
  dealbreakers: Partial<Record<DealbreakerId, number>>;
}

/** 每个维度的题数与单题满分 —— 改题库时只需动这里 */
const ITEMS_PER_DIM = 4;
const MAX_PER_ITEM = 4;

/** 中心化余弦（皮尔逊相关）：先各自减去均值，再算余弦 */
const centeredCosine = (a: number[], b: number[]): number | null => {
  const ma = a.reduce((s, v) => s + v, 0) / a.length;
  const mb = b.reduce((s, v) => s + v, 0) / b.length;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    dot += x * y; na += x * x; nb += y * y;
  }
  if (na < 1e-9 || nb < 1e-9) return null; // 任一方是"平的"，形状无从比较
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
};

/** 24 题 → 六维得分（0–100） */
export function computeRiasec(ratings: number[], items: { key: RiasecKey }[]): Record<RiasecKey, number> {
  const sum: Record<RiasecKey, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  items.forEach((item, i) => { sum[item.key] += ratings[i] ?? 0; });
  const out = {} as Record<RiasecKey, number>;
  const full = ITEMS_PER_DIM * MAX_PER_ITEM;
  for (const k of RIASEC_KEYS) out[k] = Math.round((sum[k] / full) * 100);
  return out;
}

export function hollandCode(scores: Record<RiasecKey, number>): string {
  return [...RIASEC_KEYS].sort((a, b) => scores[b] - scores[a]).slice(0, 3).join('');
}

function scoreCareer(
  career: (typeof CAREERS)[number],
  userVec: number[],
  values: ValueId[],
  abilities: Record<AbilityId, number>,
  dealbreakers: Partial<Record<DealbreakerId, number>>,
  boost: number,
  topKeys: RiasecKey[],
): ScoredCareer {
  // 兴趣同频：中心化余弦，负相关一律视为 0（形状相反 = 不同频）
  const r = centeredCosine(userVec, career.riasec);
  // 用户全维持平（答题全中立）时形状不存在，给中性分而非乱猜
  const interest = r === null ? 0.4 : Math.pow(Math.max(0, r), 1.35);

  // 价值观契合：用户 top3 按 3/2/1 加权，命中职业价值标签则得分
  let valueHit = 0;
  const hitNames: string[] = [];
  values.forEach((v, idx) => {
    if (career.values.includes(v)) {
      valueHit += 3 - idx;
      hitNames.push(VALUE_META[v].name);
    }
  });
  const valueScore = valueHit / 6; // 满分 3+2+1

  // 能力就绪：对职业要求的每项能力，看自评够不够
  const reqs = Object.entries(career.abilities) as [AbilityId, number][];
  let abilitySum = 0;
  let weakest: { id: AbilityId; gap: number } | null = null;
  let strongest: AbilityId | null = null; let strongestHave = 0;
  for (const [id, need] of reqs) {
    const have = abilities[id] ?? 3;
    const ratio = Math.min(1, have / need);
    abilitySum += ratio;
    if (ratio >= 1 && (strongest === null || have > strongestHave)) { strongest = id; strongestHave = have; }
    const gap = need - have;
    if (gap > 0 && (!weakest || gap > weakest.gap)) weakest = { id, gap };
  }
  const abilityScore = reqs.length ? abilitySum / reqs.length : 0.6;

  // 避雷罗盘：雷区命中只扣分与预警，不参与正向加分。
  // sensitivity(0–2) × intensity(1–3) 求和后温和缩放，单职业最多扣 10 分。
  // 扣分与具名预警必须对称 —— 凡参与扣分的命中都要能说出名字，
  // intensity = 1 的轻度命中标注"程度较轻"，按强度降序展示。
  const riskMap = careerRisks(career);
  const riskHits: { intensity: number; text: string }[] = [];
  let penaltyRaw = 0;
  for (const k of DEALBREAKER_KEYS) {
    const intensity = riskMap[k] ?? 0;
    const sensitivity = Math.max(0, dealbreakers[k] ?? 0);
    if (intensity === 0 || sensitivity === 0) continue;
    penaltyRaw += sensitivity * intensity;
    const tag = sensitivity === 2 ? '绝对雷区' : '有点介意';
    riskHits.push({
      intensity,
      text: intensity >= 2
        ? `${DEALBREAKER_META[k].careerNote}（你标记：${tag}）`
        : `${DEALBREAKER_META[k].careerNote}（程度较轻，你标记：${tag}）`,
    });
  }
  riskHits.sort((a, b) => b.intensity - a.intensity);
  const risks = riskHits.map((h) => h.text);
  const riskPenalty = Math.min(10, Math.round(penaltyRaw * 0.8));

  const total = 0.52 * interest + 0.24 * valueScore + 0.24 * abilityScore + boost;
  // 先封顶再扣分：避免 98 上限吃掉避雷扣分；下限为 0 —— 分数要说真话
  const match = Math.max(0, Math.min(98, Math.round(total * 100)) - riskPenalty);

  // 可解释理由
  const reasons: string[] = [];
  const careerTop = [...RIASEC_KEYS]
    .map((k) => ({ k, v: career.riasec[RIASEC_KEYS.indexOf(k)] }))
    .sort((a, b) => b.v - a.v).slice(0, 2).map((x) => x.k);
  const shared = topKeys.filter((k) => careerTop.includes(k));
  if (shared.length > 0 && interest > 0.45) {
    reasons.push(`兴趣同频 —— 你的「${shared.map((k) => RIASEC_META[k].name).join('·')}」特质正是这份工作的底色`);
  } else if (interest < 0.2) {
    reasons.push('兴趣谱系与该职业的日常气质有明显距离，热情可能需要额外燃料');
  }
  if (hitNames.length > 0) {
    reasons.push(`价值契合 —— 它能回应你看重的「${hitNames.join('」「')}」`);
  } else {
    reasons.push('它的核心回报与你最看重的价值不完全重叠，值得用劝退视角验证');
  }
  if (strongest && abilityScore > 0.75) {
    reasons.push(`能力就绪 —— 你的「${ABILITY_META[strongest].name}」已经达到入场水平`);
  }
  if (weakest && weakest.gap >= 2) {
    reasons.push(`短板提示 —— 「${ABILITY_META[weakest.id].name}」与岗位要求差距较大，是优先补齐项`);
  }
  if (boost > 0.02) {
    reasons.push(`星轨追问中你的选择进一步指向了「${CLUSTER_MAP[career.cluster].name}」`);
  }

  // 避雷扣分的理由必须可见 —— 占用末位，确保不被截断
  const riskNote = riskPenalty > 0
    ? `避雷罗盘 —— 命中你标记的雷区，匹配度已扣 ${riskPenalty} 分`
    : null;
  const trimmedReasons = riskNote ? [...reasons.slice(0, 3), riskNote] : reasons.slice(0, 4);

  return {
    career,
    match,
    parts: {
      interest: Math.round(interest * 100),
      values: Math.round(valueScore * 100),
      ability: Math.round(abilityScore * 100),
    },
    reasons: trimmedReasons,
    risks: risks.length > 0 ? risks : undefined,
    riskPenalty: riskPenalty > 0 ? riskPenalty : undefined,
  };
}

/**
 * 结果置信度 —— 83 分和 79 分之间并没有严格差距。
 * 画像越均衡（全中立、维度扎堆、能力不区分），分数排序越不可较真，
 * 此时与其让用户迷信小数点，不如直说：先去做低成本体验，再回来重测。
 */
function computeConfidence(
  answers: QuizAnswers,
  riasec: Record<RiasecKey, number>,
  scored: ScoredCareer[],
): Confidence {
  const notes: string[] = [];

  const ratings = answers.riasecRatings;
  const neutralRatio = ratings.filter((r) => r === 2).length / Math.max(1, ratings.length);
  if (neutralRatio >= 0.5) {
    notes.push('半数及以上的兴趣题选了「中立」，光谱的形状还很模糊');
  }

  const sorted = RIASEC_KEYS.map((k) => riasec[k]).sort((a, b) => b - a);
  if (sorted[0] === sorted[5]) {
    // 平向量：兴趣对排序完全没有贡献（interest 统一回退 0.4），值得点名
    notes.push('六个兴趣维度得分完全相同，光谱还没有形状 —— 当前排序主要由价值观与能力驱动');
  } else if (sorted[0] - sorted[2] <= 10) {
    notes.push('最亮的三颗星亮度相近，代号的排序并不稳固');
  } else if (sorted[2] - sorted[3] <= 7) {
    // 计分粒度 6.25 分/题 —— 阈值需盖过单题差距，并列之外的"一题之差"也要提示
    notes.push('第三维与第四维只差几分，代号的最后一位随时可能易主');
  }

  const abilityVals = Object.values(answers.abilities);
  if (abilityVals.length > 0 && abilityVals.every((v) => v === abilityVals[0])) {
    notes.push('能力自评全部是同一个分数，「能力就绪」维度暂时无法区分职业');
  }

  const top = [...scored].sort((a, b) => b.match - a.match).slice(0, 5);
  if (top.length >= 5 && top[0].match - top[4].match <= 4) {
    notes.push('排名前五的职业分数扎堆，先后顺序不必当真');
  }

  const level: Confidence['level'] = notes.length === 0 ? 'high' : notes.length === 1 ? 'medium' : 'low';
  return { level, notes };
}

export function computeResults(
  answers: QuizAnswers,
  items: { key: RiasecKey }[],
): Results {
  const riasec = computeRiasec(answers.riasecRatings, items);
  const code = hollandCode(riasec);
  const topKeys = code.split('') as RiasecKey[];
  const userVec = RIASEC_KEYS.map((k) => riasec[k] / 100);

  // 追问加权归一化：每个方向最多 +6 分
  const rawBoosts = answers.clusterBoosts;
  const maxRaw = Math.max(0.0001, ...Object.values(rawBoosts).map((v) => v ?? 0));

  const scored = CAREERS.map((c) => {
    const b = ((rawBoosts[c.cluster] ?? 0) / maxRaw) * 0.06;
    return scoreCareer(c, userVec, answers.values, answers.abilities, answers.dealbreakers, b, topKeys);
  });

  const clusters: ClusterResult[] = CLUSTERS.map((meta) => {
    const careers = scored
      .filter((s) => s.career.cluster === meta.id)
      .sort((a, b) => b.match - a.match);
    const top = careers.slice(0, 3);
    const score = top.length
      ? Math.round(top.reduce((acc, s) => acc + s.match, 0) / top.length)
      : 0;
    return { cluster: meta.id, score, careers };
  }).sort((a, b) => b.score - a.score);

  // 只回写真正标记过的雷区（>0），未答与"可接受"不存
  const dealbreakers: Partial<Record<DealbreakerId, number>> = {};
  for (const k of DEALBREAKER_KEYS) {
    const v = Math.max(0, answers.dealbreakers[k] ?? 0);
    if (v > 0) dealbreakers[k] = v;
  }

  return {
    riasec,
    hollandCode: code,
    clusters,
    finishedAt: new Date().toISOString(),
    confidence: computeConfidence(answers, riasec, scored),
    dealbreakers,
  };
}
