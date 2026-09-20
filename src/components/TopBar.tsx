import { useApp } from '../store';

const TopBar = () => {
  const theme = useApp((s) => s.theme);
  const toggleTheme = useApp((s) => s.toggleTheme);
  const replayIntro = useApp((s) => s.replayIntro);
  const setStage = useApp((s) => s.setStage);

  return (
    <header className="topbar">
      <button className="topbar__brand" onClick={() => setStage('home')} aria-label="职启星 — 返回首页">
        <strong>职启星</strong>
        <span aria-hidden="true">CAREER DREAMER</span>
      </button>
      <div className="topbar__actions">
        <button className="iconbtn" title="重播开场动画" aria-label="重播开场动画" onClick={replayIntro}>✦</button>
        <button className="iconbtn" title={theme === 'dark' ? '切换到羊皮纸（浅色）' : '切换到星夜（深色）'} aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'} onClick={toggleTheme}>
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </div>
    </header>
  );
};

export default TopBar;
