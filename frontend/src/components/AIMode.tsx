import { Code, MessageCircle, Lightbulb, LineChart } from "lucide-react";

export type AIMode = 'chat' | 'programming' | 'creative' | 'analyst';

interface AIModeProps {
  currentMode: AIMode;
  onModeChange: (mode: AIMode) => void;
}

export const AIModeSelector = ({ currentMode, onModeChange }: AIModeProps) => {
  const modes: { id: AIMode; label: string; icon: React.ReactNode; description: string }[] = [
    { 
      id: 'chat', 
      label: 'Чат', 
      icon: <MessageCircle className="w-4 h-4" />,
      description: 'Обычное общение'
    },
    { 
      id: 'programming', 
      label: 'Код', 
      icon: <Code className="w-4 h-4" />,
      description: 'Эксперт по программированию'
    },
    { 
      id: 'creative', 
      label: 'Творчество', 
      icon: <Lightbulb className="w-4 h-4" />,
      description: 'Креативное мышление'
    },
    { 
      id: 'analyst', 
      label: 'Аналитик', 
      icon: <LineChart className="w-4 h-4" />,
      description: 'Анализ данных'
    },
  ];

  return (
    <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
      {modes.map((mode) => (
        <button
          key={mode.id}
          onClick={() => onModeChange(mode.id)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
            currentMode === mode.id
              ? 'bg-primary text-primary-foreground shadow-lg scale-105'
              : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
          }`}
          title={mode.description}
        >
          {mode.icon}
          <span className="font-medium">{mode.label}</span>
        </button>
      ))}
    </div>
  );
};
