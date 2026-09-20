import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../store';
import { copyCardToClipboard, downloadCard, renderShareCardAsync } from '../engine/shareCard';
import { useDialog } from './useDialog';

interface Props {
  open: boolean;
  onClose: () => void;
}

const ShareCard = ({ open, onClose }: Props) => {
  const results = useApp((s) => s.results);
  const profile = useApp((s) => s.profile);
  const showToast = useApp((s) => s.showToast);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useDialog(open, onClose);

  useEffect(() => {
    if (!open || !results) return;
    let alive = true;
    let objectUrl: string | null = null;
    setUrl(null);
    setFailed(false);
    renderShareCardAsync(results, profile)
      .then((canvas) => {
        if (!alive) return;
        canvasRef.current = canvas;
        // 预览用 blob URL 而非 ~3MB 的 dataURL base64；老内核 toBlob 失败时退回 dataURL
        canvas.toBlob((blob) => {
          if (!alive) return;
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            setUrl(objectUrl);
          } else {
            setUrl(canvas.toDataURL('image/png'));
          }
        }, 'image/png');
      })
      // 旧浏览器/资源耗尽会同步抛错 —— 进错误态而不是无限停在"绘制中"
      .catch(() => { if (alive) setFailed(true); });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, results, profile]);

  const handleDownload = () => {
    if (!canvasRef.current || !results) return;
    downloadCard(canvasRef.current, `职启星星卡-${results.hollandCode}.png`);
    showToast('星卡已保存 — 发给朋友一起绘制星图 ✦');
  };

  const handleCopy = async () => {
    if (!canvasRef.current) return;
    const ok = await copyCardToClipboard(canvasRef.current);
    showToast(ok ? '星卡已复制到剪贴板' : '当前浏览器不支持复制图片，请使用下载');
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <div className="share-wrap">
          <motion.div
            className="share-modal"
            role="dialog"
            aria-modal="true"
            aria-label="分享星卡"
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
            <button className="sheet__close" onClick={onClose} aria-label="关闭">✕</button>
            <p className="overline">STAR CARD · 分享星卡</p>
            <div className="share-modal__preview">
              {url
                ? <img src={url} alt="职启星分享星卡" />
                : <p className="share-modal__loading">
                    {failed ? '当前浏览器无法绘制星卡 — 请升级后重试' : '正在为你绘制星卡 ✦'}
                  </p>}
            </div>
            <div className="share-modal__actions">
              <button className="btn btn--brass btn--small" onClick={handleDownload} disabled={!url}>
                ↓ 下载图片
              </button>
              <button className="btn btn--ghost btn--small" onClick={handleCopy} disabled={!url}>
                ⧉ 复制图片
              </button>
            </div>
            <p className="share-modal__hint">手机长按图片也可直接保存或转发</p>
          </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ShareCard;
