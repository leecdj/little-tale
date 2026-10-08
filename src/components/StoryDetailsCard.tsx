import { useEffect, useRef, useState } from 'react';
import { Character } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Globe } from 'lucide-react';
import { SelectableTile } from '@/components/ui/SelectableTile';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { trackFunnel } from '@/lib/funnelClient';
import { BrandFace } from '@/components/ui/BrandFace';
import { useAuth } from '@/hooks/useAuth';
import { SKIP_SIGNATURE_STEP } from '@/components/BookCreationCard';
import { STORY_THEMES } from '@/lib/storyThemes';

interface StoryDetailsCardProps {
  /** 테마 먼저 흐름(first)에선 아직 주인공이 없다. */
  character?: Character | null;
  /** [2026-10-08 테마 먼저] 첫 단계로 쓸 때 — 진행 별 1, 뒤로 없음, 버튼 「다음으로」, 로그인 안내 줄 없음. */
  first?: boolean;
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
 *
 * 🔴 목록 본체는 `src/lib/storyThemes.ts`로 옮겼다 — 랜딩이 같은 목록을 쓰기 시작했고,
 *    복제하면 테마 이름을 고칠 때 한쪽만 고쳐진다. 여기서는 읽기만 한다.
 */
const THEMES = STORY_THEMES;

// ⚠️ 국기는 DESIGN.md §9 이모지 금지의 **유일한 명시적 예외**(2026-07-26 사용자 확정).
// 국가/언어 식별은 국기가 가장 빠르고, 대체할 자체 아이콘 세트가 없다. §9에 예외로 기록됨.
/**
 * 🔴 **한국어·영어 둘만 연다**(편집장 확정 2026-08-24).
 *
 * 종전엔 다섯이 떠 있었는데 **책을 실제로 그 언어로 만들 수 있는 것은 둘뿐**이었다 —
 * 본문은 결정론 저작이라 언어마다 사람이 옮겨야 하고(`docs/content/book-prose-candidates/<lang>/`),
 * 부록은 그 언어의 낱말 사전과 놀이가 따로 있어야 한다(`wordDictionaryEn.ts`).
 * 나머지 셋은 고르면 **조용히 한국어 책이 나왔다** — 부모가 일본어를 기대하고 결제하는 자리라
 * 표시광고 축이다. 지금은 못 만드는 것을 안 내건다.
 *
 * 되돌리는 법: 그 언어의 저작이 끝나면(절차 = `docs/content/theme-pipeline.md`) 여기에
 * 한 줄 더하고 `bookTypes.ts`의 `StoryLanguage`와 `_shared/constants.ts`의
 * `LANGUAGE_CONFIG`를 함께 늘린다. 셋이 어긋나면 화면이 약속을 어긴다.
 */
const LANGUAGES = [
  { value: 'ko', label: '한국어', flag: '🇰🇷' },
  { value: 'en', label: 'English', flag: '🇺🇸' },
];

export const StoryDetailsCard = ({
  character,
  theme,
  setTheme,
  language,
  setLanguage,
  onBack,
  onStartStory,
  first = false,
}: StoryDetailsCardProps) => {
  const [localTheme, setLocalTheme] = useState(theme);
  /* [계측 2026-10-08 테마 먼저] 첫 단계면 «폼 첫 손대기»는 테마 고르기다 — 마운트 때 값에서 바뀌면 센다(세션 1회). */
  const initialThemeRef = useRef(theme);
  useEffect(() => {
    if (first && localTheme && localTheme !== initialThemeRef.current) trackFunnel('creation_form_started');
  }, [first, localTheme]);
  const [localLanguage, setLocalLanguage] = useState(language || 'ko');
  // 게이트 예고 문구를 로그인 안 한 사람에게만 보인다 (아래 렌더 주석 참조).
  const { isLoggedIn, loading: authLoading } = useAuth();

  /**
   * [감사 PRD-P0-001] 시작 연타 가드.
   *
   * 4~8세는 화면이 안 바뀌면 반드시 연타한다 — 이건 엣지 케이스가 아니라 기본 조작이다.
   * 가드가 없을 때 3연타 실측 결과: `story-questions` 3콜 + TTS 프리페치 3배치
   * (앞 2배치는 sessionStorage 덮어쓰기로 고아가 된다 — `q1VoicePrefetch.ts` 참조).
   *
   * ⚠️ 영구 잠금이 아니라 안전 해제를 둔다. `onStartStory`는 세 갈래(스튜디오 이동 /
   * 로그인 이동 / 세션 해석 대기 후 재개)인데, 마지막 갈래는 **이 컴포넌트가 마운트된 채**
   * 진행되므로 영구 잠금이면 세션 해석이 실패했을 때 죽은 버튼이 된다.
   *
   * ⚠️ 가드는 **state가 아니라 ref로 판정한다.** state는 다음 렌더에서야 바뀌므로 같은 tick에
   * 들어온 연타를 못 막는다(실측 2026-08-01: state 가드만 뒀을 때 3연타가 전부 통과했다).
   * state는 라벨 표시용으로만 쓴다.
   */
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);
  const releaseTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current); }, []);

  const handleSubmit = () => {
    if (!localTheme || !localLanguage) return;
    if (first) { setTheme(localTheme); setLanguage(localLanguage); onStartStory(localTheme, localLanguage); return; }
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    releaseTimerRef.current = window.setTimeout(() => { startingRef.current = false; setStarting(false); }, 3000);
    setTheme(localTheme);
    setLanguage(localLanguage);
    onStartStory(localTheme, localLanguage);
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
  return (
    <div className="w-full bg-card rounded-xl border border-border/60 shadow-xl ring-4 ring-card overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          {/* 43 = 36 × 1.2 — 1·2단계 BookCreationCard와 같은 값(그쪽 주석 참조) */}
          <BrandFace size={43} />
          <ProgressStars total={SKIP_SIGNATURE_STEP ? 2 : 3} current={first ? 1 : SKIP_SIGNATURE_STEP ? 2 : 3} />
        </div>
        {/* [T6 2026-07-30 CEO] 부제 "어떤 이야기를 만들어볼까요?" 삭제 — 제목이 이미 무엇을
            하는 화면인지 말한다(1·2단계에서 같은 이유로 이미 지운 줄이다). 그 자리는
            아래 주인공 프리뷰가 가져간다: 방금 만든 주인공이 사라지지 않고 3단계까지
            따라와야 아이가 "내가 만든 애의 이야기를 고르는 중"으로 읽는다. */}
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          이야기 방향을 정해요
        </h2>
      </div>

      {/* 🔴 **3단계에는 주인공 프리뷰를 띄우지 않는다**(편집장 2026-09-23 「step 3에는 필요시
          『내 주인공 / 루비 / 리본 / 빨강 / 이야기를 시작하면…』 이거는 안 보여도 돼」).

          이건 미감이 아니라 **히어로 높이를 정하는 자리**라서 중요하다. 히어로 그리드의
          `lg:min-h`는 «가장 큰 카드»가 정하는데, 그 카드가 줄곧 **이 3단계 카드**였다
          (실측 1024: 1단계 831 · 2단계 809 · **3단계 918**). 즉 1단계 카드를 아무리 줄여도
          히어로는 안 줄어들었다 — 줄이려면 여기를 줄여야 했다.
          이 프리뷰 블록이 **160px**를 먹고 있었으므로, 걷으면 3단계가 918 → **758**이 되고
          그때부터 최대치는 1단계(831)가 된다. 그래서 `min-h`를 960 → **880**으로 내렸다.

          ⚠️ 잃는 것: 마지막 단계에서 «내가 만든 주인공»을 다시 확인할 자리가 없어진다.
             1·2단계에는 그대로 있고, 3단계는 이야기 유형·언어만 고르는 화면이 된다.
          ⚠️ 되살리면 `min-h`도 **같이** 960으로 되돌릴 것 — 안 되돌리면 3단계에서 카드가
             바닥값을 넘어 왼쪽 글 열이 카드 높이에 다시 묶인다(HomePage의 그 주석).
          🔴 「작가 이름을 3단계 맨 끝으로」는 **채택하지 않았다** — 이 카드가 높이를 정하는
             자리라 여기로 옮기면 3단계가 758 → 856이 되어 `min-h`를 880이 아니라 900까지밖에
             못 내린다. 1단계만 짧아지고 **히어로는 오히려 덜 줄어든다**(실측 기반 계산). */}

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* Theme */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground">이야기 유형</Label>
          {/* [2026-10-08 편집장 «테마 타일이 쓸데없이 크다 — 2단계(주인공 모습)와 같은 크기로»]
              큰 배경 그림 타일(200px 정사각) → 2단계 주인공 타일과 **같은 물건**: 아이콘(그 테마 그림을 작은 동그라미로) +
              라벨, 같은 글자·패딩·최소 높이. 6개를 한 줄에 둔다(폰도 한 줄 — 편집장 종전 지시 «테마 1row»). */}
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
            {THEMES.map((t, index) => (
              <SelectableTile
                key={t.value}
                selected={localTheme === t.value}
                onClick={() => setLocalTheme(t.value)}
                icon={<img src={t.image} alt="" aria-hidden className="h-7 w-7 min-w-7 sm:h-10 sm:w-10 sm:min-w-10 shrink-0 rounded-full object-cover" />}
                label={t.label}
                labelClassName="text-sm sm:text-base"
                className="sm:min-h-[88px] sm:p-2"
                style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Language */}
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-primary" /> 이야기 언어
          </Label>
          {/*
            🔴 **«동화책 언어»가 아니다** (편집장 확정 2026-09-01 · ADR-0049 EN_CHAT).
            영어를 고르면 **밀리의 말·힌트 카드·게임 화면까지** 그 언어로 나온다 —
            경계가 「동화책 진입」이 아니라 「이야기 전체」로 옮겨졌다.
            구 문구 「질문은 한국어로 진행돼요」는 정면으로 틀린 말이 됐다.

            ⚠️ 이 문구는 `EN_CHAT` 플래그와 **한 몸**이다. 플래그를 끄면 챗이 한국어로 돌아가
               이 문장이 다시 거짓이 된다. 끄는 사람은 이 두 줄도 함께 되돌릴 것.

            📏 **문구는 편집장 확정**(2026-09-01). 길이는 320px에서 2줄이 되지만
               구 문구도 320에서 2줄이었으니 회귀가 아니다 — 실측값은 커밋 메시지에 있다.
               ⚠️ 여기를 손대면 **320px부터 재라.** 이 자리는 320에서 먼저 깨진다.
          */}
          {/* `text-balance` — 문구는 편집장 확정이라 **낱말을 안 바꾸고 모양만** 고쳤다.
              320px에서 마지막 줄이 «나와요.» 하나로 남는 위도우가 생기는데(채움 13%),
              balance면 두 줄이 고르게 나뉜다(51%). 360·390·500은 원래 1줄이라 변화 없다. */}
          <p className="text-xs text-muted-foreground text-balance">
            아이와 나누는 대화도, 완성된 동화책도 고른 언어로 나와요.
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
                /* 🔴 **언어 칩만 브랜드 면이다**(편집장 결정 2026-09-20 · 2-A).
                   같은 카드의 테마 타일, 1단계의 종류·시그니처·색 그리드는 `wash` 그대로다 —
                   여기만 세운 이유는 이 선택이 **결과물의 언어를 바꾸는 유일한 칸**이라서다
                   (영어를 고르면 밀리의 말·힌트·게임·책이 전부 영어 — 바로 위 문구가 그 계약).
                   연한 워시로는 «영어를 골랐다»가 흐려서, 부모가 모르고 지나치면 기대와
                   다른 언어로 결제하는 자리가 된다.
                   ⚠️ 이 prop을 다른 타일로 퍼뜨리지 말 것. 다 브랜드색이면 위계가 사라진다. */
                selectedTone="brand"
              />
            ))}
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/*
          🔴 [실주행 2026-08-03] **벽을 예고한다.** 챗 진입 게이트(ADR-0026)는 결정 사안이고
          여기서 되돌리지 않는다 — 다만 그 결정은 게이트의 *위치*만 정했고 **고지**는 정하지 않았다.
          실주행에서 확인한 순서가 문제다: 랜딩이 "지금 무료로 시작하기 · 카드 등록 없이 바로"라고
          말해서 들어온 사람이 이름·종류·시그니처·색·테마·언어까지 **6개를 채운 뒤에야** 로그인
          화면을 만난다. 투자한 다음에 오는 벽이라 이탈 비용이 가장 비싼 자리다.

          ⚠️ 위치가 계약이다. 랜딩 최상단에 두면 **아직 아무것도 투자하지 않은 사람까지** 벽을
          먼저 읽어 퍼널 입구가 깎인다. 그래서 **게이트 직전**(= 이 버튼 바로 위)에 둔다 —
          놀라지 않게 하되 입구는 좁히지 않는다.
          로그인한 사람에게는 해당 없는 문장이라 숨긴다(노이즈 금지).

          🔴 [2026-10-06] **이 블록은 이제 벽을 예고하지 않는다** — 예고 절을 지웠다(아래 주석).
          위 위치 판정(게이트 직전 · PR#1178 재론 금지)은 그대로 유효하지만, 제목이 말하는
          «예고»는 더 이상 이 줄의 일이 아니다. 그리고 남은 절(「고른 주인공 그대로 이어가요」)은
          **로그인한 사람에게도 참**이라, 바로 위 「해당 없는 문장이라 숨긴다」가 지금은 근거를
          잃었다 — `!isLoggedIn` 조건을 남긴 것은 이번 변경의 범위를 문구 하나로 묶기 위한
          것이고, 조건 자체를 다시 볼지는 별건이다(검수 지적 2026-10-06).

          🔴 **재확인 2026-08-14 — 앞당기는 안은 기각됐다(재론 금지).** 이 줄을 캐릭터 카드
          1단계(이름 입력 위)로 올리는 변경이 PR#1178에서 실제로 만들어졌다가 편집장 판정으로
          되돌아왔다. 그 변경의 근거는 BACKLOG의 성공기준("캐릭터 입력 전에 1회 노출")이었는데,
          **그 기준은 위 결정이 이미 무효화한 것**이다 — BACKLOG 줄은 2026-08-03 15:43,
          위 결정은 같은 날 **15:59**로 16분 뒤다. BACKLOG만 안 지워져 유령으로 남아 있었다.
          "입구가 깎인다 vs 끝에서 놀라는 게 더 비싸다"는 지금 데이터로 판정 불가이고
          (`story_start_clicked` 15 · `chat_gate_blocked` 6), 답을 받으려면 **런칭 후 A/B**다
          (`funnel_events`에 `variant` 축이 이미 있다). 그 전에 추측으로 옮기지 않는다.
        */}
        {!first && !authLoading && !isLoggedIn && (
          <p className="text-center text-xs text-muted-foreground break-keep">
            {/* ⚠️ 이 시점에 실재하는 것만 말한다 — 아직 이야기는 시작도 안 했고,
                세션이 들고 가는 것은 주인공·테마·언어다(`savePendingStoryStart`).

                🔴 [2026-10-06] 앞절 「다음 화면에서 로그인해요」를 **지웠다 — 거짓이었다.**
                ADR-0053이 로그인 요구를 챗 진입에서 걷어 Q3 페이월 안으로 옮겼고(Decision 1),
                그래서 이 버튼의 «다음 화면»(= 챗 Q1)은 로그인을 묻지 않는다. 문구를 믿은 부모는
                «가입해야 하네»로 읽고 입구에서 돌아서고, 들어온 부모는 약속이 어긋난 걸 겪는다.

                ⚠️ **「로그인 없이 바로 시작해요」로 바꾸지 않은 이유**(근거가 하루 사이 두 번
                바뀌었으니 순서대로 적는다 — 다음 사람이 낡은 이유를 믿지 않게):
                  ⑴ 첫 판에 「서버 확인이 이 화면엔 없다」고 적었다 — **틀렸다**(검수 지적).
                     `HomePage` warmup이 `rememberServerGateOn`으로 적어 두고 시작 클릭이
                     `readServerGateOn()`으로 읽는다. 같은 함수를 여기서도 읽을 수 있다.
                  ⑵ 둘째 판에 「미확인이면 벽이 유지되니 레이스에서 거짓이 된다」고 적었다 —
                     🔴 **그것도 지금은 거짓이다.** 병행 세션이 같은 날 `wallLifted.ts`를
                     **「모르면 걷는다」(fail-open)** 로 뒤집었다(편집장 지시 · 첫 방문·프로브
                     지연·홈 미경유에서 **실제로 손님을 잃고 있었다**). 이제 미확인은 벽이 아니다.
                ⇒ 그래서 **지워야 할 이유는 더 분명해졌다** — 보통 경로에서 「다음 화면에서
                   로그인해요」는 그냥 거짓이다. 다만 **긍정형은 여전히 보류한다**: 벽은
                   서버가 게이트 OFF라고 **말할 때** 돌아오고(롤백 경로), 그때 「로그인 없이」는
                   방향만 반대인 같은 거짓이 된다. 양쪽에서 참인 절만 남긴다.
                   긍정형을 쓰려면 이 줄이 `isWallLifted`를 읽어 두 갈래로 갈라야 한다 —
                   작지만 별개의 결정이고, 런칭 전날에 추측으로 붙일 것이 아니다.

                ⚠️ 이 줄의 **위치**는 편집장 판정이다(위 주석 — PR#1178 되돌림, 재론 금지).
                지운 것은 앞절 하나이고 위치·조건(`!isLoggedIn`)은 건드리지 않았다. */}
            고른 주인공 그대로 이어가요
          </p>
        )}

        {/* Buttons */}
        <div className="flex gap-3">
          {!first && (
            <Button onClick={onBack} variant="outline" size="lg" className="px-4">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <Button
            onClick={handleSubmit}
            disabled={!localTheme || !localLanguage || starting}
            size="lg"
            variant="hero" className="flex-1 font-bold shadow-md"
          >
            {first ? '다음으로' : starting ? '시작하는 중...' : '이야기 시작!'}
          </Button>
        </div>
      </div>
    </div>
  );
};
