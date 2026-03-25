import { useState } from 'react';
import { Character, CharacterType } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft, Wand2 } from 'lucide-react';
import { PersonalitySelector } from '@/components/PersonalitySelector';
import { cn } from '@/lib/utils';

interface BookCreationCardProps {
  character: Character | null;
  setCharacter: (character: Character) => void;
  onNext: () => void;
}

const CHARACTER_TYPES: { value: CharacterType; label: string; emoji: string }[] = [
  { value: 'child', label: '어린이', emoji: '🧒' },
  { value: 'rabbit', label: '토끼', emoji: '🐰' },
  { value: 'cat', label: '고양이', emoji: '🐱' },
  { value: 'dog', label: '강아지', emoji: '🐶' },
  { value: 'fox', label: '여우', emoji: '🦊' },
  { value: 'bear', label: '곰', emoji: '🐻' },
  { value: 'lion', label: '사자', emoji: '🦁' },
  { value: 'dinosaur', label: '공룡', emoji: '🦖' },
  { value: 'fairy', label: '요정', emoji: '🧚' },
  { value: 'wizard', label: '마법사', emoji: '🧙' },
];

const ABILITIES = [
  { label: '조금 날 수 있어요', emoji: '🦋' },
  { label: '동물과 대화해요', emoji: '🐾' },
  { label: '물건을 빛나게 해요', emoji: '✨' },
  { label: '투명해질 수 있어요', emoji: '👻' },
  { label: '마법 가루를 만들어요', emoji: '🪄' },
  { label: '순간이동을 할 수 있어요', emoji: '⚡' },
];

type CreationStep = 'name' | 'personality';

export const BookCreationCard = ({ character, setCharacter, onNext }: BookCreationCardProps) => {
  const [creationStep, setCreationStep] = useState<CreationStep>('name');
  const [localCharacter, setLocalCharacter] = useState<Partial<Character>>(character || { traits: [] });
  const [customType, setCustomType] = useState('');
  const [customAbility, setCustomAbility] = useState('');
  const [selectedAbilityIndex, setSelectedAbilityIndex] = useState<number | null>(null);

  const canProceedToPersonality = (localCharacter.type || customType) && localCharacter.name;
  const canFinish = canProceedToPersonality && localCharacter.traits && localCharacter.traits.length > 0;

  const handleGoToPersonality = () => {
    if (!canProceedToPersonality) return;
    setCreationStep('personality');
  };

  const handleFinish = () => {
    if (!canFinish) return;
    const finalCharacter = {
      ...localCharacter,
      type: (localCharacter.type || 'child') as CharacterType,
      customTypeDescription: customType || undefined,
    };
    setCharacter(finalCharacter as Character);
    onNext();
  };

  return (
    <div className="w-full bg-card rounded-2xl shadow-card border border-border/50 overflow-hidden">
      {/* Header — compact, clean */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          {/* Step dots */}
          <div className="flex gap-1.5">
            <div className={cn("w-2 h-2 rounded-full", creationStep === 'name' ? "bg-primary" : "bg-primary/40")} />
            <div className={cn("w-2 h-2 rounded-full", creationStep === 'personality' ? "bg-primary" : "bg-muted")} />
            <div className="w-2 h-2 rounded-full bg-muted" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            Step {creationStep === 'name' ? '1' : '2'} / 3
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {creationStep === 'name' ? '주인공을 만들어봐요 ✨' : '성격과 능력을 골라요 💫'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {creationStep === 'name' ? '어떤 주인공으로 이야기를 만들까요?' : `${localCharacter.name}은(는) 어떤 성격일까요?`}
        </p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* ===== Step 1: Type + Name ===== */}
        {creationStep === 'name' && (
          <>
            {/* Character type grid — 5 columns, generous touch targets */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">🎭 주인공 종류</Label>
              <div className="grid grid-cols-5 gap-2">
                {CHARACTER_TYPES.map(({ value, label, emoji }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setLocalCharacter({ ...localCharacter, type: value });
                      setCustomType('');
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border transition-all aspect-square touch-target",
                      "active:scale-95",
                      localCharacter.type === value && !customType
                        ? "bg-primary/8 border-primary shadow-sm ring-1 ring-primary/20"
                        : "bg-card border-border hover:border-primary/30"
                    )}
                  >
                    <span className="text-2xl sm:text-3xl mb-0.5">{emoji}</span>
                    <span className="text-[10px] sm:text-xs font-medium text-foreground/70">{label}</span>
                  </button>
                ))}
              </div>
              <Input
                value={customType}
                onChange={(e) => {
                  setCustomType(e.target.value);
                  if (e.target.value) setLocalCharacter({ ...localCharacter, type: undefined });
                }}
                className="border-dashed border-primary/20 bg-muted/30"
                placeholder="또는 직접 입력 (예: 꽃잎 요정)"
              />
            </div>

            <div className="border-t border-border/50" />

            {/* Character name */}
            <div className="space-y-2.5">
              <Label htmlFor="character-name" className="text-sm font-semibold text-foreground">📛 주인공 이름</Label>
              <Input
                id="character-name"
                placeholder="예: 루비, 코코, 별이 🌈"
                value={localCharacter.name || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, name: e.target.value })}
              />
            </div>

            {/* Next button — full width, prominent */}
            <Button
              onClick={handleGoToPersonality}
              disabled={!canProceedToPersonality}
              size="lg"
              className="w-full bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
            >
              다음으로 💫
              <ArrowRight className="ml-1 w-4 h-4" />
            </Button>
          </>
        )}

        {/* ===== Step 2: Personality + Ability ===== */}
        {creationStep === 'personality' && (
          <>
            {/* Personality */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">
                💫 성격 <span className="text-xs text-muted-foreground font-normal">(2개 선택)</span>
              </Label>
              <PersonalitySelector
                selectedTraits={localCharacter.traits || []}
                onTraitsChange={(traits) => setLocalCharacter({ ...localCharacter, traits })}
                maxTraits={2}
                showCategories={false}
              />
            </div>

            <div className="border-t border-border/50" />

            {/* Ability */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-primary" />
                특별한 능력
                <span className="text-xs text-muted-foreground font-normal">(선택사항)</span>
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {ABILITIES.map((ability, index) => (
                  <button
                    key={ability.label}
                    type="button"
                    onClick={() => {
                      if (selectedAbilityIndex === index) {
                        setSelectedAbilityIndex(null);
                        setLocalCharacter({ ...localCharacter, ability: '' });
                      } else {
                        setSelectedAbilityIndex(index);
                        setLocalCharacter({ ...localCharacter, ability: ability.label });
                        setCustomAbility('');
                      }
                    }}
                    className={cn(
                      "flex items-center gap-2 p-3 rounded-xl border transition-all text-left touch-target",
                      "active:scale-[0.97]",
                      selectedAbilityIndex === index && !customAbility
                        ? "bg-primary/8 border-primary/40 shadow-sm ring-1 ring-primary/15"
                        : "bg-card border-border hover:border-primary/30"
                    )}
                  >
                    <span className="text-xl">{ability.emoji}</span>
                    <span className="text-xs sm:text-sm font-medium text-foreground/80 line-clamp-2">{ability.label}</span>
                  </button>
                ))}
              </div>
              <Input
                placeholder="✨ 나만의 특별한 능력을 만들어봐요!"
                value={customAbility}
                onChange={(e) => {
                  setCustomAbility(e.target.value);
                  setSelectedAbilityIndex(null);
                  if (e.target.value) setLocalCharacter({ ...localCharacter, ability: e.target.value });
                }}
                className="border-dashed border-lilac/30 bg-lilac/5"
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <Button onClick={() => setCreationStep('name')} variant="outline" size="lg" className="px-4">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <Button
                onClick={handleFinish}
                disabled={!canFinish}
                size="lg"
                className="flex-1 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
              >
                다음으로 🎨
                <ArrowRight className="ml-1 w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
