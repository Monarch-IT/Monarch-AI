import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Minimize2, Maximize2, X } from 'lucide-react';

export default function WindowControls() {
    const [isElectron, setIsElectron] = useState(false);

    useEffect(() => {
        // Check if running in Electron
        setIsElectron(typeof window !== 'undefined' && window.electronAPI !== undefined);
    }, []);

    if (!isElectron) {
        return null;
    }

    const handleMinimize = () => {
        window.electronAPI?.minimizeWindow();
    };

    const handleMaximize = () => {
        window.electronAPI?.maximizeWindow();
    };

    const handleClose = () => {
        window.electronAPI?.closeWindow();
    };

    return (
        <div className="fixed top-0 right-0 z-50 flex gap-1 p-2 drag-none">
            <motion.button
                whileHover={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleMinimize}
                className="p-2 rounded hover:bg-white/10 transition-colors"
                title="Minimize"
            >
                <Minimize2 size={16} className="text-gray-400" />
            </motion.button>
            <motion.button
                whileHover={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleMaximize}
                className="p-2 rounded hover:bg-white/10 transition-colors"
                title="Maximize"
            >
                <Maximize2 size={16} className="text-gray-400" />
            </motion.button>
            <motion.button
                whileHover={{ backgroundColor: 'rgba(239, 68, 68, 0.8)' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleClose}
                className="p-2 rounded hover:bg-red-500/80 transition-colors"
                title="Close"
            >
                <X size={16} className="text-gray-400" />
            </motion.button>
        </div>
    );
}
