/**
 * StagedPortrait — 주인공을 **무대 배경 위에** 세운 초상 카드 (편집장 결정 D1-B, 2026-08-31).
 *
 * ## 왜 «합성»이 아니라 «겹치기»인가
 * 초상의 순백 배경은 장식이 아니라 **기계 넷이 읽는 계약**이다 — 아바타 얼굴 크롭
 * (`faceCrop.scanPortrait`), 게임 스티커 누끼(`spriteCutoutCore`), Vision 외모 추출
 * (`pipeline/characterLock`), 페이지 삽화 참조(절대룰 #8). 배경을 생성 단계에서 그려 넣으면
 * 넷이 동시에, **에러 없이** 오작동한다.
 *
 * 그래서 원판은 손대지 않는다. 화면에서만 배경을 깔고 그 위에 누끼를 얹는다:
 *
 *   원판(순백 3:4) ──누끼──▶ 투명 스프라이트 ──+ 무대 배경──▶ 이 컴포넌트
 *         └──────────── 기계 넷은 여기만 읽는다 ────────────┘
 *
 * ## 🔴 캐릭터는 **원판에 있던 그 자리·그 크기 그대로** 선다
 * (편집장 2026-08-31: "캐릭터 길이를 늘리지 말고 그냥 캐릭터 그 자체로 두자".)
 *
 * 한때 이 컴포넌트는 «지면선·주인공 키»를 받아 캐릭터를 무대에 맞춰 세웠다. 그건 두 가지를
 * 깨뜨린다 — ①«같은 픽셀이라 크기가 그대로 보장된다»는 이 설계의 근거 자체가 사라지고
 * ②무대 137장마다 지면선을 맞추는 노동이 따라온다.
 * 지금은 누끼가 «원판 안에서 차지하던 자리»(`CutoutResult.box`)를 그대로 쓴다. 무대판이 하는
 * 일은 **흰 배경을 무대로 바꾸는 것뿐**이고, 그래서 순백 카드와 무대판에서 캐릭터가 한 픽셀도
 * 움직이지 않는다.
 *
 * ⚠️ 옛 초상(정사각·세로로 긴 것)도 순백 카드와 **같은 방식**(`object-contain`)으로 자리를
 *    잡아야 두 화면이 어긋나지 않는다. 그래서 contain 사각형을 직접 계산해 그 안에 앉힌다.
 *
 * ## 실패는 조용히 진다 (D6-A)
 * 누끼가 실패하면(흰 토끼·흰 옷 — 색으로 분리 불가능한 영역) `cutoutPortraitSprite`가
 * `ok:false`와 **원본 src**를 돌려준다. 무대 배경도 못 불러오면 마찬가지다. 그때 이 컴포넌트는
 * 무대를 포기하고 종전 순백 카드를 그대로 렌더한다 — 반쯤 뜯긴 주인공도, 빈 액자도 안 나간다.
 */
import { useEffect, useState } from "react";
import { cutoutPortraitSprite } from "@/components/games/spriteCutout";
import { washFilter, DEFAULT_WASH, SCENE_OVERSCAN, type SceneWash } from "@/lib/sceneWash";
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";
import { heroRectInFrame, type HeroPlacedBox } from "@/lib/heroRect";
import { heroRectInSafeArea } from "@/lib/heroSafeArea";
import { cn } from "@/lib/utils";

/**
 * 이 카드가 요구하는 스프라이트 해상도(긴 변).
 * 카드 최대 320px × DPR 3 ≈ 960 — 넉넉히 1024로 잡는다(원본이 더 작으면 원본 그대로).
 * 기본값 320은 **게임 스프라이트** 기준이라 이 크기에서 뭉갠다(`spriteCutout` 주석).
 */
const CARD_SPRITE_MAX_DIM = 1024;

/**
 * 우표 톱니가 먹는 바깥 여백(%) — 톱니 바닥이 보이는 폭이다.
 * 🔴 아래 `STAMP_SAFE_INSET` 과 **한 쌍**이다: 톱니(3.5) + 종이 안쪽 금선(7.5% of 93%) ≈ 10.5%
 *    이므로 안전칸은 그보다 커야 한다. 한쪽만 바꾸면 긴 귀가 금선 위로 올라탄다.
 */
const STAMP_TEETH_INSET = 3.5;
/**
 * 주인공이 설 수 있는 칸의 여백(%) — 편집장 2026-10-02 「긴 경우도 안 짤리도록」.
 * 장식은 전부 이 **밖**에 있다(`heroSafeArea.ts` 머리 주석의 계약).
 */
const STAMP_SAFE_INSET = 0.12;

/**
 * 우표의 색 — 편집장 확정 「나 복숭아」(2026-10-02).
 *
 * 🔴 **새 색이 아니다.** 전부 우리 토큰의 색상각(hue)에서 밝기·채도만 움직인 것이다 —
 *    톱니·테두리는 `--peach`(18) 각, 소인은 `--primary`(12) 각. 종이는 `--paper`(40) 각.
 *    금선이 `--gold`(38) 각을 어둡게 내려쓰던 것과 같은 방식이고, DESIGN.md §1(토큰 우선)의
 *    금지 대상은 **토큰 밖에서 새로 들고 온 hex** 다.
 * ⚠️ 한 줄만 바꾸면 톤이 깨진다 — 톱니 바닥과 테두리가 같은 색상각이어야 「한 벌」로 읽힌다.
 */
const STAMP_EDGE = "hsl(18 60% 86%)"; // 톱니 바닥(우표를 떼어낸 자리)
const STAMP_PAPER = "hsl(40 60% 99%)"; // 우표 종이
const STAMP_RULE = "hsl(18 72% 66%)"; // 테두리 바깥 선
const STAMP_RULE_IN = "hsl(18 80% 84%)"; // 테두리 안쪽 선
const STAMP_MARK_LINE = "hsl(12 60% 48% / .45)"; // 소인 바깥 링
const STAMP_MARK_FAINT = "hsl(12 60% 48% / .3)"; // 소인 안쪽 점선
const STAMP_MARK_INK = "hsl(12 65% 46% / .62)"; // 소인 글자

export interface StagedPortraitProps {
  /** 초상 **원판** URL(순백). 누끼는 이 컴포넌트가 뜬다. */
  portraitUrl: string;
  /**
   * 무대 배경 경로 — `sceneProgress.sceneBgSrcForScene()`가 만든 **세로** 값.
   *
   * 🔴 가로(`-wide`) 변형은 **받지 않는다.** 그건 화면 전체를 덮는 무대 배경막
   * (`StageBackdrop`)의 것이고, 이 카드는 어느 뷰포트에서도 3:4 세로다(D3-A).
   * 데스크탑에서 가로 에셋을 물리면 ①2688×1536(≈4MP)을 300px 칸에 부어 넣고
   * ②그 가로 구도의 대부분을 3:4로 잘라내며 ③대조 시트처럼 여러 장을 동시에 깔면
   * 래스터 경합으로 **일부 칸이 흰 칸으로 그려진다**(2026-08-31 실측: 23칸 중 2칸).
   */
  sceneSrc: string;
  /**
   * 그 무대 파일이 없을 때 쓸 배경(보통 테마 벽지). 이것마저 실패하면 **무대를 포기하고**
   * 종전 순백 카드로 진다 — 배경 없는 프레임에 주인공만 떠 있는 화면은 만들지 않는다.
   * (씬별 파일이 없을 수 있다는 전제는 `sceneProgress`의 폴백 규약과 같다 — ADR-0008.)
   */
  sceneFallbackSrc?: string;
  alt?: string;
  className?: string;
  /** 워시 덮어쓰기 — 대조 시트의 슬라이더 전용. 제품 호출부는 넘기지 않는다. */
  wash?: SceneWash;
  /**
   * 주인공 **뒤에 무엇을 두나** — 편집장 확정 4-나 「빛무리」(2026-10-01).
   *
   * - `"scene"`(기본) 그 장면의 무대 그림. 종전 동작 그대로 — 기존 호출부는 한 픽셀도 안 바뀐다.
   * - `"frame"` **금테 액자** — 편집장 확정 4-다(2026-10-02). 종이 바탕에 금선 타원을 두르고
   *              그 안에 주인공을 세운다. 책 속표지의 문법이라 「이 책의 주인공」이 가장 분명하다.
   * - `"glow"`   장소를 지우고 **빛**을 둔다. 편집장 지적의 원인이 구도였기 때문이다:
   *              가로 무대를 3:4로 잘라 쓰니 구도가 어긋나고, 땅이 안 보여 캐릭터가 떠 보이고,
   *              어두운 무대에서는 캐릭터가 묻혔다. 빛은 그 셋을 한 번에 지운다 —
   *              **배경이 「장소」가 아니라 「조명」이 되면 주인공이 언제나 제일 밝다.**
   *
   * 🔴 `"glow"`에서도 **무대 파일을 안 읽는다**(네트워크 0). 그래서 무대 에셋이 없는 테마·씬에서도
   *    폴백 분기를 안 탄다 — 아래 `bgSrc` 계산이 glow에서는 통째로 건너뛰어진다.
   * 🔴 누끼·그림자·자리(`heroRectInFrame`)는 **그대로다.** 바뀌는 것은 뒤 한 겹뿐이다.
   */
  backdrop?: "scene" | "glow" | "frame";
}

type SpriteState =
  | { phase: "loading" }
  | ({ phase: "staged"; src: string } & HeroPlacedBox)
  | { phase: "plain" };

/** 프레임(3:4) 비율 — CSS 문자열 하나에서 숫자를 뽑아 계산에도 같은 값을 쓴다. */
const FRAME_ASPECT = (() => {
  const [fw, fh] = PORTRAIT_ASPECT_CSS.split("/").map((n) => Number(n.trim()));
  return fw / fh;
})();

export const StagedPortrait = ({
  portraitUrl,
  sceneSrc,
  sceneFallbackSrc,
  alt = "주인공",
  className,
  wash = DEFAULT_WASH,
  backdrop = "scene",
}: StagedPortraitProps) => {
  const [sprite, setSprite] = useState<SpriteState>({ phase: "loading" });
  const [loadingTooLong, setLoadingTooLong] = useState(false);
  useEffect(() => {
    setLoadingTooLong(false);
    const id = window.setTimeout(() => setLoadingTooLong(true), 1200);
    return () => window.clearTimeout(id);
  }, [portraitUrl]);
  /** 0=무대, 1=폴백 배경, 2=배경 없음(순백 카드로 진다) */
  const [bgStep, setBgStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setBgStep(0);
  }, [sceneSrc, sceneFallbackSrc]);

  /** 🔴 그려 넣는 배경(빛무리·금테)은 파일을 안 읽는다 — 무대 폴백 사슬 전체를 건너뛴다. */
  const glow = backdrop === "glow";
  const framed = backdrop === "frame";
  const drawn = glow || framed;
  const bgSrc = drawn
    ? "glow"
    : bgStep === 0
      ? sceneSrc
      : bgStep === 1
        ? sceneFallbackSrc
        : undefined;

  useEffect(() => {
    let alive = true;
    setSprite({ phase: "loading" });
    void cutoutPortraitSprite(portraitUrl, { maxDim: CARD_SPRITE_MAX_DIM })
      .then((r) => {
        if (!alive) return;
        // ⚠️ `ok:false`면 `r.src`는 **원본**이다(누끼 계약). 그걸 무대에 얹으면 흰 사각형이
        //    배경 위에 붙는다 — 그래서 무대를 포기하고 순백 카드로 떨어진다.
        if (!r.ok || r.box.w <= 0 || r.box.h <= 0) {
          setSprite({ phase: "plain" });
          return;
        }
        // 원판 종횡비를 되짚는다: aspect = (box.w·W)/(box.h·H) → W/H = aspect·box.h/box.w
        const srcAspect = (r.aspect * r.box.h) / r.box.w;
        setSprite({ phase: "staged", src: r.src, box: r.box, srcAspect });
      })
      .catch(() => {
        if (alive) setSprite({ phase: "plain" });
      });
    return () => {
      alive = false;
    };
  }, [portraitUrl]);

  // 폴백·대기: 종전 순백 카드와 **픽셀이 같아야** 한다(회귀 0). 비율·fit 계약을 그대로 쓴다.
  /* [2026-10-10 편집장 «편지가 열리며 주인공이 나올 때 찌지직 — 하얀 가면이 나왔다가 배경이 나온다»(대기 화면·챗 둘 다)]
     원인: 누끼(cutoutPortraitSprite)를 만드는 동안 아래 «plain» 분기가 **흰 배경 초상 그대로** 그렸다가 무대판으로 갈아탔다.
     처방: 누끼 중에는 **자리만 잡고 아무것도 그리지 않는다**(같은 비율 · 보이지 않음). 연출 클래스(ww-portrait-draw)도 이때는 안 단다 —
     무대판이 준비되는 순간 같은 DOM 노드에 클래스가 붙어 그리는 연출이 **한 번만** 돈다. 누끼 실패일 때만 plain. */
  /* [2026-10-10 편집장 «작가님의 동화 주인공이 안 보였다»] 누끼가 오래 걸리는 기기(느린 폰)에서 «보이지 않음»이 길어지면
     리빌 시간이 다 지나도록 얼굴을 못 본다 → 1.2초가 넘으면 원본(plain)이라도 보여 준다(누끼가 끝나면 그때 무대판으로). */
  if (sprite.phase === "loading" && bgSrc && !loadingTooLong) {
    return (
      <div
        className="relative w-full rounded-2xl invisible"
        style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
        data-staged="loading"
        aria-hidden
      />
    );
  }

  if (sprite.phase !== "staged" || !bgSrc) {
    return (
      <div
        className={cn("relative w-full overflow-hidden rounded-2xl bg-card", className)}
        style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
        data-staged="plain"
      >
        <img
          src={portraitUrl}
          alt={alt}
          className={cn("block h-full w-full rounded-2xl", PORTRAIT_FIT_CLASS)}
          decoding="async"
        />
      </div>
    );
  }

  /**
   * 🔴 액자가 있는 판에서는 **안전칸 안으로** 넣는다 — 장식과 겹칠 방법을 없앤다.
   *    `scene`·`glow` 는 장식이 없으므로 종전 좌표 그대로다(회귀 0).
   */
  const placed = heroRectInFrame(sprite, FRAME_ASPECT);
  const rect = framed ? heroRectInSafeArea(placed, { inset: STAMP_SAFE_INSET }) : placed;

  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-2xl bg-card", className)}
      style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
      data-staged={framed ? "frame" : glow ? "glow" : "scene"}
    >
      {framed ? (
        /* 🔴 **우표** — 편집장 확정 「가 우표 고전」(2026-10-02), 톤은 우리 것으로.
           「고전으로 가돼 색상이나 디자인들을 우리 톤에 알맞게 아동용으로 이쁜 엽서처럼」.

           구조(바깥→안): 톱니 바닥 → 우표 종이 → 금선 이중 테두리 → 그림칸 → 소인
           ⚠️ 톱니는 **그려 넣는다**(뚫지 않는다) — 투명 원으로 뚫으면 그 아래 깔린 단색 종이가
              그대로 보여 아무 일도 안 일어난다(2026-10-02에 한 번 그랬다).
           🔴 장식은 전부 **안전칸 밖**에만 있다. 주인공은 안전칸 안에 바닥 맞춤으로 서므로
              (`heroRectInSafeArea`) 톱니·금선과 겹칠 방법이 구조적으로 없다 —
              「토끼처럼 긴 경우도 안 짤리도록」(편집장 2026-10-02)이 그 계약이다. */
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          {/* ① 톱니 바닥 — 우표를 떼어낸 자리. **복숭아빛**이다(편집장 확정 「나 복숭아」, 2026-10-02).
                 🔴 우표의 관례색(갈색 계열)을 쓰면 아동용 톤에서 혼자 칙칙해진다.
                 색은 `--peach`(18 85% 72%)와 **같은 색상각**에서 밝기만 올린 것 — 새 색이 아니다
                 (금선이 `--gold` 색상각에서 어둡게 내려쓰는 것과 같은 방식). */}
          <span className="absolute inset-0" style={{ background: STAMP_EDGE }} />
          {/* ② 우표 종이 + 톱니 */}
          <span
            className="absolute"
            style={{
              inset: `${STAMP_TEETH_INSET}%`,
              background: STAMP_PAPER,
              borderRadius: "2px",
              /* 🔴 소인 글자 크기가 `cqw` 를 쓴다 — 여기 `container-type` 이 없으면 그 단위가
                 **조용히 무시되고** 글자가 기본 크기로 튄다(폰에서 소인을 뚫고 나간다). */
              containerType: "inline-size",
            }}
          >
            <span
              className="absolute inset-0"
              style={{
                background: [
                  `radial-gradient(circle at 50% 0, ${STAMP_EDGE} 0 7px, transparent 7.5px) 0 0/20px 20px repeat-x`,
                  `radial-gradient(circle at 50% 100%, ${STAMP_EDGE} 0 7px, transparent 7.5px) 0 100%/20px 20px repeat-x`,
                  `radial-gradient(circle at 0 50%, ${STAMP_EDGE} 0 7px, transparent 7.5px) 0 0/20px 20px repeat-y`,
                  `radial-gradient(circle at 100% 50%, ${STAMP_EDGE} 0 7px, transparent 7.5px) 100% 0/20px 20px repeat-y`,
                ].join(", "),
              }}
            />
            {/* ③ 금선 이중 테두리 + 그림칸 — 안쪽은 아주 옅은 복숭아빛(아이 그림이 따뜻하게 앉는다) */}
            <span
              className="absolute"
              style={{
                inset: "7.5%",
                borderRadius: "2px",
                border: `2px solid ${STAMP_RULE}`,
                boxShadow: `inset 0 0 0 2px ${STAMP_PAPER}, inset 0 0 0 3.5px ${STAMP_RULE_IN}`,
                background:
                  "linear-gradient(180deg, hsl(0 0% 100%) 0%, hsl(var(--peach) / .18) 100%)",
              }}
            />
            {/* ④ 소인 — **우리 로고를 도장처럼**(편집장 2026-10-02).
                   오른쪽 위 모서리, 안전칸 바깥이라 그림을 가리지 않는다. */}
            <span
              className="absolute flex items-center justify-center rounded-full"
              style={{
                right: "4%",
                top: "3.5%",
                width: "25%",
                aspectRatio: "1",
                transform: "rotate(-13deg)",
                border: `1.5px solid ${STAMP_MARK_LINE}`,
                boxShadow: `inset 0 0 0 2.5px ${STAMP_PAPER}, inset 0 0 0 3.5px ${STAMP_MARK_FAINT}`,
              }}
            >
              {/* 🔴 **이중 링** — 편집장 확정 소인 B(2026-10-02). 안쪽에 점선 링을 한 겹 더 둔다.
                     진짜 소인이 바깥 실선 + 안쪽 점선 두 겹이기 때문이다. */}
              <span
                aria-hidden
                className="absolute rounded-full"
                style={{ inset: "14%", border: `1px dashed ${STAMP_MARK_FAINT}` }}
              />
              <span
                className="relative block text-center font-bold uppercase"
                style={{
                  fontSize: "clamp(5px, 2.2cqw, 11px)",
                  lineHeight: 1.05,
                  letterSpacing: "0.04em",
                  color: STAMP_MARK_INK,
                }}
              >
                Little
                <br />
                Tale
              </span>
            </span>
          </span>
        </span>
      ) : glow ? (
        /* 빛무리 — 뒤에서 빛이 퍼져 나온다(편집장 확정 4-나).
           ⚠️ 새 hex 0개. 금(`--gold`)·복숭아(`--peach`)·종이(`--paper`) 토큰만 쓴다(DESIGN.md §1).
           ⚠️ 빛살(`ww-portrait-rays`)은 **돌지 않는다** — 돌면 로딩 스피너로 읽힌다(봉투 유광과 같은 규율).
              `motion-reduce`에서도 그대로다. 움직이지 않으니 끌 것이 없다. */
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          {/* ① 바탕 — 가운데가 가장 밝고 가장자리로 갈수록 따뜻해진다 */}
          <span
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 42%, hsl(var(--paper)) 0%, hsl(var(--gold) / .45) 42%, hsl(var(--peach) / .55) 100%)",
            }}
          />
          {/* ② 빛살 — 바탕 **위에** 얇게. 아래 두면 ①이 덮어 안 보인다. */}
          <span className="ww-portrait-rays absolute inset-[-32%]" />
          {/* ③ 가운데를 한 번 더 밝혀 주인공 뒤를 비운다 — 빛살이 얼굴과 겹쳐 어지러워지는 것을 막는다 */}
          <span
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 46%, hsl(var(--paper) / .92) 0%, hsl(var(--paper) / .35) 34%, transparent 58%)",
            }}
          />
        </span>
      ) : (
        /* 무대 — 프레임은 3:4(0.750), 세로 무대 에셋은 0.730이라 위아래가 아주 조금 잘린다.
            편집장 결정 D3-A: 레이아웃을 건드리지 않는 쪽. */
        <img
          key={bgSrc}
          src={bgSrc}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: washFilter(wash), transform: `scale(${SCENE_OVERSCAN})` }}
          decoding="async"
          loading="lazy"
          onError={() => setBgStep((n) => (n === 0 && sceneFallbackSrc ? 1 : 2))}
        />
      )}

      {/* 주인공 — 원판에서 차지하던 사각형 그대로. 늘리지도 줄이지도 않는다. */}
      <div
        className="absolute"
        style={{
          left: `${rect.left * 100}%`,
          top: `${rect.top * 100}%`,
          width: `${rect.width * 100}%`,
          height: `${rect.height * 100}%`,
        }}
      >
        {/* 접지 그림자 — 없으면 «배경 위에 붙인 스티커»로 읽힌다. 상자 폭이 곧 캐릭터 폭이라
            비율로 두면 긴 귀 토끼와 통통한 곰 모두 알맞은 크기가 된다. */}
        <span
          aria-hidden
          className="absolute bottom-0 left-1/2 block -translate-x-1/2 translate-y-1/2 rounded-[50%]"
          style={{
            width: "88%",
            paddingTop: "16%",
            background: "radial-gradient(closest-side, hsl(var(--ink) / .3), transparent)",
          }}
        />
        <img
          src={sprite.src}
          alt={alt}
          className="relative block h-full w-full"
          style={{ filter: "drop-shadow(0 2px 6px hsl(var(--ink) / .22))" }}
          decoding="async"
        />
      </div>
    </div>
  );
};
