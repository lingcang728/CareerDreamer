import { create } from 'zustand';
import {
  DEALBREAKER_KEYS,
  type AbilityId, type ClusterId, type DealbreakerId, type Profile,
  type Results, type RiasecKey, type ValueId,
} from './data/types';
import { BRANCH_QUESTIONS, RIASEC_ITEMS } from './data/questions';
import { computeResults, type QuizAnswers } from './engine/scoring';
import { injectUserVectors, type PromptKind } from './engine/promptBuilder';
import { clearDraft, type QuizDraft } from './engine/draft';
import type { ExportBundle } from './engine/exporter';

export type Stage = 'intro' | 'home' | 'quiz' | 'results';
export type Theme = 'dark' | 'light';

const LS_KEY = 'careerdreamer.v2'; // v1.1 数据结构升级（24 题/12 价值观/9 能力），旧档案自然失效
const LS_THEME = 'careerdreamer.theme';
const LS_SEEN = 'careerdreamer.seenIntro';
const LS_EXPLORED = 'careerdreamer.explored';

interface Persisted {
  profile: Profile;
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  results: Results;
}

const loadPersisted = (): Persisted | null => {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Persisted) : null;
  } catch { return null; }
};

/** 已探索标记：careerId → 已复制过的 Prompt 种类 */
type ExploredMap = Record<string, PromptKind[]>;

const loadExplored = (): ExploredMap => {
  try {
    const raw = localStorage.getItem(LS_EXPLORED);
    return raw ? (JSON.parse(raw) as ExploredMap) : {};
  } catch { return {}; }
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const initialTheme = (): Theme => {
  const saved = localStorage.getItem(LS_THEME);
  return saved === 'light' ? 'light' : 'dark'; // 深色优先 —— 这是星图该有的样子
};

const applyTheme = (t: Theme) => {
  document.documentElement.dataset.theme = t;
};

const DEFAULT_ABILITIES: Record<AbilityId, number> = {
  logic: 3, communication: 3, handson: 3, design: 3, organize: 3, data: 3,
  empathy: 3, writing: 3, learning: 3,
};

/** -1 = 未回答（与 riasecRatings 同约定），计分时按 0 处理 */
const defaultDealbreakers = (): Record<DealbreakerId, number> =>
  Object.fromEntries(DEALBREAKER_KEYS.map((k) => [k, -1])) as Record<DealbreakerId, number>;

interface AppState {
  stage: Stage;
  theme: Theme;
  // quiz progress
  profile: Profile;
  riasecRatings: number[];
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  /** 星轨追问：维度 → 所选选项下标。boost 在 finishQuiz 时从这里推导，重选即覆盖，绝不累计污染 */
  branchPicks: Partial<Record<RiasecKey, number>>;
  /** 避雷罗盘：-1 = 未答，0 = 可接受，1 = 有点介意，2 = 无法忍受 */
  dealbreakers: Record<DealbreakerId, number>;
  // results
  results: Results | null;
  selectedCareerId: string | null;
  explored: ExploredMap;
  toast: string | null;

  setStage: (s: Stage) => void;
  toggleTheme: () => void;
  replayIntro: () => void;
  startQuiz: () => void;
  setProfile: (p: Partial<Profile>) => void;
  setRating: (index: number, value: number) => void;
  toggleValue: (v: ValueId) => void;
  setAbility: (id: AbilityId, value: number) => void;
  setDealbreaker: (id: DealbreakerId, value: number) => void;
  answerBranch: (key: RiasecKey, optIdx: number) => void;
  restoreDraft: (d: QuizDraft) => void;
  finishQuiz: () => void;
  importBundle: (b: ExportBundle) => void;
  selectCareer: (id: string | null) => void;
  markExplored: (careerId: string, kind: PromptKind) => void;
  showToast: (msg: string) => void;
}

const persisted = loadPersisted();
if (persisted) injectUserVectors(persisted.values, persisted.abilities);

export const useApp = create<AppState>((set, get) => ({
  stage: (() => {
    if (prefersReducedMotion()) return 'home';
    return localStorage.getItem(LS_SEEN) ? 'home' : 'intro';
  })(),
  theme: initialTheme(),
  profile: persisted?.profile ?? { study: '', major: '', region: '' },
  riasecRatings: Array(RIASEC_ITEMS.length).fill(-1),
  values: persisted?.values ?? [],
  abilities: persisted?.abilities ?? { ...DEFAULT_ABILITIES },
  branchPicks: {},
  dealbreakers: defaultDealbreakers(),
  results: persisted?.results ?? null,
  selectedCareerId: null,
  explored: loadExplored(),
  toast: null,

  setStage: (stage) => {
    if (get().stage === 'intro' && stage !== 'intro') localStorage.setItem(LS_SEEN, '1');
    set({ stage });
    window.scrollTo({ top: 0 });
  },

  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(LS_THEME, next);
    applyTheme(next);
    set({ theme: next });
  },

  replayIntro: () => set({ stage: 'intro' }),

  startQuiz: () => set({
    stage: 'quiz',
    riasecRatings: Array(RIASEC_ITEMS.length).fill(-1),
    values: [],
    abilities: { ...DEFAULT_ABILITIES },
    branchPicks: {},
    dealbreakers: defaultDealbreakers(),
  }),

  setProfile: (p) => set({ profile: { ...get().profile, ...p } }),

  setRating: (index, value) => {
    const next = [...get().riasecRatings];
    next[index] = value;
    set({ riasecRatings: next });
  },

  toggleValue: (v) => {
    const cur = get().values;
    if (cur.includes(v)) set({ values: cur.filter((x) => x !== v) });
    else if (cur.length < 3) set({ values: [...cur, v] });
  },

  setAbility: (id, value) => set({ abilities: { ...get().abilities, [id]: value } }),

  setDealbreaker: (id, value) =>
    set({ dealbreakers: { ...get().dealbreakers, [id]: value } }),

  answerBranch: (key, optIdx) =>
    set({ branchPicks: { ...get().branchPicks, [key]: optIdx } }),

  restoreDraft: (d) => set({
    profile: d.profile,
    riasecRatings: d.riasecRatings,
    values: d.values,
    abilities: d.abilities,
    branchPicks: d.branchPicks ?? {},
    dealbreakers: { ...defaultDealbreakers(), ...d.dealbreakers },
  }),

  finishQuiz: () => {
    const { riasecRatings, values, abilities, branchPicks, dealbreakers, profile } = get();
    // boost 从「每题选了哪个」推导 —— 用户回退重选时旧选择自然被覆盖
    const clusterBoosts: Partial<Record<ClusterId, number>> = {};
    for (const [k, optIdx] of Object.entries(branchPicks)) {
      const opt = BRANCH_QUESTIONS[k as RiasecKey]?.options[optIdx];
      if (!opt) continue;
      for (const [cid, v] of Object.entries(opt.boosts)) {
        clusterBoosts[cid as ClusterId] = (clusterBoosts[cid as ClusterId] ?? 0) + (v ?? 0);
      }
    }
    const answers: QuizAnswers = {
      riasecRatings: riasecRatings.map((r) => Math.max(0, r)),
      values, abilities, clusterBoosts, dealbreakers,
    };
    const results = computeResults(answers, RIASEC_ITEMS);
    injectUserVectors(values, abilities);
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ profile, values, abilities, results } satisfies Persisted));
    } catch { /* 存储满时静默降级 —— 结果仍在内存中可用 */ }
    clearDraft();
    set({ results, stage: 'results' });
    window.scrollTo({ top: 0 });
  },

  importBundle: (b) => {
    injectUserVectors(b.values, b.abilities);
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        profile: b.profile, values: b.values, abilities: b.abilities, results: b.results,
      } satisfies Persisted));
    } catch { /* 存储满时静默降级 */ }
    set({ profile: b.profile, values: b.values, abilities: b.abilities, results: b.results, stage: 'results' });
    window.scrollTo({ top: 0 });
  },

  selectCareer: (id) => set({ selectedCareerId: id }),

  markExplored: (careerId, kind) => {
    const cur = get().explored;
    if (cur[careerId]?.includes(kind)) return;
    const next: ExploredMap = { ...cur, [careerId]: [...(cur[careerId] ?? []), kind] };
    try { localStorage.setItem(LS_EXPLORED, JSON.stringify(next)); } catch { /* noop */ }
    set({ explored: next });
  },

  showToast: (msg) => {
    set({ toast: msg });
    window.setTimeout(() => {
      if (get().toast === msg) set({ toast: null });
    }, 2600);
  },
}));

applyTheme(useApp.getState().theme);
