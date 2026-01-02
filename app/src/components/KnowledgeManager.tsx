import { useState, useEffect } from 'react';
import { Search, Plus, Trash2, Edit3, Save, X, Database, Brain } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';

interface KnowledgeEntry {
    id: number;
    category: string;
    content: string;
    source: string;
    created_at: string;
}

export function KnowledgeManager() {
    const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);

    // Form states
    const [newCategory, setNewCategory] = useState('');
    const [newContent, setNewContent] = useState('');
    const [newSource, setNewSource] = useState('User Manual');

    const loadKnowledge = async () => {
        try {
            const results = await invoke<KnowledgeEntry[]>('atlas_query_knowledge_final', { query: searchQuery });
            setEntries(results);
        } catch (error) {
            console.error('Failed to load knowledge:', error);
        }
    };

    useEffect(() => {
        loadKnowledge();
    }, [searchQuery]);

    const handleSave = async () => {
        if (!newCategory || !newContent) return;
        try {
            if (editingId) {
                await invoke('update_knowledge', {
                    id: editingId,
                    category: newCategory,
                    content: newContent,
                    source: newSource
                });
            } else {
                await invoke('save_knowledge', {
                    category: newCategory,
                    content: newContent,
                    source: newSource
                });
            }
            resetForm();
            loadKnowledge();
        } catch (error) {
            console.error('Failed to save knowledge:', error);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('Вы уверены, что хотите удалить эту запись из памяти?')) return;
        try {
            await invoke('delete_knowledge', { id });
            loadKnowledge();
        } catch (error) {
            console.error('Failed to delete knowledge:', error);
        }
    };

    const startEdit = (entry: KnowledgeEntry) => {
        setEditingId(entry.id);
        setNewCategory(entry.category);
        setNewContent(entry.content);
        setNewSource(entry.source);
        setIsAdding(true);
    };

    const resetForm = () => {
        setIsAdding(false);
        setEditingId(null);
        setNewCategory('');
        setNewContent('');
        setNewSource('User Manual');
    };

    return (
        <div className="flex flex-col h-full bg-[#0a0a14] text-white">
            {/* Header */}
            <div className="p-6 pt-6 mt-14 border-b border-white/10 flex items-center justify-between bg-black/60 backdrop-blur-xl">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-purple-500/20 rounded-lg">
                        <Brain className="w-6 h-6 text-purple-400" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold font-outfit">База Знаний (Oracle)</h2>
                        <p className="text-xs text-gray-400 uppercase tracking-widest">Semantic Memory System</p>
                    </div>
                </div>
                <button
                    onClick={() => setIsAdding(true)}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded-lg transition-all text-sm font-medium"
                >
                    <Plus className="w-4 h-4" />
                    Добавить Факт
                </button>
            </div>

            {/* Search */}
            <div className="p-6 bg-black/40 backdrop-blur-md border-b border-white/5">
                <div className="relative max-w-3xl mx-auto group">
                    <div className="absolute -inset-1 bg-gradient-to-r from-purple-600/20 to-pink-600/20 rounded-2xl blur opacity-0 group-hover:opacity-100 transition duration-1000"></div>
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Поиск по категориям или содержанию (Oracle Memory)..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-6 py-4 text-base focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder-gray-500 font-outfit"
                    />
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-6">
                {isAdding && (
                    <div className="mb-8 p-6 bg-purple-900/10 border border-purple-500/30 rounded-2xl animate-in fade-in slide-in-from-top-4">
                        <div className="flex justify-between mb-4">
                            <h3 className="text-lg font-semibold">{editingId ? 'Редактировать Факт' : 'Новое Знание'}</h3>
                            <button onClick={resetForm} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs text-gray-400 mb-1 uppercase">Категория</label>
                                    <input
                                        value={newCategory}
                                        onChange={e => setNewCategory(e.target.value)}
                                        placeholder="Напр: Предпочтения, Контакты"
                                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-purple-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-400 mb-1 uppercase">Источник</label>
                                    <input
                                        value={newSource}
                                        onChange={e => setNewSource(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs text-gray-400 mb-1 uppercase">Содержание</label>
                                <textarea
                                    value={newContent}
                                    onChange={e => setNewContent(e.target.value)}
                                    rows={3}
                                    placeholder="Опишите факт, который ИИ должен помнить..."
                                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-purple-500"
                                />
                            </div>
                            <button
                                onClick={handleSave}
                                className="w-full bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                            >
                                <Save className="w-4 h-4" />
                                {editingId ? 'Обновить Память' : 'Сохранить навсегда'}
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {entries.map(entry => (
                        <div key={entry.id} className="group p-5 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 transition-all relative">
                            <div className="flex justify-between items-start mb-2">
                                <span className="px-2 py-1 bg-purple-500/20 text-purple-300 text-[10px] font-bold uppercase rounded">
                                    {entry.category}
                                </span>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => startEdit(entry)} className="p-1 hover:text-blue-400"><Edit3 className="w-4 h-4" /></button>
                                    <button onClick={() => handleDelete(entry.id)} className="p-1 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                </div>
                            </div>
                            <p className="text-sm text-gray-100 leading-relaxed mb-4">{entry.content}</p>
                            <div className="flex justify-between items-center text-[10px] text-gray-500">
                                <span>Source: {entry.source}</span>
                                <span>{new Date(entry.created_at).toLocaleDateString()}</span>
                            </div>
                        </div>
                    ))}
                    {entries.length === 0 && !isAdding && (
                        <div className="col-span-full py-20 text-center opacity-30">
                            <Database className="w-12 h-12 mx-auto mb-4" />
                            <p>База знаний пуста. Добавьте первый факт!</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
