import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * 弹层基础可访问性：Esc 关闭、锁定 body 滚动、打开时焦点迁入弹层（优先关闭钮）、
 * Tab 焦点圈禁在弹层内、关闭后焦点归还触发元素。
 * 配合容器上的 role="dialog" aria-modal="true" 使用。
 */
export function useDialog(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // 打开即把焦点送进弹层 —— 否则焦点留在触发钮上，读屏不知道弹层出现了
    const dlg = document.querySelector<HTMLElement>('[role="dialog"]');
    (dlg?.querySelector<HTMLElement>('.sheet__close') ?? dlg)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      // 简易 focus trap：aria-modal 下 Tab 不许逃逸进背景
      if (e.key !== 'Tab' || !dlg) return;
      const items = [...dlg.querySelectorAll<HTMLElement>(FOCUSABLE)]
        .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement;
      if (!dlg.contains(active) || (e.shiftKey ? active === first : active === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus();
    };
  }, [open]);
}
