import { useState, useEffect, useRef } from 'react';
import { m } from 'motion/react';
import { Character, CharacterType, CharacterWorldType, worldMetaFromPreset } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Mascot } from '@/components/ui/Mascot';
import { isCompanionChatEnabled } from '@/lib/companionFlag';
// [S14] 선택지 데이터·하이드레이션 로직은 순수 lib — 컴포넌트 테스트 인프라 부재 보완
import {
  CHARACTER_TYPES,
  SIGNATURE_ITEMS,
  ACCENT_COLORS,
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

  // [S14] 라이브 조립 프리뷰 파생값 — custom 종류는 글리프가 없어 텍스트 카드로(사각지대 방지)
  // ("랜덤 원탭"은 계획서에 있었으나 사용자 결정으로 제거 — 2026-07-31 "랜덤은 필요없는데")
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

      {/* [S14 · 감사 C-1 · S21 재설계] 라이브 조립 프리뷰 — 폼 요약이 아니라
          **만들어지는 중인 내 주인공**. 탭마다 즉시 반영(스프링 팝).
          이전 판은 글리프와 글자가 14px 간격으로 붙고 설명문 한 줄에 두 메시지를
          대시로 이어붙여 눌려 보였다(사용자 판정 2026-07-31) — 여백·위계·문구를 재작성.
          "새로 그려져요" 고지는 유지한다: 글리프 콜라주를 완성 초상으로 오해하면
          실제 초상 리빌(S13)이 정정으로 읽힌다. 위치만 아래 각주로 내렸다.
          색은 스와치 칩으로만 — ACCENT_COLORS는 비토큰 팔레트라 넓은 면에 못 쓴다. */}
      <div className="mx-5 mb-5 sm:mx-6" data-creation-preview>
        <div className="flex items-center gap-5 rounded-2xl border border-border/60 bg-muted/25 p-5">
          <div className="relative h-20 w-20 shrink-0" aria-hidden>
            {previewCustomType ? (
              /* key는 모드 단위로 고정 — 텍스트를 key에 넣으면 타이핑 글자마다 리마운트+팝 재생 */
              <m.span
                key="custom-type"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={popSpring}
                className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-card p-1.5 text-center text-[11px] font-bold leading-tight break-keep text-foreground"
              >
                {previewCustomType.slice(0, 12)}
              </m.span>
            ) : previewType ? (
              <m.span key={previewType} initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={popSpring} className="block h-full w-full">
                <CharacterGlyph name={previewType} className="h-20 w-20" />
              </m.span>
            ) : (
              /* 미선택 — 점선 물음표는 "틀렸다"처럼 읽혔다. 부드러운 빈 자리로.
                 ⚠️ tone은 warm(기본값) — companion(민트)은 이 코드베이스 전역에서
                 **AI 아바타 전용**이다(Mascot.tsx 계약, PreviewStory·PaywallGate·
                 AvatarPortrait 전례). 캐릭터 생성 화면에서 쓰면 "내 주인공 자리"가
                 "이야기 친구"로 읽힌다. 같은 카드 헤더 Mascot도 warm을 쓴다. */
              <span className="flex h-full w-full items-center justify-center rounded-full bg-card/70 ring-1 ring-inset ring-border">
                <Mascot size={44} />
              </span>
            )}
            {(previewSignature || customSignatureItem.trim()) && (
              <m.span
                key={previewSignature ? `sig-${previewSignature.label}` : 'sig-custom'}
                initial={{ scale: 0, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={popSpring}
                className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card shadow-sm"
              >
                {previewSignature ? (
                  <CharacterGlyph name={previewSignature.glyph} className="h-5 w-5" />
                ) : (
                  <span className="px-0.5 text-center text-[8px] font-bold leading-[1.05] text-foreground">{customSignatureItem.trim().slice(0, 4)}</span>
                )}
              </m.span>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">내 주인공</span>
            <p className={cn(
              'truncate text-xl font-bold leading-tight',
              localCharacter.name?.trim() ? 'text-foreground' : 'text-muted-foreground',
            )}>
              {localCharacter.name?.trim() || '이름을 지어줄까요?'}
            </p>
            {(previewSignature || customSignatureItem.trim() || previewAccent) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(previewSignature || customSignatureItem.trim()) && (
                  <m.span
                    key={previewSignature ? `chip-${previewSignature.label}` : 'chip-custom'}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={popSpring}
                    className="rounded-full border border-border/60 bg-card px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    {previewSignature?.label ?? customSignatureItem.trim()}
                  </m.span>
                )}
                {previewAccent && (
                  <m.span
                    key={`chip-${previewAccent.value}`}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={popSpring}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    <span className={cn('h-3 w-3 rounded-full ring-1 ring-inset ring-black/10', previewAccent.className)} />
                    {previewAccent.value}
                  </m.span>
                )}
              </div>
            )}
          </div>
        </div>
        <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted-foreground">
          그림책 속 모습은 이걸 바탕으로 새로 그려져요.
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
