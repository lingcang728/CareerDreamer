import {
  ABILITY_META, DEALBREAKER_KEYS, DEALBREAKER_META, FIELD_MAP, RIASEC_KEYS, RIASEC_META, VALUE_META,
  type AbilityId, type Career, type Profile, type Results, type ScoredCareer, type ValueId,
} from '../data/types';

// ============================================================================
//  Prompt 工坊 — 产品的灵魂。
//
//  跨模型兼容设计原则：
//  1. 纯 Markdown，零模型私有语法 —— 豆包、Kimi、Claude、GPT 一视同仁；
//  2. 固定五段结构：角色 → 画像 → 基础情报 → 任务 → 输出骨架 + 质量自检；
//  3. 「输出骨架」给弱模型一个照着填的模板，保住下限；
//     强模型自然会在骨架之上长出血肉，上限不设限；
//  4. 自检清单强制"先复述画像、不确定就标注、禁止空话" —— 三条都是
//     针对小模型常见失败模式（幻觉、套话、忽略个性化）的疫苗。
// ============================================================================

export type PromptKind = 'roadmap' | 'taste' | 'interview' | 'gap' | 'devil';

export interface PromptMeta {
  kind: PromptKind;
  name: string;
  icon: string;
  desc: string;
  /** 朱砂标记 —— 劝退视角的视觉警示 */
  cinnabar?: boolean;
}

export const PROMPT_KINDS: PromptMeta[] = [
  { kind: 'roadmap',   name: '学习路线规划', icon: '🗺',  desc: '以主题为纲的分阶段路线：学什么、为什么、怎么验证学会了' },
  { kind: 'taste',     name: '七天低成本体验', icon: '🧪', desc: '每天 ≤2 小时的真实试错计划，动真格之前先尝一口' },
  { kind: 'interview', name: '行业访谈清单', icon: '🎤',  desc: '找谁聊、怎么约、问什么 —— 拿到教科书里没有的真相' },
  { kind: 'gap',       name: '差距分析报告', icon: '📐',  desc: '以真实岗位要求为镜子，照出现状与目标的距离' },
  { kind: 'devil',     name: '劝退视角审判', icon: '⚖',  desc: '让大模型扮演最严苛的反方 —— 真探索包括证伪', cinnabar: true },
];

const fmtAbilities = (abilities: Record<AbilityId, number>) =>
  (Object.keys(ABILITY_META) as AbilityId[])
    .map((id) => `${ABILITY_META[id].name} ${abilities[id] ?? 3}/5`)
    .join('，');

const fmtValues = (values: ValueId[]) =>
  values.map((v, i) => `${i + 1}. ${VALUE_META[v].name}（${VALUE_META[v].desc}）`).join('；');

/** 避雷罗盘行 —— 没有标记任何雷区时返回 null，不占画像篇幅 */
function dealbreakerLine(results: Results): string | null {
  const db = results.dealbreakers;
  if (!db) return null;
  const hard = DEALBREAKER_KEYS.filter((k) => db[k] === 2).map((k) => DEALBREAKER_META[k].name);
  const soft = DEALBREAKER_KEYS.filter((k) => db[k] === 1).map((k) => DEALBREAKER_META[k].name);
  if (hard.length === 0 && soft.length === 0) return null;
  const parts: string[] = [];
  if (hard.length) parts.push(`无法忍受 —— ${hard.join('、')}`);
  if (soft.length) parts.push(`比较介意 —— ${soft.join('、')}`);
  return `- 我的避雷罗盘（请认真对待，给建议时主动评估这些雷区）：${parts.join('；')}`;
}

function profileBlock(profile: Profile, results: Results, sc: ScoredCareer): string {
  const { riasec, hollandCode } = results;
  const top3 = hollandCode.split('').map((k) => {
    const key = k as keyof typeof riasec;
    return `${RIASEC_META[key].name}(${k}) ${riasec[key]}/100`;
  }).join('，');
  const all = RIASEC_KEYS.map((k) => `${k}${riasec[k]}`).join(' / ');

  const lines = [
    `## 我是谁（请完整读完再回答）`,
    `- 身份：${profile.study} 学生，学科背景：${profile.major}，发展地区倾向：${profile.region}`,
    `- 霍兰德兴趣代码：**${hollandCode}**（前三维：${top3}）`,
    `- 六维全谱：${all}`,
    `- 我最看重的工作价值（按优先级）：${fmtValues(resultsValues(results, sc))}`,
    `- 能力自评：${fmtAbilities(resultsAbilities(results, sc))}`,
  ];
  const db = dealbreakerLine(results);
  if (db) lines.push(db);
  lines.push(`- 测评工具对这个职业给我的匹配度：${sc.match}/100（兴趣 ${sc.parts.interest}、价值观 ${sc.parts.values}、能力 ${sc.parts.ability}）`);
  return lines.join('\n');
}

// 价值观与能力在 Results 里没有冗余存储，从 store 注入；
// 这里通过模块级 setter 保持 promptBuilder 纯函数式调用的简洁签名。
let _values: ValueId[] = [];
let _abilities: Record<AbilityId, number> = {
  logic: 3, communication: 3, handson: 3, design: 3, organize: 3, data: 3,
  empathy: 3, writing: 3, learning: 3,
};
export function injectUserVectors(values: ValueId[], abilities: Record<AbilityId, number>) {
  _values = values; _abilities = abilities;
}
const resultsValues = (_r: Results, _s: ScoredCareer) => _values;
const resultsAbilities = (_r: Results, _s: ScoredCareer) => _abilities;

function careerBlock(career: Career): string {
  return [
    `## 该职业的基础情报（来自「职启星」数据库，供参考，请基于你的知识校正与补充）`,
    `- 职业：${career.name}（${career.nameEn}）—— ${career.tagline}`,
    `- 细分领域：${FIELD_MAP[career.field].name}（${FIELD_MAP[career.field].blurb}）`,
    `- 日常切片：${career.dayInLife}`,
    `- 核心技能：${career.skills.join('、')}`,
    `- 常见入行路径：${career.entryPaths.join('；')}`,
    `- 中国市场：起步年薪约 ${career.cn.salary}，态势「${career.cn.outlook}」—— ${career.cn.note}`,
    `- 美国市场：起步年薪约 ${career.us.salary}，态势「${career.us.outlook}」—— ${career.us.note}`,
  ].join('\n');
}

function checklistBlock(extra: string[] = []): string {
  return [
    `## 质量自检（输出前逐条核对，这部分不用写进回答）`,
    `- 开头先用两三句话复述你对我画像的理解，确认理解无误后再展开正文`,
    `- 每一条建议都必须能看出是为"我"定制的 —— 凡是可以原样套用在任何人身上的句子，删掉重写`,
    `- 涉及薪资、政策、考试时间、录取率等数据，不确定就标注「建议核实」，禁止编造`,
    `- 用中文回答，专业术语可保留英文原文`,
    `- 如果你判断这个职业其实并不适合我，请直说，并给出你的理由 —— 我要的是真话，不是顺从`,
    ...extra.map((e) => `- ${e}`),
  ].join('\n');
}

// ---------- 五种任务模板 ----------

function roadmapPrompt(p: string, c: string, career: Career, profile: Profile): string {
  return `# 角色
你是一位深耕「${career.name}」领域十年以上的资深从业者兼职业生涯导师，既懂行业的真实生态，也懂怎么带零基础的大学生入门。你说话直接、具体，反感正确的废话。

${p}

${c}

## 你的任务
为我设计一份**以主题为纲**的学习路线图。我要的不是网课清单，而是"先搞懂什么、再搞懂什么"的认知地图。请结合我的学段（${profile.study}）和学科背景（${profile.major}）量身定制。

## 输出骨架（严格按此结构，每一节都要有具体内容）
1. **画像复述与判断**：两三句话复述我的情况，并直说这条路对我而言的最大优势与最大障碍各一条。
2. **全景图**：这个职业需要的能力分成哪 3–5 个主题板块？各板块之间的依赖关系是什么（先学谁后学谁）？
3. **第一阶段 · 本学期（打地基）**：每个主题学什么、为什么是它、推荐哪一类入门资源（书/公开课/项目，给类型和判断标准，不必给链接）、用什么**可验证的里程碑**确认自己学会了。
4. **第二阶段 · 未来一年（立柱子）**：同上结构，但聚焦能写进简历的产出（项目/竞赛/实习/作品）。
5. **第三阶段 · 毕业前（封顶）**：怎样把积累转化为求职竞争力，包括我这个背景最可行的 2–3 条入行路线对比。
6. **兴趣分叉口**：这个职业内部有哪些值得我以后深挖的细分方向？各适合什么样的人？
7. **本周就能做的三件事**：具体到行动，每件 ≤2 小时。

${checklistBlock([`路线必须考虑我的地区倾向（${profile.region}），如果中美路径差异大，请分开说明`])}`;
}

function tastePrompt(p: string, c: string, career: Career, _profile: Profile): string {
  return `# 角色
你是一位职业体验设计师，擅长把任何职业的"日常真实"压缩成普通大学生一周内就能低成本体验的微型实验。你深知：人不是想清楚才行动，是行动了才想清楚。

${p}

${c}

## 你的任务
为我设计一份「七天 · ${career.name} 体验计划」。每天投入不超过 2 小时、花费接近零，但每天都必须触碰这个职业的某个**真实侧面**（而不是看介绍视频）。

## 输出骨架（严格按此结构）
1. **画像复述**：两三句话确认你理解了我是谁。
2. **体验设计思路**：你挑选了这个职业的哪几个真实侧面让我尝？为什么是它们？
3. **Day 1 – Day 7 每日卡片**，每天包含：
   - 今日任务（具体、可执行、零/低成本）
   - 今天要判断的问题（例如"我能忍受这种重复吗？"）
   - 完成后给自己打分的标准（1–5 分及含义）
4. **第七天 · 决策框架**：把 7 天的打分汇总成一个"继续深入 / 再观望 / 划掉这条路"的判断方法，给出明确的分数线。
5. **如果中途就想放弃**：哪几天的放弃信号是噪音（正常的枯燥），哪几天的是真实信号（本质不合）？

${checklistBlock(['任务必须是大学生用免费工具和公开资源就能完成的，不要假设我有内部资源或人脉'])}`;
}

function interviewPrompt(p: string, c: string, career: Career, _profile: Profile): string {
  return `# 角色
你是一位资深的职业访谈教练，帮过上千名学生约到并聊好他们的第一次行业访谈（informational interview）。你懂中国的社交语境，也懂怎么让前辈愿意说真话。

${p}

${c}

## 你的任务
帮我准备一次针对「${career.name}」从业者的行业访谈：找谁、怎么约、问什么、聊完怎么消化。

## 输出骨架（严格按此结构）
1. **画像复述**：两三句话确认你理解了我是谁。
2. **找谁聊**：3 类最值得约的访谈对象（例如：入行 2–3 年的、入行 10 年的、转行离开的），每类能给我什么独特视角？分别去哪里找（具体平台与搜索方式）？
3. **怎么约**：一封可以直接复制使用的约访私信模板（≤150 字，真诚不油腻），以及被拒绝或已读不回时的应对。
4. **访谈问题清单（15 个，按节奏分组）**：
   - 暖场（2–3 个）
   - 日常真相（4–5 个：钱、加班、最烦的部分、和想象的差距）
   - 路径复盘（4–5 个：当年怎么入行、哪些努力是浪费、现在会怎么走）
   - 劝退信号（2–3 个：什么样的人干不长？）
5. **追问技巧**：3 个让对方从官方答案进入真心话的追问句式。
6. **访谈后复盘模板**：聊完 24 小时内填写的结构化笔记格式。

${checklistBlock(['问题必须是开放式的，避免用"是不是""好不好"这种一句话就能打发的问法'])}`;
}

function gapPrompt(p: string, c: string, career: Career, profile: Profile): string {
  return `# 角色
你是一位严谨的猎头顾问兼简历教练，看过上万份简历和岗位说明书（JD）。你的职业习惯是：永远以目标岗位的真实要求为基准倒推，而不是从候选人现有的东西出发自我安慰。

${p}

${c}

## 你的任务
以「${career.name}」的**校招/初级岗位真实要求**为基准，对我做一次毫不留情但有建设性的差距分析。

## 输出骨架（严格按此结构）
1. **画像复述**：两三句话确认你理解了我是谁。
2. **基准画像**：根据你对市场的了解，一个能拿到这个岗位 offer 的应届生通常长什么样？（学历背景 / 技能栈 / 项目或实习 / 证书 / 软素质，分条列出；中国（${profile.region.includes('海外') ? '及海外' : ''}）市场为主）
3. **差距对照表**：用表格列出【岗位要求 | 我的现状（根据画像推断，可标注"信息不足请补充"）| 差距等级（无/小/中/大）】。
4. **优先级排序**：把所有"中"与"大"差距按【补齐性价比 = 重要程度 ÷ 所需时间】排序，说明排序理由。
5. **补齐行动卡**：对前 3 项差距，各给一张行动卡：具体动作 → 预计耗时 → 完成的判定标准 → 能写进简历的一句话成果描述。
6. **我的不对称优势**：我的画像里有没有多数竞争者没有的东西？怎么放大它？

${checklistBlock(['差距等级必须敢于给出"大"，不要为了照顾情绪而集体打"中"'])}`;
}

function devilPrompt(p: string, c: string, career: Career, _profile: Profile): string {
  return `# 角色
你现在是「劝退法庭」的首席反方辩手。你的当事人（我）正在考虑投身「${career.name}」，而你的职责是**竭尽全力论证我不该选它**。你见过太多人因为信息差和幸存者偏差冲进一个不适合的行业，所以你只讲冷酷的真话。注意：你不是为了打击而打击 —— 你是在替我做压力测试。

${p}

${c}

## 你的任务
对「我选择${career.name}」这件事发起最严苛的反方论证。

## 输出骨架（严格按此结构）
1. **画像复述**：两三句话确认你理解了我是谁（这是你定向打击的弹药）。
2. **五条最有力的劝退真相**：这个职业最劝退的 5 个事实（行业周期、隐性成本、幸存者偏差、被宣传掩盖的日常……），每条都要具体，禁止"压力大""竞争激烈"这种万金油。
3. **什么样的人会死在半路**：哪几类特质的人通常坚持不下来？直接说。
4. **对照我的画像**：基于我的兴趣谱、价值观和能力自评，指出我画像中与这个职业**冲突最大的 2–3 个风险信号**，并预测它们会在哪个阶段爆发。
5. **反方最强一击**：如果只允许你说一句话让我放弃，你说什么？
6. **辩论结束，摘下假面**：现在退出反方角色，公允地说 —— 刚才的论证里哪几条对"我这个具体的人"威胁最大？如果我听完仍然想走这条路，应该用什么行动来反驳你（给 2–3 个能证伪上述风险的检验动作）？

${checklistBlock(['第 2–5 节必须保持反方立场，不许中途和稀泥；只有第 6 节允许平衡视角'])}`;
}

export function buildPrompt(
  kind: PromptKind,
  sc: ScoredCareer,
  profile: Profile,
  results: Results,
): string {
  const p = profileBlock(profile, results, sc);
  const c = careerBlock(sc.career);
  switch (kind) {
    case 'roadmap':   return roadmapPrompt(p, c, sc.career, profile);
    case 'taste':     return tastePrompt(p, c, sc.career, profile);
    case 'interview': return interviewPrompt(p, c, sc.career, profile);
    case 'gap':       return gapPrompt(p, c, sc.career, profile);
    case 'devil':     return devilPrompt(p, c, sc.career, profile);
  }
}
