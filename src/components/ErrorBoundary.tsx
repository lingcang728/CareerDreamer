import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useApp } from '../store';

// ============================================================================
//  根级错误边界 —— 渲染层任何异常（损坏的存档/导入数据、环境差异）
//  都不再是白屏死局：fallback 给出「回首页」与「清除本地数据重启」
//  两条自救路径。intro 的局部兜底见 App.tsx 的 IntroBoundary。
// ============================================================================

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** 清掉全部 careerdreamer.* 本地数据 —— 坏存档持久变砖时的最后手段 */
const clearLocalData = () => {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('careerdreamer.')) doomed.push(k);
    }
    doomed.forEach((k) => localStorage.removeItem(k));
  } catch { /* 存储不可用时直接刷新也无妨 */ }
};

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[职启星] 渲染异常：', error, info.componentStack);
  }

  private backHome = () => {
    try { useApp.getState().setStage('home'); } catch { /* store 不可达也无妨 */ }
    this.setState({ error: null });
  };

  private resetAll = () => {
    clearLocalData();
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 14, padding: 24, textAlign: 'center',
        background: 'var(--bg, #14110B)', color: 'var(--text, #EDE4D0)',
      }}>
        <p style={{ fontSize: '2rem', color: 'var(--brass-bright, #B98A4A)', margin: 0 }}>✦</p>
        <h1 style={{ fontSize: '1.4rem', margin: 0 }}>星图暂时搁浅了</h1>
        <p style={{ maxWidth: 420, fontSize: '0.88rem', color: 'var(--text-dim, #7A6F5A)', lineHeight: 1.8, margin: 0 }}>
          页面渲染时遇到意外错误。可以先回到首页；如果反复出现，
          多半是本地存档数据损坏 —— 清除后重新开始即可（草稿与星图会丢失）。
        </p>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 }}>
          <button className="btn btn--brass" onClick={this.backHome}>返回首页</button>
          <button className="btn btn--ghost" onClick={this.resetAll}>清除本地数据并重启</button>
        </div>
      </div>
    );
  }
}
