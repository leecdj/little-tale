import { useState } from 'react';
import { Character } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Globe } from 'lucide-react';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Mascot } from '@/components/ui/Mascot';
import { CharacterPreviewPanel } from '@/components/ui/CharacterPreviewPanel';

interface StoryDetailsCardProps {
  character: Character;
  theme: string;
  setTheme: (theme: string) => void;
  language: string;
  setLanguage: (language: string) => void;
  onBack: () => void;
  onStartStory: (finalTheme: string, finalLanguage: string) => void;
}

/**
 * 테마 타일 대표 이미지 = 그 테마 q1 배경(시드별 base 씬) 중 1장 (2026-07-22 사용자 확정).
 * 선정 기준: 작은 타일에서 즉독되는 오브젝트 + 6장 팔레트 상호 분리(보라산·핑크성·주황실내·초록놀이터·블루연못·로즈무대).
 */
const THEMES = [
  { value: 'adventure', label: '모험', image: '/assets/scenes/adventure-3.webp', description: '새로운 곳을 탐험해요' },
  { value: 'magic', label: '마법', image: '/assets/scenes/magic-4.webp', description: '신비한 마법의 세계' },
  { value: 'friendship', label: '우정', image: '/assets/scenes/friendship-1.webp', description: '친구와 함께하는 이야기' },
  { value: 'family', label: '가족', image: '/assets/scenes/family-3.webp', description: '가족의 따뜻한 사랑' },
  { value: 'growth', label: '성장', image: '/assets/scenes/growth-7.webp', description: '어려움을 극복해요' },
  { value: 'nature', label: '자연', image: '/assets/scenes/nature-3.webp', description: '자연과 동물 친구들' },
];

// ⚠️ 국기는 DESIGN.md §9 이모지 금지의 **유일한 명시적 예외**(2026-07-26 사용자 확정).
// 국가/언어 식별은 국기가 가장 빠르고, 대체할 자체 아이콘 세트가 없다. §9에 예외로 기록됨.
const LANGUAGES = [
  { value: 'ko', label: '한국어', flag: '🇰🇷' },
  { value: 'en', label: 'English', flag: '🇺🇸' },
  { value: 'ja', label: '日本語', flag: '🇯🇵' },
  { value: 'zh', label: '中文', flag: '🇨🇳' },
  { value: 'es', label: 'Español', flag: '🇪🇸' },
];

export const StoryDetailsCard = ({
  character,
  theme,
  setTheme,
  language,
  setLanguage,
  onBack,
  onStartStory,
}: StoryDetailsCardProps) => {
  const [localTheme, setLocalTheme] = useState(theme);
  const [localLanguage, setLocalLanguage] = useState(language || 'ko');

  const handleSubmit = () => {
    if (!localTheme || !localLanguage) return;
    setTheme(localTheme);
    setLanguage(localLanguage);
    onStartStory(localTheme, localLanguage);
  };

  return (
    <div className="w-full bg-card rounded-xl  border border-border/60 overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <Mascot size={36} />
          <ProgressStars total={3} current={3} />
        </div>
        {/* [T6 2026-07-30 CEO] 부제 "어떤 이야기를 만들어볼까요?" 삭제 — 제목이 이미 무엇을
            하는 화면인지 말한다(1·2단계에서 같은 이유로 이미 지운 줄이다). 그 자리는
            아래 주인공 프리뷰가 가져간다: 방금 만든 주인공이 사라지지 않고 3단계까지
            따라와야 아이가 "내가 만든 애의 이야기를 고르는 중"으로 읽는다. */}
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          이야기 방향을 정해요
        </h2>
      </div>

      {/* 1·2단계와 **같은 컴포넌트** — 복제하면 두 화면이 어긋난다(CharacterPreviewPanel 헤더). */}
      <CharacterPreviewPanel
        customType={character.customTypeDescription}
        type={character.type}
        name={character.name}
        signatureLabel={character.signatureItem}
        accentColor={character.accentColor}
      />

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* Theme */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground">이야기 유형</Label>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((t, index) => (
              <SelectableTile
                key={t.value}
                layout="grid"
                selected={localTheme === t.value}
                onClick={() => setLocalTheme(t.value)}
                imageSrc={t.image}
                label={t.label}
                style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Language */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-primary" /> 동화책 언어
          </Label>
          <p className="text-xs text-muted-foreground">
            질문은 한국어로 진행돼요. 완성된 책은 선택한 언어로 만들어져요.
          </p>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => (
              <SelectableTile
                key={lang.value}
                layout="chip"
                selected={localLanguage === lang.value}
                onClick={() => setLocalLanguage(lang.value)}
                icon={<span aria-hidden>{lang.flag}</span>}
                label={lang.label}
              />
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
            disabled={!localTheme || !localLanguage}
            size="lg"
            variant="hero" className="flex-1 font-bold shadow-md"
          >
            이야기 시작!
          </Button>
        </div>
      </div>
    </div>
  );
};
