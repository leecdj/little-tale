import { useState } from 'react';
import { Character, CharacterType } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, ArrowLeft, BookOpen, Globe, Rocket, Star, Heart, Users, Leaf, Wand2, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LevelGuideModal } from '@/components/LevelGuideModal';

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
  { value: 'adventure', label: '모험', emoji: '🗺️', icon: Rocket, description: '새로운 곳을 탐험해요', color: 'from-amber-400 to-orange-500' },
  { value: 'magic', label: '마법', emoji: '✨', icon: Wand2, description: '신비한 마법의 세계', color: 'from-purple-400 to-pink-500' },
  { value: 'friendship', label: '우정', emoji: '🤝', icon: Users, description: '친구와 함께하는 이야기', color: 'from-sky-400 to-blue-500' },
  { value: 'family', label: '가족', emoji: '🏠', icon: Heart, description: '가족의 따뜻한 사랑', color: 'from-pink-400 to-rose-500' },
  { value: 'growth', label: '성장', emoji: '🌱', icon: Star, description: '어려움을 극복해요', color: 'from-emerald-400 to-green-500' },
  { value: 'nature', label: '자연', emoji: '🌿', icon: Leaf, description: '자연과 동물 친구들', color: 'from-green-400 to-teal-500' },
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
  const [showLevelGuide, setShowLevelGuide] = useState(false);

  const handleSubmit = () => {
    if (!localTheme || !localLanguage || !localLevel) {
      return;
    }
    setTheme(localTheme);
    setLanguage(localLanguage);
    setLevel(localLevel);
    onStartStory(localTheme, localLanguage, localLevel);
  };

  return (
    <>
      <Card className="w-full mx-auto bg-gradient-to-b from-card via-card to-muted/20 backdrop-blur-sm shadow-xl border-2 border-primary/10 rounded-3xl overflow-hidden">
        <CardHeader className="pb-4 px-5 sm:px-6 pt-6 bg-gradient-to-r from-primary/10 via-peach/10 to-lilac/10">
          <div className="flex items-center gap-2 mb-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/20">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <span className="text-sm font-bold text-primary">
              Step 3
            </span>
            <div className="flex gap-1 ml-auto">
              <div className="w-3 h-3 rounded-full bg-primary" />
              <div className="w-3 h-3 rounded-full bg-primary" />
              <div className="w-3 h-3 rounded-full bg-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-primary via-peach to-lilac bg-clip-text text-transparent">
            이야기 방향을 정해요! 📖
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            어떤 이야기를 만들어볼까요?
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 px-5 sm:px-6 py-6">

          {/* 이야기 레벨 - 더 큰 카드 */}
          <div className="space-y-3">
            <Label className="text-base font-bold text-foreground flex items-center gap-2">
              <span className="text-xl">📚</span> 이야기 레벨
              <button
                type="button"
                onClick={() => setShowLevelGuide(true)}
                className="ml-1 p-1 rounded-full hover:bg-primary/10 transition-colors"
                aria-label="레벨 가이드 보기"
              >
                <HelpCircle className="w-4 h-4 text-primary" />
              </button>
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLocalLevel('sprout')}
                className={cn(
                  "relative p-4 rounded-2xl border-3 transition-all duration-300 text-left overflow-hidden",
                  "hover:scale-[1.02] active:scale-[0.98]",
                  localLevel === 'sprout'
                    ? "border-primary bg-gradient-to-br from-primary/10 to-mint/10 shadow-lg"
                    : "border-border/50 bg-muted/20 hover:border-primary/40"
                )}
              >
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-4xl">🌱</span>
                  <div>
                    <span className="font-black text-lg text-foreground block">새싹</span>
                    <span className="text-xs text-primary font-bold">4-6세</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  짧고 쉬운 질문으로<br/>천천히 만들어요
                </p>
                {localLevel === 'sprout' && (
                  <Star className="absolute top-2 right-2 w-6 h-6 text-primary fill-primary" />
                )}
              </button>
              
              <button
                type="button"
                onClick={() => setLocalLevel('strong')}
                className={cn(
                  "relative p-4 rounded-2xl border-3 transition-all duration-300 text-left overflow-hidden",
                  "hover:scale-[1.02] active:scale-[0.98]",
                  localLevel === 'strong'
                    ? "border-primary bg-gradient-to-br from-primary/10 to-peach/10 shadow-lg"
                    : "border-border/50 bg-muted/20 hover:border-primary/40"
                )}
              >
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-4xl">🌟</span>
                  <div>
                    <span className="font-black text-lg text-foreground block">튼튼</span>
                    <span className="text-xs text-peach font-bold">6-8세</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  복잡한 이야기도<br/>척척 만들어요
                </p>
                {localLevel === 'strong' && (
                  <Star className="absolute top-2 right-2 w-6 h-6 text-primary fill-primary" />
                )}
              </button>
            </div>
          </div>

        <div className="border-t-2 border-dashed border-border/30" />

        {/* 이야기 유형 - 그리드 카드 */}
        <div className="space-y-3">
          <Label className="text-base font-bold text-foreground flex items-center gap-2">
            <span className="text-xl">🎭</span> 이야기 유형
          </Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setLocalTheme(t.value)}
                className={cn(
                  "relative flex flex-col items-center p-3 rounded-xl border-2 transition-all duration-200",
                  "hover:scale-[1.03] active:scale-[0.97]",
                  localTheme === t.value
                    ? "border-primary bg-gradient-to-br from-primary/15 to-lilac/15 shadow-md"
                    : "border-border/40 bg-muted/20 hover:border-primary/40"
                )}
              >
                <span className="text-3xl mb-1">{t.emoji}</span>
                <span className="text-sm font-bold text-foreground">{t.label}</span>
                <span className="text-[10px] text-muted-foreground text-center line-clamp-1">{t.description}</span>
                {localTheme === t.value && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                    <Star className="w-3 h-3 text-primary-foreground fill-primary-foreground" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t-2 border-dashed border-border/30" />

        {/* 언어 선택 - 가로 버튼 */}
        <div className="space-y-3">
          <Label className="text-base font-bold text-foreground flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" /> 책 언어
          </Label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.value}
                type="button"
                onClick={() => setLocalLanguage(lang.value)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all duration-200",
                  "hover:scale-105 active:scale-95",
                  localLanguage === lang.value
                    ? "border-primary bg-primary/10 shadow-md"
                    : "border-border/40 bg-muted/20 hover:border-primary/40"
                )}
              >
                <span className="text-xl">{lang.emoji}</span>
                <span className="text-sm font-bold text-foreground">{lang.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="border-t-2 border-dashed border-border/30" />

        {/* 버튼들 */}
        <div className="flex gap-3 pt-2">
          <Button
            onClick={onBack}
            variant="outline"
            size="lg"
            className="h-14 px-4 rounded-2xl border-2 border-primary/30 hover:bg-primary/10"
          >
            <ArrowLeft className="w-6 h-6" />
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!localTheme || !localLanguage || !localLevel}
            size="lg"
            className={cn(
              "flex-1 text-lg h-14 font-bold shadow-lg rounded-2xl",
              "bg-gradient-to-r from-primary via-peach to-lilac hover:from-primary/90 hover:via-peach/90 hover:to-lilac/90",
              "disabled:from-muted disabled:to-muted disabled:text-muted-foreground"
            )}
          >
            이야기 시작! 🚀
          </Button>
        </div>
      </CardContent>
    </Card>
    
    <LevelGuideModal open={showLevelGuide} onOpenChange={setShowLevelGuide} />
  </>
  );
};
