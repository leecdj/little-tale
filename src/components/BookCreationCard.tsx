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
import { trackFunnel } from '@/lib/funnelClient';
import { useAuth } from '@/hooks/useAuth';
import { BrandFace } from '@/components/ui/BrandFace';
import { StartSteps } from '@/components/StartSteps';
import { START_COPY, CHARACTER_LABEL_EN, LANDING_CHARACTER_VALUES, startLang } from '@/lib/landingStartCopy';
import { ChildPhotoSlot } from '@/components/ChildPhotoSlot';
import { isChildPhotoEnabled } from '@/lib/childPhotoFlag';
import { saveChildPhoto } from '@/lib/childPhotoStore';
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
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
  /** 마무리 — 확정된 주인공을 넘긴다(부모가 같은 클릭 안에서 바로 시작할 수 있게). */
  onNext: (character: Character) => void;
  /** [2026-10-08 테마 먼저] 이 카드가 2단계일 때 — 진행 별 위치, 마무리 버튼 문구, 뒤로(테마 고르기로). */
  stepCurrent?: number;
  finishLabel?: string;
  onBack?: () => void;
  /**
   * [2026-10-09 부모 1분 모드(A)] 있으면 랜딩 시작 폼의 마무리가 **입구 둘**이 된다 — 「지금 바로 동화 받기」(A · 이 콜백)와
   * 「아이와 함께 만들기」(B · `onNext`). 편집장 «둘 다 동일하게 보이지만 가치가 명확하게»: 같은 크기·같은 모양, 한 줄 가치.
   */
  onQuick?: (character: Character) => void;
  /** [2026-10-09] 랜딩 시작 폼의 책 언어 — 오른쪽 위 「한 | EN」 토글. EN이면 이 카드 문구도 영어(`landingStartCopy.ts`). */
  language?: string;
  setLanguage?: (v: string) => void;
}

type CreationStep = 'name' | 'personality';

/**
 * [2026-10-08 랜딩 개편 시연] 「시그니처를 골라요」(소품·좋아하는 색) 단계를 건너뛴다.
 * 둘 다 서버에서 optional이고(validateRequestBody), 프롬프트는 값이 없으면 그 줄을 빼고 만든다
 * (prompts/core.ts · questions.ts · generate-character-images). `false`로 돌리면 종전 흐름.
 */
export const SKIP_SIGNATURE_STEP = true;

export const BookCreationCard = ({ character, setCharacter, onNext, stepCurrent, finishLabel, onBack, onQuick, language, setLanguage }: BookCreationCardProps) => {
  const lang = startLang(language ?? 'ko');
  /** 아이 사진(선택) — 고르면 주인공을 아이 얼굴로 그린다(`childPhotoFlag.ts`). */
  const showPhoto = isChildPhotoEnabled();
  const [childPhoto, setChildPhoto] = useState<string | undefined>(undefined);
  const copy = START_COPY[lang];
  const [creationStep, setCreationStep] = useState<CreationStep>('name');
  const [localCharacter, setLocalCharacter] = useState<Partial<Character>>(character || {});
  // [S14] 재마운트 하이드레이션 — HomePage가 테마 스텝 전환 시 이 카드를 언마운트하므로,
  // 로컬 상태를 character prop에서 역매핑해 복원한다. 안 하면 "왕관 골랐던 아이가
  // 뒤로 갔다 오면 시그니처가 비는" 기존 결함(설계검토 실증) 그대로.
  const [customType, setCustomType] = useState(character?.customTypeDescription ?? '');
  /**
   * [2026-10-09 편집장 «캐릭터 직접 입력은 없고 캐릭터는 다 보이게»] 랜딩 시작 폼(`finishLabel`)에서는
   * 모습 타일 열 개를 **전부** 보이고 «직접 입력» 칸은 **없앤다** — 시작까지의 칸 수를 줄인다(이름 1칸 + 탭 1번).
   * 다른 진입(편집 등)은 종전 그대로 직접 입력이 있다. 진행 중 세션에서 직접 입력 값이 하이드레이션돼도
   * `customType`은 그대로 실려 간다(칸만 안 보인다).
   */
  const allowCustomType = !finishLabel;
  /** 입구 카드를 이름·누구 없이 눌렀다 — 무엇이 비었는지 한 줄로 알린다. */
  const [needName, setNeedName] = useState(false);
  const { isLoggedIn, loading: authLoading } = useAuth();
  /**
   * [계측 2026-10-08] 폼에 **처음 손을 댄 순간**(이름·모습·직접 입력 중 무엇이든 마운트 때 값에서 바뀜).
   * 세션 1회는 `trackFunnel`이 지킨다. 마운트 때 이미 채워진 값(로그인 왕복 복원)은 손댄 것으로 세지 않는다.
   */
  const initialFormRef = useRef(`${character?.name ?? ''}|${character?.type ?? ''}|${character?.customTypeDescription ?? ''}`);
  useEffect(() => {
    const now = `${localCharacter.name ?? ''}|${localCharacter.type ?? ''}|${customType}`;
    if (now !== initialFormRef.current) trackFunnel('creation_form_started');
  }, [localCharacter.name, localCharacter.type, customType]);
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

  /* [이름 한 칸 2026-10-05 · 편집장] 종전엔 「주인공 이름」과 「작가 이름」 두 칸이었고
     companion 챗이 켜지면 작가 이름까지 필수였다. 이제 한 칸이 둘을 다 채우므로
     조건도 하나다 — `authorName`은 아래 입력에서 `name`과 같은 값으로 흐른다. */
  const canProceedToPersonality = (localCharacter.type || customType) && !!localCharacter.name?.trim();
  const resolvedSignatureItem =
    (selectedSignatureIndex !== null && !customSignatureItem
      ? SIGNATURE_ITEMS[selectedSignatureIndex]?.label
      : customSignatureItem.trim()) || '';
  const canFinish =
    !!canProceedToPersonality &&
    (SKIP_SIGNATURE_STEP || (resolvedSignatureItem.length > 0 && !!localCharacter.accentColor));

  const handleGoToPersonality = () => {
    if (!canProceedToPersonality) return;
    /**
     * [Q1 무음 2026-08-29 → **은퇴 2026-09-05**] 여기서 Q1 인사 «접두부»를 미리 굽고 있었다.
     *
     * 근거였던 것: 인사 접두부(«안녕 OO! 나는 XX!»)에 이름이 들어 전역 씨딩이 불가했고,
     * 그래서 Q1만 매 세션 콜드로 구워져 대기 상한을 넘겼다(ADR-0046).
     * ADR-0048이 화자를 밀리로 고정하면서 **인사에 토큰이 0개**가 됐다 — 그 순간
     * `nameHeadCount`가 늘 0이 되어 서버가 `turnSplit`을 안 싣고, 선굽기는
     * «split이 없으면 굽지 않는다»에 걸려 **한 장도 굽지 않으면서 story-questions POST만
     * 매번 쏘고 있었다**(라이브 응답으로 확인). 그래서 함수째 걷었다.
     *
     * 🔴 인사에 변수를 다시 넣으면 그날로 Q1 무음이 돌아온다 — `chatTurnTtsWiring.test.ts` ⑨가
     *    그 불변식을 전 테마·전 시드로 지킨다. 되살릴 땐 ADR-0046을 먼저 읽을 것.
     */
    setCreationStep('personality');
  };

  // [T6] 프리뷰 파생값은 CharacterPreviewPanel로 이동 — 여기서는 원본 폼 상태만 넘긴다.
  // ("랜덤 원탭"은 계획서에 있었으나 사용자 결정으로 제거 — 2026-07-31 "랜덤은 필요없는데")

  const handleFinish = (deliver: (c: Character) => void = onNext) => {
    if (!canFinish) return;
    /* 사진(선택)을 초상 생성까지 들고 간다 — 사진을 안 넣었으면 예전 사진을 지운다(`childPhotoStore`). */
    if (finishLabel) saveChildPhoto(showPhoto ? childPhoto : undefined);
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
      /* [이름 한 칸 2026-10-05] 🔴 **하이드레이션 경로를 여기서 닫는다**(검수 지적).
         `onChange`만으로는 부족하다 — 배포 경계를 넘긴 진행 중 세션처럼 `character` prop이
         **두 칸 시절 값**(name≠authorName)으로 채워진 채 마운트되면, 아이가 이름 칸을
         다시 안 적는 한 그 차이가 그대로 올라간다. 이름이 하나인 지금은 `name`이 정본이다. */
      authorName: (localCharacter.name ?? localCharacter.authorName ?? '').trim() || undefined,
      type: presetType,
      customTypeDescription: hasCustom ? customTrim : undefined,
      ...world,
      signatureItem: resolvedSignatureItem,
      accentColor: localCharacter.accentColor,
    };
    setCharacter(finalCharacter as Character);
    deliver(finalCharacter as Character);
  };

  /* [2026-09-23 · 편집장 결정 C3] `shadow-xl` + **흰 링**.
   * 🔴 그림자가 없던 것은 판정이 아니라 **잔재**다 — 2026-03-26 `gpt-engineer-app[bot]`이
   * 「Removed shadow-card from UI」로 10개 파일에서 일괄 제거했고, 지운 자리에 빈칸 두 칸이
   * 남아 있었다. DESIGN.md §7.2 카드 규격은 줄곧 `shadow-lg`를 적어 두고 있었다.
   * 🔴 `shadow-xl` 혼자서는 **거의 티가 안 난다** — 그림자 토큰이 얕고(최대 투명도 0.10)
   * 카드와 페이지 바탕의 명도차가 2%뿐이라서다. 히어로 `.hero-panel` 색면과 **한 쌍**이다.
   * `ring-card`(흰 링)가 배경에서 «오려낸» 테두리를 만든다 — 링은 보더 바깥, 그림자 안쪽에
   * 그려지므로 기존 `border-border/60` 실선을 그대로 둔 채 겹쳐 쓸 수 있다.
  */
  const nameField = (
            <div className="space-y-2.5">
              {/* [2026-10-07 편집장] 「네 이름」 → **「너의 이름」**. 뜻은 같지만 「네」는 소리 내
                  읽을 때 「내」와 구별이 안 가고(부모가 아이에게 읽어 주는 칸이다), 글자로도
                  한 음절이라 라벨이 명령처럼 툭 끊긴다. 「너의」가 아이에게 건네는 말투다. */}
              {/* [2026-10-09 편집장] 「너의 이름」 → **「나의 이름」** — 아이가 주인공인 동화라 아이 목소리(1인칭)로 묻는다(아래 「나는 누구?」와 한 쌍). */}
              <Label htmlFor="character-name" className="text-base font-semibold text-foreground">{finishLabel ? copy.nameLabel : '나의 이름'}</Label>
              <Input
                id="character-name"
                placeholder={finishLabel ? copy.namePlaceholder : '예: 민준, 서아'}
                maxLength={NAME_MAX}
                value={localCharacter.name || ''}
                onChange={(e) => {
                  /* [2026-10-09 계측] 이름 칸 첫 입력(세션 1회) — 「이름에서 나갔나 / 시작 직전에 나갔나」를 가른다. */
                  if (e.target.value.trim()) trackFunnel('name_entered');
                  setLocalCharacter({ ...localCharacter, name: e.target.value, authorName: e.target.value });
                }}
              />
              {/* 🪦 「이 이름으로 주인공이 되고, 표지에 「작가」로도 적혀요.」 — **뺐다**
                  (편집장 2026-10-07 「이거 다 모바일 데스크탑 없애자」. 폭으로 가르지 말고
                   **양쪽 다** 없애라는 뜻이라 반응형 숨김이 아니라 삭제다).

                  이 줄은 원래 「무엇에 쓰이는 이름인지」를 말해 주려고 있었다(편집장 B안).
                  그 역할은 같은 날 라벨이 **「네 이름」 → 「너의 이름」**으로 바뀌면서
                  **라벨 자신에게 넘어갔다** — 「너의」가 이미 「아이 본인의 이름」을 말한다.
                  설명이 남아 있으면 첫 화면 첫 칸에서 같은 말을 두 번 하는 셈이다.

                  🔴 되살리려거든 그 전제부터 확인할 것: 라벨이 다시 「주인공 이름」류로
                     돌아갔다면 이 줄이 필요하다. 라벨이 「너의 이름」인 한은 중복이다. */}
            </div>
  );

  return (
    <div ref={rootRef} className="w-full bg-card rounded-xl border border-border/60 shadow-xl ring-4 ring-card overflow-hidden scroll-mt-20">
      {/* [2026-10-10] 랜딩 시작 폼의 걸음 띠는 카드 머리를 가장자리까지 쓴다(QuickThemePicker와 같은 자리). */}
      {finishLabel && <StartSteps current={2} lang={lang} />}
      {/* Header — compact, clean */}
      <div className={finishLabel ? 'px-5 sm:px-6 pt-4 sm:pt-5' : 'px-5 sm:px-6 pt-5 sm:pt-6 pb-4'}>
        {!finishLabel && <div className="flex items-center gap-3 mb-3">
          {/* 43 = 36 × 1.2 (편집장 판정 2026-08-03). 3단계 StoryDetailsCard와 같은 값을 쓴다 —
              한쪽만 바꾸면 1·2단계와 3단계에서 얼굴이 커졌다 작아진다. */}
          {/* [2026-10-09 편집장 «1·2단계 스타일 통일»] 랜딩 시작 폼(`finishLabel`)에서는 얼굴·별 대신 첫 화면과 같은 세 걸음 띠. */}
          <BrandFace size={43} />
          <ProgressStars total={SKIP_SIGNATURE_STEP ? 2 : 3} current={stepCurrent ?? (creationStep === 'name' ? 1 : 2)} />
        </div>}
        {/* 부제 삭제(사용자 판정 2026-07-31) — 제목이 이미 무엇을 하는 화면인지 말한다.
            한 줄 더 얹으면 설명이지 안내가 아니고, 아래 프리뷰가 진짜 안내다. */}
        {/* [2026-10-09 편집장 «「나는 어떤 주인공일까?」 없애자 — 복잡해 보인다»] 랜딩(finishLabel)에선 제목을 두지 않는다 —
            걸음 띠 「② 주인공 만들기」가 이미 무엇을 하는 칸인지 말하고, 바로 아래 「나의 이름」이 첫 질문이다. */}
        {!finishLabel && (
          <h2 className="text-xl sm:text-2xl font-bold text-foreground">
            {creationStep === 'name' ? '이야기 주인공을 정해볼까요?' : '시그니처를 골라요'}
          </h2>
        )}
      </div>

      {/* 라이브 조립 프리뷰 — 탭마다 즉시 반영(스프링 팝).
          [T6] 3단계(StoryDetailsCard)에서도 같은 패널을 써야 해서 컴포넌트로 추출했다.
          마크업을 복제하면 두 화면이 서로 어긋난다 — 설계 근거는 그 파일 헤더 주석. */}
      {/* [2026-10-08 편집장 «내 주인공 / 이름이 뭐예요? — 없애자»] 랜딩 시작 폼(2단계, `finishLabel`이 있는 자리)에서는
          조립 프리뷰를 걷는다 — 바로 아래 이름 칸과 모습 타일이 같은 일을 하고, 카드가 그만큼 짧아진다.
          다른 진입(편집 등)은 종전 그대로. */}
      {!finishLabel && (
        <CharacterPreviewPanel
          customType={customType}
          type={localCharacter.type}
          name={localCharacter.name}
          signatureLabel={resolvedSignatureItem}
          accentColor={localCharacter.accentColor}
        />
      )}

      {/* [2026-09-23 · 편집장 「height는 줄이고 width를 늘려서 깔끔하게」]
          - 블록 사이 구분선 3개를 **걷었다**. 라벨이 이미 블록을 가르고 있어 선은 중복이었고,
            DESIGN.md가 경계하는 «테두리 상자»를 카드 안에 세 번 더 만들고 있었다.
            선 하나가 먹던 세로는 2px가 아니라 **22px**다(선 2px + `space-y` 간격이 한 번 더).
          - 리듬 `space-y-5`(20px) → `space-y-4`(16px). 선이 사라져 블록 경계가 간격만으로
            읽히므로 지나치게 벌리면 덩어리가 흩어진다.
          🔴 **2026-10-05에 그 결정이 뒤집혔다** — 편집장이 「작가 이름과 주인공 이름을 합쳐
             아이 이름 하나로」로 정했다. 그래서 블록은 둘이다(이름 → 종류). T5(2026-07-30)의
             「작가 이름은 맨 아래」는 **칸이 둘일 때의 결정**이었고, 칸이 하나가 된 지금은
             적용 대상이 없다. 그 경위는 아래 이름 입력 주석에 옮겨 적었다. */}
      <div className="px-5 sm:px-6 pb-6 space-y-4">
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
            {/* [이름 한 칸 2026-10-05 · 편집장 결정] 「작가 이름 + 주인공 이름 = 아이 이름」.
                종전엔 칸이 둘이었다 — 주인공 이름(예: 루비·코코·별이 = 반려동물 결)과
                작가 이름(예: 민준·서아 = 아이 결)이 따로였고, 아이가 둘을 다 적어야 했다.
                이제 한 칸이다: **아이가 자기 이름을 적으면 그 이름이 주인공이 되고 표지의
                작가도 된다.** 그래서 라벨·예시·도움말을 아이 이름 쪽으로 다 옮겼다 —
                예시가 「루비, 코코」로 남아 있으면 아이가 반려동물 이름을 적는다.
                ⚠️ `authorName`에 **같은 값을 같이 넣는다.** 그 필드를 읽는 자리가 29곳이고
                   (표지 「○○ 작가」·앞 면지 「○○ 작가님께」·결제창 「○○ 작가의 동화책」·
                   부모 프레임 「○○의 책」) 모델을 바꾸면 그 전부와 DB·공유링크까지 번진다.
                   값만 합치면 **소비부는 하나도 안 건드린다**(가장 좁은 변경). */}
            {!finishLabel && nameField}

            {/* Character type grid — 5 columns, generous touch targets */}
            <div className="space-y-2.5">
              {/* [카피 2026-10-07 · 편집장 A안] 「주인공 종류」 → 「내 주인공 모습」.
                  「종류」는 분류하는 말이라 **아이가 자기 주인공을 고르는 행위**와 결이 달랐다.
                  🔴 편집장 지시는 「내 주인공 외모」였고, 「외모」(外貌)가 한자어라
                     4~5세가 모른다고 이견을 냈다 → **A안 「모습」으로 확정**(2026-10-07).
                     같은 뜻이면서 유아가 아는 말이다. 「외모」로 되돌리지 말 것. */}
              {/* [2026-10-09 편집장] 랜딩에선 「나는 누구?」 — 아이가 주인공인 동화라 «내 주인공»이 아니라 «나»다(1차 「내 주인공은 누구?」).
                  「모습」은 타일 그림(아이콘) 그대로 나온다고 읽혀 빠졌다(«이모지처럼 나올 것 같다»). */}
              <Label className="text-base font-semibold text-foreground">{finishLabel ? copy.whoLabel : '내 주인공 모습'}</Label>
              {/* [2026-08-16] 데스크탑만 **그림 32 → 40 · 라벨 12 → 14px**(편집장 지시).
                  93px 타일 안에서 내용이 50px밖에 안 써서 그림이 작아 보였다 — 글리프 작화 원칙도
                  "40px 안팎에서 읽혀야 한다"(CharacterGlyph.tsx 주석)로 40이 원래 기준선이다.
                  ⚠️ **박스는 그대로 둔다** — aspect-square라 칸 크기는 폭이 정하고, 여기서 키운 건 내용뿐.
                  `sm:p-2`(10→8px)는 취향이 아니라 안 넘치게 하는 조건이다: 가장 좁은 데스크탑인
                  1024px에서 타일 80 → 안쪽 60px인데 40+2+20 = 62라 기본 p-2.5로는 2px 넘친다(실측).
                  라벨은 SelectableTile 공용 span이라 `labelClassName`으로만 키운다 — `className`은
                  버튼에 붙어서 글자를 못 바꾸고, 공용 컴포넌트를 고치면 시그니처·색·테마 타일이 같이 커진다.
                  모바일(<640)은 한 글자도 안 건드린다 — 폰에서는 타일이 57px라 지금이 이미 꽉 찬다. */}
              {/* 🔴 아래 타일의 `sm:aspect-square`를 걷었다(2026-09-23). 정사각 구속은 **폭이
                  커지면 높이가 같이 커진다** — 히어로 카드를 549 → 674px로 넓히자 타일이 94 →
                  119px이 되어 카드가 오히려 **50px 더 길어졌다**(실측). 편집장 지시는 「height는
                  줄이고 width를 늘려서」였으므로 정확히 반대로 간 셈이다.
                  ⇒ 높이는 내용(아이콘 40 + 라벨 + 패딩)이 정하고 `min-h`가 바닥만 잡는다.
                     폭이 더 늘어도 높이는 그대로다. 아래 signature 타일도 같은 이유로 함께 풀었다. */}
              {/* [2026-10-09 편집장 «공룡·토끼·곰·여우 빼고»] 랜딩은 6종 3×2 — 칸이 커져 누르기 쉽다. 다른 진입은 10종 그대로. */}
              <div className={cn(finishLabel && showPhoto && "grid grid-cols-[minmax(0,1fr)_34%] gap-2.5")}>
              <div className={cn("grid gap-2", finishLabel ? "grid-cols-3" : "grid-cols-5")}>
                {(finishLabel ? CHARACTER_TYPES.filter((c) => LANDING_CHARACTER_VALUES.includes(c.value)) : CHARACTER_TYPES).map(({ value, label }, index) => (
                  <SelectableTile
                    key={value}
                    selected={localCharacter.type === value && !customType}
                    onClick={() => {
                      setLocalCharacter({ ...localCharacter, type: value });
                      setCustomType('');
                    }}
                    icon={<CharacterGlyph name={value} className="h-7 w-7 sm:h-10 sm:w-10" />}
                    selectedTone={finishLabel ? "ring" : undefined}
                    label={finishLabel && lang === 'en' ? CHARACTER_LABEL_EN[value] ?? label : label}
                    labelClassName="text-sm sm:text-base"
className="sm:min-h-[88px] sm:p-2"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  />
                ))}
              </div>
              {/* [2026-10-09 편집장 «왼쪽에 캐릭터, 오른쪽에 아이 사진 올리기 optional»] 사진 + 모습 = 그 모습의 아이 얼굴. */}
              {finishLabel && showPhoto && (
                <ChildPhotoSlot value={childPhoto} onChange={setChildPhoto} lang={lang} />
              )}
              </div>
              {allowCustomType && (
                <Input
                  value={customType}
                  onChange={(e) => {
                    setCustomType(e.target.value);
                    if (e.target.value) setLocalCharacter({ ...localCharacter, type: undefined });
                  }}
                  className="border-dashed border-primary/60 bg-muted/30"
                  placeholder="또는 직접 입력 (예: 꽃잎 옷을 입은 요정)"
                  maxLength={FREE_TEXT_MAX}
                />
              )}
            </div>
            {/* [2026-10-10 편집장 «사진 먼저 넣고 그 밑에 이름»] 랜딩 시작 카드는 «나는 누구?»(캐릭터 · 사진) → 이름 순서.
                사진을 고른 순간 기본 주인공을 미리 그리기 시작하므로(`childPhotoBase.ts`) 이름을 쓰는 동안 그림이 끝난다. */}
            {finishLabel && nameField}

            {/* [2026-10-09 편집장 «좋아하는 색 선택은 없애»] 랜딩 시작 폼의 좋아하는 색 줄을 걷었다 — 칸을 줄인다.
                초상은 색 없이도 그려진다(색은 선택값이었다). */}

            {/* Next button — full width, prominent. 테마 먼저 흐름에선 뒤로(테마) + 마무리 문구. */}
            {/* [2026-10-08 테마 먼저] 이 카드가 마지막 단계일 때 — 로그인 전 안심 한 줄을 시작 버튼 바로 위에.
                위치·문구는 종전 StoryDetailsCard 마지막 단계의 것을 그대로 옮겼다(PR#1178 되돌림 판정 — 버튼 바로 위). */}
            {/* [2026-10-09 편집장 «너무 복잡하다»] 「고른 주인공 그대로 이어가요」(로그인 전 안심 줄)는 랜딩에서 걷었다 —
                바로 위 「고른 친구와 색으로 동화책 주인공을 그려요」와 같은 말을 두 번 했다. 다른 진입엔 원래 없던 줄이다. */}
            {onQuick && needName && !canProceedToPersonality && (
              <p role="status" className="text-center text-sm font-bold text-primary break-keep">
                {!localCharacter.name?.trim() ? copy.needName : copy.needWho}
              </p>
            )}
            {onQuick && (
              <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={copy.modeAria}>
                {([
                  { key: 'quick', title: copy.quickTitle, value: copy.quickValue, go: () => handleFinish(onQuick) },
                  { key: 'together', title: copy.togetherTitle, value: copy.togetherValue, go: () => handleFinish() },
                ] as const).map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => {
                      /* [2026-10-09 편집장 «이름을 써야 밝아지는데 잘 안 보인다»] 흐리게 잠그지 않는다 — 늘 또렷하게 두고,
                         이름(또는 누구)이 비었으면 눌렀을 때 그 칸으로 데려가 한 줄로 알려 준다. */
                      if (!canProceedToPersonality) {
                        setNeedName(true);
                        const el = document.getElementById("character-name") as HTMLInputElement | null;
                        if (!localCharacter.name?.trim()) { el?.focus(); el?.scrollIntoView({ block: "center", behavior: "smooth" }); }
                        return;
                      }
                      /* [2026-10-10 편집장 실기 «스텝에서 노래가 안 들린다»] iOS는 소리를 **탭 그 순간**에만 열어 준다 —
                         대기 화면에서 BGM을 켜면 제스처 밖이라 막혔다. 챗 시작 게이트(ChatStartGate)와 같은 해제를 여기서. */
                      unlockAudioOnGesture();
                      o.go();
                    }}
                    /* [2026-10-09 편집장 «처음부터 클릭되어 있는 것처럼 보인다 — 잘 보여도 그렇게 되면 안 된다»]
                       브랜드 면(테두리·배경 채움)은 «고른 상태»의 언어라 걷었다. 중립 면 + 오른쪽 › 배지 =
                       1단계 테마 타일과 같은 «누르면 넘어간다» 신호. 눈에 띄는 것은 배지가 맡는다. */
                    /* [2026-10-10 편집장 «버튼을 다른 색으로 — 지금 너무 지저분하다, 1분·15분을 메인으로»]
                       두 버튼 **각자 다른 색**(1분 = 금빛 · 15분 = 보랏빛)으로 둘 다 칠한다 — 한쪽만 칠하면 «이미 골라진 것»처럼 보였다(2026-10-09).
                       큰 글씨 = 시간, 작은 글씨 = 할 일. */
                    className={cn(
                      'relative flex min-h-[84px] flex-col items-start justify-center gap-0.5 rounded-xl p-3 text-left shadow-md transition-transform hover:-translate-y-0.5 active:scale-[.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50',
                      o.key === 'quick'
                        ? 'bg-[linear-gradient(135deg,hsl(43_95%_66%),hsl(32_92%_60%))] text-[hsl(30_45%_14%)]'
                        : 'bg-[linear-gradient(135deg,hsl(262_55%_52%),hsl(285_50%_46%))] text-white',
                    )}
                  >
                    <span className="text-2xl font-black leading-none tracking-tight">{o.title}</span>
                    <span className={cn('text-[13px] font-semibold leading-snug break-keep', o.key === 'quick' ? 'text-[hsl(30_45%_14%)]/80' : 'text-white/85')}>{o.value}</span>
                    {/* [2026-10-10] 화살표를 오른쪽 위 모서리로 — «아이가 직접 만들기»가 360px에서도 한 줄로 들게 글자 폭을 비운다. */}
                    <span aria-hidden className={cn('absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full', o.key === 'quick' ? 'bg-[hsl(30_45%_14%)]/15' : 'bg-white/20')}>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
            {/* [2026-10-10 편집장] 두 입구 아래 «어느 쪽이든 …» 한 줄은 삭제 — 버튼 글씨가 차이를 말한다. */}
            {onQuick && onBack && (
              <button
                type="button"
                onClick={() => {
                  setCharacter({ ...localCharacter, customTypeDescription: customType.trim() || undefined } as Character);
                  onBack();
                }}
                className="mx-auto flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft aria-hidden className="h-4 w-4" /> {copy.back}
              </button>
            )}
            {!onQuick && (
            <div className="flex gap-3">
              {onBack && (
                <Button
                  onClick={() => {
                    /* 뒤로 가도 적던 것을 잃지 않게 — 초안을 부모 상태에 맡겨 두면 다시 올 때 하이드레이션된다. */
                    setCharacter({ ...localCharacter, customTypeDescription: customType.trim() || undefined } as Character);
                    onBack();
                  }}
                  variant="outline" size="lg" className="px-4" aria-label="이야기 방향 다시 고르기">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              )}
              <Button
                onClick={SKIP_SIGNATURE_STEP ? () => handleFinish() : handleGoToPersonality}
                disabled={!canProceedToPersonality}
                size="lg"
                variant="hero" className="flex-1 w-full font-bold shadow-md"
              >
                {finishLabel ?? '다음으로'}
                <ArrowRight className="ml-1 w-4 h-4" />
              </Button>
            </div>
            )}
          </>
        )}

        {/* ===== Step 2: Signature Item + Color ===== */}
        {creationStep === 'personality' && (
          <>
            {/* Signature item */}
            <div className="space-y-2.5">
              <Label className="text-base font-semibold text-foreground">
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
className="sm:min-h-[88px]"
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
                className="border-dashed border-primary/60 bg-muted/30"
              />
            </div>

            {/* Accent color */}
            <div className="space-y-2.5">
              <Label className="text-base font-semibold text-foreground">
                좋아하는 색
              </Label>
              {/* [2026-08-14] 모바일만 **5열 고정 그리드 = 정확히 2줄**(편집장 지시).
                  `flex-wrap`은 폭에 따라 3~4개씩 접혀 390px에서 4줄 + 마지막 줄 1개짜리
                  찢어진 끝이 났다(색이 10개라 3·4로 나누면 항상 나머지가 생긴다).
                  10 ÷ 5 = 2 — 열 수를 고정하는 것만이 줄 수를 고정한다.
                  칩은 58px 칸에 맞춰 좁힌다(패딩·간격·글자 — 아래 `labelClassName`). 위 두 섹션
                  (종류·시그니처)도 5열이라 세로선이 맞는다. 데스크탑은 폭이 남으므로 불변. */}
              <div className="grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                {ACCENT_COLORS.map((c) => (
                  <SelectableTile
                    key={c.value}
                    layout="chip"
                    selected={localCharacter.accentColor === c.value}
                    onClick={() => setLocalCharacter((prev) => ({ ...prev, accentColor: c.value }))}
                    className="justify-center gap-1 px-1 sm:gap-2 sm:px-3"
                    // [2026-08-14] 폰에서만 한 단계 작게(14→12px, 편집장 지시). 58px 칸에
                    // 14px 두 글자는 좌우 여백이 거의 안 남아 칩이 꽉 찬 상자로 읽혔다.
                    // 버튼 className으로는 못 바꾼다 — 글자는 자식 span의 `text-sm`이다.
                    labelClassName="text-sm sm:text-base"
                    icon={<span className={cn("w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 rounded-full", c.className)} />}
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
                onClick={() => handleFinish()}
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
