import { RIASEC_KEYS, RIASEC_META, type RiasecKey } from '../data/types';

// 六维兴趣雷达 —— 星座风格：发丝线网格、黄铜数据多边形、星芒顶点
const CX = 160, CY = 164, R = 108;

const point = (i: number, ratio: number): [number, number] => {
  const ang = -Math.PI / 2 + (i * Math.PI) / 3;
  return [CX + Math.cos(ang) * R * ratio, CY + Math.sin(ang) * R * ratio];
};

const polygon = (ratios: number[]) =>
  ratios.map((r, i) => point(i, r).join(',')).join(' ');

/** 四角星芒 */
const Sparkle = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <path
    d={`M ${x} ${y - r} Q ${x + r * 0.22} ${y - r * 0.22} ${x + r} ${y} Q ${x + r * 0.22} ${y + r * 0.22} ${x} ${y + r} Q ${x - r * 0.22} ${y + r * 0.22} ${x - r} ${y} Q ${x - r * 0.22} ${y - r * 0.22} ${x} ${y - r} Z`}
    fill="var(--brass-bright)"
  />
);

const RadarChart = ({ scores }: { scores: Record<RiasecKey, number> }) => {
  // 兜底非有限/越界值 —— 持久化层虽已校验，渲染层不再盲信外部数据
  const ratioOf = (k: RiasecKey) => {
    const s = scores[k];
    return Math.max(0.06, Math.min(1, (Number.isFinite(s) ? s : 0) / 100));
  };
  const ratios = RIASEC_KEYS.map(ratioOf);

  return (
    <svg viewBox="0 0 320 330" role="img"
      aria-label={`兴趣六维雷达图：${RIASEC_KEYS.map((k) => `${RIASEC_META[k].name} ${scores[k]} 分`).join('，')}`}>
      {/* 网格环 */}
      {[1, 2 / 3, 1 / 3].map((g) => (
        <polygon key={g} points={polygon(RIASEC_KEYS.map(() => g))}
          fill="none" stroke="var(--line-strong)" strokeWidth="0.7"
          strokeDasharray={g === 1 ? undefined : '2 5'} />
      ))}
      {/* 轴线 */}
      {RIASEC_KEYS.map((_, i) => {
        const [x, y] = point(i, 1);
        return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--line)" strokeWidth="0.7" />;
      })}
      {/* 数据多边形 */}
      <polygon points={polygon(ratios)}
        fill="color-mix(in srgb, var(--brass) 22%, transparent)"
        stroke="var(--brass-bright)" strokeWidth="1.6" strokeLinejoin="round" />
      {/* 顶点星芒 */}
      {ratios.map((r, i) => {
        const [x, y] = point(i, r);
        return <Sparkle key={i} x={x} y={y} r={4.5 + r * 3.5} />;
      })}
      {/* 轴标签 */}
      {RIASEC_KEYS.map((k, i) => {
        const [x, y] = point(i, 1.22);
        return (
          <g key={k} textAnchor="middle">
            <text x={x} y={y - 4} fontSize="13" fontFamily="var(--font-serif)" fill="var(--text)">
              {RIASEC_META[k].name}
            </text>
            <text x={x} y={y + 12} fontSize="9" fontFamily="var(--font-mono)" letterSpacing="1.5" fill="var(--text-faint)">
              {k} · {Math.round(ratioOf(k) * 100)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export default RadarChart;
