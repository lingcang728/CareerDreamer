import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../store';
import { CLUSTER_MAP } from '../data/clusters';
import { buildExportBundle, downloadText } from '../engine/exporter';
import {
  DEALBREAKER_KEYS, DEALBREAKER_META, FIELD_MAP, RIASEC_KEYS, RIASEC_META,
  type FieldId, type RiasecKey, type ScoredCareer,
} from '../data/types';
import RadarChart from './RadarChart';
import ShareCard from './ShareCard';

/** 把一个方向内的职业按细分领域分组，组间按该组最高匹配排序 */
const groupByField = (careers: ScoredCareer[]): [FieldId, ScoredCareer[]][] => {
  const groups = new Map<FieldId, ScoredCareer[]>();
  for (const sc of careers) {
    const list = groups.get(sc.career.field) ?? [];
    list.push(sc);
    groups.set(sc.career.field, list);
  }
  return [...groups.entries()].sort((a, b) => (b[1][0]?.match ?? 0) - (a[1][0]?.match ?? 0));
};

const Results = () => {
  const results = useApp((s) => s.results);
  const profile = useApp((s) => s.profile);
  const values = useApp((s) => s.values);
  const abilities = useApp((s) => s.abilities);
  const explored = useApp((s) => s.explored);
  const startQuiz = useApp((s) => s.startQuiz);
  const selectCareer = useApp((s) => s.selectCareer);
  const showToast = useApp((s) => s.showToast);
  const [open, setOpen] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  // 到达结果页时焦点落在代号标题上 —— 读屏用户即刻知道星图已生成
  const focusTitle = useCallback((el: HTMLHeadingElement | null) => {
    el?.focus({ preventScroll: true });
  }, []);

  // 异常兜底：正常路径进不来这里（所有入口都携带 results），但坏数据/旧快照
  // 一旦被清键就可能撞上 —— 给一条出路而不是只剩顶栏的白屏
  if (!results) {
    return (
      <main className="shell results" id="main">
        <div className="part-intro" style={{ paddingTop: 80 }}>
          <span className="numeral">✦</span>
          <h2>这里还没有星图</h2>
          <p>先完成一次测评，这片星空才会亮起。</p>
          <button className="btn btn--brass" onClick={startQuiz}>开始绘制我的星图</button>
        </div>
      </main>
    );
  }
  const openId = open ?? results.clusters[0]?.cluster;

  const codeKeys = results.hollandCode.split('') as RiasecKey[];
  const topCareerId = results.clusters[0]?.careers[0]?.career.id;
  const date = new Date(results.finishedAt);
  const dateLabel = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  const confidence = results.confidence;

  // 避雷罗盘总结：用户标记的雷区 + 首选职业是否踩雷
  const db = results.dealbreakers ?? {};
  const hardDbs = DEALBREAKER_KEYS.filter((k) => db[k] === 2);
  const softDbs = DEALBREAKER_KEYS.filter((k) => db[k] === 1);
  const hasDbs = hardDbs.length > 0 || softDbs.length > 0;
  const topScored = results.clusters[0]?.careers[0];

  const handleExportJson = () => {
    const bundle = buildExportBundle(profile, values, abilities, results);
    downloadText(`职启星数据-${results.hollandCode}-${dateLabel}.json`, JSON.stringify(bundle, null, 2), 'application/json');
    showToast('原始数据已导出 — 在首页可导入恢复这张星图');
  };

  return (
    <main className="shell results" id="main">
      {/* ===== 星座代号 ===== */}
      <motion.section
        className="code-banner"
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
        <span className="overline">YOUR CONSTELLATION · 你的星座代号</span>
        <h1 ref={focusTitle} tabIndex={-1}>{results.hollandCode}</h1>
        <p className="decode">
          {codeKeys.map((k, i) => (
            <span key={k}>
              {i > 0 && ' × '}
              {RIASEC_META[k].name}型<small style={{ color: 'var(--text-faint)' }}>（{k}）</small>
            </span>
          ))}
        </p>
        <div className="meta">
          {profile.study && <span className="chip">{profile.study}</span>}
          {profile.major && <span className="chip">{profile.major}</span>}
          {profile.region && <span className="chip">{profile.region}</span>}
          <span className="chip">绘制于 {dateLabel}</span>
        </div>
      </motion.section>

      {/* ===== 星图：雷达 + 六维明细 ===== */}
      <section className="atlas">
        <motion.div className="radar-wrap card"
          initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}>
          <RadarChart scores={results.riasec} />
        </motion.div>
        <div>
          <p className="overline" style={{ marginBottom: 16 }}>SPECTRUM · 兴趣光谱</p>
          <div className="dim-list">
            {RIASEC_KEYS.map((k) => (
              <div className="dim-row" key={k}>
                <span className="name"><b>{RIASEC_META[k].name}</b> {k}</span>
                <div
                  className="track"
                  role="progressbar"
                  aria-label={`${RIASEC_META[k].name}型得分`}
                  aria-valuenow={results.riasec[k]}
                  aria-valuemin={0}
                  aria-valuemax={100}>
                  <i style={{ width: `${results.riasec[k]}%` }} />
                </div>
                <span className="val">{results.riasec[k]}</span>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 22, fontSize: '0.82rem', color: 'var(--text-faint)', lineHeight: 1.8 }}>
            {codeKeys.map((k) => RIASEC_META[k].desc).join('；')}
            —— 这是你此刻的光谱，它会随着经历而移动，这正是重测的意义。
          </p>
        </div>
      </section>

      {/* ===== 结果置信度 ===== */}
      {confidence && confidence.level !== 'high' && (
        <motion.section
          className="card confidence-card"
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}>
          <p className="overline">CONFIDENCE · 星图清晰度</p>
          <p className="conf-lead">
            {confidence.level === 'low'
              ? '这张星图目前还比较朦胧 —— 分数的个位数差距不必较真，排序仅供参考：'
              : '星图基本成形，但有一处信号建议留意：'}
          </p>
          <ul>
            {confidence.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          {confidence.level === 'low' && (
            <p className="conf-action">
              建议：挑 2–3 个心动职业，用详情页的「七天低成本体验」Prompt 先做低成本验证，
              过一段时间再重测 —— 光谱会随经历变得清晰。
            </p>
          )}
        </motion.section>
      )}

      {/* ===== 避雷罗盘 ===== */}
      {hasDbs && (
        <motion.section
          className="card confidence-card dealbreaker-card"
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.26 }}>
          <p className="overline">DEALBREAKERS · 避雷罗盘</p>
          <div className="db-chips">
            {hardDbs.map((k) => (
              <span key={k} className="db-chip db-chip--hard">⚡ {DEALBREAKER_META[k].name}</span>
            ))}
            {softDbs.map((k) => (
              <span key={k} className="db-chip">{DEALBREAKER_META[k].name}</span>
            ))}
          </div>
          {topScored?.risks?.length ? (
            <p className="conf-action">
              注意：你的首选「{topScored.career.name}」恰好踩中雷区 —— {topScored.risks.join('；')}。
              不必直接划掉它，先用详情页的「七天低成本体验」做一次压力测试，分清这是噪音还是真实信号。
            </p>
          ) : (
            <p className="conf-action">
              你的头部推荐目前避开了你标记的雷区 ✦ 命中雷区的职业已直接扣分，并会在职业详情中预警。
            </p>
          )}
        </motion.section>
      )}

      {/* ===== 八大方向 ===== */}
      <section>
        <div className="clusters-head">
          <p className="overline">EIGHT QUADRANTS · 八大星域</p>
          <h2 style={{ marginTop: 10, fontSize: 'clamp(1.4rem, 3vw, 1.9rem)' }}>方向匹配排行</h2>
        </div>

        {results.clusters.map((cr, ci) => {
          const meta = CLUSTER_MAP[cr.cluster];
          if (!meta) return null; // 校验层之外的纵深防御：未知 cluster id 不炸整页
          const isOpen = openId === cr.cluster;
          return (
            <motion.div className="card cluster-card" key={cr.cluster}
              initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: ci * 0.06 }}>
              <button className="cc-head" onClick={() => setOpen(isOpen ? '__none__' : cr.cluster)}>
                <span className="numeral">{meta.numeral}</span>
                <span className="names">
                  {/* button 内不能嵌 h3 —— 用 span+CSS 模拟标题样式（HTML 校验/SR 友好） */}
                  <span className="cc-name">{meta.name}</span>
                  <span className="cc-en">{meta.en}</span>
                </span>
                <span className="score">{cr.score}<small>/100</small></span>
                <span className={`chev${isOpen ? ' chev--open' : ''}`}>▾</span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    style={{ overflow: 'hidden' }}>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-faint)', margin: '10px 0 0 50px' }}>
                      {meta.blurb}
                    </p>
                    <div className="career-list">
                      {groupByField(cr.careers).map(([fid, list]) => (
                        <div className="field-group" key={fid}>
                          <p className="field-head">
                            <span className="fname">{FIELD_MAP[fid]?.name ?? fid}</span>
                            <span className="fblurb" title={FIELD_MAP[fid]?.blurb ?? ''}>{FIELD_MAP[fid]?.blurb ?? ''}</span>
                          </p>
                          {list.map((sc) => (
                            <button className="career-row" key={sc.career.id} onClick={() => selectCareer(sc.career.id)}>
                              <span className="names">
                                {/* button 内不嵌 h4/p —— span+CSS 模拟（HTML 校验/SR 友好） */}
                                <span className="cname">
                                  {sc.career.name}
                                  {sc.career.id === topCareerId && <span className="pick-badge" style={{ marginLeft: 10 }}>朱批 · 首选</span>}
                                  {(explored[sc.career.id]?.length ?? 0) > 0 && (
                                    <span className="explored-tag" style={{ marginLeft: 10 }}>✓ 已探索 {explored[sc.career.id].length}/5</span>
                                  )}
                                  {(sc.risks?.length ?? 0) > 0 && (
                                    <span className="risk-tag" style={{ marginLeft: 10 }}>⚡ 雷区 {sc.risks!.length}</span>
                                  )}
                                </span>
                                <span className="ctag" title={sc.career.tagline}>{sc.career.tagline}</span>
                              </span>
                              <span className="m">{sc.match}<small> 匹配</small></span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}

        <div className="results__actions">
          <button className="btn btn--brass" onClick={() => setShareOpen(true)}>✦ 生成分享星卡</button>
          <button className="btn btn--ghost" onClick={handleExportJson}>⇩ 导出数据 JSON</button>
          <button className="btn btn--ghost" onClick={startQuiz}>重新绘制星图</button>
        </div>
        <ShareCard open={shareOpen} onClose={() => setShareOpen(false)} />
        <p style={{ textAlign: 'center', marginTop: 26, fontSize: '0.78rem', color: 'var(--text-faint)' }}>
          点击任何职业 → 深入探究 → 带着定制 Prompt 去问大模型 ✦ 探索的终点是继续探索
        </p>
      </section>
    </main>
  );
};

export default Results;
