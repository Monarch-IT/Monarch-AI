import { Sidebar } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { InputArea } from './components/InputArea';
import { HomePage } from './components/HomePage';
import { useTauriChat } from './hooks/useTauriChat';
import { Hash, AlertTriangle } from 'lucide-react';
import { useState, Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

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

function AppContent() {
  const { messages, sendMessage, isLoading, isListening, startListening } = useTauriChat();
  const [mode, setMode] = useState<'home' | 'chat'>('home');

  const handleModeChange = (newMode: 'home' | 'chat') => {
    setMode(newMode);
  };

  return (
    <div className="flex h-screen bg-bg-primary text-text-normal overflow-hidden">
      <Sidebar currentMode={mode} onModeChange={handleModeChange} />

      <div className="flex-1 flex flex-col min-w-0 bg-bg-primary">
        {/* Header - only show in chat mode */}
        {mode === 'chat' && (
          <div className="h-14 border-b border-purple-500/20 flex items-center px-6 shadow-sm shrink-0 bg-gradient-to-r from-bg-primary to-bg-secondary">
            <div className="flex items-center gap-3 font-bold text-white">
              <Hash className="text-purple-400 w-6 h-6" />
              Chat
            </div>
            <div className="ml-auto text-xs text-purple-300">Monarch AI v1.0</div>
          </div>
        )}

        {/* Main Content */}
        {mode === 'home' ? (
          <HomePage
            onStartChat={() => handleModeChange('chat')}
            isListening={isListening}
            onStartListening={startListening}
          />
        ) : (
          <>
            <ChatArea messages={messages} />
            <InputArea onSendMessage={sendMessage} isLoading={isLoading} />
          </>
        )}
      </div>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

export default App;
