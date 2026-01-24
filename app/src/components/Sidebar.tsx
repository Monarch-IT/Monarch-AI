import React from 'react';
import { Settings, MessageSquare, Mic, Compass, Home, Layers } from 'lucide-react';
import { cn } from '../lib/utils';

type SidebarProps = {
    currentMode: 'home' | 'chat' | 'oracle' | 'kernel';
    onModeChange: (mode: 'home' | 'chat' | 'oracle' | 'kernel') => void;
    onReturnToStartup: () => void;
};

export function Sidebar({ currentMode, onModeChange, onReturnToStartup }: SidebarProps) {
    return (
        <div className="w-[72px] bg-black/60 backdrop-blur-3xl flex flex-col items-center py-6 space-y-4 border-l border-purple-500/20 z-[100]">
            {/* Logo */}
            <div
                className="w-12 h-12 bg-purple-600/20 rounded-[24px] flex items-center justify-center mb-4 hover:rounded-[16px] transition-all duration-300 cursor-pointer group border border-purple-500/30 shadow-[0_0_20px_rgba(168,85,247,0.2)]"
                onClick={() => onModeChange('home')}
            >
                <div className="text-purple-400 font-bold text-xl group-hover:text-white transition-colors">M</div>
            </div>

            <div className="w-8 h-[1px] bg-white/10 mx-auto mb-4" />

            {/* Mode icons */}
            <SidebarIcon
                icon={<Home size={24} />}
                tooltip="Home Core"
                active={currentMode === 'home'}
                onClick={() => onModeChange('home')}
            />
            <SidebarIcon
                icon={<MessageSquare size={24} />}
                tooltip="Neural Chat"
                active={currentMode === 'chat'}
                onClick={() => onModeChange('chat')}
            />
            <SidebarIcon
                icon={<Compass size={24} />}
                tooltip="Knowledge Oracle"
                active={currentMode === 'oracle'}
                onClick={() => onModeChange('oracle')}
            />
            <SidebarIcon
                icon={<Layers size={24} />}
                tooltip="System Kernel"
                active={currentMode === 'kernel'}
                onClick={() => onModeChange('kernel')}
            />
            <SidebarIcon icon={<Mic size={24} />} tooltip="Voice Command" />

            <div className="mt-auto flex flex-col gap-4">
                <SidebarIcon
                    icon={<Settings size={24} />}
                    tooltip="Monarch Singularity"
                    onClick={onReturnToStartup}
                />
            </div>
        </div>
    );
}

type SidebarIconProps = {
    icon: React.ReactNode;
    tooltip: string;
    active?: boolean;
    onClick?: () => void;
};

function SidebarIcon({ icon, tooltip, active, onClick }: SidebarIconProps) {
    return (
        <div className="group relative flex items-center justify-center w-12 h-12 cursor-pointer" onClick={onClick}>
            {active && <div className="absolute right-0 w-1 h-8 bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.8)] rounded-l-full" />}
            <div
                className={cn(
                    "w-12 h-12 rounded-[24px] flex items-center justify-center transition-all duration-300 group-hover:rounded-[18px] group-hover:bg-purple-500/20 group-hover:text-purple-300 border border-transparent",
                    active ? "bg-purple-500 text-white rounded-[16px] border-purple-400/50 shadow-[0_0_15px_rgba(168,85,247,0.3)]" : "text-gray-500 bg-transparent"
                )}
            >
                {icon}
            </div>

            {/* Tooltip */}
            <div className="absolute right-16 bg-black/90 border border-white/10 text-white text-[10px] uppercase font-bold tracking-widest px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-2xl backdrop-blur-md">
                {tooltip}
            </div>
        </div>
    );
}
