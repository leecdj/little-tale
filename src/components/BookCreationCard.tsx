import { useState, useEffect, useRef } from 'react';
import { Character, CharacterType, CharacterWorldType, worldMetaFromPreset } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import type { CharacterGlyphName } from '@/lib/characterGlyphs';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Mascot } from '@/components/ui/Mascot';
import { isCompanionChatEnabled } from '@/lib/companionFlag';

interface BookCreationCardProps {
  character: Character | null;
  setCharacter: (character: Character) => void;
  onNext: () => void;
}

// 글리프 이름 = value (characterGlyphs.ts와 1:1). 구 emoji 필드는 §9 전면 금지로 제거.
const CHARACTER_TYPES: { value: CharacterType; label: string }[] = [
  { value: 'child', label: '어린이' },
  { value: 'rabbit', label: '토끼' },
  { value: 'cat', label: '고양이' },
  { value: 'dog', label: '강아지' },
  { value: 'fox', label: '여우' },
  { value: 'bear', label: '곰' },
  { value: 'lion', label: '사자' },
  { value: 'dinosaur', label: '공룡' },
  { value: 'fairy', label: '요정' },
  { value: 'wizard', label: '마법사' },
];

// 구 emoji는 라벨과 어긋나기도 했다(망토 ↔ 🦸 사람 이모지) — 글리프로 의미 일치시킴.
const SIGNATURE_ITEMS: { label: string; glyph: CharacterGlyphName }[] = [
  { label: '리본', glyph: 'ribbon' },
  { label: '안경', glyph: 'glasses' },
  { label: '망토', glyph: 'cape' },
  { label: '모자', glyph: 'hat' },
  { label: '목도리', glyph: 'scarf' },
  { label: '배낭', glyph: 'backpack' },
  { label: '왕관', glyph: 'crown' },
  { label: '지팡이', glyph: 'wand' },
  { label: '목걸이', glyph: 'necklace' },
  { label: '장화', glyph: 'boots' },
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

  // 스텝 전환 시 카드 상단으로 스크롤 (이전 스텝에서 내려간 스크롤 때문에 다음 스텝이 아래에서 보이는 것 방지)
  const rootRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) { mountedRef.current = true; return; }
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [creationStep]);

  const canProceedToPersonality = (localCharacter.type || customType) && localCharacter.name && (!isCompanionChatEnabled() || !!localCharacter.authorName?.trim());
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
    <div ref={rootRef} className="w-full bg-card rounded-xl  border border-border/60 overflow-hidden scroll-mt-20">
      {/* Header — compact, clean */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <Mascot size={36} />
          <ProgressStars total={3} current={creationStep === 'name' ? 1 : 2} />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {creationStep === 'name' ? '주인공을 만들어봐요' : '시그니처를 골라요'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {creationStep === 'name' ? '어떤 주인공으로 이야기를 만들까요?' : `${localCharacter.name}만의 특징을 정해볼까요?`}
        </p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* ===== Step 1: Type + Name ===== */}
        {creationStep === 'name' && (
          <>
            {/* Author (child) name — first, becomes "작가: OO" on the cover */}
            <div className="space-y-2.5">
              <Label htmlFor="author-name" className="text-sm font-semibold text-foreground">작가 이름</Label>
              <Input
                id="author-name"
                placeholder="예: 민준, 서아"
                value={localCharacter.authorName || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, authorName: e.target.value })}
              />
            </div>

            <div className="border-t border-border/50" />

            {/* Character type grid — 5 columns, generous touch targets */}
            <div className="space-y-2.5">
              <Label className="text-sm font-semibold text-foreground">주인공 종류</Label>
              <div className="grid grid-cols-5 gap-2">
                {CHARACTER_TYPES.map(({ value, label }, index) => (
                  <SelectableTile
                    key={value}
                    selected={localCharacter.type === value && !customType}
                    onClick={() => {
                      setLocalCharacter({ ...localCharacter, type: value });
                      setCustomType('');
                    }}
                    icon={<CharacterGlyph name={value} className="h-7 w-7 sm:h-8 sm:w-8" />}
                    label={label}
                    className="aspect-square"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  />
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
                placeholder="예: 루비, 코코, 별이"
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
              다음으로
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
                  <SelectableTile
                    key={item.label}
                    selected={selectedSignatureIndex === index && !customSignatureItem}
                    onClick={() => {
                      if (selectedSignatureIndex === index) {
                        setSelectedSignatureIndex(null);
                      } else {
                        setSelectedSignatureIndex(index);
                        setCustomSignatureItem('');
                      }
                    }}
                    icon={<CharacterGlyph name={item.glyph} className="h-7 w-7 sm:h-8 sm:w-8" />}
                    label={item.label}
                    className="aspect-square"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  />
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
                {ACCENT_COLORS.map((c) => (
                  <SelectableTile
                    key={c.value}
                    layout="chip"
                    selected={localCharacter.accentColor === c.value}
                    onClick={() => setLocalCharacter((prev) => ({ ...prev, accentColor: c.value }))}
                    icon={<span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />}
                    label={c.value}
                  />
                ))}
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
                다음으로
                <ArrowRight className="ml-1 w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
