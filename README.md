# 🌌 职启星 · Career Dreamer

> **“探索的终点是继续探索。”**

一款为大学生量身定制的开放式生涯探索工具，通过星图视觉与 RIASEC 模型，帮你绘制专属的职业星图。

[![React](https://img.shields.io/badge/React-19-3178C6?logo=react&logoColor=fff)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=fff)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r182-black?logo=three.js&logoColor=fff)](https://threejs.org/)

---

## ✨ 核心特色

- 🌌 **开场星图动画** — 相机飞入星团，波纹扩散，「职启星」从星尘中聚合（基于 Three.js 粒子系统 + Bloom 后期特效）。
- 🧭 **六维兴趣测评** — 融合 Holland RIASEC 模型（与美国劳工部 O*NET 同源）的 24 题五级量表 + 价值罗盘（12 选 3）+ 能力刻度（9 项）+ 三道星轨追问，深度挖掘职业潜能。
- 🎯 **可解释匹配引擎** — 覆盖 8 大方向、42 个细分领域、205 个职业。采用中心化余弦算法拉开区分度，从兴趣、价值观、能力三个维度拆解匹配度并给出可信赖的解释。
- 🖼️ **极美分享星卡** — 支持一键生成 1080×1440 艺术星图风格 PNG（包含星座代号 + 雷达图 + 推荐职业 + 朱砂印章），支持快速下载与剪贴板复制。
- 🔑 **Prompt 探索工坊** — 为每个职业定制“五把钥匙”（学习路线 / 七天体验 / 行业访谈 / 差距分析 / 劝退审判），自动注入用户画像，一键复制即可与 Claude、ChatGPT 等 AI 深度对话。
- 🎨 **星图黄铜双主题** — **深色模式**呈现 18 世纪天文星图之夜的神秘，**浅色模式**还原摊在书房桌上的羊皮纸质感。
- 🔒 **隐私安全保障** — 无需注册、无后端交互，所有测评数据均安全存储于浏览器本地（localStorage），尊重并保护你的隐私。运行时唯一的第三方请求是 Google Fonts 字体 CDN；除此之外零网络调用，数据不出浏览器。

## 🚀 本地运行

> **环境要求**：Node.js `^20.19 || >=22.12`（Vite 7 的硬性要求；仓库附 `.nvmrc`，可 `nvm use` 对齐）。

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev      # 访问 http://localhost:5173
```

> **💡 Windows 用户提示**：可以直接双击根目录下的 `启动.bat` 一键运行。

## 📦 构建与部署

```bash
# 项目打包
npm run build    # 产物将生成在 dist/ 目录下
```

本项目为纯静态应用，且 `vite.config.ts` 已配置相对路径（`base: './'`），打包后生成的 `dist/` 目录可无缝部署至任何静态托管平台（如 Vercel、Cloudflare Pages、GitHub Pages）或通过 Nginx 进行自主托管。

> **🔤 字体说明**：界面字体（Noto Serif SC / Noto Sans SC / JetBrains Mono）来自 Google Fonts CDN，是纯静态部署下唯一的外部请求，且已声明本地字栈兜底。如需内网或完全离线部署，可改用 `@fontsource` 自托管并移除 `index.html` 中的字体外链。

## 🛠️ 技术栈

React 19 · TypeScript · Vite 7 · React Three Fiber · postprocessing · Zustand · Framer Motion

## 📂 项目结构

```text
src/
├── intro/            # 开场动画（粒子、冲击波、相机时间线）
├── data/             # 题库、方向与细分领域、模型直达链接
│   └── careers/      # 职业库：八大方向分文件，205 个职业
├── engine/           # 匹配打分引擎 + Prompt 模板生成器 + 分享星卡渲染器
├── components/       # 首页 / 测评 / 结果 / 职业档案 + Prompt 工坊 / 分享星卡
├── store.ts          # 全局状态（Zustand + localStorage 持久化）
└── index.css         # 星图黄铜设计系统（亮/暗双主题令牌）
```
