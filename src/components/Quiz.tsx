import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

/** 草稿恢复时按阶段钳制题号，防越界 */
const clampIdx = (p: Phase, idx: number): number => {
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
  exit: { opacity: 0, x: -28 },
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

interface QuizProps {
  /** 测试/调试用：直接从某个阶段开始 */
  initialPhase?: Phase;
  initialIdx?: number;
}

const Quiz = ({ initialPhase = 'profile', initialIdx = 0 }: QuizProps) => {
  const app = useApp();
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [idx, setIdx] = useState(initialIdx);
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

  // 240ms 缓冲期间锁住所有选项，快速双击不会重复推进或重复计分
  const advancingRef = useRef(false);
  const advanceAfter = (fn: () => void, delay = 240) => {
    advancingRef.current = true;
    window.setTimeout(() => {
      try { fn(); } finally { advancingRef.current = false; }
    }, delay);
  };

  // ---------- 渲染各阶段 ----------
  const renderBody = () => {
    if (pendingDraft) {
      const draftPhase = PHASES.includes(pendingDraft.phase as Phase) ? pendingDraft.phase as Phase : 'profile';
      const savedAt = new Date(pendingDraft.savedAt);
      const savedLabel = `${savedAt.getMonth() + 1} 月 ${savedAt.getDate()} 日 ${String(savedAt.getHours()).padStart(2, '0')}:${String(savedAt.getMinutes()).padStart(2, '0')}`;
      return (
        <motion.div key="resume" className="part-intro" {...slide}>
          <span className="numeral">✦</span>
          <h2>检测到一张未完成的星图</h2>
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
          <h2>{meta.title}</h2>
          <p>{meta.desc}</p>
          <button className="btn btn--brass" onClick={() => { setPhase(next); setIdx(0); }}>
            继续航行
          </button>
        </motion.div>
      );
    }

    if (phase === 'profile') {
      const q = PROFILE_QUESTIONS[idx];
      const current = app.profile[q.id];
      return (
        <motion.div key={`p${idx}`} {...slide}>
          <p className="qcount">航前登记 · {idx + 1} / {PROFILE_QUESTIONS.length}</p>
          <p className="qtext">{q.text}</p>
          <div className="opts">
            {q.options.map((opt) => (
              <button
                key={opt}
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
          <p className="qcount">兴趣星域 · {idx + 1} / {RIASEC_ITEMS.length}</p>
          <p className="qtext">{item.text}</p>
          <div className="scale">
            {RIASEC_SCALE.map((label, v) => (
              <button
                key={label}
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
      return (
        <motion.div key="values" {...slide}>
          <p className="qcount">价值罗盘 · 依次选出最重要的三种（{app.values.length} / 3）</p>
          <p className="qtext">一份理想的工作，最应该给你什么？</p>
          <div className="vgrid">
            {(Object.keys(VALUE_META) as ValueId[]).map((v) => {
              const rank = app.values.indexOf(v);
              return (
                <button key={v} className={`card vcard${rank >= 0 ? ' opt--on' : ''}`} onClick={() => app.toggleValue(v)}>
                  {rank >= 0 && <span className="rank">{['Ⅰ', 'Ⅱ', 'Ⅲ'][rank]}</span>}
                  <h4>{VALUE_META[v].name}</h4>
                  <p>{VALUE_META[v].desc}</p>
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
          <p className="qcount">能力刻度 · 1 为还很生疏，5 为相当拿手</p>
          <p className="qtext">此刻的你，各项能力打几分？</p>
          <div className="opts">
            {(Object.keys(ABILITY_META) as AbilityId[]).map((id) => (
              <div className="card ability-row" key={id}>
                <div className="info">
                  <h4>{ABILITY_META[id].name}</h4>
                  <p>{ABILITY_META[id].desc}</p>
                </div>
                <div className="dots">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      aria-label={`${ABILITY_META[id].name} ${v} 分`}
                      className={`dot${app.abilities[id] >= v ? ' dot--on' : ''}`}
                      onClick={() => app.setAbility(id, v)}
                    />
                  ))}
                </div>
              </div>
            ))}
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
          <p className="qcount">避雷罗盘 · {idx + 1} / {DEALBREAKER_KEYS.length}</p>
          <p className="qtext">{meta.statement}</p>
          <div className="opts">
            {DEALBREAKER_SCALE.map((label, v) => (
              <button
                key={label}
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
        <p className="qcount">星轨追问 · {idx + 1} / {branchKeys.length}</p>
        <p className="qtext">{q.text}</p>
        <div className="opts">
          {q.options.map((opt, oi) => (
            <button key={opt.label} className={`opt${currentPick === oi ? ' opt--on' : ''}`} onClick={() => {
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
    <div className="quiz">
      <div className="quiz__progress">
        <div className="meta">
          <b>{partLabel}</b>
          <span>{pct}%</span>
        </div>
        <div className="track"><i style={{ width: `${pct}%` }} /></div>
      </div>

      <AnimatePresence mode="wait">{renderBody()}</AnimatePresence>

      {!pendingDraft && (phase === 'profile' || phase === 'riasec' || phase === 'dealbreaker' || phase === 'branch') && (
        <div className="quiz__nav">
          <button className="btn btn--ghost btn--small" onClick={goBack}>← 返回</button>
          <span />
        </div>
      )}
    </div>
  );
};

export default Quiz;
