import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SNAP_TIME, useIntro } from './introStore';
import {
  buildBackground, buildCore, buildNebula, buildTitle,
  NEBULA_COUNT, TITLE_COUNT,
} from './shapes';

const MAX_WAVES = 4;

// 骤缩弹簧：中等刚度 + 较高阻尼比 → 厚重的牵引感，约 1.3 秒落定，
// 仍保留一丝过冲回弹 —— 与镜头俯冲、波纹漾开同一种"缓慢而有力"的节奏
const SNAP_STIFF = 14;
const SNAP_DAMP  = 6;
const FLASH_DUR  = 0.7;  // 成字过程的金色闪光（随牵引一同燃起、衰减）
const COLOR_DUR  = 0.5;  // 云色 → 黄铜亮金 的换色时长

// 漂浮阶段：缓慢收拢的比例（10% 的"吸气"预备感）
const TIGHTEN = 0.10;

const IntroParticles = ({ titleWidth }: { titleWidth: number }) => {
  const waveEvent = useIntro((s) => s.wave);
  const snapSeq = useIntro((s) => s.snapSeq);

  const bgGroup     = useRef<THREE.Group>(null);
  const nebulaGroup = useRef<THREE.Group>(null);
  const titleGroup  = useRef<THREE.Group>(null);

  const bg     = useMemo(() => buildBackground(), []);
  const nebula = useMemo(() => buildNebula(), []);
  const core   = useMemo(() => buildCore(), []);
  const title  = useMemo(() => buildTitle('职启星', titleWidth), [titleWidth]);

  // 每颗标题粒子的漂浮参数：[振幅, 频率, 相位]
  const floatP = useMemo(() => {
    const a = new Float32Array(TITLE_COUNT * 3);
    for (let i = 0; i < TITLE_COUNT; i++) {
      a[i * 3]     = 0.8 + Math.random() * 1.8;        // amp
      a[i * 3 + 1] = 0.4 + Math.random() * 1.0;        // freq
      a[i * 3 + 2] = Math.random() * Math.PI * 2;      // phase
    }
    return a;
  }, []);

  const buffers = useMemo(() => ({
    bgPos: new THREE.BufferAttribute(bg.pos, 3),
    bgCol: new THREE.BufferAttribute(bg.col, 3),
    nbPos: new THREE.BufferAttribute(nebula.pos.slice(), 3),
    nbCol: new THREE.BufferAttribute(nebula.col.slice(), 3),
    ttPos: new THREE.BufferAttribute(core.pos.slice(), 3),
    ttCol: new THREE.BufferAttribute(core.col.slice(), 3),
  }), [bg, nebula, core]);

  // 标题状态机：float（漂浮）→ snap（骤缩，弹簧物理）
  const mode    = useRef<'float' | 'snap'>('float');
  const snapAt  = useRef(0);              // 骤缩发生的时钟时刻
  const vel     = useRef(new Float32Array(TITLE_COUNT * 3));
  const t0      = useRef<number | null>(null); // 挂载时刻（用于收拢进度）

  // 冲击波池
  const waves = useRef(Array.from({ length: MAX_WAVES }, () => ({
    t: 0, active: false, speed: 30, amp: 3, width: 9, life: 1.8,
  })));
  const scratch = useRef(Array.from({ length: MAX_WAVES }, () => ({ radius: 0, amp: 0, glow: 0, width: 9 })));
  // 波纹采样的输出寄存器 —— 每粒子每帧复用同一对象，避免活跃期上万次/帧的临时分配
  const wpOut = useRef({ inv: 0, glow: 0 });
  // 怠速节流累积器：标题落定且波纹散尽后，粒子属性按半频采样（旋转等 transform 仍全帧率）
  const idleAcc = useRef(0);

  // 事件接收：以挂载时的序号为基准，重播时不会误触发旧事件
  const lastWave = useRef(useIntro.getState().wave.seq);
  const lastSnap = useRef(useIntro.getState().snapSeq);

  useEffect(() => {
    if (waveEvent.seq === lastWave.current) return;
    lastWave.current = waveEvent.seq;
    let slot = waves.current.find((w) => !w.active);
    if (!slot) { slot = waves.current[0]; for (const w of waves.current) if (w.t > slot.t) slot = w; }
    slot.t = 0; slot.active = true;
    slot.speed = waveEvent.speed; slot.amp = waveEvent.amp;
    slot.width = waveEvent.width; slot.life = waveEvent.life;
  }, [waveEvent]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.05);
    const time = state.clock.getElapsedTime();
    if (t0.current === null) t0.current = time;

    // 骤缩触发（在帧循环里检测，保证拿到准确的时钟时刻）
    if (snapSeq !== lastSnap.current) {
      lastSnap.current = snapSeq;
      mode.current = 'snap';
      snapAt.current = time;
      vel.current.fill(0);
    }
    const sinceSnap = mode.current === 'snap' ? time - snapAt.current : -1;

    // ---- 推进冲击波 ----
    let waveCount = 0;
    const wl = scratch.current;
    for (const w of waves.current) {
      if (!w.active) continue;
      w.t += d;
      if (w.t >= w.life) { w.active = false; continue; }
      const env = 1 - w.t / w.life;
      const s = wl[waveCount++];
      s.radius = w.t * w.speed;
      s.amp = w.amp * env;
      s.glow = env;
      s.width = w.width;
    }
    const waveActive = waveCount > 0;

    const out = wpOut.current;
    const wavePush = (x: number, y: number, z: number) => {
      const dist = Math.sqrt(x * x + y * y + z * z) + 1e-3;
      let push = 0, glow = 0;
      for (let w = 0; w < waveCount; w++) {
        const s = wl[w];
        const u = (dist - s.radius) / s.width;
        if (u > -1.4 && u < 1.4) {
          const bump = 1 - u * u * 0.51;
          if (bump > 0) { push += s.amp * bump; glow += s.glow * bump; }
        }
      }
      out.inv = push / dist; out.glow = glow;
    };

    // 骤缩瞬间的全场闪光包络（标题金闪 + 星云增亮共用）
    const flashK = sinceSnap >= 0 && sinceSnap < FLASH_DUR
      ? 1 - sinceSnap / FLASH_DUR
      : 0;

    // 停泊怠速：成字落定（弹簧收敛 + 闪光退尽）且没有波纹在场时，
    // 粒子属性隔帧采样即可 —— 用户读文案期间少烧一半粒子更新/上传开销。
    // 组旋转等 transform 不在此限，画面仍然流畅。
    idleAcc.current += d;
    const skipParticles = mode.current === 'snap' && sinceSnap > 1.8
      && !waveActive && idleAcc.current < 1 / 30;
    if (!skipParticles) idleAcc.current = 0;

    // ---- 星云：呼吸 + 波纹 + 微闪烁 + 骤缩闪光 ----
    if (!skipParticles) {
      const pos = buffers.nbPos.array as Float32Array;
      const col = buffers.nbCol.array as Float32Array;
      const bp = nebula.pos, bc = nebula.col;
      const kick = 1 + flashK * flashK * 0.9;
      for (let i = 0; i < NEBULA_COUNT; i++) {
        const ix = i * 3, iy = ix + 1, iz = ix + 2;
        const bx = bp[ix], by = bp[iy], bz = bp[iz];
        const dist = Math.sqrt(bx * bx + by * by + bz * bz) + 1e-3;
        let scale = 1 + 0.012 * Math.sin(time * 0.7 - dist * 0.25);
        let glow = 0;
        if (waveActive) {
          wavePush(bx, by, bz);
          scale += out.inv;
          glow = out.glow;
        }
        pos[ix] = bx * scale; pos[iy] = by * scale; pos[iz] = bz * scale;
        const tw = (0.82 + 0.26 * Math.sin(time * 1.3 + i * 1.71)) * (1 + glow * 2.2) * kick;
        col[ix] = bc[ix] * tw; col[iy] = bc[iy] * tw; col[iz] = bc[iz] * tw;
      }
      buffers.nbPos.needsUpdate = true;
      buffers.nbCol.needsUpdate = true;
    }

    // ---- 标题池 ----
    if (!skipParticles) {
      const pos = buffers.ttPos.array as Float32Array;
      const col = buffers.ttCol.array as Float32Array;
      const bp = core.pos, bc = core.col;
      const tp = title.pos, tc = title.col;

      if (mode.current === 'float') {
        // 漂浮态：有机游动 + 极缓慢收拢（吸气预备）+ 波纹全额影响
        const tighten = 1 - TIGHTEN * Math.min(1, (time - t0.current) / SNAP_TIME);
        const fp = floatP;
        for (let i = 0; i < TITLE_COUNT; i++) {
          const ix = i * 3, iy = ix + 1, iz = ix + 2;
          const amp = fp[ix], fr = fp[iy], ph = fp[iz];
          let x = bp[ix] * tighten + Math.sin(time * fr + ph) * amp;
          let y = bp[iy] * tighten + Math.sin(time * fr * 1.31 + ph + 2.1) * amp * 0.85;
          let z = bp[iz] * tighten + Math.sin(time * fr * 0.79 + ph + 4.2) * amp * 0.6;
          let glow = 0;
          if (waveActive) {
            wavePush(x, y, z);
            x += x * out.inv; y += y * out.inv; z += z * out.inv;
            glow = out.glow;
          }
          pos[ix] = x; pos[iy] = y; pos[iz] = z;
          const tw = (0.85 + 0.3 * Math.sin(time * 1.6 + i * 0.97)) * (1 + glow * 2.2);
          col[ix] = bc[ix] * tw; col[iy] = bc[iy] * tw; col[iz] = bc[iz] * tw;
        }
      } else {
        // 骤缩态：阻尼弹簧把每颗粒子吸进笔画，轻微过冲后落定
        const v = vel.current;
        const ce = Math.min(1, sinceSnap / COLOR_DUR); // 云色 → 亮金
        const settled = sinceSnap > 1.5;
        for (let i = 0; i < TITLE_COUNT; i++) {
          const ix = i * 3, iy = ix + 1, iz = ix + 2;
          const ax = (tp[ix] - pos[ix]) * SNAP_STIFF - v[ix] * SNAP_DAMP;
          const ay = (tp[iy] - pos[iy]) * SNAP_STIFF - v[iy] * SNAP_DAMP;
          const az = (tp[iz] - pos[iz]) * SNAP_STIFF - v[iz] * SNAP_DAMP;
          v[ix] += ax * d; v[iy] += ay * d; v[iz] += az * d;
          pos[ix] += v[ix] * d; pos[iy] += v[iy] * d; pos[iz] += v[iz] * d;

          // 成字后切换为缓慢扫过字面的鎏金微光；落定前由闪光包络主导
          const tw = settled
            ? 0.88 + 0.2 * Math.sin(time * 1.8 + tp[ix] * 0.45 + i * 0.013)
            : 1 + flashK * flashK * 1.6;
          col[ix] = (bc[ix] + (tc[ix] - bc[ix]) * ce) * tw;
          col[iy] = (bc[iy] + (tc[iy] - bc[iy]) * ce) * tw;
          col[iz] = (bc[iz] + (tc[iz] - bc[iz]) * ce) * tw;
        }
      }
      buffers.ttPos.needsUpdate = true;
      buffers.ttCol.needsUpdate = true;
    }

    // ---- 组旋转：漂浮时标题随星云缓旋，骤缩时迅速转回正面 ----
    if (bgGroup.current) bgGroup.current.rotation.y += 0.0002;
    if (nebulaGroup.current) nebulaGroup.current.rotation.y += 0.0024;
    if (titleGroup.current) {
      const g = titleGroup.current;
      if (mode.current === 'float') g.rotation.y += 0.0024;
      else {
        g.rotation.y *= 0.86;
        if (Math.abs(g.rotation.y) < 0.0004) g.rotation.y = 0;
      }
    }
  });

  return (
    <>
      <group ref={bgGroup}>
        <points>
          <bufferGeometry>
            <primitive object={buffers.bgPos} attach="attributes-position" />
            <primitive object={buffers.bgCol} attach="attributes-color" />
          </bufferGeometry>
          <pointsMaterial size={0.09} vertexColors sizeAttenuation transparent
            opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
        </points>
      </group>

      <group ref={nebulaGroup}>
        <points>
          <bufferGeometry>
            <primitive object={buffers.nbPos} attach="attributes-position" />
            <primitive object={buffers.nbCol} attach="attributes-color" />
          </bufferGeometry>
          <pointsMaterial size={0.16} vertexColors sizeAttenuation transparent
            opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
        </points>
      </group>

      <group ref={titleGroup}>
        <points>
          <bufferGeometry>
            <primitive object={buffers.ttPos} attach="attributes-position" />
            <primitive object={buffers.ttCol} attach="attributes-color" />
          </bufferGeometry>
          <pointsMaterial size={0.14} vertexColors sizeAttenuation transparent
            opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
        </points>
      </group>
    </>
  );
};

export default IntroParticles;
