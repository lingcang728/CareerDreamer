import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../store';
import { MODEL_LINKS } from '../data/modelLinks';
import { buildPrompt, PROMPT_KINDS, type PromptKind } from '../engine/promptBuilder';
import { buildCareerReport, downloadText } from '../engine/exporter';
import { useDialog } from './useDialog';
import type { ScoredCareer } from '../data/types';

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 旧浏览器 / 非安全上下文降级
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }
};

const CareerDetail = () => {
  const selectedId = useApp((s) => s.selectedCareerId);
  const results = useApp((s) => s.results);
  const profile = useApp((s) => s.profile);
  const values = useApp((s) => s.values);
  const abilities = useApp((s) => s.abilities);
  const selectCareer = useApp((s) => s.selectCareer);
  const markExplored = useApp((s) => s.markExplored);
  const exploredKinds = useApp((s) => (s.selectedCareerId ? s.explored[s.selectedCareerId] : undefined));
  const showToast = useApp((s) => s.showToast);
  const [kind, setKind] = useState<PromptKind>('roadmap');

  const scored: ScoredCareer | null = useMemo(() => {
    if (!selectedId || !results) return null;
    for (const c of results.clusters) {
      const hit = c.careers.find((s) => s.career.id === selectedId);
      if (hit) return hit;
    }
    return null;
  }, [selectedId, results]);

  const prompt = useMemo(() => {
    if (!scored || !results) return '';
    return buildPrompt(kind, scored, profile, results);
  }, [kind, scored, profile, results]);

  const close = () => selectCareer(null);
  useDialog(!!scored, close);

  const handleCopy = async () => {
    const ok = await copyText(prompt);
    if (ok && scored) markExplored(scored.career.id, kind);
    showToast(ok ? 'Prompt 已复制 — 粘贴给任何大模型' : '复制失败，请手动选择文本复制');
  };

  const handleModel = async (name: string, url: string) => {
    const ok = await copyText(prompt);
    if (ok && scored) markExplored(scored.career.id, kind);
    window.open(url, '_blank', 'noopener');
    showToast(ok
      ? `已复制 Prompt，正在打开 ${name} — 粘贴即可起航`
      : `复制失败 — 已打开 ${name}，请回本页长按 Prompt 文本手动复制`);
  };

  const handleReport = () => {
    if (!scored || !results) return;
    const md = buildCareerReport(scored, profile, results, values, abilities);
    downloadText(`职启星探索报告-${scored.career.name}.md`, md, 'text/markdown');
    showToast('探索报告已导出 — 结果与五把钥匙都在里面 ✦');
  };

  return (
    <AnimatePresence>
      {scored && (
        <>
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={close}
          />
          <motion.aside
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={`${scored.career.name} 职业档案`}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>
            <button className="sheet__close" onClick={close} aria-label="关闭">✕</button>

            <p className="overline">CAREER DOSSIER · 职业档案</p>
            <h2>{scored.career.name}</h2>
            <p className="en">{scored.career.nameEn}</p>
            <p className="tagline">「{scored.career.tagline}」</p>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-dim)' }}>{scored.career.dayInLife}</p>

            <div className="match-line">
              <div className="big">
                {scored.match}
                <small>MATCH / 100</small>
              </div>
              <div className="bars">
                {([
                  ['兴趣同频', scored.parts.interest],
                  ['价值契合', scored.parts.values],
                  ['能力就绪', scored.parts.ability],
                ] as const).map(([label, v]) => (
                  <div className="bar-row" key={label}>
                    <span>{label}</span>
                    <div
                      className="track"
                      role="progressbar"
                      aria-label={label}
                      aria-valuenow={v}
                      aria-valuemin={0}
                      aria-valuemax={100}>
                      <i style={{ width: `${v}%` }} />
                    </div>
                    <span className="val">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <h3 className="sec">为什么是这个分数</h3>
            <ul className="reason-list">
              {scored.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>

            {scored.risks && scored.risks.length > 0 && (
              <>
                <h3 className="sec sec--cinnabar">避雷预警 · 你标记过的雷区</h3>
                <ul className="reason-list risk-list">
                  {scored.risks.map((r) => <li key={r}>{r}</li>)}
                </ul>
                {!!scored.riskPenalty && (
                  <p className="risk-note">
                    以上命中已从匹配度扣除 {scored.riskPenalty} 分。想验证它们是噪音还是真实信号，
                    用下方的「七天低成本体验」或「劝退视角审判」。
                  </p>
                )}
              </>
            )}

            <h3 className="sec">两大市场情报</h3>
            <div className="kv">
              <div className="row">
                <span className="k">中国</span>
                <span className="v">
                  {scored.career.cn.salary}
                  <span className={`badge${scored.career.cn.outlook === '高速增长' ? ' badge--hot' : ''}`}>{scored.career.cn.outlook}</span>
                  <br />{scored.career.cn.note}
                </span>
              </div>
              <div className="row">
                <span className="k">美国</span>
                <span className="v">
                  {scored.career.us.salary}
                  <span className={`badge${scored.career.us.outlook === '高速增长' ? ' badge--hot' : ''}`}>{scored.career.us.outlook}</span>
                  <br />{scored.career.us.note}
                </span>
              </div>
            </div>

            <h3 className="sec">常见入行路径</h3>
            <div className="kv">
              {scored.career.entryPaths.map((p, i) => (
                <div className="row" key={p}>
                  <span className="k numeral">{['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][i] ?? ''}</span>
                  <span className="v">{p}</span>
                </div>
              ))}
            </div>

            <h3 className="sec">核心技能星座</h3>
            <div className="skill-tags">
              {scored.career.skills.map((s) => <span key={s}>{s}</span>)}
            </div>

            {/* ===== Prompt 工坊 ===== */}
            <div className="workshop">
              <p className="overline">PROMPT FORGE · 深入探究</p>
              <p className="lead">
                以下 Prompt 已注入你的完整画像与该职业的基础情报。复制后粘贴给任何大模型 ——
                Claude、ChatGPT、豆包、Kimi 都行，这正是设计目标。
              </p>

              <div className="ptabs">
                {PROMPT_KINDS.map((p) => (
                  <button
                    key={p.kind}
                    className={`ptab${kind === p.kind ? ' ptab--on' : ''}${p.cinnabar ? ' ptab--cinnabar' : ''}`}
                    aria-pressed={kind === p.kind}
                    onClick={() => setKind(p.kind)}>
                    {p.icon} {p.name}{exploredKinds?.includes(p.kind) ? ' ✓' : ''}
                  </button>
                ))}
              </div>

              <div className="prompt-box">
                <pre>{prompt}</pre>
                <div className="meta-line">
                  <span>{PROMPT_KINDS.find((p) => p.kind === kind)?.desc}</span>
                  <span>{prompt.length} 字</span>
                </div>
              </div>

              <div className="copy-row">
                <button className="btn btn--brass" onClick={handleCopy}>⧉ 一键复制 Prompt</button>
                <button className="btn btn--ghost" onClick={handleReport}>↓ 导出探索报告</button>
              </div>

              <div className="model-grid">
                {MODEL_LINKS.map((m) => (
                  <button className="model-link" key={m.id} onClick={() => handleModel(m.name, m.url)}>
                    {m.name}
                  </button>
                ))}
              </div>

              <p className="hint">
                <b>手机用户：</b>点击模型按钮会先复制再跳转，进入后长按输入框粘贴即可。
                把职启星「添加到主屏幕」可获得近似 App 的体验。<br />
                <b>开放性提醒：</b>同一个 Prompt 不妨问两三个模型，对比答案的分歧之处 ——
                分歧所在，往往正是值得你亲自验证的地方。
              </p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default CareerDetail;
