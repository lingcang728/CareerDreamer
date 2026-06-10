import { useApp } from '../store';

const TopBar = () => {
  const theme = useApp((s) => s.theme);
  const toggleTheme = useApp((s) => s.toggleTheme);
  const replayIntro = useApp((s) => s.replayIntro);
  const setStage = useApp((s) => s.setStage);

  return (
    <header className="topbar">
      <div className="topbar__brand" onClick={() => setStage('home')}>
        <strong>职启星</strong>
        <span>CAREER DREAMER</span>
      </div>
      <div className="topbar__actions">
        <button className="iconbtn" title="重播开场动画" onClick={replayIntro}>✦</button>
        <button className="iconbtn" title={theme === 'dark' ? '切换到羊皮纸（浅色）' : '切换到星夜（深色）'} onClick={toggleTheme}>
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </div>
    </header>
  );
};

export default TopBar;
