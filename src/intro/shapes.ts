import { generateTextParticles } from './textGen';

// ============================================================================
//  粒子形状生成 — 星图黄铜配色版
//  三层：深空背景星 / 星云主体 / 标题粒子池（先作星团核心，后聚合成「职启星」）
// ============================================================================

export const IS_MOBILE = typeof window !== 'undefined' && window.innerWidth < 768;

export const BG_COUNT     = IS_MOBILE ? 1300 : 2400;
export const NEBULA_COUNT = IS_MOBILE ? 2800 : 5200;
export const TITLE_COUNT  = IS_MOBILE ? 4200 : 6800;

export type PC = { pos: Float32Array; col: Float32Array };

const newPC = (count: number): PC => ({
  pos: new Float32Array(count * 3),
  col: new Float32Array(count * 3),
});

const setCol = (a: Float32Array, i: number, r: number, g: number, b: number) => {
  a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b;
};

/** 黄铜星图调色盘：羊皮纸白 / 黄铜金 / 铜橘 / 偶发朱砂 —— 全谱无冷蓝紫 */
const warmStar = (col: Float32Array, i: number, b: number) => {
  const roll = Math.random();
  if      (roll > 0.965) setCol(col, i, b * 1.05, b * 0.36, b * 0.24); // 朱砂红星（稀有）
  else if (roll > 0.62)  setCol(col, i, b * 1.00, b * 0.78, b * 0.45); // 黄铜金
  else if (roll > 0.30)  setCol(col, i, b * 0.96, b * 0.89, b * 0.72); // 羊皮纸白
  else                   setCol(col, i, b * 0.88, b * 0.62, b * 0.38); // 铜橘
};

/** 深空背景星：r 45–95 的远壳层，静态，只随组缓慢旋转 */
export function buildBackground(): PC {
  const pc = newPC(BG_COUNT);
  for (let i = 0; i < BG_COUNT; i++) {
    const r = 45 + Math.random() * 50;
    const t = Math.random() * Math.PI * 2;
    const p = Math.acos(2 * Math.random() - 1);
    pc.pos[i * 3]     = r * Math.sin(p) * Math.cos(t);
    pc.pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
    pc.pos[i * 3 + 2] = r * Math.cos(p);
    warmStar(pc.col, i, 0.22 + Math.random() * 0.4);
  }
  return pc;
}

/** 星云主体：r 6–56 略扁的球壳，相机飞入时穿行其间 */
export function buildNebula(): PC {
  const pc = newPC(NEBULA_COUNT);
  for (let i = 0; i < NEBULA_COUNT; i++) {
    const r = 6 + Math.random() * 50;
    const t = Math.random() * Math.PI * 2;
    const p = Math.acos(2 * Math.random() - 1);
    pc.pos[i * 3]     = r * Math.sin(p) * Math.cos(t);
    pc.pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t) * 0.85;
    pc.pos[i * 3 + 2] = r * Math.cos(p) * 0.7; // z 向压扁 → 星系盘
    warmStar(pc.col, i, 0.42 + Math.random() * 0.52);
  }
  return pc;
}

/** 标题池初始形态：舒展的星尘云（r 3–33，向心加权）——
    比标题字幅更宽，飞入过程中向中心收拢成字，"聚集"才有方向感 */
export function buildCore(): PC {
  const pc = newPC(TITLE_COUNT);
  for (let i = 0; i < TITLE_COUNT; i++) {
    const r = 3 + Math.pow(Math.random(), 1.6) * 30;
    const t = Math.random() * Math.PI * 2;
    const p = Math.acos(2 * Math.random() - 1);
    pc.pos[i * 3]     = r * Math.sin(p) * Math.cos(t);
    pc.pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t) * 0.8;
    pc.pos[i * 3 + 2] = r * Math.cos(p) * 0.7;
    warmStar(pc.col, i, 0.5 + Math.random() * 0.55);
  }
  return pc;
}

/** 标题目标形态：「职启星」粒子字 —— 黄铜亮金，掺 3% 朱砂星火 */
export function buildTitle(text: string, worldWidth: number): PC {
  const pc = newPC(TITLE_COUNT);
  const tp = generateTextParticles(text, TITLE_COUNT, worldWidth, 720, 300);
  for (let i = 0; i < TITLE_COUNT; i++) {
    pc.pos[i * 3]     = tp[i * 3];
    pc.pos[i * 3 + 1] = tp[i * 3 + 1];
    pc.pos[i * 3 + 2] = tp[i * 3 + 2];
    const m = 0.85 + Math.random() * 0.35;
    if (Math.random() > 0.97) setCol(pc.col, i, 1.15 * m, 0.34 * m, 0.22 * m); // 朱砂星火
    else                      setCol(pc.col, i, 1.32 * m, 1.00 * m, 0.52 * m); // 黄铜亮金
  }
  return pc;
}
