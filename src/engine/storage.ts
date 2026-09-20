// ============================================================================
//  本地存储写入 —— 统一失败上报。
//  私密模式 / 配额满时 localStorage.setItem 会抛错；以前所有写点各自静默，
//  进度悄悄丢失。现在失败会派发 STORAGE_FAIL_EVENT，由 store 统一提示一次。
// ============================================================================

export const STORAGE_FAIL_EVENT = 'careerdreamer.storage-fail';

/** 读失败（存储 API 被拒）返回 null —— 模块初始化路径不能因读取抛错而整体崩掉 */
export function safeGetItem(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    try { window.dispatchEvent(new Event(STORAGE_FAIL_EVENT)); } catch { /* 非浏览器环境忽略 */ }
    return false;
  }
}
