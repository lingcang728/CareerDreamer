import type { ClusterId, RiasecKey } from './types';

// ============================================================================
//  测评题库 (v1.1)
//  Part 0 航前登记（画像槽位） · Part Ⅰ 兴趣星域（RIASEC 24 题 × 五级量表）
//  Part Ⅱ 价值罗盘（12 选 3） · Part Ⅲ 能力刻度（9 项） · Part Ⅳ 星轨追问（3 题）
// ============================================================================

// ---------- Part 0 航前登记 ----------
export interface ProfileQuestion {
  id: 'study' | 'major' | 'region';
  text: string;
  options: string[];
}

export const PROFILE_QUESTIONS: ProfileQuestion[] = [
  {
    id: 'study',
    text: '你现在处在哪个阶段？',
    options: ['大一 / 大二', '大三 / 大四', '硕士在读', '已毕业，探索转向中'],
  },
  {
    id: 'major',
    text: '你的学科背景更接近？',
    options: ['理工科', '商科 / 经管', '人文社科', '医学 / 生命科学', '艺术 / 设计', '还没确定'],
  },
  {
    id: 'region',
    text: '未来更倾向在哪里发展？',
    options: ['国内为主', '海外为主', '都保持开放'],
  },
];

// ---------- Part Ⅰ 兴趣星域：24 条活动陈述（每维 4 条），0–4 计分 ----------
export interface RiasecItem { key: RiasecKey; text: string; }

export const RIASEC_ITEMS: RiasecItem[] = [
  // R 实践 —— 造物 / 操作 / 原型 / 户外排障
  { key: 'R', text: '亲手组装或修好一台设备（电脑、自行车、电路板……）' },
  { key: 'R', text: '操作无人机、3D 打印机或机床这类需要技巧的工具' },
  { key: 'R', text: '把一个想法做成看得见摸得着的实物原型' },
  { key: 'R', text: '在野外或现场环境干活：勘测、架设设备、搭建装置' },
  // I 研究 —— 原理 / 实验 / 文献 / 排查溯源
  { key: 'I', text: '花一下午搞清楚一个现象背后的原理' },
  { key: 'I', text: '设计一个实验或分析一组数据来验证猜想' },
  { key: 'I', text: '读一篇硬核长文/论文并写下自己的推演' },
  { key: 'I', text: '追查一个反复出现的故障或反常数据，直到挖出根本原因' },
  // A 艺术 —— 创作 / 视觉 / 表达 / 即兴
  { key: 'A', text: '创作属于自己的作品（文字、画面、音乐、视频……）' },
  { key: 'A', text: '为一个活动或产品设计它的视觉与气质' },
  { key: 'A', text: '用一种别人没试过的方式表达一个老问题' },
  { key: 'A', text: '即兴发挥：不打草稿地演奏、表演或讲一段现编的故事' },
  // S 社会 —— 教导 / 倾听 / 组织 / 调解
  { key: 'S', text: '把一个难懂的知识讲到朋友恍然大悟' },
  { key: 'S', text: '倾听并陪伴一个正处在低谷的人' },
  { key: 'S', text: '组织志愿活动或为某个群体争取资源' },
  { key: 'S', text: '调解两个朋友之间的矛盾，让双方都觉得被理解' },
  // E 企业 —— 带队 / 说服 / 商机 / 博弈
  { key: 'E', text: '带一个小团队把活动从零办到落地' },
  { key: 'E', text: '说服别人接受你的方案或为你的想法买单' },
  { key: 'E', text: '发现一个商机并盘算怎么把它做成生意' },
  { key: 'E', text: '在谈判或辩论中据理力争，把局势扳向自己这边' },
  // C 常规 —— 归档 / 计划 / 核对 / 长期维护
  { key: 'C', text: '把一堆混乱的资料整理成清晰的表格与档案' },
  { key: 'C', text: '制定一份详细的计划表并严格执行' },
  { key: 'C', text: '核对数据细节，揪出别人没发现的错误' },
  { key: 'C', text: '长期维护一套记录（账本、收藏目录、笔记库），并为它的井然有序而满足' },
];

/**
 * 五级量表（v1.1）：程度词 + 风味注解，0–4 计分，2 = 中立。
 * 明确的程度词解决"不讨厌但也谈不上喜欢"难以定位的问题。
 */
export const RIASEC_SCALE = [
  '讨厌 · 避之不及',
  '不喜欢 · 提不起劲',
  '中立 · 可做可不做',
  '喜欢 · 跃跃欲试',
  '非常喜爱 · 完全上头',
];

// ---------- Part Ⅳ 星轨追问：按最高的三个维度各出一题 ----------
export interface BranchOption {
  label: string;
  /** 对各方向的加权（最终会被归一化为少量加分） */
  boosts: Partial<Record<ClusterId, number>>;
}
export interface BranchQuestion { key: RiasecKey; text: string; options: BranchOption[]; }

export const BRANCH_QUESTIONS: Record<RiasecKey, BranchQuestion> = {
  R: {
    key: 'R',
    text: '同样是动手，哪种场景最让你来电？',
    options: [
      { label: '组装调试机器，让它听话地动起来', boosts: { tech: 1 } },
      { label: '在实验台上合成、测试、表征材料', boosts: { science: 1 } },
      { label: '打磨一件有手感、有美感的实物', boosts: { creative: 1 } },
      { label: '用双手帮人恢复健康与功能', boosts: { health: 1 } },
    ],
  },
  I: {
    key: 'I',
    text: '哪类钻研最容易让你忘记时间？',
    options: [
      { label: '写代码训练模型，看指标一点点上涨', boosts: { tech: 1 } },
      { label: '探究生命、物质或宇宙的运行规律', boosts: { science: 1 } },
      { label: '从市场和行为数据里找出别人没看见的规律', boosts: { finance: 1, business: 0.5 } },
      { label: '研究人心：动机、情绪与关系', boosts: { health: 1, education: 0.5 } },
    ],
  },
  A: {
    key: 'A',
    text: '如果只能保留一种创作方式，你选？',
    options: [
      { label: '设计产品与界面，让体验本身成为作品', boosts: { creative: 1 } },
      { label: '写作与叙事，用文字击中人', boosts: { media: 1 } },
      { label: '影像、动画或游戏世界的营造', boosts: { creative: 1, media: 0.5 } },
      { label: '策划创意活动，把脑洞变成现场', boosts: { business: 0.7, media: 0.7 } },
    ],
  },
  S: {
    key: 'S',
    text: '帮助别人时，哪种方式最让你有成就感？',
    options: [
      { label: '教与引导，看着一个人开窍', boosts: { education: 1 } },
      { label: '倾听与疗愈，接住情绪的重量', boosts: { health: 1 } },
      { label: '组织社群，让一群人彼此连接', boosts: { business: 0.7, education: 0.7 } },
      { label: '直接的照护与救治', boosts: { health: 1 } },
    ],
  },
  E: {
    key: 'E',
    text: '你更想以哪种方式影响世界？',
    options: [
      { label: '带队打仗，把一个产品或公司做起来', boosts: { business: 1 } },
      { label: '在商业谈判与市场博弈中赢下来', boosts: { business: 0.7, finance: 0.7 } },
      { label: '公开表达，让观点被更多人听见', boosts: { media: 1 } },
      { label: '配置资本，用钱投票决定什么值得存在', boosts: { finance: 1 } },
    ],
  },
  C: {
    key: 'C',
    text: '哪种"秩序感"工作做起来最舒服？',
    options: [
      { label: '和数字报表打交道，分毫不差', boosts: { finance: 1 } },
      { label: '管流程与项目，让协作丝滑运转', boosts: { business: 1 } },
      { label: '建立制度与规则，做审计与合规', boosts: { finance: 0.8 } },
      { label: '整理知识与信息，让内容井井有条', boosts: { education: 0.7, media: 0.7 } },
    ],
  },
};

/** 星轨追问取兴趣最高的前几个维度 —— v1.1 从 2 题加到 3 题 */
export const BRANCH_COUNT = 3;
