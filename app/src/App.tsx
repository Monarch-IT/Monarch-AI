import { HomePage } from './components/HomePage';
import { AgentMonitor } from './components/AgentMonitor';
import { StartupMenu } from './components/StartupMenu';
import { AlertTriangle } from 'lucide-react';
import { Component, useEffect, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';

// Error Boundary Component
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean, error: Error | null, errorInfo: ErrorInfo | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-[#0A0A0A] text-white p-8">
          <AlertTriangle className="w-16 h-16 text-red-500 mb-4" />
          <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
          <p className="text-gray-400 mb-4">The application encountered an unexpected error.</p>
          <div className="bg-gray-900 p-4 rounded-lg max-w-2xl w-full overflow-auto text-left">
            <p className="text-red-400 font-mono text-sm mb-2">{this.state.error?.toString()}</p>
            <pre className="text-gray-500 text-xs font-mono whitespace-pre-wrap">
              {this.state.errorInfo?.componentStack}
            </pre>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 px-6 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
          >
            Reload Application
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

function App() {
  const [currentWindow, setCurrentWindow] = useState('main');
  const [appMode, setAppMode] = useState<'startup' | 'normal' | 'phantom'>('startup');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const win = params.get('window');
    if (win) {
      setCurrentWindow(win);
      setAppMode('normal');
    }
  }, []);

  // Global hotkeys — work in any mode
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      // Ctrl+M — return to startup/main menu from anywhere
      if (e.ctrlKey && e.key === 'm') {
        e.preventDefault();
        handleReturnToStartup();
      }
      // Ctrl+Shift+P — toggle phantom mode
      if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        if (appMode === 'phantom') {
          handleReturnToStartup();
        } else if (appMode === 'normal') {
          handleModeSelect('phantom');
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [appMode]);

  const handleModeSelect = (mode: 'normal' | 'phantom') => {
    setAppMode(mode);
    if (mode === 'phantom') {
      document.body.classList.add('phantom-mode');
      invoke('set_window_visibility', { visible: false });
    } else {
      document.body.classList.remove('phantom-mode');
      invoke('set_window_visibility', { visible: true });
    }
  };

  const handleReturnToStartup = () => {
    setAppMode('startup');
    document.body.classList.remove('phantom-mode');
    invoke('set_window_visibility', { visible: true });
  };

  if (appMode === 'startup' && currentWindow === 'main') {
    return (
      <ErrorBoundary>
        <StartupMenu onSelectMode={handleModeSelect} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      {currentWindow === 'agent' ? (
        <AgentMonitor />
      ) : (
        <HomePage
          phantomMode={appMode === 'phantom'}
          onReturnToStartup={handleReturnToStartup}
        />
      )}
    </ErrorBoundary>
  );
}

export default App;
