import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../store';

const Toast = () => {
  const toast = useApp((s) => s.toast);
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          className="toast"
          initial={{ opacity: 0, y: 18, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: 10, x: '-50%' }}
          transition={{ duration: 0.3 }}>
          {toast}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Toast;
