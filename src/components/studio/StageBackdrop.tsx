/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * ADR-0008: 씬별 분위기 진화(2026-07-14 사용자 확정) — 씬(=ceil(q/2)) 5장이 이야기 진행
 * (아침→출발→어스름→절정→노을)을 따라 3.2초 슬로우 크로스페이드로 물듦.
 *
 * 반응형(2026-07-15 사용자 확정): 한 장으론 모바일(세로)·데스크탑(가로) 선명도를 둘 다 못 잡아
 * (요구 비율 정반대) — <picture>로 화면폭별 서빙: 기본 {theme}-{n}.webp=모바일 세로(3:4·864×1184),
 * (min-width:768px) {theme}-{n}-wide.webp=데스크탑 가로(16:9·1344×768).
 * 씬-우선: 씬 파일을 곧장 표시(옛 테마 1장 플래시 없음), 로드 실패 시에만 테마 1장→그라데이션.
 * src 선택은 pickBackdropSrc(순수·테스트됨). 씬은 시드 고정 또는 막/목표 전환이라 순차적이지 않아
 * 다음 씬 프리로드는 제거했고, 현재 씬(모바일·데스크탑 변형)만 프리로드해 로드 실패를 조기 감지한다.
 */
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import {
  sceneBgSrc,
  sceneBgSrcForScene,
  sceneBgSrcForSceneWide,
  sceneBgVideoForScene,
  pickBackdropSrc,
} from "@/lib/sceneProgress";
import { isLivingStageEnabled } from "@/lib/livingStageFlag";
import { isStageVideoEnabled } from "@/lib/stageVideoFlag";

interface StageBackdropProps {
  theme: string;
  /**
   * 표시할 장면 — 숫자(1~5, 클램프) 또는 씬 키 문자열(목표 배경 예: "s1-g0-a2"). 호출부가
   * bgKeyFor(목표 배경) ?? sceneKeyForActSeed(시드 씬) ?? currentSceneIndex(폴백)로 결정.
   * 파일명 = {theme}-{scene}(-wide).webp.
   */
  scene: number | string;
}

/** 씬 전환 디졸브 — 벽지는 벽지로: 줌·팬 없이 opacity만 (과자극 경계) */
const CROSSFADE_S = 3.2;
/**
 * 배경 농도 [확정 · 2026-07-26 사용자].
 * 이력: 스펙 §7.12 초안 0.16 → 0.55(무대감) → 0.78 → **0.92**.
 * ⚠️ 흐림(blur)은 걸지 않는다 — 애써 그린 일러스트가 뭉개진다. **불투명도만** 올린다(사용자 확정).
 * 1.00으로 가지 않는 이유: 아래 stageBackgrounds 테마 그라데이션이 아주 옅게 비쳐야
 * 장면 크로스페이드(3.2s) 중 이음새가 부드럽고, 이미지 로드 실패 시 테마 색이 바로 받는다.
 *
 * ⚠️ 옛 상한선 근거("말풍선·입력영역은 불투명 카드라 농도와 무관")는 **무효다.**
 *    같은 커밋(#497)이 말풍선을 반투명 유리로 바꿔 그 전제를 그 자리에서 깼다.
 *    이제 농도를 받아내는 것은 세 겹 — 말풍선(material-thick)·이름표(material-regular)·
 *    그리고 아래 stage-air/stage-scrim이다. **농도를 다시 만지려면 이 세 겹을 함께 본다.**
 * 농도 자체는 0.92 유지 [2026-07-26 CEO 재확인] — 산만함의 원인은 농도가 아니라 깊이 부재였다.
 */
const BACKDROP_OPACITY = 0.92;
/** 데스크탑 판정 폭 — 이 이상이면 가로(-wide) 변형 서빙 */
const DESKTOP_MEDIA = "(min-width: 768px)";

export const StageBackdrop = ({ theme, scene }: StageBackdropProps) => {
  /** 로드 실패 확정(프로브·img onError) — 재시도 안 함 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  /**
   * [살아 있는 무대] **어느 영상이** 실제로 재생 중인가(주소 자체를 담는다).
   *
   * 🔴 `canplay` 로 판정하면 안 된다(검수 FAIL 2026-09-27). `canplay` 는 «데이터가 쌓였다»일 뿐
   *    «재생 중»이 아니다. 자동재생이 막히면(iOS 저전력 모드 → NotAllowedError) `canplay` 는
   *    그대로 오고 `error` 는 안 와서, 정지한 첫 프레임이 0.92 로 **영영 고정된다.**
   *    같은 리포의 `GamePlayDemo.tsx` 가 이미 같은 사고를 겪고 고쳤다(그쪽 검수 2026-08-29) —
   *    **`play().catch()` 로 거절을 잡고 `onPlaying` 으로만 켠다.** 여기도 그 계약을 그대로 쓴다.
   *
   * 🔴 boolean 이 아니라 **주소**인 이유(검수 경고 2026-09-27): boolean 이면 씬이 갈릴 때
   *    이펙트의 리셋이 한 틱 늦어, 새 영상이 렌더 첫 프레임에 직전 씬의 `true` 를 물려받는다.
   *    「실제 재생 전엔 안 보인다」 계약에 한 프레임짜리 구멍이 생긴다. 주소를 담고 «지금 씬과
   *    같은가»로 비교하면 그 구멍이 구조적으로 없다 — 리셋 이펙트도 함께 사라진다.
   */
  const [playingSrc, setPlayingSrc] = useState<string | null>(null);
  /**
   * [2026-10-11 편집장 실기 «4단계 고르고 15분 채팅 시작할 때 밝은 화면이 잠깐 보인다»]
   * 첫 그림이 화면에 섰는가. 서기 전엔 아래 크림색 그라데이션(`via-background`)이 드러나
   * 밤하늘 퀘스트 → 크림 → 숲으로 번쩍였다. 그동안은 밤 장막이 덮는다.
   * 실패(onError)여도 걷는다 — 그림이 못 서면 테마 색이 받아야 하고, 장막이 영영 남으면 안 된다.
   * 첫 장 한 번만 본다 — 이후 씬 전환은 크로스페이드라 아래가 드러나지 않는다.
   */
  const [firstShown, setFirstShown] = useState(false);

  /**
   * 감속 설정이면 **영상을 아예 만들지 않는다.**
   * 🔴 CSS 로 숨기기만 하면(`motion-reduce:hidden`) 브라우저는 여전히 받아서 재생한다 —
   *    화면엔 없는데 대역폭·배터리만 쓴다. GamePlayDemo 도 JS 로 막는다.
   */
  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /**
   * 데스크탑인가 — **그림과 같은 미디어 쿼리**(`DESKTOP_MEDIA`)로 판정한다.
   *
   * 🔴 이게 없으면 데스크탑에서 «가로 그림 위에 세로 영상»이 얹힌다. 3:4 영상을 16:9 칸에
   *    `object-cover` 로 채우면 세로의 **41%만** 보이고(= 2.4배 확대된 가운데 띠),
   *    아래 가로 그림과 구도가 아예 달라 크로스페이드가 끝나는 순간 화면이 튄다.
   *    그림이 `<picture>` 로 갈리는 것과 **같은 축으로** 영상도 갈라야 한다.
   *
   * 🔺 가로 영상 에셋은 **아직 없다**(2026-09-29). 없으면 `onError` → 주소가 안 채워지고
   *    → 가로 «그림»이 그대로 남는다. 이미 테스트로 고정된 그 폴백 경로다.
   *    그래서 이 코드는 **가로 영상을 나중에 구우면 변경 0으로 켜진다.**
   *
   * 리스너를 다는 이유: 창 크기는 실제로 바뀐다(감속 설정과 달리 세션 중 자주). 폭이 넘어가면
   * `videoSrc` 가 갈리고, 주소 비교식이라 새 영상이 «재생 전» 상태로 시작한다.
   */
  const [isWide, setIsWide] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(DESKTOP_MEDIA).matches,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(DESKTOP_MEDIA);
    const sync = () => setIsWide(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  /**
   * 🔴 **배경 영상은 기본 OFF 다** (편집장 지시 2026-10-07 — 「q1에서 영상으로 바꾼 거 그냥
   *    기존 그림으로 다시 돌아간다」). 스위치를 `livingStageFlag` 와 **따로** 둔 이유는
   *    그걸 끄면 무대 개편 전체(말풍선 규격·카드 보드·밀리)가 같이 되돌아가기 때문이다 —
   *    되돌리라고 한 것은 **배경이 움직이는 것 하나**다. 근거 = `stageVideoFlag.ts`.
   *
   * 아래 그림(`<img>`)은 이 판정과 무관하게 **항상 선다.** 그래서 영상을 안 얹으면
   * 화면은 개편 전 그림으로 돌아가고, 무대의 나머지는 그대로다.
   */
  const videoSrc =
    isStageVideoEnabled() && isLivingStageEnabled() && !reducedMotion
      ? sceneBgVideoForScene(theme, scene, isWide)
      : null;

  /* 씬이 갈리면 «재생 중»은 자동으로 거짓이 된다 — 담은 주소가 더는 지금 씬이 아니므로.
     (리셋 이펙트가 필요 없다 = 한 틱 늦는 창도 없다) */
  const videoPlaying = playingSrc !== null && playingSrc === videoSrc;

  /**
   * 재생은 **엘리먼트가 붙는 순간** 건다 — `autoPlay` 속성만으로는 거절을 잡을 수 없기 때문이다.
   *
   * 🔴 `useRef` + `[videoSrc]` 이펙트로 하면 **씬 전환에서 새 영상에 `play()` 가 안 불린다**
   *    (자가 검증 2026-09-27). `AnimatePresence` 안에서는 옛 영상이 exit 하는 동안 두 엘리먼트가
   *    **동시에 마운트**돼 하나의 ref 를 놓고 다투고, 이펙트가 볼 때 `current` 가 null 이거나
   *    옛 것일 수 있다. `autoPlay` 를 뺀 상태라 그러면 **전환 후 영상이 영영 안 뜬다.**
   *    ref 콜백은 «그 노드»를 인자로 받으므로 이 다툼 자체가 없다.
   *
   * 거절 이유가 무엇이든 결론은 하나다: 담은 주소가 안 채워지므로 **그림이 그대로 남는다.**
   * 그게 이 화면에서 옳은 상태다(포스터 대신 «아래 그림»이 그 역할).
   */
  const kickPlay = useCallback((node: HTMLVideoElement | null) => {
    if (!node) return;
    void node.play().catch(() => setPlayingSrc(null));
  }, []);

  // 현재 씬을 프리로드(모바일·데스크탑 변형 둘 다) — 실패 조기 감지 후 폴백.
  // (씬은 시드로 고정 또는 3막 전환이라 순차 +1 프리로드는 불필요 — 제거)
  useEffect(() => {
    for (const cand of [sceneBgSrcForScene(theme, scene), sceneBgSrcForSceneWide(theme, scene)]) {
      if (failed[cand]) continue;
      const img = new Image();
      img.onerror = () => setFailed((f) => ({ ...f, [cand]: true }));
      img.src = cand;
    }
    // failed는 결과 기록일 뿐 재프로브 트리거 아님 (무한루프 방지)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, scene]);

  const themeSrc = sceneBgSrc(theme);
  const sceneSrc = sceneBgSrcForScene(theme, scene);
  const wideSceneSrc = sceneBgSrcForSceneWide(theme, scene);
  const themeFailed = !!failed[themeSrc];
  const portraitSrc = pickBackdropSrc(sceneSrc, themeSrc, !!failed[sceneSrc], themeFailed);
  const wideSrc = pickBackdropSrc(wideSceneSrc, themeSrc, !!failed[wideSceneSrc], themeFailed);
  // img 기본 src — portrait 우선, 없으면 wide(데스크탑만 정상인 희귀 케이스에도 데스크탑은 배경 유지).
  const imgSrc = portraitSrc ?? wideSrc;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      {/* 밤 장막 — 그림 «아래»라 그림이 서는 순간엔 그림이 위에 있고, 장막은 뒤에서 걷힌다.
          색 = 퀘스트·1분 대기와 같은 밤하늘 토큰(App.tsx NightRouteFallback). */}
      <div
        data-stage-curtain
        className="theme-night absolute inset-0 bg-[hsl(var(--background))] transition-opacity duration-700 motion-reduce:transition-none"
        style={{ opacity: firstShown || !imgSrc ? 0 : 1 }}
      />
      <AnimatePresence initial={false}>
        {imgSrc && (
          <m.div
            key={imgSrc}
            initial={{ opacity: 0 }}
            animate={{ opacity: BACKDROP_OPACITY }}
            exit={{ opacity: 0 }}
            transition={{ duration: CROSSFADE_S, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <picture>
              {wideSrc && <source media={DESKTOP_MEDIA} srcSet={wideSrc} />}
              <img
                src={imgSrc}
                alt=""
                // stage-air = 공기원근(채도 −50%·명도 −12%) — 배경을 뒤로 보낸다. blur 없음(형태 보존).
                // 명도를 **내리는** 이유(옛 +5%에서 뒤집힘)와 채도·명도가 한 쌍인 이유 = index.css 주석.
                className="stage-air absolute inset-0 h-full w-full object-cover"
                onLoad={() => setFirstShown(true)}
                onError={(e) => {
                  setFirstShown(true);
                  // 실제 실패한 변형을 currentSrc로 판별 — wide(데스크탑)/scene/theme 중 해당 키만 기록.
                  // (항상 portraitSrc로 기록하면 데스크탑 wide 실패가 멀쩡한 모바일까지 강등시킴)
                  const cur = e.currentTarget.currentSrc || e.currentTarget.src;
                  const bad = [wideSceneSrc, sceneSrc, themeSrc].find((s) => cur.endsWith(s));
                  if (bad) setFailed((f) => ({ ...f, [bad]: true }));
                }}
              />
            </picture>
          </m.div>
        )}
      </AnimatePresence>
      {/* 스크림은 씬 이미지가 있을 때만 — 없으면 테마 그라데이션뿐이라 덧댈 것이 없다.
          AnimatePresence **밖**에 두는 이유: 씬이 바뀌어도 조명은 그대로여야 한다.
          안에 넣으면 3.2s 크로스페이드마다 스크림이 같이 깜빡인다. */}
      {/* [살아 있는 무대] 루프 영상 — 그림 «위»에 얹는다.
          ⚠️ 그림을 대체하지 않는 이유: 영상이 못 뜨는 경우(파일 없음·autoplay 거부·감속 설정)가
             실제로 있고, 그때 남아야 하는 것이 지금의 그림이다. 포스터 속성 대신 «아래 그림»이
             그 역할을 한다 — 크로스페이드·stage-air·스크림을 그림과 똑같이 받기 때문이다.
          ⚠️ muted 가 없으면 iOS 가 autoplay 자체를 거부한다. playsInline 이 없으면 전체화면으로 뜬다.
          🔴 AnimatePresence «안»에 있어야 한다 — 밖에 두면 씬이 바뀔 때 옛 영상이 그 프레임에
             뚝 끊기고, 그 아래 그림은 3.2초에 걸쳐 넘어간다. 「움직이던 것이 갑자기 멎는」
             하드컷이 된다(검수 FAIL 2026-09-27). nature·adventure 는 영상이 첫 씬에만 있어
             씬1→씬2 전환이 거의 모든 세션에서 일어난다 — 엣지 케이스가 아니다.
          🔺 이 한 줄은 **자동 테스트가 못 잡는다**: jsdom 에서는 AnimatePresence 의 exit 중
             자식이 동기 제거돼, 손 안 댄 `<img>` 크로스페이드조차 «즉시 사라짐»으로 보인다
             (시도했다가 지웠다). 그래서 **그림과 «같은 기제»를 쓰는 것**으로 보증한다 —
             그림 쪽 크로스페이드는 프로덕션에서 이미 도는 것이고, 영상은 그 안에 같이 넣었다.
             최종 확인은 Preview 육안(로드맵 4단계). */}
      <AnimatePresence initial={false}>
        {videoSrc && (
          <m.video
            key={videoSrc}
            ref={kickPlay}
            src={videoSrc}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: videoPlaying ? BACKDROP_OPACITY : 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: CROSSFADE_S, ease: "easeInOut" }}
            className="stage-air absolute inset-0 h-full w-full object-cover"
            /* 🔴 «진짜 재생 중»일 때만 켠다 — canplay 는 거짓말을 한다(위 주석) */
            onPlaying={() => setPlayingSrc(videoSrc)}
            /* 파일이 깨졌거나 코덱이 없어도 끈다 — 그러면 그림이 남는다 */
            onError={() => setPlayingSrc(null)}
          />
        )}
      </AnimatePresence>
      {imgSrc && <div className="stage-scrim absolute inset-0" />}
      {/* [S10] 극저빈도 빛입자 — 사고 시간(최장 체류)에 방이 완전히 멎지 않게. 개당 16s+
          주기·딜레이 분산이라 화면엔 대개 1개만 떠 있다(과자극 경계 — 벽지는 벽지로 원칙과
          공존: 배경 이미지는 그대로, 공기 중 입자만). 스크림 위 = 조명과 같은 층.
          reduced-motion: 컨테이너째 숨김(멈춘 입자는 얼룩으로 보인다). */}
      {imgSrc && (
        <div className="absolute inset-0 motion-reduce:hidden">
          {STAGE_MOTES.map((mote, i) => (
            <span
              key={i}
              className="ww-stage-mote absolute rounded-full"
              style={{
                left: mote.left,
                bottom: mote.bottom,
                width: mote.size,
                height: mote.size,
                animationDelay: mote.delay,
                animationDuration: mote.duration,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/** [S10] 빛입자 3개 — 위치·크기·주기를 흩어 "가끔 하나"만 보이게 (전부 겹치면 눈이 좇는다) */
const STAGE_MOTES = [
  { left: "16%", bottom: "22%", size: 7, delay: "0s", duration: "16s" },
  { left: "58%", bottom: "30%", size: 5, delay: "6.5s", duration: "19s" },
  { left: "82%", bottom: "18%", size: 6, delay: "12s", duration: "17s" },
] as const;
