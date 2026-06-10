import { lazy, Suspense } from 'react';
import { useApp } from './store';
import TopBar from './components/TopBar';
import Home from './components/Home';
import Quiz from './components/Quiz';
import Results from './components/Results';
import CareerDetail from './components/CareerDetail';
import Toast from './components/Toast';

// 懒加载开场动画：Three.js（约 1MB）只在播放开场时下载。
// 回访用户与 prefers-reduced-motion 用户直接进入主应用，零 3D 开销。
const IntroScene = lazy(() => import('./intro/IntroScene'));

const App = () => {
  const stage = useApp((s) => s.stage);
  const setStage = useApp((s) => s.setStage);

  if (stage === 'intro') {
    return (
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#0f0c08' }} />}>
        <IntroScene onFinish={() => setStage('home')} />
      </Suspense>
    );
  }

  return (
    <>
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
