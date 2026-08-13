import { useState, useEffect, useRef } from 'react';
import { Character, CharacterType, CharacterWorldType, worldMetaFromPreset } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { BrandFace } from '@/components/ui/BrandFace';
import { CharacterPreviewPanel } from '@/components/ui/CharacterPreviewPanel';
import { isCompanionChatEnabled } from '@/lib/companionFlag';
// [S14] 선택지 데이터·하이드레이션 로직은 순수 lib — 컴포넌트 테스트 인프라 부재 보완
import {
  CHARACTER_TYPES,
  SIGNATURE_ITEMS,
  ACCENT_COLORS,
  hydrateSignature,
} from '@/lib/characterCreation';

/**
 * [감사 PRD-P1-001] 이름·자유입력 길이 상한.
 *
 * 종전엔 세 입력 전부 상한이 0건이었고(실측: `maxLength` 미설정 + 코드에 `slice` 0건),
 * 150자/200자가 그대로 통과했다. 이 값들은 화면에서 끝나지 않는다 — `childName`은 LLM
 * 프롬프트·TTS 합성 텍스트·표지 이미지 프롬프트로 그대로 흘러가고, 저작 팔레트의 `{이름}`
 * 토큰 치환을 통해 책 본문 문장에 박힌다. 즉 피해는 레이아웃이 아니라 **파이프라인 오염과 비용**이다.
 *
 * 잘라내기(slice)가 아니라 입력 자체를 멈추는 이유: 4~8세에게 "쓴 게 사라졌다"는 경험을
 * 주지 않기 위해서다. 조용히 더 안 써지는 쪽이 낫다.
 */
const NAME_MAX = 12;
const FREE_TEXT_MAX = 30;

interface BookCreationCardProps {
  character: Character | null;
  setCharacter: (character: Character) => void;
  onNext: () => void;
  /**
   * 채팅 진입 로그인 게이트(ADR-0026)를 **캐릭터를 채우기 전에** 예고할 것인가.
   *
   * 🔴 판정을 여기서 하지 않고 **prop으로 받는 이유**: `useAuth()`를 이 컴포넌트가 직접
   * 부르면 `@/integrations/supabase/client`가 import 그래프에 들어오고, 그 모듈은
   * `VITE_SUPABASE_URL` 부재 시 **모듈 로드 시점에 throw**한다. 이 파일에는 vitest
   * 컴포넌트 테스트(`BookCreationCard.test.tsx`)가 붙어 있고 CI에는 `.env`가 없으므로
   * 그 순간 테스트 4건이 통째로 죽는다. `StoryDetailsCard`가 `useAuth`를 직접 부르는 것은
   * 그 파일에 컴포넌트 테스트가 없기 때문이고, 여기서 흉내낼 근거가 되지 않는다.
   * 판정은 이미 `useAuth`를 갖고 있는 `HomePage`가 한다.
   *
   * 기본값 `false` — 넘기지 않으면 문구가 없다(테스트·스토리북 호출부 무영향).
   */
  showLoginNotice?: boolean;
}

type CreationStep = 'name' | 'personality';

export const BookCreationCard = ({ character, setCharacter, onNext, showLoginNotice = false }: BookCreationCardProps) => {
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

  // [T6] 프리뷰 파생값은 CharacterPreviewPanel로 이동 — 여기서는 원본 폼 상태만 넘긴다.
  // ("랜덤 원탭"은 계획서에 있었으나 사용자 결정으로 제거 — 2026-07-31 "랜덤은 필요없는데")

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
          {/* 43 = 36 × 1.2 (편집장 판정 2026-08-03). 3단계 StoryDetailsCard와 같은 값을 쓴다 —
              한쪽만 바꾸면 1·2단계와 3단계에서 얼굴이 커졌다 작아진다. */}
          <BrandFace size={43} />
          <ProgressStars total={3} current={creationStep === 'name' ? 1 : 2} />
        </div>
        {/* 부제 삭제(사용자 판정 2026-07-31) — 제목이 이미 무엇을 하는 화면인지 말한다.
            한 줄 더 얹으면 설명이지 안내가 아니고, 아래 프리뷰가 진짜 안내다. */}
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {creationStep === 'name' ? '주인공을 만들어봐요' : '시그니처를 골라요'}
        </h2>
        {/*
          🔴 [실주행 2026-08-03 · BACKLOG 전환] **벽을 투자 전에 예고한다.**
          채팅 진입 게이트(ADR-0026)는 결정 사안이고 여기서 되돌리지 않는다 — 정한 것은
          게이트의 *위치*뿐이고 **고지**는 정한 적이 없다. 결함은 순서였다: 랜딩이
          "지금 무료로 시작하기 · 카드 등록 없이 바로"라고 말해서 들어온 사람이
          이름·종류·작가이름·시그니처·색·테마·언어를 **다 채운 뒤에야** 로그인 화면을 만난다.
          투자한 다음에 오는 벽이라 이탈이 가장 비싼 자리다.

          ⚠️ 위치가 계약이다 — **첫 입력(주인공 이름)보다 위**여야 한다. `StoryDetailsCard`의
          "다음 화면에서 로그인해요"는 게이트 **직전** 안내라 이 역할을 대신하지 못한다
          (그 시점엔 이미 6개를 채웠다). 두 문구는 일이 다르다: 여기는 **왜**(저장),
          거기는 **언제 + 고른 건 안 날아간다**. 그래서 문장을 겹치지 않게 쓴다.

          ⚠️ 여기 있던 **부제는 2026-07-31 사용자 판정으로 삭제**됐다("한 줄 더 얹으면
          설명이지 안내가 아니다"). 이 줄은 그 부제의 부활이 아니다 — 제목을 풀어 쓰는
          설명이 아니라 화면 밖의 사실(로그인이 필요하다)을 알리는 고지라서, 크기도
          부제(text-sm)가 아닌 각주(text-xs muted)로 둔다.

          로그인한 사람에게는 해당 없는 문장이라 아예 렌더하지 않는다(노이즈 금지).
          시그니처 단계에서도 숨긴다 — 1회 노출이 계약이다.
        */}
        {showLoginNotice && creationStep === 'name' && (
          <p className="mt-1.5 text-xs text-muted-foreground break-keep">
            만든 이야기를 저장하려면 로그인이 필요해요
          </p>
        )}
      </div>

      {/* 라이브 조립 프리뷰 — 탭마다 즉시 반영(스프링 팝).
          [T6] 3단계(StoryDetailsCard)에서도 같은 패널을 써야 해서 컴포넌트로 추출했다.
          마크업을 복제하면 두 화면이 서로 어긋난다 — 설계 근거는 그 파일 헤더 주석. */}
      <CharacterPreviewPanel
        customType={customType}
        type={localCharacter.type}
        name={localCharacter.name}
        signatureLabel={resolvedSignatureItem}
        accentColor={localCharacter.accentColor}
      />

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* ===== Step 1: Type + Name ===== */}
        {creationStep === 'name' && (
          <>
            {/* [2026-07-31] 주인공 **이름 → 종류** 순으로 맞바꿈(구: 종류 → 이름).
                바로 위 프리뷰 카드가 "이름을 지어줄까요?"라고 묻고 있는데 정작 첫 입력이
                10칸짜리 종류 그리드였다 — 프리뷰의 질문과 첫 입력이 어긋났다.
                또 종류 그리드가 세로로 길어(2행 타일 + 직접입력) 모바일에서 이름 칸이
                한참 아래로 밀려 못 보고 지나치기 쉬웠다.
                ⚠️ 모바일 전용 `order-*`로 하지 않는다 — 시각 순서만 뒤집히고 DOM·탭 순서는
                그대로라 키보드·스크린리더 사용자가 다른 순서를 겪는다. 전 폭 동일 순서로 간다. */}
            {/* Character name */}
            <div className="space-y-2.5">
              <Label htmlFor="character-name" className="text-sm font-semibold text-foreground">주인공 이름</Label>
              <Input
                id="character-name"
                placeholder="예: 루비, 코코, 별이"
                maxLength={NAME_MAX}
                value={localCharacter.name || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, name: e.target.value })}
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
                maxLength={FREE_TEXT_MAX}
              />
            </div>

            <div className="border-t border-border/50" />

            {/* [T5 2026-07-30 CEO] 작가(아이) 이름 — **주인공 블록 아래로**(계속 유효).
                구 배치는 화면 첫 입력이 작가 이름이었는데, 이 카드의 제목은 "주인공을
                만들어봐요"이고 바로 위 프리뷰도 "내 주인공"이다. 아이 이름을 먼저 물으면
                무엇을 만드는 화면인지가 흐려진다 — 주인공(이름→종류)을 먼저 세우고,
                그 책을 누가 썼는지를 마지막에 묻는 순서가 화면의 주어와 일치한다.
                (2026-07-31에 주인공 내부 순서만 종류→이름에서 이름→종류로 바뀌었고,
                 "작가 이름은 맨 아래"라는 이 결정 자체는 그대로다.)
                표지 바이라인("작가: OO")으로 흐르는 값이라 필드 자체는 그대로 유지. */}
            <div className="space-y-2.5">
              <Label htmlFor="author-name" className="text-sm font-semibold text-foreground">작가 이름</Label>
              <Input
                id="author-name"
                placeholder="예: 민준, 서아"
                maxLength={NAME_MAX}
                value={localCharacter.authorName || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, authorName: e.target.value })}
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
                maxLength={FREE_TEXT_MAX}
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
