import { useEffect, useRef, useState, type CSSProperties } from "react";
import { GameGlyph } from "@/components/GameGlyph";
import { ANNOUNCE_MS } from "@/lib/revealLetterTiming";
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";
import { StagedPortrait } from "@/components/studio/StagedPortrait";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { revealLetterCopy, revealDoneHeadline } from "@/lib/characterRevealCopy";

/**
 * CharacterRevealParcel — 주인공을 데려오는 "반딧불 봉투" (ADR-0045)
 *
 * 옛 이름은 `PreviewOfferParcel`이고, 나르던 것은 이야기 티저(그림 1장 + 산문 2문장)였다.
 * 나르는 것만 **주인공 초상**으로 바뀌었다 — 봉투·빛·열림의 문법은 그대로다. 아래 주석의
 * 결정들(1-C·1-E·3-A·3-B·4-B, ADR-0037)은 그 문법에 대한 것이라 여전히 유효하다.
 *
 * ## 왜 말풍선이 아닌가
 * 이 카드는 AI 말풍선과 **같은 크롬**(아바타·이름표·꼬리)으로 떴다. 아이 눈에는 질문 하나가 더
 * 온 것과 구별되지 않아, 이 사건이 "이야기가 멈추고 뭘 시키는 자리"로 읽혔다.
 * 그래서 챗의 문법을 통째로 버린다 — 아바타 없음, 꼬리 없음, 좌측 정렬 없음, 중앙 오브젝트.
 *
 * ## 두 단계가 하나의 사물이다 (결정 1-C · 3-B, 2026-08-05)
 *  - `generating` 편지가 **날아와 앉고**, 봉인이 숨쉬며(아직 안 열렸다), 봉투가 점점 밝아진다.
 *                 밝기가 곧 진행률(3-A) — 빛의 세기는 `--parcel-lit`(0~1)로 CSS가 보간한다.
 *  - `done`       봉투가 부풀며 금빛으로 사라지고, 같은 자리에서 **주인공이 그려지듯 올라온다**
 *                 (`ww-portrait-draw` — 위에서 아래로 훑으며 흐릿→또렷).
 *
 * ## 왜 탭이 없나 (결정 1-C, 2026-08-05 · ADR-0045 결정 2)
 * "눌러서 열어봐"와 "나중에 볼래"는 **아이가 탭해야만 본다**는 뜻이었다. 초상은 어차피 챗에
 * 들어온 순간부터 구워지고 있고 탭이 아끼는 원가는 0인데, 탭하지 않은 아이는 자기가 만든
 * 주인공을 **한 번도 못 보고** 이야기를 끝낸다. 그래서 봉투는 부르지 않아도 온다 —
 * 탭 의식 대신 **도착 연출**이 그 사건을 맡는다. 문구 낭독이 그 앞에서 아이를 부른다.
 *
 * ## 왜 진행 버튼("계속 이야기하기")이 없나 (ADR-0037)
 * 같은 논리의 마지막 한 걸음이다. 편지를 열라고도 안 시키면서 **닫으라고는 시키고 있었다**.
 * 이제 카드는 끝을 스스로 안다: 얼굴을 보는 시간이 지나면 `StoryStudio`가 다음 질문을 배달한다
 * (`revealAdvance`). 2026-07-11에 자동 진행을 지웠던 이유는 "감상 시간 0초"였는데, 그 결함은
 * **즉시** 넘어간 것이지 자동이라서가 아니었다. 시간 계약 = `lib/revealLetterTiming.ts`.
 *
 * ⚠️ 빛만으로 진행률을 말하지 않는다 — `generating`은 `role="progressbar"`와 텍스트 라벨을
 *    함께 들고 있다. 저시력·스크린리더 사용자에게 "얼마나 됐는지"가 색으로만 남으면 안 된다.
 */

export type CharacterRevealPhase = "generating" | "done";

export interface CharacterRevealParcelProps {
  /** [영어 챗] 서버가 정한 언어 — **보이는 문구만** 갈린다. `alt`는 한국어 유지(편집장 결정). */
  language?: string;
  /** 도착 문구(`CHARACTER_REVEAL_TEXT`). done에서는 빈 문자열로 비워진다. */
  text: string;
  phase: CharacterRevealPhase;
  revealProgress?: number;
  revealProgressLabel?: string;
  /** 주인공 초상 URL. done인데 비어 있으면 카드는 문구만 남는다(빈 액자 금지). */
  portraitUrl?: string;
  /** 초상 **안** 아래 이름표 — 아이가 지은 **캐릭터** 이름이다(아이 이름 아님 · ADR-0043). */
  characterName?: string;
  /**
   * [무대 위의 주인공 2026-08-31] 지금 아이가 서 있는 무대 배경. 주면 초상이 **그 무대 위에**
   * 선다(누끼 + 배경 겹치기 — `StagedPortrait`). 없으면 종전 순백 카드 그대로.
   *
   * 왜 이 카드만인가: 여기가 아이가 «내 주인공»을 처음 만나는 자리이고, 그때 주인공이
   * 흰 방이 아니라 **이야기 안에** 서 있어야 «이 이야기의 주인공»으로 읽힌다.
   * 아바타 원은 무대를 쓰지 않는다 — 얼굴 크롭이 순백 배경을 읽어 캐릭터를 찾기 때문이다.
   */
  stageSceneSrc?: string;
  /** 그 무대 파일이 없을 때의 배경(테마 벽지). 둘 다 실패하면 순백 카드로 진다. */
  stageSceneFallbackSrc?: string;
  /**
   * 🔴 **무대 차림인가** — 「살아 있는 무대」가 켜진 판에서 들어 올려진 편지인가.
   *
   * 기본값 `false` 가 설계다. 이 컴포넌트는 플래그가 꺼진 **옛 챗 인라인 경로에서도** 렌더되고
   * (`StudioChatLog` 의 `banded === false` 분기), 그 화면은 되돌림 경로라 한 픽셀도 바뀌면
   * 안 된다(절대룰 #6). 2026-10-01 검수 FAIL 이 정확히 이것이었다 — 새 문구·빛무리·확대가
   * 플래그를 안 보고 무조건 렌더되고 있었다.
   *
   * 켜졌을 때만 더해지는 것: 봉투 겉면 받는 사람 · 열린 뒤 두 줄 · 빛무리 배경 · 데스크톱 확대.
   */
  stageDressed?: boolean;
}

/** 반딧불 3마리 — 개수가 늘면 "가끔 하나 떠오름"이 "입자 효과"가 된다(과자극 경계, S10과 같은 규율). */
const MOTES = [
  { left: "8%", bottom: "6%", delay: "0s" },
  { left: "72%", bottom: "0%", delay: "1.7s" },
  { left: "44%", bottom: "18%", delay: "3.4s" },
];

/** 마법 별 2개 — 봉투 대각 바깥. 3개 이상이면 반딧불과 합쳐 "입자 효과"가 된다(위와 같은 규율). */
const STARS = [
  { className: "-left-3 -top-2 h-4 w-4", delay: "0.2s" },
  { className: "-right-2 top-[58%] h-3 w-3", delay: "1.1s" },
];

/** 봉투가 열리는 연출의 길이 — CSS `ww-parcel-open`과 한 쌍이다(둘 중 하나만 바꾸면 어긋난다). */
const OPEN_MS = 520;

/**
 * 편지 폭 — 모바일은 화면의 62%(≈240px), 데스크톱은 300px(편집장 결정 3-A, 2026-08-05).
 *
 * ⚠️ 상한을 초상(20rem=320px)보다 **작게** 유지한다. 같아지면 편지가 열려도 크기가 안 변해
 * 개봉이 "더 커지는 사건"이 아니라 단순 교체로 읽힌다(360px 안이 이 이유로 밀렸다).
 * 대기와 개봉 오버레이가 **같은 값**을 써야 봉투가 제자리에서 부푼다 — 그래서 상수다.
 */
const LETTER_W = "w-[62%] max-w-[15rem] sm:max-w-[18.75rem]";

/**
 * 초상 폭 — 카드의 76%, 상한 320px. 편지(18.75rem)보다 **커야** 개봉이 「커지는 사건」이 된다.
 */
const PORTRAIT_W = "w-[76%] max-w-[20rem]";

/**
 * 🔴 **무대판에서만 더해지는 덧옷** — 편집장 확정 2-나 「데스크톱 1.4배」(2026-10-01).
 *
 * 편지 420px · 초상 448px. 데스크톱은 **고정 폭**이다 — 비율(62%)로 두면 껍데기가 590px이라
 * 366px이 나와 「1.4배」에 못 미친다.
 *
 * ⚠️ 바깥 껍데기(`StudioChatLog`의 들어 올린 소포)도 같이 커져야 한다. 거기 상한이 작으면
 *    이 값은 닿지도 않는다 — 종전 데스크톱 초상은 320이 아니라 **274px**였다(360×0.76).
 * 🔴 플래그가 꺼진 판(옛 챗 인라인 경로)에는 **안 붙는다.** 붙이면 되돌림 경로의 화면이
 *    조용히 바뀐다(절대룰 #6). 그래서 크기도 조건부다.
 */
const LETTER_W_MD = "md:w-[26.25rem] md:max-w-[26.25rem]";
/**
 * 🔴 초상은 **448px «높이»** 다 — 폭이 아니다(2026-10-01 실화면에서 틀린 것을 잡았다).
 *
 * 편집장이 판정한 시안에서 초상은 화면 높이 800의 56% = **448 높이**를 차지했다. 나는 그 숫자를
 * 폭으로 읽어 448×597 로 넣었고, 그러면 ①큰 줄이 보드와 **겹치고** ②작은 줄이 화면 밖으로
 * 밀린다(세로 800 중 띠 영역이 595 뿐이다). 즉 고르지 않은 「1.75배」 쪽 크기가 된다.
 * 3:4 이므로 높이 448 = **폭 336(21rem)**.
 */
const PORTRAIT_W_MD = "md:w-[24rem] md:max-w-[24rem]";

/** 대기와 개봉이 **같은 값**을 써야 봉투가 제자리에서 부푼다 — 그래서 함수 하나로 묶는다. */
const letterWidth = (dressed: boolean) => `${LETTER_W}${dressed ? ` ${LETTER_W_MD}` : ""}`;
const portraitWidth = (dressed: boolean) => `${PORTRAIT_W}${dressed ? ` ${PORTRAIT_W_MD}` : ""}`;

/**
 * 편지 본체 — 도착·대기가 같은 사물을 공유하고 빛의 세기만 다르다.
 *
 * [2026-08-05] 형태를 **소포에서 편지로** 바꿨다. 십자 리본 상자는 "선물"이라 편지가 날아오는
 * 연출과 어긋났고, 무엇보다 아이가 "뭘 받았다"까지만 읽고 "이야기가 왔다"를 못 읽었다.
 * 삼각 플랩 + 밀랍 봉인 = 4세도 아는 편지의 원형이다.
 * 입체감은 Claymorphism 규율(아동 앱 정석 — 두툼한 라운딩·이중 그림자·부드러운 안쪽 음영)을
 * 우리 토큰으로만 구현한다. 새 hex 0개(DESIGN.md §1 토큰 우선).
 */
const Parcel = ({
  lit,
  breathing,
  address,
}: {
  lit: number;
  breathing: boolean;
  /**
   * 봉투 겉면에 적히는 받는 사람 — 편집장 확정 3-다(2026-10-01).
   * 🔴 **낭독되지 않는다.** 들리는 문장은 위쪽 `text` 하나 그대로다(`characterRevealCopy.ts` 참조).
   * 열리는 오버레이(`opening`)에는 넘기지 않는다 — 봉투가 부풀어 사라지는 0.5초에 글자가
   * 같이 늘어나면 읽히지 않고 번진 자국만 남는다.
   */
  address?: { label: string; to: string };
}) => (
  <span className="relative block w-full">
    {/* 반딧불은 봉투 바깥까지 떠오른다 — reduced-motion에선 컨테이너째 숨긴다(StageBackdrop 선례) */}
    <span aria-hidden className="pointer-events-none absolute -inset-6 motion-reduce:hidden">
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="ww-parcel-mote absolute block h-1.5 w-1.5 rounded-full"
          style={{ left: m.left, bottom: m.bottom, animationDelay: m.delay }}
        />
      ))}
    </span>
    {/* 마법 별 — 이모지 금지(DESIGN.md §9)라 글리프로. 반딧불이 "떠오름"이면 별은 "반짝임"이다. */}
    <span aria-hidden className="pointer-events-none absolute -inset-4">
      {STARS.map((s, i) => (
        <span
          key={i}
          className={`animate-twinkle absolute block ${s.className}`}
          style={{ animationDelay: s.delay }}
        >
          {/* `sparkle` 글리프는 그라데이션이 sky→lilac(차가운 계열)이라 종이+금 편지에서 혼자
              튄다(2026-08-05 하네스 실측). `star`는 peach→primary라 같은 온도다 — 모양이 아니라
              **색 때문에** 이 글리프를 고른다. */}
          <GameGlyph name="star" className="h-full w-full" />
        </span>
      ))}
    </span>
    {/* 🔴 코랄(primary) 계열을 면에 쓰지 않는다 — 아이 말풍선이 그 색이라 봉투가 "아이가 한 말"과
        한 덩어리로 읽힌다(2026-08-04 하네스 실측). 종이+금은 책장 완성본과 같은 언어라
        "이건 네 책이 될 것"이 색만으로 전달된다. 봉인만 코랄(밀랍)로 두어 열릴 지점을 찍는다. */}
    <span
      /* 🔴 `bg-paper` 가 **불투명 바닥**이다 — 2026-10-01 편집장 지적 「배경 이상한데」.
           그라데이션 중간 멈춤이 `peach/15`(15%)·`gold/55`(55%)라 봉투 가운데가 거의 투명했다.
           무대가 밝던 시절엔 뒤도 밝아 티가 안 났는데, 「불이 꺼진다」로 뒤가 어두워지자
           **꽃·풀이 편지를 뚫고 올라왔다.** 색은 그대로 두고 바닥만 깐다(새 hex 0개).
           ⚠️ `bg-paper`(background-color) 위에 그라데이션(background-image)이 얹히는 구조라
              종전 색감은 보존된다 — 반투명 구간이 무대 대신 **종이**와 섞일 뿐이다. */
      className="ww-parcel relative block aspect-[1/0.68] w-full overflow-hidden rounded-2xl bg-paper bg-gradient-to-b from-paper via-peach/15 to-gold/55"
      style={{ "--parcel-lit": String(lit) } as CSSProperties}
    >
      {/* 안쪽 음영 — 클레이 입체의 핵심. 위는 빛, 아래는 그늘이라 종이가 두툼해 보인다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_5px_10px_-8px_hsl(0_0%_100%/0.95),inset_0_-14px_20px_-16px_hsl(var(--foreground)/0.55)]"
      />
      {/* 삼각 플랩 — 편지의 정체를 만드는 한 요소. 아래 모서리에 얇은 금선이 접힘을 만든다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[64%] bg-gradient-to-b from-gold/65 to-gold/25 [clip-path:polygon(0_0,100%_0,50%_100%)]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[64%] bg-gradient-to-b from-transparent to-paper/70 [clip-path:polygon(0_0,100%_0,50%_100%,50%_92%,0_6%)]"
      />
      {/* 밀랍 봉인 — 플랩 꼭짓점에 앉는다. 여기서 열린다는 표시. */}
      <span
        className={`absolute left-1/2 top-[64%] block aspect-square w-[19%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-peach to-primary shadow-[0_0_14px_3px_hsl(var(--gold)/0.75),inset_0_-3px_5px_-2px_hsl(var(--foreground)/0.35)] ${
          breathing ? "ww-parcel-seal" : ""
        }`}
      />
      {/* 유광 종이 — 대각 하이라이트 1회분(정적). 움직이면 로딩 스피너로 읽힌다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/45 via-transparent to-transparent"
      />
      {/* 받는 사람 — 봉투 **맨 아래 띠**.
          🔴 자리를 재서 넣는다(2026-10-01 실화면에서 한 번 틀렸다):
             봉인은 세로 64%에 중심을 두고 지름이 폭의 19%다. 상자 비율이 1/0.68 이므로
             그 지름은 **높이의 28%** — 즉 봉인은 세로 50%~78%를 먹는다. 글자 블록의 윗변이
             78%보다 위면 「받는 사람」이 봉인 뒤로 들어간다(처음 pb-7%로 넣었다가 겹쳤다).
             그래서 바닥에 붙이고(pb-[4%]) 글자도 한 단 줄인다.
          🔴 종이빛 띠를 깐다 — 금빛 바탕 위의 글자는 halo 만으로는 약하다(이름표와 같은 처방). */}
      {address ? (
        /* 🔴 자리를 **두 번** 틀렸다. 봉인은 세로 50~78% 를 먹는다(중심 64% · 지름 = 폭 19% =
             높이 28%). 글자 블록이 그보다 위에서 시작하면 「받는 사람」이 봉인 뒤로 들어간다.
             2026-10-01 데스크톱 실화면에서 **정면으로 겹친 것**을 편집장이 봤다.
             이제 블록을 세로 **80% 아래**로 못박는다 — `top-[80%]` 로 바닥을 고정하고
             그 안에서 가운데 정렬한다(패딩으로 미는 방식은 글자 크기가 바뀌면 또 어긋난다). */
        <span className="absolute inset-x-0 bottom-0 top-[80%] flex flex-col items-center justify-center gap-0 px-2 bg-gradient-to-t from-paper/85 via-paper/45 to-transparent">
          <span className="text-[8px] font-semibold leading-none tracking-[0.2em] text-ink/60 sm:text-[9px] md:text-[11px]">
            {address.label}
          </span>
          {/* `ww-teaser-line` = 종이색 halo — 띠와 겹쳐 두 겹으로 세운다 */}
          <span className="ww-teaser-line block break-keep text-center text-[13px] font-bold leading-tight text-ink sm:text-[15px] md:text-[19px]">
            {address.to}
          </span>
        </span>
      ) : null}
    </span>
  </span>
);

export const CharacterRevealParcel = ({
  text,
  phase,
  revealProgress = 0,
  revealProgressLabel,
  portraitUrl,
  characterName,
  stageSceneSrc,
  stageSceneFallbackSrc,
  language,
  stageDressed = false,
}: CharacterRevealParcelProps) => {
  /**
   * 열리는 연출은 **기다림을 본 아이에게만** 보여준다. 복원(새로고침·책장 이어하기)으로 이미
   * done인 카드가 다시 마운트될 때 봉투가 한 번 더 터지면, 아이는 오지도 않은 편지가 열리는 걸
   * 본다. `sawGenerating`은 그 구분을 들고 있는 유일한 상태다.
   */
  const sawGenerating = useRef(phase === "generating");
  if (phase === "generating") sawGenerating.current = true;
  /**
   * [결정 1-A] 말이 먼저, 편지가 나중. 카드가 붙는 순간 봉투까지 같이 뜨면 "말한 것"과
   * "온 것"이 동시라 편지가 튀어나온 것으로 읽힌다(2026-08-05 편집장 실사용 지적).
   * 문구만 먼저 두고 ANNOUNCE_MS 뒤에 봉투를 붙인다 — 지연이 아니라 **순서**를 만드는 것이다.
   * 이미 done으로 복원된 카드는 기다릴 것이 없다.
   */
  const [letterVisible, setLetterVisible] = useState(phase === "done");
  useEffect(() => {
    if (phase !== "generating" || letterVisible) return;
    const id = window.setTimeout(() => setLetterVisible(true), ANNOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [phase, letterVisible]);

  /** 봉투 겉면·열린 뒤 문구(화면 전용 — 낭독 X). 언어 분기는 `characterRevealCopy`가 들고 있다. */
  const letterCopy = revealLetterCopy(language);

  /**
   * 🔴 **어두운 무대 위에서는 잉크를 뒤집는다** — 2026-10-01 실화면에서 잡았다.
   *
   * 「불이 꺼진다」(편집장 확정 1-가)가 들어오면서 이 카드 뒤가 `hsl(ink/.78)` 가 됐다.
   * 그런데 문구는 여전히 `text-foreground`(어두운 잉크)라 **읽히지 않았다** — 찍어 보기 전엔
   * 몰랐다. 암전과 글자색은 **한 쌍**이다: 뒤를 어둡게 만든 쪽이 앞의 색도 책임져야 한다.
   *
   * `stageDressed` 가 곧 「암전이 켜져 있다」와 같은 값이다(둘 다 `stageLightsDown` 한 판정에서
   * 온다) — 그래서 따로 prop 을 더 받지 않는다.
   * 밝은 잉크는 `--footer-ink`(어두운 바닥 위 글자용으로 이미 쓰는 토큰)다. 새 hex 0개.
   * 그림자는 글자가 밝은 그림(빛무리·초상) 위로 겹칠 때를 위한 것 — 한 겹으로 두 바탕을 덮는다.
   */
  const inkOnStage = stageDressed
    ? "text-[hsl(var(--footer-ink))] [text-shadow:0_1px_6px_hsl(var(--ink)/0.85),0_0_18px_hsl(var(--ink)/0.6)]"
    : "text-foreground";
  const subInkOnStage = stageDressed
    ? "text-[hsl(var(--footer-ink-dim))] [text-shadow:0_1px_5px_hsl(var(--ink)/0.8)]"
    : "text-muted-foreground";

  const [opening, setOpening] = useState(false);
  useEffect(() => {
    if (phase !== "done" || !sawGenerating.current) return;
    setOpening(true);
    const id = window.setTimeout(() => setOpening(false), OPEN_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  return (
    <div className="animate-fade-in flex flex-col items-center gap-3 py-1">
      {text ? (
        <p className={`max-w-[26rem] break-keep text-center text-[15px] font-semibold leading-relaxed sm:text-base ${inkOnStage}`}>
          {text}
        </p>
      ) : null}

      {phase === "generating" && letterVisible && (
        <>
          <div
            className={`ww-parcel-arrive ${letterWidth(stageDressed)}`}
            role="progressbar"
            aria-valuenow={Math.round(revealProgress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="주인공 그리는 중"
          >
            {/* 빛의 세기가 곧 진행률(3-A). 바닥값 0.2 — 0에서 시작하면 "꺼진 것"으로 보인다.
                봉인은 대기 내내 숨쉰다(3-B) — 봉인된 채로 도착했으므로 "아직"이 사실이다. */}
            <Parcel
              lit={0.2 + 0.8 * Math.min(1, Math.max(0, revealProgress / 100))}
              breathing
              address={stageDressed ? { label: letterCopy.addressLabel, to: letterCopy.addressTo } : undefined}
            />
          </div>
          <p className={`text-sm font-medium ${subInkOnStage}`}>
            {revealProgressLabel ?? chatShellCopy(language).revealBrightening}
          </p>
        </>
      )}

      {/* 열린 뒤 — 큰 줄. 종전엔 이 자리에 **글자가 0개**였다(`text`가 빈 문자열로 들어온다).
          편집장 확정 3-다: 얼굴이 나오면 「{이름}를 만나봐!」가 받친다.
          🔴 화면 전용이다 — 낭독되는 문장은 위 `text` 하나뿐이고 여기선 이미 비어 있다. */}
      {stageDressed && phase === "done" && portraitUrl ? (
        <p className={`break-keep text-center text-[19px] font-bold leading-snug sm:text-[21px] md:text-[26px] ${inkOnStage}`}>
          {revealDoneHeadline(characterName, language)}
        </p>
      ) : null}

      {phase === "done" && portraitUrl && (
        <div className={`relative ${portraitWidth(stageDressed)}`}>
          {/* 초상 공개 = 아이가 만든 것의 첫 등장. 그려지듯 훑고(ww-portrait-draw) 빛이 한 번
              지나간다(reveal-sweep). 둘 다 1회 — 무한 반복은 얼굴 보기를 방해한다.
              ⚠️ 액자 비율은 **생성 비율과 같은 상수**에서 온다(`portraitAspect.ts`) — 예전엔
                 `aspect-[3/4]`가 여기 하드코딩돼 있었고, 모델이 바뀌어 초상이 784×1360이 되자
                 `object-cover`가 위아래를 잘라냈다(2026-08-31 편집장 지적).
                 칸은 그대로 **미리 잡아** 두고(로드 전 레이아웃 점프 방지) 안쪽만 contain으로
                 담는다 — 비율이 맞는 초상에선 종전과 픽셀이 같고, 옛 초상만 여백이 남는다.
                 ⚠️ 여백은 **순백**(`bg-card` = 0 0% 100%)이다. `--paper`(따뜻한 미색)를 깔았더니
                    초상 자신의 배경(생성 규약이 «pure white #FFFFFF»)과 톤이 갈려 액자 안에
                    색 이음매가 보였다(편집장 2026-08-31 실화면 지적). 채움색은 취향이 아니라
                    **초상 배경과 같은 값**이어야 이음매가 사라진다. */}
          <figure
            className={
              stageSceneSrc
                ? "animate-pop relative w-full"
                : "animate-pop relative w-full overflow-hidden rounded-2xl bg-card"
            }
            style={stageSceneSrc ? undefined : { aspectRatio: PORTRAIT_ASPECT_CSS }}
          >
            {stageSceneSrc ? (
              /* 무대판 — 액자(비율·테두리·그림자)는 StagedPortrait이 들고 있다. 여기서 한 번 더
                 감싸면 비율 상자가 이중이 되어 높이가 어긋난다. 그리는 연출(ww-portrait-draw)은
                 이제 초상 한 장이 아니라 **카드 전체**에 걸린다 — 무대까지 함께 그려지듯 뜬다. */
              <StagedPortrait
                /* 🔴 금테 액자 — 편집장 확정 4-다(2026-10-02). 빛무리(4-나)에서 갈아탔다.
                   `sceneSrc`는 계속 넘긴다: 이 prop이 비면 위의 `stageSceneSrc ?` 분기가
                   순백 카드로 떨어져 누끼·그림자까지 같이 사라진다 — 두 값이 한 사슬이다. */
                backdrop={stageDressed ? "frame" : "scene"}
                portraitUrl={portraitUrl}
                sceneSrc={stageSceneSrc}
                sceneFallbackSrc={stageSceneFallbackSrc}
                alt={characterName ? `${characterName}의 모습` : "주인공 모습"}
                className="ww-portrait-draw border border-gold/50 shadow-lg"
              />
            ) : (
              <img
                src={portraitUrl}
                alt={characterName ? `${characterName}의 모습` : "주인공 모습"}
                className={`ww-portrait-draw block h-full w-full rounded-2xl border border-gold/50 ${PORTRAIT_FIT_CLASS} shadow-lg`}
                decoding="async"
              />
            )}
            <span
              aria-hidden
              className="animate-reveal-sweep pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent motion-reduce:hidden"
            />
            {/* 🔴 **무대판에서는 이름표를 안 단다** — 편집장 확정 2-나(2026-10-02).
                 큰 줄이 이미 「{이름}를 만나봐!」로 이름을 부르고 있어 한 화면에 두 번 나왔다.
                 ⚠️ 이것은 2026-08-30 결정(「액자 밖이 아니라 **안**으로」)을 **뒤집는 것**이고,
                    편집장이 두 안을 그림으로 보고 고른 결과다. 옛 챗 경로(`stageDressed` false)는
                    큰 줄이 없으므로 이름표를 **그대로 둔다** — 거기서 빼면 이름이 0번이 된다. */}
            {!stageDressed && characterName ? (
              /* 이름표 — 얼굴만으로는 "이 아이가 누구인지"가 안 붙는다.
                 [편집장 2026-08-30] 액자 **밖 아래**에서 **안쪽 아래**로 들어왔다. 밖에 있으면
                 초상과 이름이 두 덩어리로 읽혀 "그림 + 캡션"이 되는데, 이 순간에 필요한 것은
                 한 장의 사물(= 이름이 새겨진 초상)이다. 챗은 스크롤되므로 밖의 캡션은 그림과
                 따로 잘리기도 한다.
                 판은 여전히 깔지 않는다 — 빛으로 바닥을 밝히고(`from-paper`) 글자는 종이색
                 halo로 세운다(`.ww-teaser-line`, 무대 이름표와 같은 규율). 어두운 초상에서도
                 밝은 초상에서도 같은 세기로 읽힌다. */
              <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-2xl bg-gradient-to-t from-paper/85 via-paper/40 to-transparent px-3 pb-3 pt-10">
                <span className="ww-teaser-line block break-keep text-center text-[22px] font-bold leading-tight text-foreground sm:text-[23px]">
                  {characterName}
                </span>
              </figcaption>
            ) : null}
          </figure>
          {/* 봉투 → 얼굴. 같은 자리에서 봉투가 부풀며 사라져 "편지가 주인공이 됐다"로 읽힌다.
              absolute라 레이아웃을 밀지 않는다(초상 높이는 이미 확정돼 있다). */}
          {opening && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 flex items-center justify-center motion-reduce:hidden"
            >
              <span className={`ww-parcel-open block ${letterWidth(stageDressed)}`}>
                <Parcel lit={1} breathing={false} />
              </span>
            </span>
          )}
          {/* [ADR-0037] 여기에 있던 진행 버튼이 사라졌다 — 사유는 파일 머리 주석. */}
        </div>
      )}

      {/* 열린 뒤 — 작은 줄. 큰 줄이 «부르는 말»이라면 이것은 «이 얼굴이 누구 것인가»다.
          액자 **밖**이다 — 안쪽 아래는 이름표가 이미 쓰고 있고(2026-08-30 편집장 결정),
          두 글자 덩어리를 한 액자에 겹치면 이름이 안 읽힌다. */}
      {stageDressed && phase === "done" && portraitUrl ? (
        <p className={`text-center text-[13px] font-medium sm:text-sm md:text-base ${subInkOnStage}`}>
          {letterCopy.doneCaption}
        </p>
      ) : null}
    </div>
  );
};
