import { useState } from 'react';
import { Character, CharacterType, CharacterWorldType, worldMetaFromPreset } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft } from 'lucide-react';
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

const SIGNATURE_ITEMS = [
  { label: '리본', emoji: '🎀' },
  { label: '안경', emoji: '👓' },
  { label: '망토', emoji: '🦸' },
  { label: '모자', emoji: '🎩' },
  { label: '목도리', emoji: '🧣' },
  { label: '배낭', emoji: '🎒' },
  { label: '왕관', emoji: '👑' },
  { label: '지팡이', emoji: '🪄' },
  { label: '목걸이', emoji: '💎' },
  { label: '장화', emoji: '🥾' },
];

const ACCENT_COLORS = [
  { value: '빨강', className: 'bg-red-500' },
  { value: '주황', className: 'bg-orange-500' },
  { value: '노랑', className: 'bg-yellow-400' },
  { value: '초록', className: 'bg-emerald-500' },
  { value: '민트', className: 'bg-teal-400' },
  { value: '하늘', className: 'bg-sky-400' },
  { value: '파랑', className: 'bg-blue-500' },
  { value: '남색', className: 'bg-indigo-500' },
  { value: '보라', className: 'bg-violet-500' },
  { value: '핑크', className: 'bg-pink-400' },
];

type CreationStep = 'name' | 'personality';

export const BookCreationCard = ({ character, setCharacter, onNext }: BookCreationCardProps) => {
  const [creationStep, setCreationStep] = useState<CreationStep>('name');
  const [localCharacter, setLocalCharacter] = useState<Partial<Character>>(character || {});
  const [customType, setCustomType] = useState('');
  const [customSignatureItem, setCustomSignatureItem] = useState('');
  const [selectedSignatureIndex, setSelectedSignatureIndex] = useState<number | null>(null);

  const canProceedToPersonality = (localCharacter.type || customType) && localCharacter.name;
  const resolvedSignatureItem =
    (selectedSignatureIndex !== null && !customSignatureItem
      ? SIGNATURE_ITEMS[selectedSignatureIndex]?.label
      : customSignatureItem.trim()) || '';
  const canFinish =
    !!canProceedToPersonality &&
    resolvedSignatureItem.length > 0 &&
    !!localCharacter.accentColor;

  const handleGoToPersonality = () => {
    if (!canProceedToPersonality) return;
    setCreationStep('personality');
  };

  const handleFinish = () => {
    if (!canFinish) return;
    const customTrim = (customType || '').trim();
    const hasCustom = customTrim.length > 0;
    const presetType = (localCharacter.type || 'child') as CharacterType;
    const world: {
      characterType: CharacterWorldType;
      species: string;
      speciesKo: string;
    } = hasCustom
      ? { characterType: 'custom', species: customTrim, speciesKo: customTrim }
      : worldMetaFromPreset(presetType);

    const finalCharacter = {
      ...localCharacter,
      type: presetType,
      customTypeDescription: hasCustom ? customTrim : undefined,
      ...world,
      signatureItem: resolvedSignatureItem,
      accentColor: localCharacter.accentColor,
    };
    setCharacter(finalCharacter as Character);
    onNext();
  };

  return (
    <div className="w-full bg-card rounded-xl  border border-border/60 overflow-hidden">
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
          {creationStep === 'name' ? '주인공을 만들어봐요 ✨' : '시그니처를 골라요 💫'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {creationStep === 'name' ? '어떤 주인공으로 이야기를 만들까요?' : `${localCharacter.name}만의 특징을 정해볼까요?`}
        </p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* ===== Step 1: Type + Name ===== */}
        {creationStep === 'name' && (
          <>
            {/* Character type grid — 5 columns, generous touch targets */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">주인공 종류</Label>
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
                      "flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border border-border/60 transition-all aspect-square touch-target",
                      "active:scale-95",
                      localCharacter.type === value && !customType
                        ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                        : "bg-card"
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
                placeholder="또는 직접 입력 (예: 꽃잎 옷을 입은 요정)"
              />
            </div>

            <div className="border-t border-border/50" />

            {/* Character name */}
            <div className="space-y-2.5">
              <Label htmlFor="character-name" className="text-sm font-semibold text-foreground">주인공 이름</Label>
              <Input
                id="character-name"
                placeholder="예: 루비, 코코, 별이 🌈"
                value={localCharacter.name || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, name: e.target.value })}
              />
            </div>

            {/* Author (child) name — optional, becomes "지은이: OO" on the cover */}
            <div className="space-y-2.5">
              <Label htmlFor="author-name" className="text-sm font-semibold text-foreground">
                지은이 이름 <span className="font-normal text-muted-foreground">(이 동화를 만드는 친구! 표지에 들어가요)</span>
              </Label>
              <Input
                id="author-name"
                placeholder="예: 민준, 서아 ✏️"
                value={localCharacter.authorName || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, authorName: e.target.value })}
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

        {/* ===== Step 2: Signature Item + Color ===== */}
        {creationStep === 'personality' && (
          <>
            {/* Signature item */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">
                시그니처 아이템
              </Label>
              <div className="grid grid-cols-5 gap-2">
                {SIGNATURE_ITEMS.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (selectedSignatureIndex === index) {
                        setSelectedSignatureIndex(null);
                      } else {
                        setSelectedSignatureIndex(index);
                        setCustomSignatureItem('');
                      }
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border border-border/60 transition-all aspect-square touch-target",
                      "active:scale-95",
                      selectedSignatureIndex === index && !customSignatureItem
                        ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                        : "bg-card"
                    )}
                  >
                    <span className="text-2xl sm:text-3xl mb-0.5">{item.emoji}</span>
                    <span className="text-[10px] sm:text-xs font-medium text-foreground/70 text-center leading-tight">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
              <Input
                placeholder="또는 직접 입력 (예: 별 목걸이, 빨간 리본)"
                value={customSignatureItem}
                onChange={(e) => {
                  setCustomSignatureItem(e.target.value);
                  setSelectedSignatureIndex(null);
                }}
                className="border-dashed border-primary/20 bg-muted/30"
              />
            </div>

            <div className="border-t border-border/50" />

            {/* Accent color */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">
                좋아하는 색
              </Label>
              <div className="flex flex-wrap gap-2">
                {ACCENT_COLORS.map((c) => {
                  const isSelected = localCharacter.accentColor === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => {
                        setLocalCharacter((prev) => ({
                          ...prev,
                          accentColor: c.value,
                        }));
                      }}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-lg border border-border/60 transition-all text-sm touch-target",
                        "active:scale-[0.97]",
                        isSelected
                          ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 shadow-md ring-2 ring-peach/30 border-peach/30"
                          : "bg-card hover:bg-muted/40"
                      )}
                    >
                      <span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />
                      <span className="font-medium text-foreground">{c.value}</span>
                    </button>
                  );
                })}
              </div>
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
