import { CAREERS } from '../data/careers';
import { CLUSTERS, CLUSTER_MAP } from '../data/clusters';
import { hollandCode } from './scoring';
import {
  ABILITY_META, DEALBREAKER_KEYS, FIELD_MAP, FIELDS, RIASEC_KEYS, VALUE_META,
  type AbilityId, type Career, type ClusterId, type ClusterResult, type DealbreakerId,
  type MarketInfo, type Profile, type Results, type RiasecKey, type ScoredCareer, type ValueId,
} from '../data/types';

// ============================================================================
//  持久化数据校验 —— localStorage 与导入文件都不可信任。
//  手改的 JSON、其他版本导出的文件、目录升版前的旧快照，
//  凡引用不存在的 field/cluster/枚举值的数据一律在此拦截，
//  绝不让坏数据走进渲染层（渲染层对 FIELD_MAP/CLUSTER_MAP 是直接解引用）。
//
//  strict 模式（导入路径）：任何一处不合格即整体拒绝 —— 文件要么完整要么不算。
//  宽松模式（本地快照）：剔除坏条目、钳制越界值，尽力保住用户的数据。
// ============================================================================

/** 目录指纹：职业/领域/方向 id 的哈希 —— 目录变更时旧快照自动作废而非误读崩溃 */
export const CATALOG_VERSION = (() => {
  let h = 2166136261;
  const sig = [
    ...CAREERS.map((c) => c.id),
    ...FIELDS.map((f) => f.id),
    ...CLUSTERS.map((c) => c.id),
  ].join('|');
  for (let i = 0; i < sig.length; i++) { h ^= sig.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${CAREERS.length}.${FIELDS.length}.${(h >>> 0).toString(36)}`;
})();

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clampNum = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 必填字符串：strict 下非字符串判不合格，宽松下退化为 '' */
const needStr = (v: unknown, strict: boolean): string | null =>
  isStr(v) ? v : strict ? null : '';

/** 字符串数组：strict 下要求每个元素都是字符串，宽松下过滤非法元素 */
const needStrArr = (v: unknown, strict: boolean): string[] | null => {
  if (!Array.isArray(v)) return strict ? null : [];
  const out = v.filter(isStr);
  return strict && out.length !== v.length ? null : out;
};

export function sanitizeProfile(v: unknown): Profile {
  const p = isObj(v) ? v : {};
  return {
    study: isStr(p.study) ? p.study : '',
    major: isStr(p.major) ? p.major : '',
    region: isStr(p.region) ? p.region : '',
  };
}

export function sanitizeValues(v: unknown): ValueId[] {
  if (!Array.isArray(v)) return [];
  const out: ValueId[] = [];
  for (const x of v) {
    if (isStr(x) && Object.hasOwn(VALUE_META, x) && !out.includes(x as ValueId)) out.push(x as ValueId);
    if (out.length >= 3) break; // 价值罗盘最多 3 项
  }
  return out;
}

export function sanitizeAbilities(v: unknown): Record<AbilityId, number> {
  const src = isObj(v) ? v : {};
  const out = {} as Record<AbilityId, number>;
  for (const id of Object.keys(ABILITY_META) as AbilityId[]) {
    const r = src[id];
    out[id] = isNum(r) ? clampNum(Math.round(r), 1, 5) : 3; // 缺省 3 = 自评中性
  }
  return out;
}

const needMarket = (v: unknown, strict: boolean): MarketInfo | null => {
  if (!isObj(v)) return null;
  const salary = needStr(v.salary, strict); if (salary === null) return null;
  const outlook = needStr(v.outlook, strict); if (outlook === null) return null;
  const note = needStr(v.note, strict); if (note === null) return null;
  return { salary, outlook: outlook as MarketInfo['outlook'], note };
};

/** 职业对象：field/cluster 不在当前目录中是版本漂移的签名，任何模式都剔除 */
const sanitizeCareer = (v: unknown, strict: boolean): Career | null => {
  if (!isObj(v)) return null;
  if (!isStr(v.id) || !isStr(v.name)) return null;
  if (!isStr(v.cluster) || !Object.hasOwn(CLUSTER_MAP, v.cluster)) return null;
  if (!isStr(v.field) || !Object.hasOwn(FIELD_MAP, v.field)) return null;
  if (!Array.isArray(v.riasec) || v.riasec.length !== 6 || !v.riasec.every(isNum)) return null;
  const nameEn = needStr(v.nameEn, strict); if (nameEn === null) return null;
  const tagline = needStr(v.tagline, strict); if (tagline === null) return null;
  const dayInLife = needStr(v.dayInLife, strict); if (dayInLife === null) return null;
  const values = Array.isArray(v.values)
    ? v.values.filter((x): x is ValueId => isStr(x) && Object.hasOwn(VALUE_META, x))
    : [];
  if (strict && (!Array.isArray(v.values) || values.length !== v.values.length)) return null;
  const abilities: Partial<Record<AbilityId, number>> = {};
  if (v.abilities !== undefined) {
    if (!isObj(v.abilities)) { if (strict) return null; }
    else {
      for (const [k, n] of Object.entries(v.abilities)) {
        if (!Object.hasOwn(ABILITY_META, k) || !isNum(n)) { if (strict) return null; continue; }
        abilities[k as AbilityId] = clampNum(n, 1, 5);
      }
    }
  }
  const cn = needMarket(v.cn, strict); if (cn === null) return null;
  const us = needMarket(v.us, strict); if (us === null) return null;
  const entryPaths = needStrArr(v.entryPaths, strict); if (entryPaths === null) return null;
  const skills = needStrArr(v.skills, strict); if (skills === null) return null;
  return {
    id: v.id, name: v.name, nameEn, tagline, dayInLife,
    cluster: v.cluster as ClusterId, field: v.field as Career['field'],
    riasec: v.riasec as Career['riasec'],
    values, abilities, cn, us, entryPaths, skills,
  };
};

const sanitizeScored = (v: unknown, strict: boolean): ScoredCareer | null => {
  if (!isObj(v)) return null;
  const career = sanitizeCareer(v.career, strict);
  if (!career || !isNum(v.match) || !isObj(v.parts)) return null;
  const { interest, values, ability } = v.parts;
  if (!isNum(interest) || !isNum(values) || !isNum(ability)) return null;
  const reasons = needStrArr(v.reasons, strict);
  if (reasons === null) return null;
  const out: ScoredCareer = {
    career,
    match: clampNum(Math.round(v.match), 0, 100),
    parts: {
      interest: clampNum(Math.round(interest), 0, 100),
      values: clampNum(Math.round(values), 0, 100),
      ability: clampNum(Math.round(ability), 0, 100),
    },
    reasons,
  };
  if (v.risks !== undefined) {
    const risks = needStrArr(v.risks, strict);
    if (risks === null) return null;
    if (risks.length > 0) out.risks = risks;
  }
  if (v.riskPenalty !== undefined) {
    if (!isNum(v.riskPenalty)) { if (strict) return null; }
    else if (v.riskPenalty > 0) out.riskPenalty = clampNum(Math.round(v.riskPenalty), 0, 100);
  }
  return out;
};

const sanitizeCluster = (v: unknown, strict: boolean): ClusterResult | null => {
  if (!isObj(v) || !isStr(v.cluster) || !Object.hasOwn(CLUSTER_MAP, v.cluster) || !Array.isArray(v.careers)) return null;
  const careers: ScoredCareer[] = [];
  for (const sc of v.careers) {
    const clean = sanitizeScored(sc, strict);
    if (!clean) { if (strict) return null; continue; }
    careers.push(clean);
  }
  if (careers.length === 0) return null; // 空方向没有展示意义，两种模式都丢弃
  careers.sort((a, b) => b.match - a.match);
  const top = careers.slice(0, 3);
  return {
    cluster: v.cluster as ClusterId,
    score: Math.round(top.reduce((s, c) => s + c.match, 0) / top.length),
    careers,
  };
};

/** 校验/修复一份 Results；结构不可救药时返回 null */
export function sanitizeResults(v: unknown, opts?: { strict?: boolean }): Results | null {
  const strict = opts?.strict === true;
  if (!isObj(v) || !isObj(v.riasec) || !Array.isArray(v.clusters)) return null;
  const riasec = {} as Record<RiasecKey, number>;
  for (const k of RIASEC_KEYS) {
    const s = v.riasec[k];
    if (!isNum(s)) return null; // 六维分数是雷达图的命根子，缺了没法救
    riasec[k] = clampNum(Math.round(s), 0, 100);
  }
  const codeOk = isStr(v.hollandCode) && v.hollandCode.length > 0
    && [...v.hollandCode].every((c) => (RIASEC_KEYS as string[]).includes(c));
  if (!codeOk && strict) return null; // 导入文件的代号都坏了，不值得救
  const code = codeOk ? (v.hollandCode as string) : hollandCode(riasec); // 本地快照从六维重算
  const clusters: ClusterResult[] = [];
  for (const c of v.clusters) {
    const clean = sanitizeCluster(c, strict);
    if (!clean) { if (strict) return null; continue; }
    clusters.push(clean);
  }
  if (clusters.length === 0) return null;
  clusters.sort((a, b) => b.score - a.score);
  const out: Results = {
    riasec,
    hollandCode: code,
    clusters,
    finishedAt: isStr(v.finishedAt) && !Number.isNaN(new Date(v.finishedAt).getTime())
      ? v.finishedAt
      : new Date().toISOString(),
  };
  if (v.confidence !== undefined) {
    const c = v.confidence;
    const lvl = isObj(c) ? c.level : undefined;
    if (lvl !== 'high' && lvl !== 'medium' && lvl !== 'low') {
      if (strict) return null;
    } else {
      const rawNotes = isObj(c) && Array.isArray(c.notes) ? c.notes : [];
      const notes = rawNotes.filter(isStr);
      if (strict && notes.length !== rawNotes.length) return null;
      out.confidence = { level: lvl, notes };
    }
  }
  if (v.dealbreakers !== undefined) {
    if (!isObj(v.dealbreakers)) { if (strict) return null; }
    else {
      const db: Partial<Record<DealbreakerId, number>> = {};
      for (const [k, n] of Object.entries(v.dealbreakers)) {
        if (!(DEALBREAKER_KEYS as string[]).includes(k) || !isNum(n)) {
          if (strict) return null;
          continue;
        }
        const val = clampNum(Math.round(n), 0, 2);
        if (val > 0) db[k as DealbreakerId] = val;
      }
      out.dealbreakers = db;
    }
  }
  return out;
}

export interface SanitizedSnapshot {
  profile: Profile;
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  results: Results;
}

/** 校验一份持久化快照 {profile, values, abilities, results, catalog?} */
export function sanitizeSnapshot(v: unknown, opts?: { strict?: boolean }): SanitizedSnapshot | null {
  if (!isObj(v)) return null;
  // 目录指纹存在且不匹配 = 职业/领域目录已升版 —— 旧快照整体作废而不是误读
  if (v.catalog !== undefined && v.catalog !== CATALOG_VERSION) return null;
  const results = sanitizeResults(v.results, opts);
  if (!results) return null;
  return {
    profile: sanitizeProfile(v.profile),
    values: sanitizeValues(v.values),
    abilities: sanitizeAbilities(v.abilities),
    results,
  };
}
