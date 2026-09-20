import { useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../store';
import { PROMPT_KINDS } from '../engine/promptBuilder';
import { parseImportBundle } from '../engine/exporter';
import { loadDraft } from '../engine/draft';

const fadeUp = {
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
};

/** 发丝线星座装饰 —— 黄铜罗盘语言 */
const Constellation = () => (
  <svg className="constellation" viewBox="0 0 480 420" fill="none">
    <g stroke="var(--brass)" strokeWidth="0.6" opacity="0.5">
      <path d="M60 330 L150 250 L260 290 L350 180 L430 120" />
      <path d="M150 250 L200 140 L350 180" />
      <path d="M200 140 L90 90" />
      <circle cx="240" cy="210" r="170" strokeDasharray="2 6" opacity="0.45" />
      <circle cx="240" cy="210" r="120" strokeDasharray="1 8" opacity="0.3" />
    </g>
    {[
      [60, 330, 2.4], [150, 250, 3.4], [260, 290, 2.2], [350, 180, 4],
      [430, 120, 2.6], [200, 140, 3], [90, 90, 2],
    ].map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r} fill="var(--brass-bright)" opacity="0.9" />
    ))}
    <circle cx="350" cy="180" r="9" stroke="var(--cinnabar)" strokeWidth="0.8" fill="none" opacity="0.8" />
    <text x="366" y="170" fill="var(--text-faint)" fontSize="9" fontFamily="var(--font-mono)" letterSpacing="2">
      YOU ARE HERE
    </text>
  </svg>
);

const STEPS = [
  { n: 'Ⅰ', t: '绘制星图', d: '六维兴趣测评（霍兰德 RIASEC）+ 价值罗盘 + 能力刻度，约 9 分钟。' },
  { n: 'Ⅱ', t: '校准罗盘', d: '十道避雷罗盘标出你的绝对禁区，三道星轨追问锁定最亮的星 —— 正反两面把坐标钉准。' },
  { n: 'Ⅲ', t: '锚定坐标', d: '八大方向 × 42 个细分领域 × 205 个职业逐一打分，每个分数都附带"为什么"。' },
  { n: 'Ⅳ', t: '扬帆出航', d: '为心动职业生成定制 Prompt，复制后交给任何大模型继续深潜。' },
];

const formatHistoryDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const Home = () => {
  const startQuiz = useApp((s) => s.startQuiz);
  const setStage = useApp((s) => s.setStage);
  const results = useApp((s) => s.results);
  const importBundle = useApp((s) => s.importBundle);
  const showToast = useApp((s) => s.showToast);
  const history = useApp((s) => s.history);
  const viewHistoryEntry = useApp((s) => s.viewHistoryEntry);
  const deleteHistoryEntry = useApp((s) => s.deleteHistoryEntry);
  const fileRef = useRef<HTMLInputElement>(null);
  // 有未完成草稿时点开始会先弹"继续绘制？"询问 —— 按钮文案如实预告
  const [hasDraft] = useState(() => loadDraft() !== null);

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 允许重复选同一个文件
    if (!file) return;
    try {
      importBundle(parseImportBundle(await file.text()));
      showToast('星图已恢复 ✦ 欢迎回来');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入失败：无法读取文件');
    }
  };

  return (
    <main id="main">
      <div className="shell">
        {/* ===== Hero ===== */}
        <section className="hero">
          <Constellation />
          <motion.div {...fadeUp}>
            <p className="overline">CELESTIAL ATLAS OF CAREERS · 大学生职业星图</p>
            <h1 className="hero__title" style={{ marginTop: 18 }}>
              职<span className="star">✦</span>启<span className="star">✦</span>星
            </h1>
            <p className="hero__en">CAREER DREAMER</p>
            <p className="hero__slogan">探索的终点，是<em>继续探索</em></p>
            <div className="hero__cta-row">
              <button className="btn btn--brass" onClick={startQuiz}>
                {hasDraft ? '继续未完成的星图' : results ? '重新绘制星图' : '开始绘制我的星图'}
              </button>
              {results && (
                <button className="btn btn--ghost" onClick={() => setStage('results')}>
                  查看上次的星图
                </button>
              )}
              <button className="btn btn--ghost" onClick={() => fileRef.current?.click()}>
                ⇪ 导入星图数据
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>
            <div className="hero__annot">
              <span>无需注册</span>
              <span>数据不出浏览器</span>
              <span>约 9 分钟</span>
              <span>永久免费</span>
            </div>
          </motion.div>
        </section>

        {/* ===== 航海日志：历史星图 ===== */}
        {history.length > 0 && (
          <section className="section">
            <motion.div className="section__head" {...fadeUp}>
              <p className="overline">LOGBOOK · 航海日志</p>
              <h2>过往的星图</h2>
              <p className="sub">每次绘制都自动留档（最多 10 份），点开即可回看当时的完整结果，对比你的航向变化。</p>
            </motion.div>
            <div className="history-list">
              {history.map((h, i) => (
                <motion.div
                  className="card history-row"
                  key={h.id}
                  {...fadeUp}
                  transition={{ ...fadeUp.transition, delay: Math.min(i * 0.06, 0.3) }}>
                  <button className="history-row__main" onClick={() => viewHistoryEntry(h.id)}>
                    <span className="history-row__code">{h.hollandCode}</span>
                    <span className="history-row__date">{formatHistoryDate(h.finishedAt)}</span>
                    <span
                      className="history-row__careers"
                      title={h.topCareers.map((c) => `${c.name} ${c.match}`).join(' · ')}>
                      {h.topCareers.map((c) => `${c.name} ${c.match}`).join(' · ')}
                    </span>
                  </button>
                  <button
                    className="history-row__delete"
                    onClick={() => deleteHistoryEntry(h.id)}
                    aria-label="删除这份星图留档"
                    title="删除这份留档">✕</button>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* ===== 航程 ===== */}
        <section className="section">
          <motion.div className="section__head" {...fadeUp}>
            <p className="overline">VOYAGE · 航程</p>
            <h2>四步，从一片星海到一条航线</h2>
          </motion.div>
          <div className="steps">
            {STEPS.map((s, i) => (
              <motion.div className="card step" key={s.n} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }}>
                <span className="numeral">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ===== Prompt 工坊 ===== */}
        <section className="section">
          <motion.div className="section__head" {...fadeUp}>
            <p className="overline">PROMPT FORGE · 工坊</p>
            <h2>我们不给你终点，我们给你火种</h2>
            <p className="sub">
              对每一个心动的职业，职启星会锻造五把钥匙 —— 复制即用的深度 Prompt，
              带着你的完整画像，去敲 Claude、ChatGPT、豆包、Kimi 任何一扇门。
            </p>
          </motion.div>
          <div className="wgrid">
            {PROMPT_KINDS.map((p, i) => (
              <motion.div
                className={`card wcard${p.cinnabar ? ' wcard--cinnabar' : ''}`}
                key={p.kind} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.07 }}>
                <span className="icon">{p.icon}</span>
                <h4>{p.name}</h4>
                <p>{p.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ===== 理念 ===== */}
        <section className="section">
          <motion.div className="section__head" {...fadeUp}>
            <p className="overline">ETHOS · 立场</p>
            <h2>一块诚实的砖</h2>
          </motion.div>
          <div className="ethos">
            <motion.div className="card" {...fadeUp}>
              <h3>抛砖引玉</h3>
              <p>
                职启星不打算在自己的闭环里给你"标准答案"。它做的是把你的画像整理成精确的弹药，
                真正的深度探究发生在你与大模型、与真实世界的对话里。
              </p>
            </motion.div>
            <motion.div className="card" {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.08 }}>
              <h3>可解释，不玄学</h3>
              <p>
                每个匹配分都拆成兴趣同频、价值契合、能力就绪三个维度，并告诉你理由。
                测评框架基于 Holland RIASEC —— 与美国劳工部 O*NET 职业数据库同源的兴趣模型。
              </p>
            </motion.div>
            <motion.div className="card" {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.16 }}>
              <h3>隐私即默认</h3>
              <p>
                没有账号系统，没有服务器存储。你的所有回答与结果只保存在这台设备的浏览器里，
                关掉标签页，世界上没有第二个人知道你测了什么。
              </p>
            </motion.div>
          </div>
        </section>
      </div>

      <footer className="footer">
        <p className="mark">职启星 · CAREER DREAMER</p>
        <p>探索的终点是继续探索 — 数据仅供定向参考，请用 Prompt 工坊向大模型核实最新情报</p>
      </footer>
    </main>
  );
};

export default Home;
