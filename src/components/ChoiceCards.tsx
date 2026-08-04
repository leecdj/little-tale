/**
 * [게임화 1단계] 그림 선택지 카드 — ChoiceButtons 대체 (스펙 §3.1)
 * 카드 크롬(배경·테두리·라벨 띠)은 CSS, 일러스트는 /assets/choice-cards/{id}.webp.
 * 에셋 없음/로드 실패 → 테마 글리프 SVG(GameGlyph) 색상 카드. 절대 깨지지 않음 (이모지 금지).
 * 등장 = 스프링 오버슛 + stagger, 탭 = 스프링 스쿼시 (MotionProvider 전제).
 */
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { Check, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChoiceOption } from "@/lib/choiceOptions";
import { choiceCardArt, nextImgRetryDelayMs, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone, type CardTone } from "@/lib/cardTone";
import { fallbackGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { vibrateForCue, type SfxCue } from "@/lib/sfxCore";
// [사운드 팔레트 ② · DESIGN §12] 카드 탭 소리 — mp3 card-select를 대체한다.
import { sfxCardTap } from "@/lib/uxSfx";

/** 선택 확대 피드백이 보이는 시간 — 이후 onSelect(답변 전송) 실행 */
const PICK_FEEDBACK_MS = 300;

/**
 * [S10] 무입력 넛지 대기 — 성공기준 8~10s 밴드의 중앙값. 카드가 뜨고 이 시간 동안
 * 아무 선택이 없으면 카드 타일이 **1회** 작게 손짓한다(ww-card-nudge). 반복 없음 —
 * 반복되면 "골라!" 재촉으로 읽힌다(과자극 경계). 옵션 세트가 바뀌면 타이머 리셋.
 */
const IDLE_NUDGE_MS = 9000;

/**
 * 선택 카드 확대 배율. 1.25는 과대였다(사용자 판정 2026-07-22 — 데스크톱 포함):
 * 360px 뷰포트에서 카드폭 159px×1.25 = 좌우 +20px 확장 → 우측 gutter(16px)를 뚫고
 * 뷰포트까지 초과해 상위 overflow-hidden에 잘렸다. 1.1은 최소 뷰포트(320px)에서도
 * 확장 +8px < gutter 16px라 클리핑 0. 선택 강조는 ring·체크배지·나머지 카드 dim이 분담한다.
 */
const PICK_SCALE = 1.1;

interface ChoiceCardsProps {
  options: ChoiceOption[];
  onSelect: (option: ChoiceOption) => void;
  /** 카드 크롬 테마 톤 (스펙 §6 매핑) — 없으면 sky */
  theme?: string;
  disabled?: boolean;
  /** 선택 표시 — option.value 기준 */
  selectedValue?: string | null;
  playSfx?: (cue: SfxCue) => void;
  /**
   * [ADR-0016 Phase 3] 이 카드를 고르면 게임(포털)으로 들어간다는 **기대 예고** —
   * 켜지면 카드에 은은한 빛이 주기적으로 흐른다("이거 고르면 놀이다"를 몸으로 예고).
   * 판정은 StoryStudio(gameSlotFor 존재)가 한다 — 여기선 렌더만.
   */
  anticipateGame?: boolean;
  /**
   * [S15 · 감사 D-1] 폴백(글리프) 카드 한정 라벨 낭독 — 팔레트 아트가 없는 카드는 라벨이
   * 유일한 의미 전달자인데 비독해 아동은 못 읽는다. 있으면 폴백 카드에 스피커 배지를
   * 렌더하고 탭 시 라벨을 읽어준다(카드 본체 탭=선택은 그대로). 이미지 카드엔 안 뜬다.
   */
  onSpeakLabel?: (label: string) => void;
  /**
   * 카드가 뜬 직후 라벨 낭독을 미리 데우는 통로 — 옵션 세트당 **1회**, 배열 통째로 넘긴다.
   * 배열인 이유: 받는 쪽이 순차 합성으로 처리해야 한다(동시 버스트 = Typecast 403 인시던트).
   * 탭 시점의 지연은 여기서 미리 소비된다 — 없으면 탭이 Edge 왕복+합성을 통째로 기다린다.
   */
  onPrefetchLabels?: (labels: string[]) => void;
}

export const ChoiceCards = ({
  options,
  onSelect,
  theme,
  disabled = false,
  selectedValue = null,
  playSfx,
  anticipateGame = false,
  onSpeakLabel,
  onPrefetchLabels,
}: ChoiceCardsProps) => {
  const tone = cardTone(theme);
  // 탭 직후 확대 피드백용 — 부모가 selectedValue를 안 넘겨도 동작
  const [pickedValue, setPickedValue] = useState<string | null>(null);
  // 이중 탭 가드 — 같은 프레임 연속 탭은 state 반영 전이라 ref로 차단
  const pickedRef = useRef(false);
  const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optionsKey = options.map((o) => o.value).join("|");

  // 옵션 세트가 바뀌면 이전 선택 피드백 해제 (+ 이전 세트의 pending 전송 타이머 취소 — stale onSelect 방지)
  useEffect(() => {
    setPickedValue(null);
    pickedRef.current = false;
    if (pickTimerRef.current) {
      clearTimeout(pickTimerRef.current);
      pickTimerRef.current = null;
    }
  }, [optionsKey]);

  useEffect(() => {
    return () => {
      if (pickTimerRef.current) clearTimeout(pickTimerRef.current);
    };
  }, []);

  // 등장 SFX — 같은 옵션 세트에 1회만
  const appearKeyRef = useRef("");
  useEffect(() => {
    if (options.length < 2 || optionsKey === appearKeyRef.current) return;
    appearKeyRef.current = optionsKey;
    playSfx?.("card-appear");
    // playSfx는 useCallback로 안정 — options 변화에만 반응
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey]);

  // [S10] 무입력 넛지 — 옵션 세트당 1회. 발화 시점에 pickedRef로 "이미 골랐나" 재확인
  //   (타이머 예약 후 선택된 경우). disabled(로딩·게임 중)면 예약 안 함/취소.
  //   anticipateGame 세트 제외 — 이미 shimmer가 주기적으로 시선을 끌고 있어 넛지까지
  //   겹치면 이중 유인(과자극). 한 카드 세트에 시선 유도는 한 종류만.
  const [nudged, setNudged] = useState(false);
  useEffect(() => {
    setNudged(false);
    if (disabled || anticipateGame || options.length < 2) return;
    const t = setTimeout(() => {
      if (!pickedRef.current) setNudged(true);
    }, IDLE_NUDGE_MS);
    return () => clearTimeout(t);
  }, [optionsKey, disabled, anticipateGame, options.length]);

  // [지연] 카드 등장 = 라벨 낭독 프리페치 시점. 세트당 1회(등장 SFX와 같은 계약).
  //   여기가 맞는 시점인 이유: 이 순간 버블 낭독이 끝나 TTS 파이프라인이 비어 있고,
  //   아이가 그림을 훑고 스피커를 누르기까지의 몇 초가 곧 합성 시간이 된다.
  //   disabled(로딩·게임 중)엔 배지 자체가 안 뜨므로 데우지 않는다.
  const prefetchedKeyRef = useRef("");
  useEffect(() => {
    if (!onPrefetchLabels || disabled || options.length < 2) return;
    if (optionsKey === prefetchedKeyRef.current) return;
    prefetchedKeyRef.current = optionsKey;
    onPrefetchLabels(options.map((o) => stripLeadingEmoji(o.display)));
    // onPrefetchLabels는 부모에서 인라인 생성 — deps에 넣으면 매 렌더 재실행(세트당 1회 계약 파괴)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey, disabled]);

  const activeValue = pickedValue ?? selectedValue;

  return (
    // 데스크탑(lg)은 칼럼 896px에서 카드가 과대 — 폭 80%로 눌러 탭 타깃을 적정화
    <div className="grid grid-cols-2 gap-2.5 lg:max-w-[80%] lg:mx-auto">
      {options.map((option, index) => (
        <ChoiceCard
          key={`${option.value}-${index}`}
          option={option}
          tone={tone}
          theme={theme}
          index={index}
          disabled={disabled}
          isSelected={activeValue === option.value}
          anySelected={activeValue != null}
          anticipateGame={anticipateGame}
          nudged={nudged}
          onSpeakLabel={onSpeakLabel}
          onPick={() => {
            if (pickedRef.current) return;
            pickedRef.current = true;
            setPickedValue(option.value);
            // [사운드 팔레트 ② · DESIGN §12] 카드 탭 = "물방울"(합성).
            // **2026-07-12의 card-select mp3 확정을 대체한다** — 편집장이 30안을 청취해 고른
            // 결과이고, DESIGN §12가 대체임을 명시한다. mp3를 겹쳐 울리면 두 소리가 뭉개지므로
            // `playSfx("card-select")`를 **부르지 않는다**. 대신 그 경로에 있던 햅틱만 직접 남긴다
            // (진동은 음소거와 독립 — 무음 환경의 타격감. useSfx와 같은 정책).
            vibrateForCue("card-select", navigator);
            sfxCardTap();
            // 부모(handleSendMessage)가 같은 배치에서 그리드를 언마운트하면 확대+dim이
            // 한 프레임도 페인트되지 않음 → 전송을 한 박자 지연해 피드백을 먼저 보여준다
            pickTimerRef.current = setTimeout(() => onSelect(option), PICK_FEEDBACK_MS);
          }}
        />
      ))}
    </div>
  );
};

const ChoiceCard = ({
  option,
  tone,
  theme,
  index,
  disabled,
  isSelected,
  anySelected,
  anticipateGame,
  nudged,
  onSpeakLabel,
  onPick,
}: {
  option: ChoiceOption;
  tone: CardTone;
  theme?: string;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  anySelected: boolean;
  anticipateGame: boolean;
  /** [S10] 무입력 넛지 발동 — 타일이 1회 손짓 (버튼 자체는 motion이 transform 소유라 타일에만) */
  nudged: boolean;
  /** [S15] 폴백 카드 라벨 낭독 — 있고 글리프 폴백일 때만 스피커 배지 */
  onSpeakLabel?: (label: string) => void;
  onPick: () => void;
}) => {
  // [T3 2026-07-30] 로드 실패 = 즉시 글리프가 아니라 점증 지연 재시도(모바일 순단 흡수).
  // 프로덕션 실측: 데이터·파일·서빙 무결인데 일회성 로드 실패가 영구 글리프로 굳었다.
  // imgFails는 img의 key로도 써서 재시도마다 리마운트 → 브라우저가 재요청한다.
  const [imgFails, setImgFails] = useState(0);
  const [imgFailed, setImgFailed] = useState(false); // 재시도 소진 → 글리프 확정
  const [imgLoaded, setImgLoaded] = useState(false); // 성공 전 투명 — 깨진 아이콘 은폐(검수 반영)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);
  // 등장 stagger는 첫 등장에만 — 이후 선택 확대 피드백엔 delay 없이 즉시 반응
  const [entered, setEntered] = useState(false);
  const art = choiceCardArt(option);
  const showImage = art.kind === "image" && !imgFailed;

  return (
    // [S15] 래퍼 — 스피커 배지는 button 안에 넣을 수 없다(중첩 인터랙티브 금지) → 형제로 겹침.
    // ⚠️ flex 필수: 래퍼가 grid item이 되면 stretch를 래퍼만 받고 button은 content 높이로
    // 멈춰, 같은 행 라벨 줄수가 다르면 카드 하단이 어긋난다(리뷰 픽셀 실측 44px — flex가
    // 자식 stretch를 복원해 heights 동일 재확인됨).
    <div className="relative flex">
    <m.button
      disabled={disabled}
      onClick={onPick}
      // 포털 카드 디졸브(ADR-0016 Phase 2)가 탭된 카드의 시작 좌표를 찾는 훅 — 렌더 무영향
      data-choice-value={option.value}
      initial={{ opacity: 0, scale: 0.7, y: 24 }}
      animate={{
        opacity: anySelected && !isSelected ? 0.3 : disabled && !isSelected ? 0.5 : 1,
        scale: isSelected ? PICK_SCALE : anySelected ? 0.9 : 1,
        y: 0,
      }}
      transition={{ type: "spring", stiffness: 420, damping: 22, delay: entered ? 0 : index * 0.07 }}
      onAnimationComplete={() => setEntered(true)}
      whileHover={anySelected ? undefined : { y: -3, scale: 1.05 }}
      whileTap={{ scale: 0.92, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
      className={cn(
        "relative flex w-full flex-col short:flex-row overflow-hidden rounded-2xl border-2 bg-card shadow-lg text-left touch-target",
        isSelected ? "z-10 border-primary ring-2 ring-primary/20 shadow-xl" : tone.border,
        disabled && "cursor-not-allowed",
      )}
    >
      <span
        className={cn(
          "relative flex aspect-square w-full short:w-24 short:shrink-0 items-center justify-center",
          tone.tile,
          // [S10] 넛지는 선택 전·활성 카드에만 — 선택 후엔 확대·체크가 주도(shimmer와 같은 게이트)
          nudged && !anySelected && !disabled && "ww-card-nudge",
        )}
        style={nudged && !anySelected && !disabled ? { animationDelay: `${index * 90}ms` } : undefined}
      >
        {showImage ? (
          <img
            key={imgFails}
            src={art.src}
            alt=""
            // 로드 성공 전엔 투명 — 로딩 중엔 tone.tile 배경만 보이고, 실패-재시도 대기(최대
            // 4.5s) 동안 브라우저 "깨진 이미지" 아이콘이 노출되지 않는다(AvatarPortrait 전례).
            className={cn(
              "h-full w-full object-cover transition-opacity duration-200",
              imgLoaded ? "opacity-100" : "opacity-0",
            )}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              const delay = nextImgRetryDelayMs(imgFails);
              if (delay === null) {
                setImgFailed(true); // 소진 — 글리프 확정 ("절대 깨지지 않음" 계약 유지)
                return;
              }
              retryTimerRef.current = setTimeout(() => setImgFails((n) => n + 1), delay);
            }}
          />
        ) : (
          /* [S15] 폴백 글리프는 옵션 인덱스별 2종 — 두 카드가 같은 그림이면 비독해 아동에게
             선택이 무작위가 된다(감사 D-1) */
          <GameGlyph name={fallbackGlyphName(theme, index)} className="h-16 w-16 drop-shadow-sm" />
        )}
        {isSelected && (
          <span className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-4 w-4" />
          </span>
        )}
        {/* [Phase 3] 기대 예고 반짝 — 게임으로 들어가는 카드에만. 선택 전·활성일 때만 흐르고
            (선택 후엔 확대·체크가 주도, disabled 카드엔 예고가 어색), 대각선 빛줄기가
            주기적으로 지나간다(motion-reduce는 정지). */}
        {anticipateGame && !anySelected && !disabled && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
          >
            <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
          </span>
        )}
      </span>
      <span
        className={cn(
          "flex flex-1 w-full items-center justify-center px-2.5 py-2 text-center text-[16px] sm:text-lg font-semibold leading-snug break-keep text-foreground",
          tone.band,
        )}
      >
        {stripLeadingEmoji(option.display)}
      </span>
    </m.button>
      {/* 라벨 낭독 배지 — 핸들러 有 + 선택 전에만.
          [2026-08-04 편집장] **이미지 카드에도 붙인다** — S15의 "그림이 의미를 전달하므로
          이미지 카드엔 배지 없음(시각 소음 회피)"을 뒤집는다. 그림은 *무엇을* 고르는지는
          말해도 라벨 문장(예: "몰래 따라가 볼까")까지 말하지 못하고, 그 문장이 곧 이야기의
          갈래다. 비독해 아동에게 갈래 하나가 통째로 안 읽히는 비용 > 배지 하나의 시각 소음.
          ⚠️ 노출 게이트는 그대로 `onSpeakLabel` 유무다 — 호출부가 읽어주기 OFF면 넘기지
          않으므로(StoryStudio) 소리를 끈 아이 화면엔 새 배지가 생기지 않는다. */}
      {onSpeakLabel && !anySelected && !disabled && (
        <button
          type="button"
          aria-label={`"${stripLeadingEmoji(option.display)}" 들어보기`}
          onClick={(e) => {
            e.stopPropagation();
            onSpeakLabel(stripLeadingEmoji(option.display));
          }}
          /* [2026-08-04 편집장] 헤더 배경음(Music) 버튼과 **같은 물건**으로 보이게 통일 —
             둘 다 "소리"를 다루는 아이콘 버튼인데 하나만 테두리+그림자 동그라미라 스티커처럼 떠 보였다.
             맞춘 것: 모양(rounded-xl) · 색(text-primary). 테두리·그림자는 제거.
             ⚠️ 배경만 헤더와 다르다: 헤더의 bg-primary/5는 5% 불투명도라 **카드 그림 위에서
             아이콘이 사라진다**(헤더는 단색 바탕 위). 대비를 사는 쪽을 택해 bg-card/95 유지.

             크기는 **보이는 것과 닿는 것을 분리**한다(편집장 2차 판정 "배지는 너무 커"):
             헤더와 같은 44px로 맞췄더니 카드 그림을 너무 가렸다. 그렇다고 눌리는 영역까지
             줄이면 DESIGN §10(터치 타깃 ≥44px)을 어기고 — 이건 아이 손가락 얘기라 미감보다
             앞선다. 그래서 시각 크기는 32px(h-8)로 줄이고 `after`로 히트 영역만 44px까지
             넓힌다. 눈에는 작고 손에는 크다. `-inset-1.5` = 32+6*2 = 44px. */
          className="absolute left-1.5 top-1.5 z-20 flex h-8 w-8 items-center justify-center rounded-xl bg-card/95 text-primary transition-transform active:scale-90 after:absolute after:-inset-1.5 after:content-['']"
        >
          <Volume2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
