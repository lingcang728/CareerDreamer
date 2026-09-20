import { BRANCH_COUNT, BRANCH_QUESTIONS, PROFILE_QUESTIONS, RIASEC_ITEMS } from '../data/questions';
import {
  ABILITY_META, DEALBREAKER_KEYS, RIASEC_KEYS, VALUE_META,
  type AbilityId, type DealbreakerId, type Profile, type RiasecKey, type ValueId,
} from '../data/types';
import { sanitizeAbilities, sanitizeProfile, sanitizeValues } from './validate';
import { safeSetItem } from './storage';

// ============================================================================
//  测评草稿 —— 每答一题落一次盘，中途刷新不丢进度。
//  版本号由题库"内容指纹"推导：改题量、改题序、换维度归属、改追问选项
//  都会让旧草稿自动作废 —— 绝不让旧答案按新题库错位解释。
// ============================================================================

const fnv1a = (s: string): string => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
};

const DRAFT_VERSION = `1.${fnv1a([
  PROFILE_QUESTIONS.map((q) => q.id).join(','),
  RIASEC_ITEMS.map((i) => i.key).join(','),
  Object.keys(VALUE_META).join(','),
  Object.keys(ABILITY_META).join(','),
  DEALBREAKER_KEYS.join(','),
  RIASEC_KEYS.map((k) =>
    `${k}[${BRANCH_QUESTIONS[k].options
      .map((o) => Object.entries(o.boosts).map(([c, v]) => `${c}${v}`).join('+'))
      .join('|')}]`
  ).join(','),
  String(BRANCH_COUNT),
].join('#'))}`;

const LS_DRAFT = 'careerdreamer.draft';

export interface QuizDraft {
  v: string;
  savedAt: string;
  /** Quiz 内部的 phase 字符串；恢复时由 Quiz 校验合法性 */
  phase: string;
  idx: number;
  profile: Profile;
  riasecRatings: number[];
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  branchPicks: Partial<Record<RiasecKey, number>>;
  dealbreakers: Record<DealbreakerId, number>;
}

export function saveDraft(d: Omit<QuizDraft, 'v' | 'savedAt'>) {
  safeSetItem(LS_DRAFT, JSON.stringify({
    ...d, v: DRAFT_VERSION, savedAt: new Date().toISOString(),
  } satisfies QuizDraft));
}

// ---------- 草稿内容消毒：手改/损坏的草稿不能带着越界值进测评 ----------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** 兴趣评分：必须是数组，逐题钳到 [-1, 4]（-1 = 未答），长度对齐题库 */
const sanitizeRatings = (v: unknown): number[] | null => {
  if (!Array.isArray(v)) return null;
  const out = Array<number>(RIASEC_ITEMS.length).fill(-1);
  for (let i = 0; i < Math.min(v.length, out.length); i++) {
    const r = v[i];
    out[i] = typeof r === 'number' && Number.isFinite(r) ? Math.min(4, Math.max(-1, Math.round(r))) : -1;
  }
  return out;
};

const sanitizeBranchPicks = (v: unknown): Partial<Record<RiasecKey, number>> => {
  const out: Partial<Record<RiasecKey, number>> = {};
  if (!isObj(v)) return out;
  for (const k of RIASEC_KEYS) {
    const pick = v[k];
    if (typeof pick === 'number' && Number.isInteger(pick) && pick >= 0
      && pick < BRANCH_QUESTIONS[k].options.length) {
      out[k] = pick;
    }
  }
  return out;
};

const sanitizeDraftDealbreakers = (v: unknown): Record<DealbreakerId, number> => {
  const out = Object.fromEntries(DEALBREAKER_KEYS.map((k) => [k, -1])) as Record<DealbreakerId, number>;
  if (isObj(v)) {
    for (const k of DEALBREAKER_KEYS) {
      const r = v[k];
      if (typeof r === 'number' && Number.isFinite(r)) out[k] = Math.min(2, Math.max(-1, Math.round(r)));
    }
  }
  return out;
};

export function loadDraft(): QuizDraft | null {
  try {
    const raw = localStorage.getItem(LS_DRAFT);
    if (!raw) return null;
    const d: unknown = JSON.parse(raw);
    if (!isObj(d) || d.v !== DRAFT_VERSION || typeof d.phase !== 'string') return null;
    const riasecRatings = sanitizeRatings(d.riasecRatings);
    if (!riasecRatings) return null;
    return {
      v: DRAFT_VERSION,
      savedAt: typeof d.savedAt === 'string' ? d.savedAt : '',
      phase: d.phase,
      idx: typeof d.idx === 'number' && Number.isFinite(d.idx) ? Math.max(0, Math.floor(d.idx)) : 0,
      profile: sanitizeProfile(d.profile),
      riasecRatings,
      values: sanitizeValues(d.values),
      abilities: sanitizeAbilities(d.abilities),
      branchPicks: sanitizeBranchPicks(d.branchPicks),
      dealbreakers: sanitizeDraftDealbreakers(d.dealbreakers),
    };
  } catch { return null; }
}

export function clearDraft() {
  try { localStorage.removeItem(LS_DRAFT); } catch { /* noop */ }
}
