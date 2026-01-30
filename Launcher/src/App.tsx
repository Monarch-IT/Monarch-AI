import { useState, useEffect } from 'react';
import { Download, Play, Shield, Zap, Info, Trash2, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

interface Version {
  id: string;
  name: string;
  tag: string;
  description: string;
  features: string[];
  isAdvanced: boolean;
}

interface InstallProgress {
  version: string;
  progress: number;
  status: string;
}

const VERSIONS: Version[] = [
  {
    id: 'v1',
    name: 'Monarch AI Standard',
    tag: 'v1.0.0 Stable',
    description: 'Оптимизированная версия для повседневных задач с базовым голосовым управлением.',
    features: ['Быстрое управление системой', 'Оффлайн режим', 'Минимальное потребление ресурсов'],
    isAdvanced: false
  },
  {
    id: 'v2',
    name: 'Monarch AI Advanced',
    tag: 'v2.0.0 Latest',
    description: 'Новейшая версия с ИИ-контекстом, мгновенным голосовым откликом и сложными командами.',
    features: ['Голосовое управление v2 (0.2с)', 'Phantom Command Engine', 'Полная интеграция с ИИ'],
    isAdvanced: true
  }
];

export default function Launcher() {
  const [selectedVersion, setSelectedVersion] = useState<Version | null>(null);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [installed, setInstalled] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  // Check installed versions on startup
  useEffect(() => {
    const checkVersions = async () => {
      try {
        const installedVersions = await invoke<string[]>('get_installed_versions');
        const installedMap: Record<string, boolean> = {};
        installedVersions.forEach(v => installedMap[v] = true);
        setInstalled(installedMap);
      } catch (err) {
        console.error('Failed to check installed versions:', err);
      }
    };
    checkVersions();
  }, []);

  // Listen for installation progress events
  useEffect(() => {
    const unlisten = listen<InstallProgress>('install-progress', (event) => {
      const { progress: prog, status } = event.payload;
      setProgress(prog);
      setStatusText(status);

      if (prog >= 100) {
        setTimeout(() => {
          setInstalling(false);
          if (selectedVersion) {
            setInstalled(prev => ({ ...prev, [selectedVersion.id]: true }));
          }
        }, 500);
      }
    });

    return () => {
      unlisten.then(fn => fn());
    };
  }, [selectedVersion]);

  const handleInstall = async (version: Version) => {
    setInstalling(true);
    setProgress(0);
    setStatusText('Начинаем установку...');
    setError(null);
    setSelectedVersion(version);

    try {
      await invoke('install_version', { id: version.id });
    } catch (err) {
      console.error('Installation failed:', err);
      setError(String(err));
      setInstalling(false);
    }
  };

  const handleUninstall = async (version: Version) => {
    if (!confirm(`Удалить ${version.name}?`)) return;

    try {
      await invoke('uninstall_version', { id: version.id });
      setInstalled(prev => ({ ...prev, [version.id]: false }));
    } catch (err) {
      console.error('Uninstall failed:', err);
      setError(String(err));
    }
  };

  const handleLaunch = async (versionId: string) => {
    try {
      await invoke('launch_version', { id: versionId });
    } catch (err) {
      console.error("Launch failed:", err);
      setError("Ошибка запуска: " + err);
    }
  };

  return (
    <div className="launcher-container">
      {/* Header */}
      <div className="p-8 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Shield className="text-white w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Monarch <span className="text-purple-500">Launcher</span></h1>
        </div>
        <div className="flex items-center gap-2 text-gray-400 text-sm">
          <Info className="w-4 h-4" />
          <span>v2.0.0 (Manager)</span>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mx-8 mb-4 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-sm">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-4 text-red-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 -mt-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h2 className="text-4xl font-extrabold mb-4">Выберите версию для установки</h2>
          <p className="text-gray-400 max-w-lg mx-auto">
            Управляйте версиями Monarch AI. Вы можете установить обе и переключаться между ними в любое время.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl w-full">
          {VERSIONS.map((v) => (
            <motion.div
              key={v.id}
              whileHover={{ y: -5 }}
              className={`glass-card version-card relative overflow-hidden flex flex-col ${selectedVersion?.id === v.id ? 'border-purple-500/50' : ''
                }`}
              onClick={() => setSelectedVersion(v)}
            >
              {v.isAdvanced && (
                <div className="absolute top-0 right-0 bg-purple-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl uppercase tracking-widest">
                  Advanced
                </div>
              )}

              {/* Installed Badge */}
              {installed[v.id] && (
                <div className="absolute top-0 left-0 bg-green-500/20 text-green-400 text-[10px] font-bold px-3 py-1 rounded-br-xl uppercase tracking-widest flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  Установлено
                </div>
              )}

              <div className="mb-6">
                <span className="text-xs font-mono text-purple-400 mb-2 block">{v.tag}</span>
                <h3 className="text-2xl font-bold mb-3">{v.name}</h3>
                <p className="text-sm text-gray-400 leading-relaxed mb-6">
                  {v.description}
                </p>

                <ul className="space-y-2 mb-8">
                  {v.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-gray-300">
                      <Zap className="w-3 h-3 text-purple-500" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-auto flex gap-2">
                {installed[v.id] ? (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleLaunch(v.id); }}
                      className="flex-1 btn-primary flex items-center justify-center gap-2"
                    >
                      <Play className="w-4 h-4" /> Запустить
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleUninstall(v); }}
                      className="btn-secondary px-3 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                      title="Удалить"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    disabled={installing}
                    onClick={(e) => { e.stopPropagation(); handleInstall(v); }}
                    className="w-full btn-secondary flex items-center justify-center gap-2 hover:bg-white/10 transition-colors disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" /> Установить
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Installation Overlay */}
      <AnimatePresence>
        {installing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50"
          >
            <div className="max-w-md w-full px-8 text-center">
              <div className="mb-8 relative">
                <div className="w-24 h-24 border-4 border-purple-500/20 rounded-full mx-auto" />
                <motion.div
                  initial={{ rotate: 0 }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="w-24 h-24 border-4 border-purple-500 border-t-transparent rounded-full absolute top-0 left-1/2 -ml-12"
                />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl font-bold">
                  {progress}%
                </div>
              </div>
              <h3 className="text-xl font-bold mb-2">Установка {selectedVersion?.name}</h3>
              <p className="text-gray-400 text-sm mb-8">{statusText}</p>

              <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-500"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <div className="p-8 border-t border-white/5 flex justify-between items-center text-xs text-gray-500">
        <div className="flex gap-6">
          <a href="#" className="hover:text-purple-400 transition-colors">Сайт проекта</a>
          <a href="#" className="hover:text-purple-400 transition-colors">Документация</a>
          <a href="#" className="hover:text-purple-400 transition-colors">Поддержка</a>
        </div>
        <div>© 2026 Monarch AI Technologies</div>
      </div>
    </div>
  );
}
