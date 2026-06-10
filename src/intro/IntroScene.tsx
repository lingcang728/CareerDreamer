import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { motion, AnimatePresence } from 'framer-motion';
import * as THREE from 'three';
import IntroParticles from './IntroParticles';
import { FLY_DUR, SNAP_TIME, useIntro, WAVE_BIG, WAVE_BURST, WAVE_SMALL } from './introStore';
import { IS_MOBILE } from './shapes';

// ===== 相机时间线 =====
// 一镜到底：从背景星层之外直接降至停泊位，与标题聚合同时完成。
const INTRO_FAR = 120;

const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);

const ORIGIN = new THREE.Vector3(0, 0, 0);

/** 根据屏幕长宽比决定停泊距离与标题世界宽度，保证手机竖屏完整呈现 */
function layout() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const settleDist = aspect < 0.8 ? 42 : 31;
  const visibleW = 2 * settleDist * Math.tan((60 * Math.PI) / 360) * aspect;
  const titleWidth = Math.min(30, visibleW * 0.84);
  return { settleDist, titleWidth };
}

const SHAKE_DUR = 0.5; // 骤缩冲击的镜头微震

const CameraRig = ({ settleDist }: { settleDist: number }) => {
  const camera = useThree((s) => s.camera);
  const phase = useIntro((s) => s.phase);
  const snapSeq = useIntro((s) => s.snapSeq);

  const flyT = useRef(0);
  const driftT0 = useRef<number | null>(null);
  const shakeT = useRef(0);
  const lastSnap = useRef(useIntro.getState().snapSeq);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (snapSeq !== lastSnap.current) {
      lastSnap.current = snapSeq;
      shakeT.current = SHAKE_DUR;
    }
    let jx = 0, jy = 0;
    if (shakeT.current > 0) {
      shakeT.current = Math.max(0, shakeT.current - d);
      const k = shakeT.current / SHAKE_DUR;
      const amp = k * k * 0.55; // 二次衰减 —— 重击后迅速平息
      jx = (Math.random() - 0.5) * amp;
      jy = (Math.random() - 0.5) * amp;
    }

    if (phase === 'flyin') {
      flyT.current = Math.min(1, flyT.current + d / FLY_DUR);
      const z = THREE.MathUtils.lerp(INTRO_FAR, settleDist, easeInOutQuart(flyT.current));
      camera.position.set(jx, jy, z);
      camera.lookAt(ORIGIN);
      return;
    }

    // settle / leaving：停泊漂移 —— 极缓慢的环游感
    if (driftT0.current === null) driftT0.current = t;
    const u = t - driftT0.current;
    camera.position.set(
      Math.sin(u * 0.1) * 1.3 + jx,
      Math.sin(u * 0.073) * 0.7 + jy,
      settleDist + Math.sin(u * 0.15) * 0.7,
    );
    camera.lookAt(ORIGIN);
  });

  return null;
};

interface Props { onFinish: () => void; }

const IntroScene = ({ onFinish }: Props) => {
  const phase = useIntro((s) => s.phase);
  const [leaving, setLeaving] = useState(false);
  const { settleDist, titleWidth } = useMemo(layout, []);

  const hasWebGL = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { return false; }
  }, []);

  // 时间线：
  //   0.2s  第一道波纹即刻漾开 —— 进场就有动静，杜绝"网卡了"的错觉
  //   3.2s  骤缩 —— 厚重弹簧把星尘牵引成字 + 主冲击波炸穿星云 + 镜头微震
  //   4.65s 停泊，文案浮现（此时笔画恰好落定）
  useEffect(() => {
    if (!hasWebGL) { onFinish(); return; }
    const intro = useIntro.getState();
    useIntro.setState({ phase: 'flyin' });
    const timers = [
      window.setTimeout(() => intro.emitWave(WAVE_SMALL), 200),
      window.setTimeout(() => { intro.triggerSnap(); intro.emitWave(WAVE_BIG); }, SNAP_TIME * 1000),
      window.setTimeout(() => intro.setPhase('settle'), FLY_DUR * 1000 + 250),
    ];
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWebGL]);

  const finish = () => {
    if (leaving) return;
    setLeaving(true);
    const intro = useIntro.getState();
    intro.setPhase('leaving');
    intro.emitWave(WAVE_BURST);
    window.setTimeout(onFinish, 900);
  };

  if (!hasWebGL) return null;

  const showCopy = phase === 'settle' || phase === 'leaving';

  return (
    <div className={`intro${leaving ? ' intro--leaving' : ''}`}>
      <Canvas
        dpr={[1, IS_MOBILE ? 1.5 : 1.75]}
        gl={{ powerPreference: 'high-performance', antialias: false, stencil: false }}
        camera={{ position: [0, 0, INTRO_FAR], fov: 60 }}
        style={{ position: 'absolute', inset: 0 }}>
        <color attach="background" args={['#0f0c08']} />
        <Suspense fallback={null}>
          <IntroParticles titleWidth={titleWidth} />
        </Suspense>
        <CameraRig settleDist={settleDist} />
        <EffectComposer multisampling={0}>
          <Bloom luminanceThreshold={0.18} luminanceSmoothing={0.85} intensity={1.3} mipmapBlur />
        </EffectComposer>
      </Canvas>

      <button className="intro__skip" onClick={finish}>跳过</button>

      <AnimatePresence>
        {showCopy && !leaving && (
          <motion.div
            className="intro__copy"
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
            <p className="intro__en">CAREER&nbsp;DREAMER</p>
            <p className="intro__slogan">探索的终点，是继续探索</p>
            <motion.button
              className="btn btn--brass intro__cta"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.8 }}
              onClick={finish}>
              开始探索
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default IntroScene;
