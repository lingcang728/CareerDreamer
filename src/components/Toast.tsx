import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../store';

const Toast = () => {
  const toast = useApp((s) => s.toast);
  return (
    // 常驻 live region：复制/导入/选满等操作确认对读屏可见（挂载即播报）
    <div role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 18, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 10, x: '-50%' }}
            transition={{ duration: 0.3 }}>
            {/* 装饰符号不进朗读流（原 ::before 会被部分 SR 读出） */}
            <span className="toast__mark" aria-hidden="true">✦ </span>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Toast;
