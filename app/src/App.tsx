import { Sidebar } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { InputArea } from './components/InputArea';
import { useTauriChat } from './hooks/useTauriChat';
import { Hash } from 'lucide-react';

function App() {
  const { messages, sendMessage, isLoading } = useTauriChat();

  return (
    <div className="flex h-screen bg-bg-primary text-text-normal overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 bg-bg-primary">
        {/* Header */}
        <div className="h-12 border-b border-[#1f2023] flex items-center px-4 shadow-sm shrink-0">
          <div className="flex items-center gap-2 font-bold text-white">
            <Hash className="text-text-muted w-6 h-6" />
            general-chat
          </div>
          <div className="ml-auto text-xs text-text-muted">
            Monarch AI v1.0
          </div>
        </div>

        {/* Chat & Input */}
        <ChatArea messages={messages} />
        <InputArea onSend={sendMessage} disabled={isLoading} />
      </div>
    </div>
  );
}

export default App;
