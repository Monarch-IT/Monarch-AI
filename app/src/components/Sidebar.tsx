import { Settings, Plus, Compass } from 'lucide-react';
import { cn } from '../lib/utils';

export function Sidebar() {
    return (
        <div className="w-[72px] bg-bg-tertiary flex flex-col items-center py-3 gap-2">
            <div className="w-12 h-12 rounded-[16px] bg-accent flex items-center justify-center cursor-pointer transition-all hover:rounded-[16px] text-white shadow-lg">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L2 7l10 5 10-5-10-5zm0 9l2.5-1.25L12 8.5l-2.5 1.25L12 11zm0 2.5l-5-2.5-5 2.5L12 22l10-8.5-5-2.5-5 2.5z" />
                </svg>
            </div>

            <div className="w-8 h-[2px] bg-bg-secondary rounded-full my-1" />

            <SidebarIcon icon={<Plus size={24} />} color="text-green-500" hoverColor="group-hover:bg-green-500 group-hover:text-white" />
            <SidebarIcon icon={<Compass size={24} />} color="text-green-500" hoverColor="group-hover:bg-green-500 group-hover:text-white" />

            <div className="mt-auto flex flex-col gap-2">
                <SidebarIcon icon={<Settings size={24} />} />
            </div>
        </div>
    );
}

function SidebarIcon({ icon, color = "text-text-muted", hoverColor = "group-hover:bg-accent group-hover:text-white" }: any) {
    return (
        <div className="group relative flex items-center justify-center w-12 h-12 cursor-pointer">
            <div className="absolute left-0 w-1 h-8 bg-white rounded-r-full scale-0 group-hover:scale-100 transition-transform origin-left" />
            <div className={cn(
                "w-12 h-12 rounded-[24px] bg-bg-primary flex items-center justify-center transition-all duration-200 group-hover:rounded-[16px]",
                color,
                hoverColor
            )}>
                {icon}
            </div>
        </div>
    );
}
