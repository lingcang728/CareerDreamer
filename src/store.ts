import { create } from 'zustand';
import {
  DEALBREAKER_KEYS,
  type AbilityId, type ClusterId, type DealbreakerId, type Profile,
  type Results, type RiasecKey, type ValueId,
} from './data/types';
import { BRANCH_QUESTIONS, RIASEC_ITEMS } from './data/questions';
import { computeResults, type QuizAnswers } from './engine/scoring';
import { injectUserVectors, PROMPT_KINDS, type PromptKind } from './engine/promptBuilder';
import { clearDraft, type QuizDraft } from './engine/draft';
import type { ExportBundle } from './engine/exporter';
import { CATALOG_VERSION, sanitizeSnapshot } from './engine/validate';
import { safeGetItem, safeSetItem, STORAGE_FAIL_EVENT } from './engine/storage';
import { useIntro } from './intro/introStore'; // 纯 zustand，不含 three —— 不会把 3D 栈拉进主包

export type Stage = 'intro' | 'home' | 'quiz' | 'results';
export type Theme = 'dark' | 'light';

const LS_KEY = 'careerdreamer.v2'; // v1.1 数据结构升级（24 题/12 价值观/9 能力），旧档案自然失效
const LS_THEME = 'careerdreamer.theme';
const LS_SEEN = 'careerdreamer.seenIntro';
const LS_EXPLORED = 'careerdreamer.explored';
const LS_HISTORY = 'careerdreamer.history';

interface Persisted {
  profile: Profile;
  values: ValueId[];
  abilities: Record<AbilityId, number>;
  results: Results;
  /** 职业/领域目录指纹 —— 目录升版后旧快照自动作废而非崩溃 */
  catalog?: string;
}

/** 历史星图：每次完成测评留档一份完整快照，首页可回看 */
export interface HistoryEntry {
  id: string;
  finishedAt: string;
  hollandCode: string;
  topCareers: { name: string; match: number }[];
  snapshot: Persisted;
}

const HISTORY_LIMIT = 10;

const dropKey = (key: string) => {
  try { localStorage.removeItem(key); } catch { /* noop */ }
};

const loadPersisted = (): Persisted | null => {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    // 深度校验：手改的/旧版本的快照不能进渲染层 —— 结构不可救药就清键，
    // 否则坏数据会反复写入，形成"每次查看星图都白屏"的持久崩溃循环。
    const clean = sanitizeSnapshot(JSON.parse(raw));
    if (!clean) { dropKey(LS_KEY); return null; }
    return { ...clean, catalog: CATALOG_VERSION };
  } catch {
    dropKey(LS_KEY); // JSON 本身就坏了 —— 留着只会每次启动白解析一次
    return null;
  }
};

const loadHistory = (): HistoryEntry[] => {
  try {
    const raw = localStorage.getItem(LS_HISTORY);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    if (!Array.isArray(arr)) { dropKey(LS_HISTORY); return []; }
    const seen = new Set<string>();
    const out: HistoryEntry[] = [];
    for (const e of arr) {
      if (out.length >= HISTORY_LIMIT) break;
      const snap = typeof e === 'object' && e !== null
        ? sanitizeSnapshot((e as HistoryEntry).snapshot)
        : null;
      const id = typeof e === 'object' && e !== null && typeof (e as HistoryEntry).id === 'string'
        ? (e as HistoryEntry).id
        : '';
      if (!snap || !id || seen.has(id)) continue; // 坏条目/重复 id 静默剔除
      seen.add(id);
      out.push({
        id,
        finishedAt: typeof (e as HistoryEntry).finishedAt === 'string'
          ? (e as HistoryEntry).finishedAt : snap.results.finishedAt,
        hollandCode: typeof (e as HistoryEntry).hollandCode === 'string'
          ? (e as HistoryEntry).hollandCode : snap.results.hollandCode,
        topCareers: topCareersOf(snap.results),
        snapshot: { ...snap, catalog: CATALOG_VERSION },
      });
    }
    if (out.length !== arr.length) safeSetItem(LS_HISTORY, JSON.stringify(out)); // 清理后回写
    return out;
  } catch {
    dropKey(LS_HISTORY);
    return [];
  }
};

const topCareersOf = (results: Results): { name: string; match: number }[] =>
  results.clusters
    .flatMap((c) => c.careers)
    .sort((a, b) => b.match - a.match)
    .slice(0, 3)
    .map((s) => ({ name: s.career.name, match: s.match }));

/** 已探索标记：careerId → 已复制过的 Prompt 种类 */
type ExploredMap = Record<string, PromptKind[]>;

const PROMPT_KIND_SET = new Set<string>(PROMPT_KINDS.map((p) => p.kind));

const loadExplored = (): ExploredMap => {
  try {
    const raw = safeGetItem(LS_EXPLORED);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed !== 'object' || parsed === null) return {};
    const out: ExploredMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      // 只保留「字符串数组」形态的条目，脏值会让 .includes 崩在渲染里
      if (Array.isArray(v)) {
        out[k] = v.filter((x): x is PromptKind => typeof x === 'string' && PROMPT_KIND_SET.has(x));
      }
    }
    return out;
  } catch { return {}; }
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const initialTheme = (): Theme => {
  const saved = safeGetItem(LS_THEME);
  return saved === 'light' ? 'light' : 'dark'; // 深色优先 —— 这是星图该有的样子
};

const applyTheme = (t: Theme) => {
  document.documentElement.dataset.theme = t;
  // 浏览器 UI（地址栏/标签页底色）跟随主题 —— 静态 meta 只能写死一个色
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', t === 'light' ? '#F5EFE0' : '#14110B');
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
  history: HistoryEntry[];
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
  viewHistoryEntry: (id: string) => void;
  deleteHistoryEntry: (id: string) => void;
  showToast: (msg: string) => void;
}

const persisted = loadPersisted();
if (persisted) injectUserVectors(persisted.values, persisted.abilities);

// toast 自动消失计时的代际标记（见 showToast）
let toastSeq = 0;
let toastTimer: number | null = null;

export const useApp = create<AppState>((set, get) => ({
  stage: (() => {
    if (prefersReducedMotion()) return 'home';
    return safeGetItem(LS_SEEN) ? 'home' : 'intro';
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
  history: loadHistory(),
  toast: null,

  setStage: (stage) => {
    if (get().stage === 'intro' && stage !== 'intro') safeSetItem(LS_SEEN, '1');
    set({ stage });
    window.scrollTo({ top: 0 });
  },

  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    safeSetItem(LS_THEME, next);
    applyTheme(next);
    set({ theme: next });
  },

  replayIntro: () => {
    // 与初始化门控一致：prefers-reduced-motion 用户不播开场动画
    if (prefersReducedMotion()) return;
    // 清掉上轮残留的 phase（'leaving' 会让重播首帧闪现文案/相机跳位一帧）
    useIntro.setState({ phase: 'flyin' });
    set({ stage: 'intro' });
  },

  startQuiz: () => set({
    stage: 'quiz',
    riasecRatings: Array(RIASEC_ITEMS.length).fill(-1),
    values: [],
    abilities: { ...DEFAULT_ABILITIES },
    branchPicks: {},
    dealbreakers: defaultDealbreakers(),
    selectedCareerId: null,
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
    selectedCareerId: null,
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
      // 钳到 0–4：草稿/外部数据可能带越界值，维度分绝不能超过 100
      riasecRatings: riasecRatings.map((r) =>
        Number.isFinite(r) ? Math.min(4, Math.max(0, Math.round(r))) : 0),
      values, abilities, clusterBoosts, dealbreakers,
    };
    const results = computeResults(answers, RIASEC_ITEMS);
    injectUserVectors(values, abilities);
    const snapshot = { profile, values, abilities, results, catalog: CATALOG_VERSION } satisfies Persisted;
    safeSetItem(LS_KEY, JSON.stringify(snapshot)); // 失败会经 STORAGE_FAIL_EVENT 提示，结果仍在内存可用
    // 留档历史星图（最多 HISTORY_LIMIT 份，最新在前）；id 加随机后缀防同毫秒撞 key
    const history = [
      {
        id: `${results.finishedAt}#${Math.random().toString(36).slice(2, 8)}`,
        finishedAt: results.finishedAt,
        hollandCode: results.hollandCode,
        topCareers: topCareersOf(results),
        snapshot,
      },
      ...get().history,
    ].slice(0, HISTORY_LIMIT);
    safeSetItem(LS_HISTORY, JSON.stringify(history));
    clearDraft();
    set({ results, history, stage: 'results', selectedCareerId: null });
    window.scrollTo({ top: 0 });
  },

  importBundle: (b) => {
    // parseImportBundle 已严格校验过，这里再消毒一道兜底（catalog 不匹配/坏数据直接拒收）
    const clean = sanitizeSnapshot(b, { strict: true });
    if (!clean) {
      get().showToast('导入失败：数据与当前版本不兼容');
      return;
    }
    injectUserVectors(clean.values, clean.abilities);
    safeSetItem(LS_KEY, JSON.stringify({ ...clean, catalog: CATALOG_VERSION } satisfies Persisted));
    set({
      profile: clean.profile, values: clean.values, abilities: clean.abilities,
      results: clean.results, stage: 'results',
      selectedCareerId: null,
      riasecRatings: Array(RIASEC_ITEMS.length).fill(-1),
      branchPicks: {},
      dealbreakers: defaultDealbreakers(),
    });
    window.scrollTo({ top: 0 });
  },

  selectCareer: (id) => set({ selectedCareerId: id }),

  markExplored: (careerId, kind) => {
    const cur = get().explored;
    if (cur[careerId]?.includes(kind)) return;
    const next: ExploredMap = { ...cur, [careerId]: [...(cur[careerId] ?? []), kind] };
    safeSetItem(LS_EXPLORED, JSON.stringify(next));
    set({ explored: next });
  },

  viewHistoryEntry: (id) => {
    const entry = get().history.find((h) => h.id === id);
    if (!entry) return;
    // 载入时已消毒，这里再兜底一道 —— 坏快照绝不能进渲染层
    const clean = sanitizeSnapshot(entry.snapshot);
    if (!clean) {
      get().deleteHistoryEntry(id);
      get().showToast('这条历史星图数据已损坏，已移除');
      return;
    }
    injectUserVectors(clean.values, clean.abilities);
    safeSetItem(LS_KEY, JSON.stringify({ ...clean, catalog: CATALOG_VERSION } satisfies Persisted));
    set({
      profile: clean.profile, values: clean.values, abilities: clean.abilities,
      results: clean.results, stage: 'results',
      selectedCareerId: null,
      riasecRatings: Array(RIASEC_ITEMS.length).fill(-1),
      branchPicks: {},
      dealbreakers: defaultDealbreakers(),
    });
    window.scrollTo({ top: 0 });
  },

  deleteHistoryEntry: (id) => {
    const history = get().history.filter((h) => h.id !== id);
    safeSetItem(LS_HISTORY, JSON.stringify(history));
    set({ history });
  },

  showToast: (msg) => {
    // 代际序号 + timer 句柄：同一条消息快速重发时，旧 timer 不会提前清掉新 toast
    const seq = ++toastSeq;
    set({ toast: msg });
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      if (seq === toastSeq) set({ toast: null });
    }, 2600);
  },
}));

applyTheme(useApp.getState().theme);

// 旧版存档键（careerdreamer.v1）早已不读取 —— 顺手清掉，避免静默残留
dropKey('careerdreamer.v1');

// 本地存储不可用（私密模式/配额满）时统一提示一次 —— 否则进度会静默丢失
if (typeof window !== 'undefined') {
  let storageWarned = false;
  window.addEventListener(STORAGE_FAIL_EVENT, () => {
    if (storageWarned) return;
    storageWarned = true;
    useApp.getState().showToast('本地存储不可用 —— 本次进度与星图可能不会被保存');
  });
}

// 浏览器前进/后退映射回阶段机：没有路由，但要让移动端返回手势/桌面后退
// 退回上一个阶段而不是直接退出应用。intro 不入栈（重播不该污染历史）。
if (typeof window !== 'undefined') {
  let restoringStage = false;
  useApp.subscribe((s, prev) => {
    if (restoringStage || s.stage === prev.stage || s.stage === 'intro') return;
    try { window.history.pushState({ cdStage: s.stage }, ''); } catch { /* file:// 等环境忽略 */ }
  });
  window.addEventListener('popstate', (e) => {
    const s = (e.state as { cdStage?: unknown } | null)?.cdStage;
    const stage: Stage = s === 'quiz' || s === 'results' ? s : 'home';
    if (useApp.getState().stage === 'intro') safeSetItem(LS_SEEN, '1');
    restoringStage = true;
    useApp.setState({ stage });
    restoringStage = false;
    window.scrollTo({ top: 0 });
  });
}
