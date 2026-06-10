// 各大模型直达入口。统一交互：先复制 Prompt，再新标签页打开目标模型。
// 不依赖任何 deep link 协议 —— 各家 App 的 URL scheme 不稳定且随版本变化，
// 「复制 + 跳转 + 粘贴」是目前唯一全平台可靠的桥接方式。

export interface ModelLink {
  id: string;
  name: string;
  url: string;
  region: 'cn' | 'global';
}

export const MODEL_LINKS: ModelLink[] = [
  { id: 'doubao',   name: '豆包',      url: 'https://www.doubao.com/chat/',    region: 'cn' },
  { id: 'kimi',     name: 'Kimi',      url: 'https://www.kimi.com/',           region: 'cn' },
  { id: 'deepseek', name: 'DeepSeek',  url: 'https://chat.deepseek.com/',      region: 'cn' },
  { id: 'yuanbao',  name: '腾讯元宝',  url: 'https://yuanbao.tencent.com/',    region: 'cn' },
  { id: 'tongyi',   name: '通义',      url: 'https://www.tongyi.com/',         region: 'cn' },
  { id: 'claude',   name: 'Claude',    url: 'https://claude.ai/new',           region: 'global' },
  { id: 'chatgpt',  name: 'ChatGPT',   url: 'https://chatgpt.com/',            region: 'global' },
  { id: 'gemini',   name: 'Gemini',    url: 'https://gemini.google.com/',      region: 'global' },
];
