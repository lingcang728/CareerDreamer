import type { ClusterId } from './types';

export interface ClusterMeta {
  id: ClusterId;
  numeral: string; // 罗马数字章节号 —— 星图编目语言
  name: string;
  en: string;
  blurb: string;
}

export const CLUSTERS: ClusterMeta[] = [
  { id: 'tech',      numeral: 'Ⅰ', name: '工程与技术', en: 'Engineering & Technology',
    blurb: '把想法造成能运行的系统 —— 代码、芯片、机器与网络。' },
  { id: 'science',   numeral: 'Ⅱ', name: '科学与研究', en: 'Science & Research',
    blurb: '向未知提问，用实验和数据回答 —— 从实验室到产业前沿。' },
  { id: 'creative',  numeral: 'Ⅲ', name: '创意与设计', en: 'Design & Creation',
    blurb: '让功能拥有形态，让体验值得记住 —— 产品、视觉与虚拟世界。' },
  { id: 'media',     numeral: 'Ⅳ', name: '人文与传播', en: 'Media & Humanities',
    blurb: '用文字、影像和叙事连接人群 —— 内容、新闻与跨文化表达。' },
  { id: 'business',  numeral: 'Ⅴ', name: '商业与管理', en: 'Business & Management',
    blurb: '组织资源、判断方向、把事推成 —— 从产品到组织到创业。' },
  { id: 'finance',   numeral: 'Ⅵ', name: '金融与数据', en: 'Finance & Data',
    blurb: '在数字与风险之间寻找确定性 —— 资本、量化与分析。' },
  { id: 'education', numeral: 'Ⅶ', name: '教育与社会服务', en: 'Education & Social Impact',
    blurb: '以人的成长为业 —— 教学、引导与公共价值。' },
  { id: 'health',    numeral: 'Ⅷ', name: '医疗与健康', en: 'Health & Medicine',
    blurb: '守护身体与心灵 —— 临床、心理与公共卫生。' },
];

export const CLUSTER_MAP: Record<ClusterId, ClusterMeta> = Object.fromEntries(
  CLUSTERS.map((c) => [c.id, c]),
) as Record<ClusterId, ClusterMeta>;
