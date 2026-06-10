import { create } from 'zustand';

export type IntroPhase = 'flyin' | 'settle' | 'leaving';

/** 相机飞入总时长（秒） */
export const FLY_DUR = 4.4;

/** 骤然收缩的时刻（秒）—— 收缩本身约 1.3 秒厚重牵引，恰在文案浮现前落定 */
export const SNAP_TIME = 3.2;

export interface WaveEvent {
  seq: number;
  speed: number;
  amp: number;
  width: number;
  life: number;
}

interface IntroState {
  phase: IntroPhase;
  wave: WaveEvent;
  /** 骤缩事件序号 —— 触发标题弹簧收缩、主冲击波与镜头微震 */
  snapSeq: number;
  setPhase: (p: IntroPhase) => void;
  emitWave: (cfg?: Partial<Omit<WaveEvent, 'seq'>>) => void;
  triggerSnap: () => void;
}

// 波纹预设：鼓槌击水 —— 波前经过处粒子被径向推开并短暂增亮
export const WAVE_SMALL = { speed: 30, amp: 3.2, width: 9,  life: 1.8 };
export const WAVE_BIG   = { speed: 44, amp: 7.5, width: 14, life: 2.4 }; // 成字瞬间的主冲击波
export const WAVE_BURST = { speed: 60, amp: 10,  width: 16, life: 1.6 };

export const useIntro = create<IntroState>((set, get) => ({
  phase: 'flyin',
  wave: { seq: 0, ...WAVE_SMALL },
  snapSeq: 0,
  setPhase: (phase) => set({ phase }),
  emitWave: (cfg) => set({
    wave: { ...WAVE_SMALL, ...cfg, seq: get().wave.seq + 1 },
  }),
  triggerSnap: () => set({ snapSeq: get().snapSeq + 1 }),
}));
