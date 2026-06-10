import { BRANCH_COUNT, PROFILE_QUESTIONS, RIASEC_ITEMS } from '../data/questions';
import {
  ABILITY_META, DEALBREAKER_KEYS, VALUE_META,
  type AbilityId, type DealbreakerId, type Profile, type RiasecKey, type ValueId,
} from '../data/types';

// ============================================================================
//  测评草稿 —— 每答一题落一次盘，中途刷新不丢进度。
//  版本号由题库结构推导：改题量即自动作废旧草稿，绝不让旧答案污染新题库。
// ============================================================================

const DRAFT_VERSION = [
  1,
  PROFILE_QUESTIONS.length,
  RIASEC_ITEMS.length,
  Object.keys(VALUE_META).length,
  Object.keys(ABILITY_META).length,
  DEALBREAKER_KEYS.length,
  BRANCH_COUNT,
].join('.');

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
  try {
    localStorage.setItem(LS_DRAFT, JSON.stringify({
      ...d, v: DRAFT_VERSION, savedAt: new Date().toISOString(),
    } satisfies QuizDraft));
  } catch { /* 存储满时静默降级 —— 草稿是锦上添花，不阻断答题 */ }
}

export function loadDraft(): QuizDraft | null {
  try {
    const raw = localStorage.getItem(LS_DRAFT);
    if (!raw) return null;
    const d = JSON.parse(raw) as QuizDraft;
    if (d.v !== DRAFT_VERSION) return null;
    if (!Array.isArray(d.riasecRatings) || typeof d.phase !== 'string') return null;
    return d;
  } catch { return null; }
}

export function clearDraft() {
  try { localStorage.removeItem(LS_DRAFT); } catch { /* noop */ }
}
