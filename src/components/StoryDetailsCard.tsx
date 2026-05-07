import { useState } from 'react';
import { Character } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Globe, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StoryDetailsCardProps {
  character: Character;
  theme: string;
  setTheme: (theme: string) => void;
  language: string;
  setLanguage: (language: string) => void;
  level: string;
  setLevel: (level: string) => void;
  onBack: () => void;
  onStartStory: (finalTheme: string, finalLanguage: string, finalLevel: string) => void;
}

const THEMES = [
  { value: 'adventure', label: '모험', emoji: '🗺️', description: '새로운 곳을 탐험해요' },
  { value: 'magic', label: '마법', emoji: '✨', description: '신비한 마법의 세계' },
  { value: 'friendship', label: '우정', emoji: '🤝', description: '친구와 함께하는 이야기' },
  { value: 'family', label: '가족', emoji: '🏠', description: '가족의 따뜻한 사랑' },
  { value: 'growth', label: '성장', emoji: '🌱', description: '어려움을 극복해요' },
  { value: 'nature', label: '자연', emoji: '🌿', description: '자연과 동물 친구들' },
];

const LANGUAGES = [
  { value: 'ko', label: '한국어', emoji: '🇰🇷' },
  { value: 'en', label: 'English', emoji: '🇺🇸' },
  { value: 'ja', label: '日本語', emoji: '🇯🇵' },
  { value: 'zh', label: '中文', emoji: '🇨🇳' },
  { value: 'es', label: 'Español', emoji: '🇪🇸' },
];

export const StoryDetailsCard = ({
  character,
  theme,
  setTheme,
  language,
  setLanguage,
  level,
  setLevel,
  onBack,
  onStartStory,
}: StoryDetailsCardProps) => {
  const [localTheme, setLocalTheme] = useState(theme);
  const [localLanguage, setLocalLanguage] = useState(language || 'ko');
  const [localLevel, setLocalLevel] = useState(level || 'sprout');

  const handleSubmit = () => {
    if (!localTheme || !localLanguage || !localLevel) return;
    setTheme(localTheme);
    setLanguage(localLanguage);
    setLevel(localLevel);
    onStartStory(localTheme, localLanguage, localLevel);
  };

  return (
    <div className="w-full bg-card rounded-xl  border border-border/60 overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-primary" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">Step 3 / 3</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          이야기 방향을 정해요 📖
        </h2>
        <p className="text-sm text-muted-foreground mt-1">어떤 이야기를 만들어볼까요?</p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* Story Level */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground">📚 이야기 레벨</Label>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'sprout', emoji: '🌱', name: '새싹', age: '4-6세', desc: '짧고 쉬운 문장 + 선택 버튼 중심' },
              { id: 'strong', emoji: '🌟', name: '튼튼', age: '6-8세', desc: '조금 긴 문장 + 생각 질문 중심' },
            ].map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => setLocalLevel(lv.id)}
                className={cn(
                  "relative p-4 rounded-xl border border-border/60 text-left transition-all touch-target active:scale-[0.97]",
                  localLevel === lv.id
                    ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                    : "bg-card"
                )}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span className="text-2xl">{lv.emoji}</span>
                  <div>
                    <span className="font-bold text-foreground block text-sm">{lv.name}</span>
                    <span className="text-[11px] text-primary font-medium">{lv.age}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{lv.desc}</p>
                {localLevel === lv.id && (
                  <Star className="absolute top-2.5 right-2.5 w-4 h-4 text-primary fill-primary" />
                )}
              </button>
            ))}
          </div>

        </div>

        <div className="border-t border-border/50" />

        {/* Theme */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground">🎭 이야기 유형</Label>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setLocalTheme(t.value)}
                className={cn(
                  "flex flex-col items-center p-3 rounded-xl border border-border/60 transition-all touch-target active:scale-[0.97]",
                  localTheme === t.value
                    ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                    : "bg-card"
                )}
              >
                <span className="text-2xl mb-1">{t.emoji}</span>
                <span className="text-xs font-semibold text-foreground">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Language */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-primary" /> 책 언어
          </Label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.value}
                type="button"
                onClick={() => setLocalLanguage(lang.value)}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border/60 transition-all text-sm touch-target active:scale-[0.97]",
                  localLanguage === lang.value
                    ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                    : "bg-card"
                )}
              >
                <span>{lang.emoji}</span>
                <span className="font-medium text-foreground">{lang.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Buttons */}
        <div className="flex gap-3">
          <Button onClick={onBack} variant="outline" size="lg" className="px-4">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!localTheme || !localLanguage || !localLevel}
            size="lg"
            className="flex-1 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
          >
            이야기 시작! 🚀
          </Button>
        </div>
      </div>
    </div>
  );
};
