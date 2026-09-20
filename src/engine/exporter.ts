import { buildPrompt, PROMPT_KINDS } from './promptBuilder';
import { CATALOG_VERSION, sanitizeSnapshot } from './validate';
import {
  ABILITY_META, DEALBREAKER_KEYS, DEALBREAKER_META, FIELD_MAP, RIASEC_KEYS, RIASEC_META, VALUE_META,
  type AbilityId, type Profile, type Results, type ScoredCareer, type ValueId,
} from '../data/types';

// ============================================================================
//  导出器 —— 让星图从一个网页变成可迁移的资产：
//  · 单职业 Markdown 探索报告（结果摘要 + 五把 Prompt 钥匙打包）
//  · 全量 JSON 备份 / 恢复
// ============================================================================

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // 延迟吊销：个别旧内核/多线程下载器在 click 返回后才去读 URL，同步吊销会拿到死链
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const dateLabel = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- Markdown 探索报告 ----------

export function buildCareerReport(
  sc: ScoredCareer,
  profile: Profile,
  results: Results,
  values: ValueId[],
  abilities: Record<AbilityId, number>,
): string {
  const c = sc.career;
  const chips = [profile.study, profile.major, profile.region].filter(Boolean).join(' · ');
  const spectrum = RIASEC_KEYS
    .map((k) => `${RIASEC_META[k].name} ${k} ${results.riasec[k]}`)
    .join(' / ');
  const codeDecode = results.hollandCode.split('')
    .map((k) => `${RIASEC_META[k as keyof typeof RIASEC_META]?.name ?? k}型(${k})`)
    .join(' × ');
  const valueLine = values.map((v, i) => `${i + 1}. ${VALUE_META[v]?.name ?? v}`).join('；') || '（未选择）';
  const abilityLine = (Object.keys(ABILITY_META) as AbilityId[])
    .map((id) => `${ABILITY_META[id].name} ${abilities[id] ?? 3}/5`)
    .join('，');
  const db = results.dealbreakers ?? {};
  const hardDbs = DEALBREAKER_KEYS.filter((k) => db[k] === 2).map((k) => DEALBREAKER_META[k].name);
  const softDbs = DEALBREAKER_KEYS.filter((k) => db[k] === 1).map((k) => DEALBREAKER_META[k].name);
  const dbLine = [
    hardDbs.length ? `无法忍受 —— ${hardDbs.join('、')}` : null,
    softDbs.length ? `比较介意 —— ${softDbs.join('、')}` : null,
  ].filter(Boolean).join('；');

  const prompts = PROMPT_KINDS.map((p) => [
    `### ${p.icon} ${p.name}`,
    '',
    `> ${p.desc}`,
    '',
    '```',
    buildPrompt(p.kind, sc, profile, results),
    '```',
  ].join('\n')).join('\n\n');

  return [
    `# 职启星探索报告 · ${c.name}`,
    '',
    `> CAREER DREAMER · 绘制于 ${dateLabel(results.finishedAt)} · 探索的终点，是继续探索`,
    '',
    '## 我的星图',
    '',
    `- 霍兰德代号：**${results.hollandCode}**（${codeDecode}）`,
    `- 六维光谱：${spectrum}`,
    chips ? `- 画像：${chips}` : null,
    `- 价值罗盘（按优先级）：${valueLine}`,
    `- 能力自评：${abilityLine}`,
    dbLine ? `- 避雷罗盘：${dbLine}` : null,
    '',
    `## 职业档案：${c.name}（${c.nameEn}）`,
    '',
    `「${c.tagline}」`,
    '',
    `- 细分领域：${FIELD_MAP[c.field]?.name ?? c.field}`,
    `- 日常切片：${c.dayInLife}`,
    `- 匹配度：**${sc.match}/100**（兴趣同频 ${sc.parts.interest} · 价值契合 ${sc.parts.values} · 能力就绪 ${sc.parts.ability}）`,
    '- 为什么是这个分数：',
    ...sc.reasons.map((r) => `  - ${r}`),
    ...(sc.risks?.length
      ? [`- 避雷预警（已扣 ${sc.riskPenalty ?? 0} 分）：`, ...sc.risks.map((r) => `  - ${r}`)]
      : []),
    '- 市场情报：',
    `  - 中国：起步年薪约 ${c.cn.salary}，态势「${c.cn.outlook}」—— ${c.cn.note}`,
    `  - 美国：起步年薪约 ${c.us.salary}，态势「${c.us.outlook}」—— ${c.us.note}`,
    `- 常见入行路径：${c.entryPaths.join('；')}`,
    `- 核心技能：${c.skills.join('、')}`,
    '',
    '## 五把钥匙 —— 复制任意一段，粘贴给任何大模型',
    '',
    prompts,
    '',
    '---',
    '',
    '*本报告由「职启星 Career Dreamer」生成。数据仅供定向参考，请用上面的 Prompt 向大模型核实最新情报。*',
    '',
  ].filter((line): line is string => line !== null).join('\n');
}

// ---------- JSON 备份 / 恢复 ----------

export interface ExportBundle {
  app: 'career-dreamer';
  version: 2;
  exportedAt: string;
  /** 职业/领域目录指纹 —— 目录升版后旧文件会被识别为不兼容 */
  catalog?: string;
  profile: Profile;
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  results: Results;
}

export function buildExportBundle(
  profile: Profile,
  values: ValueId[],
  abilities: Record<AbilityId, number>,
  results: Results,
): ExportBundle {
  return {
    app: 'career-dreamer', version: 2, exportedAt: new Date().toISOString(),
    catalog: CATALOG_VERSION, profile, values, abilities, results,
  };
}

/**
 * 解析导入文件；失败时抛出对用户可读的错误信息。
 * 深度校验：信封之外还逐条核对 career.field/cluster/枚举值是否在当前目录中 ——
 * 手改过的或旧版本导出的文件必须在这里被拦下，而不是放进渲染层崩溃。
 */
export function parseImportBundle(json: string): ExportBundle {
  let parsed: unknown;
  try { parsed = JSON.parse(json); } catch { throw new Error('导入失败：这不是有效的 JSON 文件'); }
  const b = parsed as Partial<ExportBundle>;
  if (b?.app !== 'career-dreamer') throw new Error('导入失败：这不是职启星导出的数据文件');
  if (b.version !== 2) throw new Error('导入失败：数据版本不兼容（需要 v2 测评数据）');
  if (b.catalog !== undefined && b.catalog !== CATALOG_VERSION) {
    throw new Error('导入失败：数据版本不兼容（职业目录已更新）');
  }
  const clean = sanitizeSnapshot(b, { strict: true });
  if (!clean) throw new Error('导入失败：测评结果数据不完整或与当前版本不兼容');
  return { ...(b as ExportBundle), ...clean };
}
