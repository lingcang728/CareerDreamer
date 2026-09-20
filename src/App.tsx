import { Component, lazy, Suspense, type ReactNode } from 'react';
import { useApp } from './store';
import TopBar from './components/TopBar';
import Home from './components/Home';
import Quiz from './components/Quiz';
import Results from './components/Results';
import CareerDetail from './components/CareerDetail';
import Toast from './components/Toast';

// 懒加载开场动画：Three.js（约 1MB）只在播放开场时下载。
// 回访用户与 prefers-reduced-motion 用户直接进入主应用，零 3D 开销。
// chunk 加载失败时重试一次（弱网抖动）；仍失败交给 IntroBoundary 兜底。
const IntroScene = lazy(() =>
  import('./intro/IntroScene').catch(() => import('./intro/IntroScene')),
);

/**
 * 开场动画专用错误边界 —— chunk 加载失败 / WebGL 初始化或渲染期异常时
 * 不让整棵树卸载：记为已看并退回首页。
 * onFail 走 setStage('home')，会顺带落 LS_SEEN —— 刷新后不再重试开场，
 * 避免首访用户陷入"刷新即再崩"的死局。
 */
class IntroBoundary extends Component<
  { onFail: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

const App = () => {
  const stage = useApp((s) => s.stage);
  const setStage = useApp((s) => s.setStage);

  if (stage === 'intro') {
    return (
      <IntroBoundary onFail={() => setStage('home')}>
        <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#0f0c08' }} />}>
          <IntroScene onFinish={() => setStage('home')} />
        </Suspense>
      </IntroBoundary>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">跳到主要内容</a>
      <TopBar />
      {stage === 'home' && <Home />}
      {stage === 'quiz' && <Quiz />}
      {stage === 'results' && <Results />}
      <CareerDetail />
      <Toast />
    </>
  );
};

export default App;
