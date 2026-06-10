import type { Profile, Results, RiasecKey, ScoredCareer } from '../data/types';
import { RIASEC_KEYS, RIASEC_META, FIELD_MAP } from '../data/types';

// ============================================================================
//  分享星卡 (v1.1) — 纯 Canvas 绘制，1080×1440 PNG。
//  视觉语言与应用一致：星图黄铜之夜 + 朱砂印章 + 发丝线罗盘。
//  始终使用深色星图风 —— 这是职启星的签名画面，不随主题切换。
// ============================================================================

const W = 1080;
const H = 1440;

const C = {
  bg: '#14110B',
  bgDeep: '#0F0C08',
  text: '#E9DFC8',
  dim: '#9C9279',
  faint: '#6E6552',
  brass: '#C0904E',
  brassBright: '#D9B36C',
  cinnabar: '#CE4936',
  line: 'rgba(217, 179, 108, 0.16)',
  lineStrong: 'rgba(217, 179, 108, 0.34)',
};

const SERIF = '"Noto Serif SC", "Songti SC", Georgia, serif';
const SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO = '"JetBrains Mono", Consolas, monospace';

/** 基于字符串的确定性伪随机 —— 同一份结果生成同一片星空 */
const seededRandom = (seed: string) => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
};

function drawBackground(ctx: CanvasRenderingContext2D, seed: string) {
  // 底色 + 中心微光
  ctx.fillStyle = C.bgDeep;
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H * 0.42, H * 0.75);
  grad.addColorStop(0, C.bg);
  grad.addColorStop(1, C.bgDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 星尘
  const rand = seededRandom(seed);
  for (let i = 0; i < 130; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.5 + rand() * 1.4;
    const a = 0.12 + rand() * 0.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(217, 179, 108, ${a.toFixed(2)})`;
    ctx.fill();
  }

  // 发丝线同心圆（罗盘语言）
  ctx.save();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 7]);
  for (const r of [430, 560, 700]) {
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.42, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 边框：双线画框，外细内更细
  ctx.strokeStyle = C.lineStrong;
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, W - 92, H - 92);
}

/** 朱砂印章 —— 「职启星」竖排一列，右侧缀星 */
function drawSeal(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.fillStyle = C.cinnabar;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = C.bgDeep;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(w * 0.44)}px ${SERIF}`;
  const colX = x + w * 0.40;
  ['职', '启', '星'].forEach((ch, i) => {
    ctx.fillText(ch, colX, y + h * (0.22 + i * 0.28));
  });
  ctx.font = `600 ${Math.round(w * 0.24)}px ${SERIF}`;
  ctx.fillText('✦', x + w * 0.78, y + h * 0.5);
  ctx.restore();
}

function drawRadar(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, radius: number,
  scores: Record<RiasecKey, number>,
) {
  const angleOf = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / 6;

  // 网格（三层六边形）
  ctx.save();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  for (const f of [1 / 3, 2 / 3, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = angleOf(i % 6);
      const x = cx + Math.cos(a) * radius * f;
      const y = cy + Math.sin(a) * radius * f;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 轴线
  for (let i = 0; i < 6; i++) {
    const a = angleOf(i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.restore();

  // 数据多边形
  ctx.save();
  ctx.beginPath();
  RIASEC_KEYS.forEach((k, i) => {
    const a = angleOf(i);
    const f = Math.max(0.06, scores[k] / 100);
    const x = cx + Math.cos(a) * radius * f;
    const y = cy + Math.sin(a) * radius * f;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(192, 144, 78, 0.22)';
  ctx.fill();
  ctx.strokeStyle = C.brassBright;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // 顶点星
  RIASEC_KEYS.forEach((k, i) => {
    const a = angleOf(i);
    const f = Math.max(0.06, scores[k] / 100);
    const x = cx + Math.cos(a) * radius * f;
    const y = cy + Math.sin(a) * radius * f;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = C.brassBright;
    ctx.fill();
  });
  ctx.restore();

  // 轴标签
  ctx.save();
  ctx.textAlign = 'center';
  RIASEC_KEYS.forEach((k, i) => {
    const a = angleOf(i);
    const lx = cx + Math.cos(a) * (radius + 56);
    const ly = cy + Math.sin(a) * (radius + 56);
    ctx.font = `500 26px ${SANS}`;
    ctx.fillStyle = C.dim;
    ctx.fillText(`${RIASEC_META[k].name} ${k}`, lx, ly);
    ctx.font = `600 24px ${SERIF}`;
    ctx.fillStyle = C.brassBright;
    ctx.fillText(String(scores[k]), lx, ly + 32);
  });
  ctx.restore();
}

/** 超宽文本截断为省略号 —— 以当前 ctx.font 实测 */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}

/** 收集全库匹配度最高的三个职业 */
function topCareers(results: Results, n = 3): ScoredCareer[] {
  return results.clusters
    .flatMap((c) => c.careers)
    .sort((a, b) => b.match - a.match)
    .slice(0, n);
}

export function renderShareCard(results: Results, profile: Profile): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  drawBackground(ctx, results.hollandCode + results.finishedAt);

  // ---------- 顶部编目行 ----------
  ctx.textAlign = 'center';
  ctx.fillStyle = C.brass;
  ctx.font = `500 24px ${MONO}`;
  // letter-spacing 模拟：逐字符绘制太繁琐，直接用空格分隔
  ctx.fillText('C E L E S T I A L   A T L A S   O F   C A R E E R S', W / 2, 118);
  ctx.fillStyle = C.faint;
  ctx.font = `400 24px ${SANS}`;
  ctx.fillText('职启星 · 大学生职业星图', W / 2, 158);

  // ---------- 星座代号 ----------
  ctx.fillStyle = C.brassBright;
  ctx.font = `700 150px ${SERIF}`;
  ctx.fillText(results.hollandCode, W / 2, 318);

  const codeKeys = results.hollandCode.split('') as RiasecKey[];
  ctx.fillStyle = C.text;
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText(codeKeys.map((k) => `${RIASEC_META[k].name}型(${k})`).join('  ×  '), W / 2, 378);

  // 画像 chips 行
  const chips = [profile.study, profile.major, profile.region].filter(Boolean).join(' · ');
  if (chips) {
    ctx.fillStyle = C.dim;
    ctx.font = `400 24px ${SANS}`;
    ctx.fillText(chips, W / 2, 426);
  }

  // 朱砂印章（右上，落在编目行下方，避开横排英文）
  drawSeal(ctx, 906, 132, 88, 176);

  // ---------- 雷达（半径 + 标签外延需收在 chips 行与分隔线之间）----------
  drawRadar(ctx, W / 2, 714, 176, results.riasec);

  // ---------- 分隔线 ----------
  const divY = 1026;
  ctx.strokeStyle = C.lineStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(110, divY);
  ctx.lineTo(W - 110, divY);
  ctx.stroke();
  ctx.fillStyle = C.brass;
  ctx.font = `500 22px ${MONO}`;
  ctx.fillText('T O P   M A T C H E S', W / 2, divY - 14);

  // ---------- 三甲职业 ----------
  const tops = topCareers(results);
  const numerals = ['Ⅰ', 'Ⅱ', 'Ⅲ'];
  const nameX = 190;
  const scoreLeft = W - 170 - 78; // 分数（最宽 "100"）的左边界，行内文字不得越过
  tops.forEach((sc, i) => {
    const y = divY + 62 + i * 80;
    ctx.textAlign = 'left';
    ctx.fillStyle = C.brass;
    ctx.font = `600 36px ${SERIF}`;
    ctx.fillText(numerals[i], 128, y);
    ctx.fillStyle = C.text;
    ctx.font = `500 34px ${SANS}`;
    const stampRoom = i === 0 ? 168 : 0; // 首选行为「朱批」印章留位
    const name = ellipsize(ctx, sc.career.name, scoreLeft - nameX - 24 - stampRoom);
    ctx.fillText(name, nameX, y);
    const nameW = ctx.measureText(name).width;
    ctx.fillStyle = C.faint;
    ctx.font = `400 24px ${SANS}`;
    ctx.fillText(ellipsize(ctx, FIELD_MAP[sc.career.field].name, scoreLeft - nameX - 24), nameX, y + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.brassBright;
    ctx.font = `600 40px ${SERIF}`;
    ctx.fillText(String(sc.match), W - 170, y + 6);
    ctx.fillStyle = C.faint;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText('/100', W - 122, y + 6);
    if (i === 0) {
      // 朱批 · 首选 —— 跟在职业名后，逼近分数时收拢
      ctx.textAlign = 'left';
      ctx.strokeStyle = C.cinnabar;
      ctx.fillStyle = C.cinnabar;
      ctx.font = `500 22px ${SANS}`;
      const label = '朱批 · 首选';
      const boxW = ctx.measureText(label).width + 20;
      const tx = Math.min(nameX + nameW + 18, scoreLeft - 16 - boxW);
      ctx.strokeRect(tx, y - 26, boxW, 36);
      ctx.fillText(label, tx + 10, y);
    }
  });

  // ---------- 底部 ----------
  ctx.textAlign = 'center';
  const date = new Date(results.finishedAt);
  const dateLabel = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  ctx.fillStyle = C.dim;
  ctx.font = `500 28px ${SERIF}`;
  ctx.fillText('探索的终点，是继续探索', W / 2, 1338);
  ctx.fillStyle = C.faint;
  ctx.font = `400 21px ${MONO}`;
  ctx.fillText(`CAREER DREAMER · 绘制于 ${dateLabel}`, W / 2, 1376);

  return canvas;
}

/** 等待网页字体就绪后再渲染，避免 canvas 回退到默认字体 */
export async function renderShareCardAsync(results: Results, profile: Profile): Promise<HTMLCanvasElement> {
  try { await document.fonts.ready; } catch { /* 字体 API 不可用时直接渲染 */ }
  return renderShareCard(results, profile);
}

export function downloadCard(canvas: HTMLCanvasElement, filename: string) {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = filename;
  a.click();
}

export async function copyCardToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob || !navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
