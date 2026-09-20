import type { Career, DealbreakerId, FieldId } from './types';

// ============================================================================
//  避雷罗盘 · 职业雷点标注 (v1.2)
//
//  标注策略：以 42 个细分领域为基底（保证一致性、便于人工审校），
//  个别明显偏离领域基线的职业用 CAREER_RISK_OVERRIDES 按维度覆盖。
//
//  强度刻度：1 = 偏有此特征，2 = 特征明显，3 = 极强（行业共识级）。
//  缺省 = 不显著，不参与扣分与预警。intensity = 1 的命中扣分并标注"程度较轻"，≥ 2 全文预警。
//
//  ⚠ 此表是人工判断，欢迎抽查校正 —— 它影响扣分与预警，不影响正向加分。
// ============================================================================

export type RiskProfile = Partial<Record<DealbreakerId, 1 | 2 | 3>>;

/** 答题量表：0 = 可以接受，1 = 有点介意，2 = 绝对雷区 */
export const DEALBREAKER_SCALE = [
  '可以接受 · 不算什么',
  '有点介意 · 能忍但不爽',
  '绝对雷区 · 无法忍受',
];

export const FIELD_RISKS: Record<FieldId, RiskProfile> = {
  // ─── Ⅰ 工程与技术 ───
  'software':           { overtime: 2, repetition: 1 },
  'ai-data':            { academic: 2, overtime: 2, feedback: 1 },
  'hardware-chip':      { academic: 2, feedback: 2, overtime: 2, rigid: 1 },
  'network-security':   { overtime: 2, repetition: 1 },
  'mech-auto':          { feedback: 1, rigid: 1, overtime: 1, academic: 1 },
  // ─── Ⅱ 科学与研究 ───
  'math-compute':       { academic: 3, feedback: 2 },
  'life-science':       { academic: 3, feedback: 3, repetition: 2 },
  'matter-energy':      { academic: 3, feedback: 3, repetition: 1 },
  'earth-env':          { academic: 2, feedback: 2 },
  'academia':           { academic: 3, feedback: 3, critique: 1, kpi: 1 },
  // ─── Ⅲ 创意与设计 ───
  'product-ux':         { critique: 2, social: 1, overtime: 1 },
  'visual-brand':       { critique: 3, volatility: 1, overtime: 1 },
  'game-interactive':   { overtime: 2, critique: 2, kpi: 1 },
  'space-fashion':      { critique: 2, volatility: 1, overtime: 1 },
  'film-animation':     { overtime: 3, critique: 2, volatility: 2 },
  // ─── Ⅳ 人文与传播 ───
  'content-newmedia':   { volatility: 2, critique: 2, kpi: 2, social: 1 },
  'journalism-publish': { overtime: 1, critique: 1, kpi: 1, rigid: 1 },
  'adv-pr':             { social: 2, overtime: 2, critique: 3, kpi: 2 },
  'culture-language':   { repetition: 1, feedback: 1, academic: 1 },
  'writing-drama':      { volatility: 3, critique: 3, feedback: 2 },
  // ─── Ⅴ 商业与管理 ───
  'product-operation':  { kpi: 2, social: 1, overtime: 2, repetition: 1 },
  'strategy-consulting': { overtime: 3, social: 2, critique: 1, academic: 1 },
  'marketing-sales':    { kpi: 3, social: 3, volatility: 2 },
  'org-talent':         { social: 2, repetition: 1, rigid: 1, emotional: 1 },
  'venture':            { volatility: 3, kpi: 2, social: 2, overtime: 2 },
  'supply-project':     { rigid: 1, repetition: 2, social: 1, overtime: 1 },
  'legal':              { academic: 2, repetition: 2, overtime: 2, rigid: 2 },
  // ─── Ⅵ 金融与数据 ───
  'investment':         { kpi: 3, volatility: 2, overtime: 2, social: 2 },
  'quant-fintech':      { academic: 2, kpi: 2, overtime: 1 },
  'accounting-tax':     { repetition: 3, rigid: 2, overtime: 2 },
  'banking-risk':       { rigid: 2, repetition: 2, kpi: 1, social: 1 },
  'biz-analysis':       { repetition: 1, kpi: 1 },
  // ─── Ⅶ 教育与社会服务 ───
  'teaching':           { social: 2, repetition: 1, rigid: 2, emotional: 1 },
  'career-growth':      { social: 2, volatility: 1, emotional: 1 },
  'edu-product':        { kpi: 1, social: 1, critique: 1 },
  'social-impact':      { social: 2, emotional: 2, feedback: 2, volatility: 1 },
  'public-sector':      { rigid: 3, repetition: 2, feedback: 1 },
  // ─── Ⅷ 医疗与健康 ───
  'clinical':           { academic: 3, overtime: 3, emotional: 2, rigid: 2 },
  'mental-health':      { emotional: 3, academic: 2, feedback: 2, social: 2 },
  'public-health':      { rigid: 2, feedback: 2, academic: 1, repetition: 1 },
  'rehab-allied':       { emotional: 2, repetition: 2, social: 2, feedback: 1 },
  'pharma-industry':    { academic: 2, feedback: 2, rigid: 1, kpi: 1 },
};

/** 明显偏离领域基线的职业 —— 按维度覆盖（spread 合并，未列维度沿用领域基线） */
export const CAREER_RISK_OVERRIDES: Record<string, RiskProfile> = {
  // 自由职业 / 超级个体：收入波动顶格
  'content-creator':      { volatility: 3 },
  'livestream-host':      { volatility: 3, kpi: 3, overtime: 2, social: 2 },
  'entrepreneur':         { overtime: 3 },
  'indie-hacker':         { social: 1, feedback: 2 },
  'chief-of-staff':       { volatility: 1, overtime: 3 },
  // 法律：诉讼强加班强社交；法检是体制 + 考试长跑
  'lawyer-litigation':    { overtime: 3, social: 2 },
  'judicial-officer':     { rigid: 3, academic: 3 },
  // 人力：猎头本质是销售
  'recruiter-headhunter': { kpi: 3, volatility: 2, social: 3 },
  // 医疗：护理与影像学历门槛低于医生线
  'nurse':                { academic: 1, repetition: 2 },
  'imaging-tech':         { academic: 2, overtime: 2 },
  'veterinarian':         { academic: 2 },
  // 教育：幼教/特教情绪劳动更重；辅导员体制感更强
  'kindergarten-teacher': { emotional: 2 },
  'special-ed-teacher':   { emotional: 3 },
  'university-counselor': { rigid: 3, emotional: 2 },
  // 学术圈的非科研岗：不必博士长跑
  'patent-agent':         { academic: 2, feedback: 1, repetition: 2 },
  'science-communicator': { academic: 2, volatility: 2, critique: 2 },
};

/** 取某职业的最终雷点画像：领域基线 + 职业覆盖 */
export const careerRisks = (career: Career): RiskProfile => ({
  ...FIELD_RISKS[career.field],
  ...CAREER_RISK_OVERRIDES[career.id],
});
