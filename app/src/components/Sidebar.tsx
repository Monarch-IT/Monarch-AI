import React from 'react';
import { Settings, MessageSquare, Mic, Compass, Home } from 'lucide-react';
import { cn } from '../lib/utils';

type SidebarProps = {
    currentMode: 'home' | 'chat';
    onModeChange: (mode: 'home' | 'chat') => void;
};

export function Sidebar({ currentMode, onModeChange }: SidebarProps) {
    return (
        <div className="w-[72px] bg-bg-tertiary flex flex-col items-center py-3 space-y-2 border-r border-white/5">
            {/* Logo */}
            <div className="w-12 h-12 bg-bg-primary rounded-[24px] flex items-center justify-center mb-2 hover:rounded-[16px] transition-all duration-300 cursor-pointer group shadow-glow">
                <div className="text-accent font-bold text-xl group-hover:text-white transition-colors">M</div>
            </div>

            <div className="w-8 h-[2px] bg-white/10 rounded-full mx-auto mb-2" />

            {/* Mode icons */}
            <SidebarIcon
                icon={<Home size={28} />}
                tooltip="Home"
                active={currentMode === 'home'}
                onClick={() => onModeChange('home')}
            />
            <SidebarIcon
                icon={<MessageSquare size={28} />}
                tooltip="Chat"
                active={currentMode === 'chat'}
                onClick={() => onModeChange('chat')}
            />
            <SidebarIcon icon={<Mic size={28} />} tooltip="Voice" />
            <SidebarIcon icon={<Compass size={28} />} tooltip="Explore" />

            <div className="mt-auto flex flex-col gap-2">
                <SidebarIcon icon={<Settings size={28} />} tooltip="Settings" />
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
            {active && <div className="absolute left-0 w-1 h-8 bg-white rounded-r-full" />}
            <div
                className={cn(
                    "w-12 h-12 rounded-[24px] flex items-center justify-center transition-all duration-200 group-hover:rounded-[16px] group-hover:bg-accent group-hover:text-white",
                    active ? "bg-accent text-white rounded-[16px]" : "text-text-muted bg-bg-primary"
                )}
            >
                {icon}
            </div>

            {/* Tooltip */}
            <div className="absolute left-14 bg-black text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                {tooltip}
            </div>
        </div>
    );
}
