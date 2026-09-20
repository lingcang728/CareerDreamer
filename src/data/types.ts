// ============================================================================
//  核心类型 — 职启星数据模型 (v1.1)
//  RIASEC = Holland 兴趣六维（O*NET 职业数据库的官方索引体系）
//  v1.1：新增二级细分领域（field）、价值观扩到 12、能力扩到 9
// ============================================================================

export type RiasecKey = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';

export const RIASEC_KEYS: RiasecKey[] = ['R', 'I', 'A', 'S', 'E', 'C'];

export const RIASEC_META: Record<RiasecKey, { name: string; en: string; desc: string }> = {
  R: { name: '实践', en: 'Realistic',     desc: '动手造物、操作设备、与具体世界打交道' },
  I: { name: '研究', en: 'Investigative', desc: '分析推理、探究原理、解决抽象问题' },
  A: { name: '艺术', en: 'Artistic',      desc: '创造表达、审美设计、不受常规束缚' },
  S: { name: '社会', en: 'Social',        desc: '帮助他人、教导沟通、关注人的成长' },
  E: { name: '企业', en: 'Enterprising',  desc: '影响说服、组织带队、追求目标达成' },
  C: { name: '常规', en: 'Conventional',  desc: '秩序条理、数据细节、把事做扎实' },
};

export type ClusterId =
  | 'tech' | 'science' | 'creative' | 'media'
  | 'business' | 'finance' | 'education' | 'health';

// ---------- 二级细分领域 ----------
export type FieldId =
  // Ⅰ 工程与技术
  | 'software' | 'ai-data' | 'hardware-chip' | 'network-security' | 'mech-auto'
  // Ⅱ 科学与研究
  | 'math-compute' | 'life-science' | 'matter-energy' | 'earth-env' | 'academia'
  // Ⅲ 创意与设计
  | 'product-ux' | 'visual-brand' | 'game-interactive' | 'space-fashion' | 'film-animation'
  // Ⅳ 人文与传播
  | 'content-newmedia' | 'journalism-publish' | 'adv-pr' | 'culture-language' | 'writing-drama'
  // Ⅴ 商业与管理
  | 'product-operation' | 'strategy-consulting' | 'marketing-sales' | 'org-talent' | 'venture' | 'supply-project' | 'legal'
  // Ⅵ 金融与数据
  | 'investment' | 'quant-fintech' | 'accounting-tax' | 'banking-risk' | 'biz-analysis'
  // Ⅶ 教育与社会服务
  | 'teaching' | 'career-growth' | 'edu-product' | 'social-impact' | 'public-sector'
  // Ⅷ 医疗与健康
  | 'clinical' | 'mental-health' | 'public-health' | 'rehab-allied' | 'pharma-industry';

export interface FieldMeta {
  id: FieldId;
  cluster: ClusterId;
  name: string;
  blurb: string; // 一句话点出这片细分星区的气质
}

export const FIELDS: FieldMeta[] = [
  // Ⅰ 工程与技术
  { id: 'software',         cluster: 'tech', name: '软件与互联网',   blurb: '用代码搭建数字世界的地基与高楼' },
  { id: 'ai-data',          cluster: 'tech', name: 'AI 与数据工程',  blurb: '让机器学会理解、生成与决策' },
  { id: 'hardware-chip',    cluster: 'tech', name: '硬件与芯片',     blurb: '从沙子到芯片，从电路到设备' },
  { id: 'network-security', cluster: 'tech', name: '网络与安全',     blurb: '守护数字世界的秩序与边界' },
  { id: 'mech-auto',        cluster: 'tech', name: '机械与智能制造', blurb: '让原子世界听从图纸与算法' },
  // Ⅱ 科学与研究
  { id: 'math-compute',  cluster: 'science', name: '数学与计算科学',   blurb: '用抽象工具刻画并预测真实世界' },
  { id: 'life-science',  cluster: 'science', name: '生命科学与医药',   blurb: '在细胞与分子尺度上对抗疾病' },
  { id: 'matter-energy', cluster: 'science', name: '物质与能源科学',   blurb: '为材料与能源寻找性能极限' },
  { id: 'earth-env',     cluster: 'science', name: '地球环境与可持续', blurb: '研究并守护这颗行星的运行系统' },
  { id: 'academia',      cluster: 'science', name: '学术生态',         blurb: '以提出与回答好问题为业' },
  // Ⅲ 创意与设计
  { id: 'product-ux',       cluster: 'creative', name: '产品与体验设计', blurb: '让数字产品好用、好懂、值得信赖' },
  { id: 'visual-brand',     cluster: 'creative', name: '视觉与品牌',     blurb: '用图形与色彩为世界定调' },
  { id: 'game-interactive', cluster: 'creative', name: '游戏与互动娱乐', blurb: '营造让人流连忘返的虚拟世界' },
  { id: 'space-fashion',    cluster: 'creative', name: '空间与造物设计', blurb: '设计人栖居其中、穿在身上的世界' },
  { id: 'film-animation',   cluster: 'creative', name: '影像与动画',     blurb: '用镜头与帧率讲故事' },
  // Ⅳ 人文与传播
  { id: 'content-newmedia',  cluster: 'media', name: '内容与新媒体', blurb: '在流量浪潮里做有手感的内容' },
  { id: 'journalism-publish',cluster: 'media', name: '新闻与出版',   blurb: '记录时代，把事实带到公众面前' },
  { id: 'adv-pr',            cluster: 'media', name: '广告与公关',   blurb: '替品牌说话，与公众对话' },
  { id: 'culture-language',  cluster: 'media', name: '语言与文化',   blurb: '在语言与文明之间架桥' },
  { id: 'writing-drama',     cluster: 'media', name: '写作与剧作',   blurb: '以文字为生，构建叙事世界' },
  // Ⅴ 商业与管理
  { id: 'product-operation',  cluster: 'business', name: '产品与运营',     blurb: '定义做什么，并让它运转起来' },
  { id: 'strategy-consulting',cluster: 'business', name: '战略与咨询',     blurb: '用结构化思维解别人解不开的局' },
  { id: 'marketing-sales',    cluster: 'business', name: '市场与销售',     blurb: '让对的产品遇见对的人' },
  { id: 'org-talent',         cluster: 'business', name: '组织与人才',     blurb: '让一群人变成一支队伍' },
  { id: 'venture',            cluster: 'business', name: '创业与创新',     blurb: '从零到一，亲手把想法变成事业' },
  { id: 'supply-project',     cluster: 'business', name: '供应链与项目',   blurb: '让复杂协作如钟表般精确咬合' },
  { id: 'legal',              cluster: 'business', name: '法律服务',       blurb: '用规则的语言守护商业与公正' },
  // Ⅵ 金融与数据
  { id: 'investment',     cluster: 'finance', name: '投资与投行',     blurb: '判断什么值得被资本浇灌' },
  { id: 'quant-fintech',  cluster: 'finance', name: '量化与金融科技', blurb: '用模型和代码在市场中找规律' },
  { id: 'accounting-tax', cluster: 'finance', name: '会计审计与税务', blurb: '商业世界的语言与裁判' },
  { id: 'banking-risk',   cluster: 'finance', name: '银行保险与风控', blurb: '在收益与风险之间画线' },
  { id: 'biz-analysis',   cluster: 'finance', name: '商业分析与数据', blurb: '让决策建立在证据而非直觉上' },
  // Ⅶ 教育与社会服务
  { id: 'teaching',      cluster: 'education', name: '教学一线',       blurb: '站在讲台上，点亮一间教室' },
  { id: 'career-growth', cluster: 'education', name: '生涯与素质教育', blurb: '帮人看清自己，走出自己的路' },
  { id: 'edu-product',   cluster: 'education', name: '教育产品与教研', blurb: '把好的教学设计成可复制的产品' },
  { id: 'social-impact', cluster: 'education', name: '社会服务与公益', blurb: '为弱势者与公共价值而工作' },
  { id: 'public-sector', cluster: 'education', name: '公共部门与政策', blurb: '在体制内推动社会运转与改良' },
  // Ⅷ 医疗与健康
  { id: 'clinical',        cluster: 'health', name: '临床医疗',         blurb: '直面病痛，做出诊断与处置' },
  { id: 'mental-health',   cluster: 'health', name: '心理与精神健康',   blurb: '接住情绪的重量，修复内在世界' },
  { id: 'public-health',   cluster: 'health', name: '公共卫生与管理',   blurb: '让整个人群更健康地生活' },
  { id: 'rehab-allied',    cluster: 'health', name: '康复与健康服务',   blurb: '帮身体找回功能与状态' },
  { id: 'pharma-industry', cluster: 'health', name: '医药与健康产业',   blurb: '在产业链上把医学变成产品' },
];

export const FIELD_MAP: Record<FieldId, FieldMeta> = Object.fromEntries(
  FIELDS.map((f) => [f.id, f]),
) as Record<FieldId, FieldMeta>;

export const CLUSTER_FIELDS: Record<ClusterId, FieldMeta[]> = FIELDS.reduce((acc, f) => {
  (acc[f.cluster] ??= []).push(f);
  return acc;
}, {} as Record<ClusterId, FieldMeta[]>);

// ---------- 价值观（v1.1：8 → 12） ----------
export type ValueId =
  | 'achievement' | 'stability' | 'income' | 'autonomy'
  | 'helping' | 'creativity' | 'influence' | 'balance'
  | 'growth' | 'challenge' | 'belonging' | 'recognition';

export const VALUE_META: Record<ValueId, { name: string; desc: string }> = {
  achievement: { name: '成就感',     desc: '解决难题、做成事情的满足' },
  stability:   { name: '稳定保障',   desc: '可预期的收入与生活节奏' },
  income:      { name: '高收入',     desc: '薪酬回报是重要的衡量标准' },
  autonomy:    { name: '自主独立',   desc: '自己决定做什么、怎么做' },
  helping:     { name: '帮助他人',   desc: '工作的意义在于让别人变好' },
  creativity:  { name: '创造表达',   desc: '产出属于自己的作品与想法' },
  influence:   { name: '影响力',     desc: '推动组织或社会层面的改变' },
  balance:     { name: '工作生活平衡', desc: '工作之外的生活同样重要' },
  growth:      { name: '专业精进',   desc: '在一门手艺上持续变强、成为高手' },
  challenge:   { name: '挑战冒险',   desc: '不确定与高风险高回报令你兴奋' },
  belonging:   { name: '团队归属',   desc: '与志同道合的人并肩作战' },
  recognition: { name: '社会认可',   desc: '职业的声望与他人的尊重' },
};

// ---------- 能力（v1.1：6 → 9） ----------
export type AbilityId =
  | 'logic' | 'communication' | 'handson' | 'design' | 'organize' | 'data'
  | 'empathy' | 'writing' | 'learning';

export const ABILITY_META: Record<AbilityId, { name: string; desc: string }> = {
  logic:         { name: '逻辑分析', desc: '拆解问题、推理建模' },
  communication: { name: '沟通表达', desc: '讲清观点、说服协调' },
  handson:       { name: '动手实操', desc: '操作工具、落地执行' },
  design:        { name: '创意设计', desc: '审美判断、创意产出' },
  organize:      { name: '组织协调', desc: '排计划、推进多方协作' },
  data:          { name: '数据敏感', desc: '从数字中发现规律' },
  empathy:       { name: '同理关怀', desc: '觉察他人情绪、给予支持' },
  writing:       { name: '文字功底', desc: '把想法写成清晰动人的文字' },
  learning:      { name: '学习迭代', desc: '快速进入陌生领域并上手' },
};

// ---------- 避雷罗盘（v1.2）：反向维度 —— 只预警与扣分，不加分 ----------
export type DealbreakerId =
  | 'social' | 'volatility' | 'feedback' | 'repetition' | 'academic'
  | 'critique' | 'kpi' | 'overtime' | 'rigid' | 'emotional';

export const DEALBREAKER_KEYS: DealbreakerId[] = [
  'social', 'volatility', 'feedback', 'repetition', 'academic',
  'critique', 'kpi', 'overtime', 'rigid', 'emotional',
];

/** name = 雷区短名（chips/报告用）；statement = 题面；careerNote = 职业侧描述（预警句用） */
export const DEALBREAKER_META: Record<DealbreakerId, { name: string; statement: string; careerNote: string }> = {
  social:     { name: '频繁社交', statement: '每天都要频繁社交、应酬与维护关系',           careerNote: '高频社交与关系维护是日常' },
  volatility: { name: '收入波动', statement: '收入高度波动，好月坏月能差出几倍',           careerNote: '收入波动明显' },
  feedback:   { name: '反馈漫长', statement: '长期投入，却很久看不到清晰的结果反馈',       careerNote: '结果反馈周期很长' },
  repetition: { name: '重复琐碎', statement: '工作的大头是重复、琐碎、流程化的事务',       careerNote: '重复与流程化事务占比高' },
  academic:   { name: '学历长跑', statement: '不读研甚至读博，就几乎没有竞争力',           careerNote: '学历门槛高，普遍要读研深造' },
  critique:   { name: '审美评判', statement: '作品与成果被他人的审美反复评判、要求返工',   careerNote: '成果常被主观审美反复评判' },
  kpi:        { name: '业绩硬压', statement: '背着硬性业绩指标，数字直接决定去留',         careerNote: '业绩指标压力硬' },
  overtime:   { name: '高压作息', statement: '长期高强度加班，或黑白颠倒的作息',           careerNote: '加班强度大、作息不规律' },
  rigid:      { name: '体制束缚', statement: '层级森严、规则繁多，个人自由度很低',         careerNote: '层级与流程束缚强' },
  emotional:  { name: '情绪重担', statement: '持续承接他人的负面情绪与痛苦',               careerNote: '情绪劳动繁重' },
};

export type Outlook = '高速增长' | '稳健需求' | '竞争激烈' | '转型期';

export interface MarketInfo {
  salary: string;   // 起步年薪参考区间
  outlook: Outlook;
  note: string;     // 一句话市场观察
}

export interface Career {
  id: string;
  name: string;
  nameEn: string;
  cluster: ClusterId;
  /** 二级细分领域 */
  field: FieldId;
  /** [R, I, A, S, E, C]，0–1 */
  riasec: [number, number, number, number, number, number];
  values: ValueId[];
  /** 该职业对各能力的要求（1–5），缺省表示不关键 */
  abilities: Partial<Record<AbilityId, number>>;
  tagline: string;
  dayInLife: string;
  cn: MarketInfo;
  us: MarketInfo;
  entryPaths: string[];
  skills: string[];
}

export interface Profile {
  study: string;   // 学段
  major: string;   // 学科背景
  region: string;  // 地区倾向
}

export interface ScoredCareer {
  career: Career;
  match: number; // 0–100
  parts: { interest: number; values: number; ability: number };
  reasons: string[];
  /** v1.2 避雷罗盘：命中的雷区描述（凡扣分的命中都具名；intensity = 1 标注"程度较轻"） */
  risks?: string[];
  /** v1.2 避雷罗盘：已从 match 中扣除的分值 */
  riskPenalty?: number;
}

export interface ClusterResult {
  cluster: ClusterId;
  score: number; // 0–100
  careers: ScoredCareer[];
}

/** 结果置信度 —— 分数看起来很精确，但画像越均衡，排序越不可较真 */
export interface Confidence {
  level: 'high' | 'medium' | 'low';
  notes: string[];
}

export interface Results {
  riasec: Record<RiasecKey, number>; // 0–100
  hollandCode: string;               // 如 "IAE"
  clusters: ClusterResult[];
  finishedAt: string;                // ISO 日期
  /** v1.2 新增；历史存档没有该字段 */
  confidence?: Confidence;
  /** v1.2 避雷罗盘：用户标记的雷区（1 = 有点介意，2 = 无法忍受；未标记不存） */
  dealbreakers?: Partial<Record<DealbreakerId, number>>;
}
