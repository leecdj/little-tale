import { useState, useEffect, useRef } from 'react';
import { m } from 'motion/react';
import { Character, CharacterType, CharacterWorldType, worldMetaFromPreset } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft, Dices } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Mascot } from '@/components/ui/Mascot';
import { isCompanionChatEnabled } from '@/lib/companionFlag';
// [S14] 선택지 데이터·랜덤·하이드레이션 로직은 순수 lib — 컴포넌트 테스트 인프라 부재 보완
import {
  CHARACTER_TYPES,
  SIGNATURE_ITEMS,
  ACCENT_COLORS,
  randomCharacterPick,
  hydrateSignature,
} from '@/lib/characterCreation';

interface BookCreationCardProps {
  character: Character | null;
  setCharacter: (character: Character) => void;
  onNext: () => void;
}

type CreationStep = 'name' | 'personality';

export const BookCreationCard = ({ character, setCharacter, onNext }: BookCreationCardProps) => {
  const [creationStep, setCreationStep] = useState<CreationStep>('name');
  const [localCharacter, setLocalCharacter] = useState<Partial<Character>>(character || {});
  // [S14] 재마운트 하이드레이션 — HomePage가 테마 스텝 전환 시 이 카드를 언마운트하므로,
  // 로컬 상태를 character prop에서 역매핑해 복원한다. 안 하면 "왕관 골랐던 아이가
  // 뒤로 갔다 오면 시그니처가 비는" 기존 결함(설계검토 실증) 그대로.
  const [customType, setCustomType] = useState(character?.customTypeDescription ?? '');
  const [customSignatureItem, setCustomSignatureItem] = useState(
    () => hydrateSignature(character?.signatureItem).custom,
  );
  const [selectedSignatureIndex, setSelectedSignatureIndex] = useState<number | null>(
    () => hydrateSignature(character?.signatureItem).index,
  );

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

  // [S14] "랜덤으로 정해줘" 원탭 — 종류·아이템·색 3개를 한 번에(이름·작가이름 제외 —
  // 개인화의 핵심이라 직접 입력 유지). custom 입력은 클리어 — 잔존 시 화면은 무반응인데
  // 데이터만 하이브리드(type=랜덤 preset + species=custom)가 된다(설계검토 심각 반영).
  const handleRandom = () => {
    const pick = randomCharacterPick(Math.random, {
      type: customType.trim() ? undefined : localCharacter.type,
      signatureIndex: selectedSignatureIndex ?? undefined,
      accentColor: localCharacter.accentColor,
    });
    setLocalCharacter((prev) => ({ ...prev, type: pick.type, accentColor: pick.accentColor }));
    setSelectedSignatureIndex(pick.signatureIndex);
    setCustomType('');
    setCustomSignatureItem('');
  };

  // [S14] 라이브 조립 프리뷰 파생값 — custom 종류는 글리프가 없어 텍스트 카드로(사각지대 방지)
  const previewCustomType = customType.trim();
  const previewType = !previewCustomType && localCharacter.type ? localCharacter.type : null;
  const previewSignature =
    selectedSignatureIndex !== null && !customSignatureItem
      ? SIGNATURE_ITEMS[selectedSignatureIndex]
      : null;
  const previewAccent = ACCENT_COLORS.find((c) => c.value === localCharacter.accentColor) ?? null;
  const popSpring = { type: 'spring', stiffness: 380, damping: 16 } as const;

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

      {/* [S14 · 감사 C-1] 라이브 조립 프리뷰 — 탭마다 즉시 반영(스프링 팝). 폼이 아니라 장난감.
          라벨이 "고른 것 모아보기"임을 명시 — 글리프 콜라주를 "완성 초상"으로 오해하면
          실제 초상 리빌(S13)이 정정으로 읽힌다(설계검토 경고). 색은 큰 워시 대신 스와치 칩
          (ACCENT_COLORS는 비토큰 팔레트 — 넓은 면을 물들이면 DESIGN 토큰 규율과 충돌). */}
      <div className="mx-5 sm:mx-6 mb-1 flex items-center gap-3.5 rounded-xl border border-border/60 bg-muted/30 px-4 py-3" data-creation-preview>
        <div className="relative h-16 w-16 shrink-0" aria-hidden>
          {previewCustomType ? (
            /* key는 모드 단위로 고정 — 텍스트를 key에 넣으면 타이핑 글자마다 리마운트+팝 재생(리뷰 지적) */
            <m.span
              key="custom-type"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={popSpring}
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-primary/40 bg-card p-1 text-center text-[10px] font-semibold leading-tight break-keep text-foreground"
            >
              {previewCustomType.slice(0, 12)}
            </m.span>
          ) : previewType ? (
            <m.span key={previewType} initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={popSpring} className="block h-full w-full">
              <CharacterGlyph name={previewType} className="h-16 w-16" />
            </m.span>
          ) : (
            /* 미선택 실루엣 — 아직 비어 있음을 정직하게 */
            <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border bg-card/60 text-lg font-bold text-muted-foreground">?</span>
          )}
          {(previewSignature || customSignatureItem.trim()) && (
            <m.span
              key={previewSignature ? `sig-${previewSignature.label}` : 'sig-custom'}
              initial={{ scale: 0, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={popSpring}
              className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-card shadow-sm"
            >
              {previewSignature ? (
                <CharacterGlyph name={previewSignature.glyph} className="h-5 w-5" />
              ) : (
                <span className="px-0.5 text-center text-[8px] font-semibold leading-[1.05] text-foreground">{customSignatureItem.trim().slice(0, 4)}</span>
              )}
            </m.span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] leading-snug text-muted-foreground">지금까지 고른 것 — 책 그림은 이걸 바탕으로 새로 그려져요</p>
          <p className="truncate text-base font-bold text-foreground">
            {localCharacter.name?.trim() || '이름을 지어주세요'}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {(previewSignature || customSignatureItem.trim()) && (
              <span>{previewSignature?.label ?? customSignatureItem.trim()}</span>
            )}
            {previewAccent && (
              <m.span key={previewAccent.value} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={popSpring} className="inline-flex items-center gap-1">
                <span className={cn('h-2.5 w-2.5 rounded-full', previewAccent.className)} />
                {previewAccent.value}
              </m.span>
            )}
          </div>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={handleRandom} className="shrink-0 font-semibold">
          <Dices className="mr-1 h-4 w-4" />
          랜덤
        </Button>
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
              variant="hero" className="w-full font-bold shadow-md"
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
                variant="hero" className="flex-1 font-bold shadow-md"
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
