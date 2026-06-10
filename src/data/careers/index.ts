import type { Career } from '../types';
import { TECH_CAREERS } from './tech';
import { SCIENCE_CAREERS } from './science';
import { CREATIVE_CAREERS } from './creative';
import { MEDIA_CAREERS } from './media';
import { BUSINESS_CAREERS } from './business';
import { FINANCE_CAREERS } from './finance';
import { EDUCATION_CAREERS } from './education';
import { HEALTH_CAREERS } from './health';

// ============================================================================
//  职业数据库 v1.1 — 206 个职业，八大方向 × 42 个细分领域。
//  RIASEC 向量参考 O*NET 兴趣画像（顺序 R I A S E C，0–1）。
//  薪资为起步年薪参考区间（中国一线城市 / 美国全国中位附近），仅供探索定向，
//  详细数据请通过 Prompt 工坊交给大模型核实最新情况。
// ============================================================================

export const CAREERS: Career[] = [
  ...TECH_CAREERS,
  ...SCIENCE_CAREERS,
  ...CREATIVE_CAREERS,
  ...MEDIA_CAREERS,
  ...BUSINESS_CAREERS,
  ...FINANCE_CAREERS,
  ...EDUCATION_CAREERS,
  ...HEALTH_CAREERS,
];

export const CAREER_MAP: Record<string, Career> = Object.fromEntries(
  CAREERS.map((c) => [c.id, c]),
);
