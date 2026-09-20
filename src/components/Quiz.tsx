import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useApp } from '../store';
import {
  BRANCH_COUNT, BRANCH_QUESTIONS, PROFILE_QUESTIONS, RIASEC_ITEMS, RIASEC_SCALE,
} from '../data/questions';
import { DEALBREAKER_SCALE } from '../data/dealbreakers';
import {
  ABILITY_META, DEALBREAKER_KEYS, DEALBREAKER_META, VALUE_META,
  type AbilityId, type RiasecKey, type ValueId,
} from '../data/types';
import { computeRiasec } from '../engine/scoring';
import { clearDraft, loadDraft, saveDraft, type QuizDraft } from '../engine/draft';

export type Phase =
  | 'profile' | 'riasecIntro' | 'riasec'
  | 'valuesIntro' | 'values' | 'abilitiesIntro' | 'abilities'
  | 'dealbreakerIntro' | 'dealbreaker' | 'branchIntro' | 'branch';

const PHASES: Phase[] = [
  'profile', 'riasecIntro', 'riasec',
  'valuesIntro', 'values', 'abilitiesIntro', 'abilities',
  'dealbreakerIntro', 'dealbreaker', 'branchIntro', 'branch',
];

const phaseLabel = (p: Phase): string => {
  if (p === 'profile') return '〇 · 航前登记';
  if (p === 'riasecIntro' || p === 'riasec') return 'Ⅰ · 兴趣星域';
  if (p === 'valuesIntro' || p === 'values') return 'Ⅱ · 价值罗盘';
  if (p === 'abilitiesIntro' || p === 'abilities') return 'Ⅲ · 能力刻度';
  if (p === 'dealbreakerIntro' || p === 'dealbreaker') return 'Ⅳ · 避雷罗盘';
  return 'Ⅴ · 星轨追问';
};

/** 草稿恢复时按阶段钳制题号，防越界；损坏数据（NaN/Infinity）直接归零 */
const clampIdx = (p: Phase, idx: number): number => {
  if (!Number.isFinite(idx)) return 0;
  const max =
    p === 'profile' ? PROFILE_QUESTIONS.length - 1
    : p === 'riasec' ? RIASEC_ITEMS.length - 1
    : p === 'dealbreaker' ? DEALBREAKER_KEYS.length - 1
    : p === 'branch' ? BRANCH_COUNT - 1
    : 0;
  return Math.max(0, Math.min(idx, max));
};

const slide = {
  initial: { opacity: 0, x: 36 },
  animate: { opacity: 1, x: 0 },
  // 退出动画期间旧题卡仍可被点到 —— 推进锁已在回调后释放，这里直接禁用指针事件
  exit: { opacity: 0, x: -28, pointerEvents: 'none' as const },
  transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
};

const PART_INTROS: Record<string, { numeral: string; title: string; desc: string }> = {
  riasecIntro:      { numeral: 'Ⅰ', title: '兴趣星域', desc: '二十四条活动陈述，从「讨厌」到「非常喜爱」五个刻度。别想"应不应该"，只回答你做这件事时心里的真实温度。' },
  valuesIntro:      { numeral: 'Ⅱ', title: '价值罗盘', desc: '十二种工作回报，按重要程度依次选出最重要的三种 —— 顺序即权重。' },
  abilitiesIntro:   { numeral: 'Ⅲ', title: '能力刻度', desc: '九项通用能力，诚实地给当下的自己打分。这不是面试，没人看你的答卷。' },
  dealbreakerIntro: { numeral: 'Ⅳ', title: '避雷罗盘', desc: '比起喜欢什么，「不能忍受什么」往往更能划清航线。十种职业日常的真实侧面，标出你的雷区 —— 它们不加分，只负责预警与扣分。' },
  branchIntro:      { numeral: 'Ⅴ', title: '星轨追问', desc: '基于你最亮的三颗星，再问三个更锋利的问题，把坐标钉得更准。' },
};

const TOTAL_UNITS = PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 1 + 1
  + DEALBREAKER_KEYS.length + BRANCH_COUNT;

const Quiz = () => {
  // 只订阅测评真正用到的字段 —— toast/theme/explored 等无关变化不再重渲染整页
  const app = useApp(useShallow((s) => ({
    profile: s.profile,
    riasecRatings: s.riasecRatings,
    values: s.values,
    abilities: s.abilities,
    branchPicks: s.branchPicks,
    dealbreakers: s.dealbreakers,
    setStage: s.setStage,
    setProfile: s.setProfile,
    setRating: s.setRating,
    toggleValue: s.toggleValue,
    setAbility: s.setAbility,
    setDealbreaker: s.setDealbreaker,
    answerBranch: s.answerBranch,
    restoreDraft: s.restoreDraft,
    finishQuiz: s.finishQuiz,
    showToast: s.showToast,
  })));
  const [phase, setPhase] = useState<Phase>('profile');
  const [idx, setIdx] = useState(0);
  // 中途刷新留下的草稿：进场先问"要继续吗"，回答前不自动落盘
  const [pendingDraft, setPendingDraft] = useState<QuizDraft | null>(() => loadDraft());

  // 星轨追问：取兴趣得分最高的前 BRANCH_COUNT 个维度各出一题
  const branchKeys = useMemo<RiasecKey[]>(() => {
    if (phase !== 'branchIntro' && phase !== 'branch') return [];
    const scores = computeRiasec(app.riasecRatings.map((r) => Math.max(0, r)), RIASEC_ITEMS);
    return (Object.keys(scores) as RiasecKey[]).sort((a, b) => scores[b] - scores[a]).slice(0, BRANCH_COUNT);
  }, [phase, app.riasecRatings]);

  const done = (() => {
    switch (phase) {
      case 'profile': return idx;
      case 'riasecIntro': return PROFILE_QUESTIONS.length;
      case 'riasec': return PROFILE_QUESTIONS.length + idx;
      case 'valuesIntro': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length;
      case 'values': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length;
      case 'abilitiesIntro':
      case 'abilities': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 1;
      case 'dealbreakerIntro': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 2;
      case 'dealbreaker': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 2 + idx;
      case 'branchIntro': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 2 + DEALBREAKER_KEYS.length;
      case 'branch': return PROFILE_QUESTIONS.length + RIASEC_ITEMS.length + 2 + DEALBREAKER_KEYS.length + idx;
    }
  })();
  const pct = Math.round((done / TOTAL_UNITS) * 100);

  const partLabel = phaseLabel(phase);

  // 草稿自动保存：每答一题落一次盘；进度为零或仍在询问"是否继续"时不写
  useEffect(() => {
    if (pendingDraft || done === 0) return;
    saveDraft({
      phase, idx,
      profile: app.profile,
      riasecRatings: app.riasecRatings,
      values: app.values,
      abilities: app.abilities,
      branchPicks: app.branchPicks,
      dealbreakers: app.dealbreakers,
    });
  }, [pendingDraft, done, phase, idx, app.profile, app.riasecRatings, app.values, app.abilities, app.branchPicks, app.dealbreakers]);

  const goBack = () => {
    // 「返回」是撤销意图：取消 240ms 内未结算的自动推进（含末题的 finishQuiz）
    cancelAdvance();
    switch (phase) {
      case 'profile':
        if (idx > 0) setIdx(idx - 1); else app.setStage('home');
        break;
      case 'riasecIntro': setPhase('profile'); setIdx(PROFILE_QUESTIONS.length - 1); break;
      case 'riasec':
        if (idx > 0) setIdx(idx - 1); else setPhase('riasecIntro');
        break;
      case 'valuesIntro': setPhase('riasec'); setIdx(RIASEC_ITEMS.length - 1); break;
      case 'values': setPhase('valuesIntro'); break;
      case 'abilitiesIntro': setPhase('values'); break;
      case 'abilities': setPhase('abilitiesIntro'); break;
      case 'dealbreakerIntro': setPhase('abilities'); break;
      case 'dealbreaker':
        if (idx > 0) setIdx(idx - 1); else setPhase('dealbreakerIntro');
        break;
      case 'branchIntro': setPhase('dealbreaker'); setIdx(DEALBREAKER_KEYS.length - 1); break;
      case 'branch':
        if (idx > 0) setIdx(idx - 1); else setPhase('branchIntro');
        break;
    }
  };

  // 240ms 缓冲期间锁住所有选项，快速双击不会重复推进或重复计分。
  // timer id 存进 ref：返回（goBack）与组件卸载（如末题后点顶栏回首页）
  // 都要取消未结算的推进，否则旧闭包会把用户拽回前方、甚至在卸载后结算。
  const advancingRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const cancelAdvance = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    advancingRef.current = false;
  };
  const advanceAfter = (fn: () => void, delay = 240) => {
    advancingRef.current = true;
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      try { fn(); } finally { advancingRef.current = false; }
    }, delay);
  };
  useEffect(() => cancelAdvance, []);

  // 自动推进后旧选项按钮随卡片卸载，焦点会丢回 <body>。
  // 每个新题干的 h2（tabIndex=-1）挂载时接管焦点 —— 键盘/读屏用户无需重新 Tab 找题。
  // 稳定的 callback ref：只在挂载/卸载时触发，答题引发的重渲染不会抢焦点。
  const focusQuestion = useCallback((el: HTMLHeadingElement | null) => {
    el?.focus({ preventScroll: true });
  }, []);

  // ---------- 渲染各阶段 ----------
  const renderBody = () => {
    if (pendingDraft) {
      const draftPhase = PHASES.includes(pendingDraft.phase as Phase) ? pendingDraft.phase as Phase : 'profile';
      const savedAt = new Date(pendingDraft.savedAt);
      const savedLabel = Number.isNaN(savedAt.getTime())
        ? '时间未知'
        : `${savedAt.getMonth() + 1} 月 ${savedAt.getDate()} 日 ${String(savedAt.getHours()).padStart(2, '0')}:${String(savedAt.getMinutes()).padStart(2, '0')}`;
      return (
        <motion.div key="resume" className="part-intro" {...slide}>
          <span className="numeral">✦</span>
          <h2 ref={focusQuestion} tabIndex={-1}>检测到一张未完成的星图</h2>
          <p>上次绘制到「{phaseLabel(draftPhase)}」，保存于 {savedLabel}。要从那里继续吗？</p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn--brass"
              onClick={() => {
                app.restoreDraft(pendingDraft);
                setPhase(draftPhase);
                setIdx(clampIdx(draftPhase, pendingDraft.idx));
                setPendingDraft(null);
              }}>
              继续绘制
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => { clearDraft(); setPendingDraft(null); }}>
              重新开始
            </button>
          </div>
        </motion.div>
      );
    }

    if (phase in PART_INTROS) {
      const meta = PART_INTROS[phase];
      const next: Phase =
        phase === 'riasecIntro' ? 'riasec'
        : phase === 'valuesIntro' ? 'values'
        : phase === 'abilitiesIntro' ? 'abilities'
        : phase === 'dealbreakerIntro' ? 'dealbreaker'
        : 'branch';
      return (
        <motion.div key={phase} className="part-intro" {...slide}>
          <span className="numeral">{meta.numeral}</span>
          <h2 ref={focusQuestion} tabIndex={-1}>{meta.title}</h2>
          <p>{meta.desc}</p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn--ghost" onClick={goBack}>← 返回</button>
            <button className="btn btn--brass" onClick={() => { setPhase(next); setIdx(0); }}>
              继续航行
            </button>
          </div>
        </motion.div>
      );
    }

    if (phase === 'profile') {
      const q = PROFILE_QUESTIONS[idx];
      const current = app.profile[q.id];
      return (
        <motion.div key={`p${idx}`} {...slide}>
          <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
            <span className="qcount">航前登记 · {idx + 1} / {PROFILE_QUESTIONS.length}</span>
            {q.text}
          </h2>
          <div className="opts" role="radiogroup" aria-labelledby="quiz-q">
            {q.options.map((opt) => (
              <button
                key={opt}
                role="radio"
                aria-checked={current === opt}
                className={`opt${current === opt ? ' opt--on' : ''}`}
                onClick={() => {
                  if (advancingRef.current) return;
                  app.setProfile({ [q.id]: opt });
                  advanceAfter(() => {
                    if (idx < PROFILE_QUESTIONS.length - 1) setIdx(idx + 1);
                    else setPhase('riasecIntro');
                  });
                }}>
                {opt}
              </button>
            ))}
          </div>
        </motion.div>
      );
    }

    if (phase === 'riasec') {
      const item = RIASEC_ITEMS[idx];
      const current = app.riasecRatings[idx];
      return (
        <motion.div key={`r${idx}`} {...slide}>
          <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
            <span className="qcount">兴趣星域 · {idx + 1} / {RIASEC_ITEMS.length}</span>
            {item.text}
          </h2>
          <div className="scale" role="radiogroup" aria-labelledby="quiz-q">
            {RIASEC_SCALE.map((label, v) => (
              <button
                key={label}
                role="radio"
                aria-checked={current === v}
                className={`opt${current === v ? ' opt--on' : ''}`}
                onClick={() => {
                  if (advancingRef.current) return;
                  app.setRating(idx, v);
                  advanceAfter(() => {
                    if (idx < RIASEC_ITEMS.length - 1) setIdx(idx + 1);
                    else setPhase('valuesIntro');
                  });
                }}>
                {label}
              </button>
            ))}
          </div>
        </motion.div>
      );
    }

    if (phase === 'values') {
      const valuesFull = app.values.length >= 3;
      return (
        <motion.div key="values" {...slide}>
          <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
            <span className="qcount">价值罗盘 · 依次选出最重要的三种（{app.values.length} / 3）</span>
            一份理想的工作，最应该给你什么？
          </h2>
          <div className="vgrid" role="group" aria-labelledby="quiz-q">
            {(Object.keys(VALUE_META) as ValueId[]).map((v) => {
              const rank = app.values.indexOf(v);
              // 选满后未选项不再静默吞点击 —— 降透明度 + aria-disabled，点击弹出解释
              const blocked = rank < 0 && valuesFull;
              return (
                <button
                  key={v}
                  className={`card vcard${rank >= 0 ? ' opt--on' : ''}`}
                  aria-pressed={rank >= 0}
                  aria-disabled={blocked || undefined}
                  onClick={() => {
                    if (blocked) { app.showToast('已选满 3 项 — 先取消一项再换'); return; }
                    app.toggleValue(v);
                  }}>
                  {rank >= 0 && <span className="rank" aria-hidden="true">{['Ⅰ', 'Ⅱ', 'Ⅲ'][rank]}</span>}
                  <span className="vname">
                    {VALUE_META[v].name}
                    {rank >= 0 && <span className="sr-only">，已选为第 {rank + 1} 位</span>}
                  </span>
                  <span className="vdesc">{VALUE_META[v].desc}</span>
                </button>
              );
            })}
          </div>
          <div className="quiz__nav">
            <button className="btn btn--ghost btn--small" onClick={goBack}>← 返回</button>
            <button className="btn btn--brass btn--small" disabled={app.values.length < 3}
              onClick={() => setPhase('abilitiesIntro')}>
              下一步 →
            </button>
          </div>
        </motion.div>
      );
    }

    if (phase === 'abilities') {
      return (
        <motion.div key="abilities" {...slide}>
          <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
            <span className="qcount">能力刻度 · 1 为还很生疏，5 为相当拿手</span>
            此刻的你，各项能力打几分？
          </h2>
          <div className="opts" role="group" aria-labelledby="quiz-q">
            {(Object.keys(ABILITY_META) as AbilityId[]).map((id) => {
              const cur = app.abilities[id] ?? 3;
              return (
                <div className="card ability-row" key={id}>
                  <div className="info">
                    <h4>{ABILITY_META[id].name}</h4>
                    <p>{ABILITY_META[id].desc}</p>
                  </div>
                  {/* 每行一个 radiogroup：方向键改值，整行只占一次 Tab 停留 */}
                  <div className="dots" role="radiogroup" aria-label={ABILITY_META[id].name}>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <button
                        key={v}
                        role="radio"
                        aria-checked={cur === v}
                        aria-label={`${v} 分`}
                        tabIndex={cur === v ? 0 : -1}
                        className={`dot${cur >= v ? ' dot--on' : ''}`}
                        onClick={() => app.setAbility(id, v)}
                        onKeyDown={(e) => {
                          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1
                            : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
                          if (!d) return;
                          e.preventDefault();
                          const next = Math.min(5, Math.max(1, v + d));
                          app.setAbility(id, next);
                          const target = e.currentTarget.parentElement?.children[next - 1];
                          if (target instanceof HTMLElement) target.focus();
                        }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="quiz__nav">
            <button className="btn btn--ghost btn--small" onClick={goBack}>← 返回</button>
            <button className="btn btn--brass btn--small" onClick={() => setPhase('dealbreakerIntro')}>
              下一步 →
            </button>
          </div>
        </motion.div>
      );
    }

    if (phase === 'dealbreaker') {
      const key = DEALBREAKER_KEYS[idx];
      const meta = DEALBREAKER_META[key];
      const current = app.dealbreakers[key];
      return (
        <motion.div key={`d${idx}`} {...slide}>
          <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
            <span className="qcount">避雷罗盘 · {idx + 1} / {DEALBREAKER_KEYS.length}</span>
            {meta.statement}
          </h2>
          <div className="opts" role="radiogroup" aria-labelledby="quiz-q">
            {DEALBREAKER_SCALE.map((label, v) => (
              <button
                key={label}
                role="radio"
                aria-checked={current === v}
                className={`opt${current === v ? ' opt--on' : ''}${v === 2 ? ' opt--cinnabar' : ''}`}
                onClick={() => {
                  if (advancingRef.current) return;
                  app.setDealbreaker(key, v);
                  advanceAfter(() => {
                    if (idx < DEALBREAKER_KEYS.length - 1) setIdx(idx + 1);
                    else setPhase('branchIntro');
                  });
                }}>
                {label}
              </button>
            ))}
          </div>
        </motion.div>
      );
    }

    // branch
    const key = branchKeys[idx];
    const q = BRANCH_QUESTIONS[key];
    const currentPick = app.branchPicks[key];
    return (
      <motion.div key={`b${idx}`} {...slide}>
        <h2 className="qtext" id="quiz-q" ref={focusQuestion} tabIndex={-1}>
          <span className="qcount">星轨追问 · {idx + 1} / {branchKeys.length}</span>
          {q.text}
        </h2>
        <div className="opts" role="radiogroup" aria-labelledby="quiz-q">
          {q.options.map((opt, oi) => (
            <button key={opt.label} role="radio" aria-checked={currentPick === oi} className={`opt${currentPick === oi ? ' opt--on' : ''}`} onClick={() => {
              if (advancingRef.current) return;
              app.answerBranch(key, oi);
              advanceAfter(() => {
                if (idx < branchKeys.length - 1) setIdx(idx + 1);
                else app.finishQuiz();
              });
            }}>
              {opt.label}
            </button>
          ))}
        </div>
        {idx === branchKeys.length - 1 && (
          <p style={{ marginTop: 28, fontSize: '0.8rem', color: 'var(--text-faint)', textAlign: 'center' }}>
            选择后即刻生成你的职业星图 ✦
          </p>
        )}
      </motion.div>
    );
  };

  return (
    <main className="quiz" id="main">
      <h1 className="sr-only">职启星职业测评</h1>
      <div className="quiz__progress">
        <div className="meta">
          <b>{partLabel}</b>
          <span>{pct}%</span>
        </div>
        <div
          className="track"
          role="progressbar"
          aria-label="测评进度"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${partLabel}，${pct}%`}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>

      <AnimatePresence mode="wait">{renderBody()}</AnimatePresence>

      {!pendingDraft && (phase === 'profile' || phase === 'riasec' || phase === 'dealbreaker' || phase === 'branch') && (
        <div className="quiz__nav">
          <button className="btn btn--ghost btn--small" onClick={goBack}>← 返回</button>
          <span />
        </div>
      )}
    </main>
  );
};

export default Quiz;
