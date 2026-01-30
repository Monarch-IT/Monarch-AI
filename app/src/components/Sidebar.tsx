import React from 'react';
import { Settings, MessageSquare, Mic, Compass, Home, Layers, Camera, CameraOff } from 'lucide-react';
import { cn } from '../lib/utils';

type SidebarProps = {
    currentMode: 'home' | 'chat' | 'oracle' | 'kernel';
    onModeChange: (mode: 'home' | 'chat' | 'oracle' | 'kernel') => void;
    onReturnToStartup: () => void;
    cameraVisible: boolean;
    onToggleCamera: () => void;
};

export function Sidebar({ currentMode, onModeChange, onReturnToStartup, cameraVisible, onToggleCamera }: SidebarProps) {
    return (
        <div className="w-[60px] bg-black/40 backdrop-blur-2xl flex flex-col items-center py-6 space-y-3 border-l border-white/5 z-[100] transition-all duration-500">
            {/* Logo */}
            <div
                className="w-10 h-10 bg-gradient-to-br from-purple-600/30 to-blue-600/30 rounded-2xl flex items-center justify-center mb-6 hover:rounded-xl transition-all duration-500 cursor-pointer group border border-white/10 shadow-[0_0_20px_rgba(168,85,247,0.1)]"
                onClick={() => onModeChange('home')}
            >
                <div className="text-purple-400 font-bold text-lg group-hover:text-white transition-colors">M</div>
            </div>

            {/* Mode icons */}
            <SidebarIcon
                icon={<Home size={20} />}
                tooltip="Home"
                active={currentMode === 'home'}
                onClick={() => onModeChange('home')}
            />
            <SidebarIcon
                icon={<MessageSquare size={20} />}
                tooltip="Chat"
                active={currentMode === 'chat'}
                onClick={() => onModeChange('chat')}
            />
            <SidebarIcon
                icon={<Compass size={20} />}
                tooltip="Oracle"
                active={currentMode === 'oracle'}
                onClick={() => onModeChange('oracle')}
            />
            <SidebarIcon
                icon={<Layers size={20} />}
                tooltip="Kernel"
                active={currentMode === 'kernel'}
                onClick={() => onModeChange('kernel')}
            />

            <div className="w-8 h-[1px] bg-white/5 my-2" />

            <SidebarIcon
                icon={cameraVisible ? <Camera size={20} /> : <CameraOff size={20} />}
                tooltip={cameraVisible ? "Hide Camera" : "Show Camera"}
                onClick={onToggleCamera}
                active={cameraVisible}
            />

            <div className="mt-auto flex flex-col gap-3">
                <SidebarIcon
                    icon={<Settings size={20} />}
                    tooltip="Exit to Startup"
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
        <div className="group relative flex items-center justify-center w-10 h-10 cursor-pointer" onClick={onClick}>
            {active && <div className="absolute right-0 w-[2px] h-6 bg-purple-500/80 shadow-[0_0_10px_rgba(168,85,247,0.5)] rounded-l-full" />}
            <div
                className={cn(
                    "w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:rounded-xl group-hover:bg-purple-500/10 group-hover:text-purple-300 border border-transparent",
                    active ? "bg-purple-500/20 text-white rounded-xl border-white/10 shadow-[0_0_15px_rgba(168,85,247,0.1)]" : "text-gray-500 bg-transparent"
                )}
            >
                {icon}
            </div>

            {/* Tooltip */}
            <div className="absolute right-14 bg-black/95 border border-white/5 text-white text-[9px] uppercase font-medium tracking-widest px-3 py-1.5 rounded-xl opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap z-50 shadow-2xl backdrop-blur-xl translate-x-2 group-hover:translate-x-0">
                {tooltip}
            </div>
        </div>
    );
}
