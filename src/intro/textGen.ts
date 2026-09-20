// 文字 → 粒子坐标：Canvas 栅格化采样（移植自 Lumina）。
// 粗黑体保证笔画有足够的粒子密度；Fisher–Yates 洗牌让字形各区域均匀采样。

/** 兜底散布：拿不到字形采样（2d context 失败 / 设备无任何可用字体）时
    给一小团扁平星云 —— 否则数千粒子全部塌缩在原点成一个亮点 */
const scatterCloud = (positions: Float32Array, radius: number): Float32Array => {
  for (let i = 0; i < positions.length / 3; i++) {
    const r = radius * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    positions[i * 3]     = r * Math.cos(a);
    positions[i * 3 + 1] = r * Math.sin(a) * 0.55;
    positions[i * 3 + 2] = (Math.random() - 0.5) * radius * 0.4;
  }
  return positions;
};

export const generateTextParticles = (
  text: string,
  count: number,
  worldWidth: number,
  width = 640,
  height = 260,
): Float32Array => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return scatterCloud(new Float32Array(count * 3), worldWidth * 0.4);

  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let fontSize = 220;
  const maxW = width * 0.88;
  const maxH = height * 0.8;
  do {
    ctx.font = `900 ${fontSize}px "Microsoft YaHei", "PingFang SC", "Heiti SC", sans-serif`;
    const m = ctx.measureText(text);
    const h = (m.actualBoundingBoxAscent || fontSize * 0.5) + (m.actualBoundingBoxDescent || fontSize * 0.2);
    if (m.width <= maxW && h <= maxH) break;
    fontSize -= 4;
  } while (fontSize > 10);

  ctx.fillStyle = 'white';
  ctx.fillText(text, width / 2, height / 2);

  const data = ctx.getImageData(0, 0, width, height).data;
  const pts: number[] = [];
  const scale = worldWidth / width;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4] > 128) {
        pts.push((x - width / 2) * scale, -(y - height / 2) * scale);
      }
    }
  }

  const positions = new Float32Array(count * 3);
  const n = pts.length / 2;
  if (n === 0) return scatterCloud(positions, worldWidth * 0.4);

  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }

  for (let i = 0; i < count; i++) {
    const p = order[i % n];
    positions[i * 3]     = pts[p * 2]     + (Math.random() - 0.5) * 0.08;
    positions[i * 3 + 1] = pts[p * 2 + 1] + (Math.random() - 0.5) * 0.08;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
  }
  return positions;
};
