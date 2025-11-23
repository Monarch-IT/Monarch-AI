export function ChatArea({ messages }: ChatAreaProps) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {messages.map((msg, idx) => (
                <div key={idx} className="group flex gap-4 p-2 hover:bg-message-hover rounded transition-colors">
                    <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        msg.role === 'ai' ? "bg-gradient-to-br from-indigo-500 to-purple-600" : "bg-accent"
                    )}>
                        {msg.role === 'ai' ? <Bot className="text-white w-6 h-6" /> : <User className="text-white w-6 h-6" />}
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="font-medium text-white">
                                {msg.role === 'ai' ? 'Monarch AI' : 'User'}
                            </span>
                            <span className="text-xs text-text-muted">
                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                        <div className="text-text-normal whitespace-pre-wrap break-words leading-relaxed">
                            {msg.content}
                        </div>
                    </div>
                </div>
            ))}
            <div ref={bottomRef} />
        </div>
    );
}
