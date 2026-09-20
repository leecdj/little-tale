import { useEffect, useRef, useState } from 'react';
import {
  GAME_DEMO_CLIPS,
  GAME_DEMO_MORE_COUNT,
  GAME_MORE_TILE_COPY,
  clipSrc,
  type ClipVariant,
} from '@/lib/gamePlayDemoCopy';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * 고르기 줄의 **캡션 활자** — 시연 셋과 「+N」 타일이 같은 값을 써야 한다.
 * 🔴 상수로 뺀 이유는 취향이 아니라 게이트다: 같은 임의값을 한 번 더 적으면
 *    `check_type_scale.mjs` 건수가 늘고, 그 수는 지금 기준선에 딱 붙어 있다.
 */
const TILE_CAPTION = 'text-[11px] sm:text-xs leading-tight break-keep';

/**
 * 첫 프레임이 안 오면 다시 물기까지 기다리는 시간. 1.5초인 이유:
 *  · **정상 콜드 시작보다 넉넉하다** — 실측 첫 프레임까지 빠른 4G 0.4s · 보통 4G 1.8s인데,
 *    보통 4G는 그때 `networkState === NETWORK_LOADING`이라 이 감시자에 안 걸린다.
 *  · **사람이 «고장»으로 판정하기 전이다** — 편집장이 «랙 걸린 것처럼»이라고 말한 구간이
 *    수 초대였다. 3초로 두면 신고된 체감이 그대로 남는다.
 */
const STALL_RETRY_MS = 1500;


/**
 * 랜딩 "게임 시연" — 아이가 게임에서 무엇을 하는지 **재생해서 보여준다.**
 *
 * 🔴 여기 나오는 영상은 **실제 제품 화면을 녹화한 것**이다(모션그래픽·연출 아님).
 *    캡처 = `scripts/capture_game.mjs`가 `/game-demo?slot=`을 폰 세로로 그대로 녹화한다.
 *    게임을 고치면 같은 명령으로 다시 뽑는다 — 영상은 **자동으로 안 바뀐다**(스펙 §7).
 *    문구·클립 목록은 `gamePlayDemoCopy.ts`가 단일 출처다. 여기서 문자열을 새로 쓰지 말 것 —
 *    금칙 4종(배경 선택·학습효과·후기형식·무조건 종료 약속)이 그 파일에서만 지켜진다.
 *
 * 🔴 **형식이 형제 시연 둘과 달라야 한다.**
 *    챗 시연(`ChoiceDemo`)은 **세로로 자라고**(버블 → 카드 → 결과가 아래로 쌓인다),
 *    부록 시연(`AppendixDemo`)은 **제자리에서 장을 넘긴다**(펼침 틀 고정, 종이 위 내용만 교체).
 *    여기는 **화면 하나가 통째로 갈린다** — 게임이 실제로 화면 전체를 덮는 경험이기 때문이다
 *    (`GameStage`가 `h-full w-full`). 그래서 지면은 폰 세로 비율 하나로 고정이다.
 *    ⚠️ 기기 흉내(베젤·노치)는 만들지 않는다. 이건 "화면"이지 "기기"가 아니다.
 *
 * ## 재생 규칙 — **한 편만, 끊기지 않고** (편집장 판정 2026-08-29)
 * 종전엔 세 편이 차례로 이어 재생되고 한 바퀴 뒤 멈췄다. 편집장이 둘 다 뒤집었다:
 * «한 번에 이어가는 게 아니라 **버튼이 눌린 것만** 시연» · «계속 움직여야 해, **무한재생하듯이**».
 *  - `loop` — 고른 한 편이 끝나면 되감아 다시 돈다. 랜딩을 스치듯 보는 사람에게 시연이
 *    "이미 끝난 정지 화면"으로 보이던 문제를 없앤다.
 *  - `onEnded` 자동 전환 **없음** — 편을 바꾸는 건 사람의 탭뿐이다. 그래서 썸네일이 장식이
 *    아니라 실제 조작이 되고, 보고 싶은 한 편에 머물 수 있다.
 *
 * ⚠️ **WCAG 2.2.2와의 거래를 알고 한다.** 5초 넘게 자동으로 움직이는 콘텐츠엔 멈출 수단이
 *    있어야 하는데, 무한 루프로 가면서 종전의 «한 바퀴 뒤 정지»가 사라졌다.
 *    [2026-08-30] 편집장이 나머지 두 시연(`ChoiceDemo`·`AppendixDemo`)도 같은 규칙으로
 *    뒤집었다 — 이제 랜딩의 자동 재생 **셋이 전부 무한**이라, 이 거래는 이 화면 하나가 아니라
 *    랜딩 전체의 규율이다(그쪽 `MAX_CYCLES`는 그때 사라졌다). 남은 완화는 둘이고,
 *    그게 이 화면의 방어 전부다:
 *    (a) **뷰포트에 들어와야** 시작한다(`useInViewOnce`). `preload="none"`이라 그전엔 네트워크
 *        요청도 0건이다 — 랜딩 첫 화면(LCP)에 영상 무게가 얹히지 않는다.
 *    (b) `prefers-reduced-motion: reduce`면 **아예 재생하지 않고** 포스터로 정지한다 —
 *        움직임에 취약한 사용자에게 이 화면은 애초에 정지 그림이다.
 *    되살릴 일이 생기면 정지 버튼이 아니라 `loop`를 떼는 쪽이 이 리포의 선례에 가깝다.
 */
export const GamePlayDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  /**
   * **미리 받기 신호** — 재생보다 먼저 켜진다. 보이는 순간에야 내려받기 시작하면 포스터만
   * 오래 떠 있어 «로딩이 안 된다»로 읽힌다(편집장 2026-08-29). 실측: 스크롤 도달 → 첫 프레임까지
   * 빠른 4G 0.4초 · 보통 4G **1.8초** · 느린 4G **7.5초**.
   *
   * 🔴 700px인 이유 — 이 시연은 첫 화면 **아래로 1,032px(폰)·1,200px(데스크탑)** 지점에 있다(실측).
   *    그보다 크게 잡으면 **페이지 로드 순간에 발화**해서 미리받기가 히어로(LCP) 위로 올라온다.
   *    발화 조건은 `지면top < 뷰포트높이 + rootMargin`이라 **뷰포트가 클수록 위험**하다.
   *    지금 값에서 실측한 안전 경계(검수 2026-08-29):
   *      · 폰 — 뷰포트 높이 1,176px부터 발화. 실기기는 ≤950px이라 **물리적으로 도달 불가**
   *      · 데스크탑 — 1,400px부터 발화(700·850·950·1080·1300 전부 요청 0건, 1450에서 1건).
   *        QHD까지는 안전하고, 4K 100% 스케일링·세로 모니터 같은 드문 구성만 걸린다
   *    랜딩 구조가 바뀌어 이 섹션이 위로 올라오면 **이 값을 다시 재서 줄일 것**.
   * ⚠️ 두 게이트는 **다른 요소**를 본다: 미리받기는 바깥 컨테이너, 재생은 **영상 지면**(`ref`).
   *    재생 게이트를 높이 0인 요소에 붙이면 `threshold: 0.2`가 영원히 안 켜져 시연이 죽는다.
   */
  const { ref: nearRef, inView: near } = useInViewOnce<HTMLDivElement>(0, '700px 0px');
  const [index, setIndex] = useState(0);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * 가로/세로 두 벌 중 이 화면의 것. **크롭이 아니라 따로 찍은 영상**이다 — 근거는
   * `gamePlayDemoCopy.ts`의 `ClipVariant` 주석(피하기는 주인공과 장애물이 프레임 양 끝이라
   * 가로를 잘라 세로를 만들 수 없다).
   *
   * ⚠️ 마운트 때 한 번만 정한다. 창 크기를 바꾸며 영상을 갈아 끼우면 재생이 끊기는데,
   *    랜딩에서 그 상황은 드물고 어느 쪽을 봐도 같은 장면이다. `md`(768) 경계는
   *    이 파일이 아니라 Tailwind 기본값과 같은 값이다.
   * ⚠️ `<source media>`를 쓰지 않는 이유: 그 속성은 `<picture>`에서만 확실히 동작하고
   *    `<video>`에서는 브라우저가 무시한다.
   */
  const [variant] = useState<ClipVariant>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 768px)').matches
      ? 'wide'
      : 'tall',
  );

  /**
   * **고른 한 편만** 돈다. 편이 바뀌면 지난 편은 `cleanup`에서 멈추고 0으로 되감긴다 —
   * 되감지 않으면 다시 골랐을 때 끝부분부터 재생돼 «다시 보여 달라»가 안 먹는다.
   *
   * ## 🔴 한 편이 **영영 안 열린다** — 콜드 디코드 실패, 그래서 한 번 다시 문다
   * 편집장 신고(2026-08-29): «처음 접속하면 «민들레 꽃밭» 이 게임만 로딩 안 하고 랙 걸린 것처럼
   * 멈춰 있는 경우가 있어». CDP로 재현했다(390×844, **캐시가 빈 오리진**):
   *
   *   `play()` → 14ms 뒤 **거절**: `AbortError — The play() request was interrupted by a call to pause()`
   *   그때 요소 상태: `readyState 1` · `networkState 1`(IDLE) · **`error.code 3`(`MEDIA_ERR_DECODE`)**
   *
   * 우리 코드는 그 편을 `pause()`하지 않는다(스택 추적으로 확인 — 멈춘 것은 **직전 편**뿐이다).
   * 크롬이 **디코더가 넘어지면 대기 중인 `play()` 약속을 이 문구로 거절**하는 것이고,
   * 스스로 다시 시도하지도 않는다.
   *
   * 파일 탓이 아니다 — `ffprobe`로 세 편이 같은 규격(vp9 660×1050 30fps 10.033s)이고,
   * 같은 편도 캐시가 더워진 뒤엔 15ms 만에 돈다. 걸리는 편은 **«아직 캐시에 없는 편»**이라
   * 매번 다르다(측정 중 «오솔길»·«큰 나무»도 같은 상태에 빠졌다). 편집장에게 «민들레»로 보인
   * 이유는 그것이 **첫 화면에서 미리받는 편(index 0)이 아니라 처음 탭하는 편**이기 때문이다.
   *
   * 🔴 **종전 코드는 이 거절을 «자동재생 차단»으로 읽고 영구 포기했다** — 모든 거절을 한 덩어리로
   *    `catch`해 `setStarted(true)`만 했다. 그래서 화면에 남는 것이 «정지한 포스터»였고,
   *    그게 편집장이 본 «멈춰 있는» 그림이다. 이제 **거절의 이름을 본다**:
   *      · `NotAllowedError` = 진짜 자동재생 차단(iOS 저전력 등). 다시 물어도 안 열린다 → 포스터.
   *      · 그 밖 = 디코더가 넘어진 것 → `load()`로 요소를 초기화하고 **한 번만** 다시 `play()`.
   *        실측 회복 시간 **15ms**.
   *
   * ⚠️ 거절이 **아예 안 오고 조용히 멎는** 경로도 봤다(`rs 1` · `ns IDLE` · `paused false`인데
   *    `playing`도 `error`도 안 온다 — 그땐 빛이 무한히 돌며 «곧 움직인다»고 거짓말한다).
   *    그래서 타이머 감시자가 **두 번째 그물**로 남아 있다. 그 경로의 회복 시간은
   *    **실측된 적이 없다**(위 17ms는 `AbortError` 경로의 값이다) — 그래서 감시자는
   *    «언제 포기하나»를 스스로 판정하지 않고, 재시도의 실제 결과를 기다린다(아래 시도 세대).
   * ⚠️ **느린 회선을 죽이지 않도록** 감시자의 판정 조건이 좁다. `networkState === NETWORK_LOADING`이면
   *    «아직 받는 중»이라 **건드리지 않는다** — 여기서 `load()`를 부르면 받던 것을 끊고 처음부터
   *    다시 받는다(이 파일이 이미 한 번 밟은 사고다. 위 `preload` 주석의 «7.3s → 11.4s»).
   *    다시 무는 것은 **받기를 멈췄는데도 재생할 수 없는** 상태뿐이고, 재시도는 두 경로 합쳐 **한 번**이다.
   */
  useEffect(() => {
    if (!inView || reduced) return;
    const v = videos.current[index];
    if (!v) return;

    let alive = true;
    /** 자동재생 차단은 다시 물어도 소용없다 — 감시자를 재우고 포스터로 둔다. */
    let blocked = false;
    let retried = false;
    /**
     * 🔴 **시도 세대** — 이게 없으면 재시도가 자기 자신을 «실패»로 판정한다(reviewer FAIL 2026-08-30).
     * `retry()`의 `v.load()`는 **아직 안 끝난 이전 `play()` 약속을 `AbortError`로 거절시킨다.**
     * 그 뒤늦은 거절이 옛 `catch`로 들어오면 그때 `retried`는 이미 참이라, **새로 건 재시도의
     * 결과를 보지도 않고** 곧바로 포기(`blocked` · 빛 소등)로 넘어갔다. 즉 빛이 근거 없이 꺼지고
     * 포기 판정이 증거 없이 내려진다 — 이 파일이 지키려는 «빛 = 곧 움직인다는 약속»을 깨는 자리다.
     * 그래서 **최신 시도의 콜백만 상태를 바꾼다.** 지난 시도의 뒤늦은 정착은 버린다.
     */
    let attempt = 0;

    const retry = () => {
      retried = true;
      /** jsdom엔 `load()`가 없다(테스트 환경) — 없으면 조용히 지나간다. */
      try { v.load(); } catch { /* noop */ }
      kick();
    };

    function kick() {
      const mine = ++attempt;
      void v.play().catch((err: unknown) => {
        if (!alive || mine !== attempt) return;
        const name = err instanceof DOMException ? err.name : '';
        /**
         * 자동재생 차단(저전력 모드 등) — 포스터가 남으므로 화면이 죽지는 않는다.
         * 🔴 **빛은 반드시 끈다.** 빛은 «곧 움직인다»는 약속인데 여기서는 움직임이 **영영 안 온다** —
         *    `onPlaying`이 안 오므로 끄지 않으면 무한히 반짝이며 거짓말을 한다(검수 지적 2026-08-29).
         *    우리 `PLAYTEST-QUEUE` 세션 C가 "저전력 모드면 iOS가 자동재생을 막는다"를 이미 적어 둔,
         *    **실제로 일어나는 경로**다. 그때 옳은 화면은 «정지한 포스터»이고 그게 정상이다.
         */
        if (name === 'NotAllowedError' || retried) {
          blocked = true;
          setStarted(true);
          return;
        }
        /** 그 밖의 거절 = 디코더가 넘어졌다(실측 `AbortError` + `error.code 3`) — 한 번 다시 문다. */
        retry();
      });
    }
    kick();

    /**
     * 🔴 **한 번 멎어 보인 것으로 다시 물지 않는다**(reviewer 경고 2026-08-30).
     * 이 파일은 이미 «재로드가 느린 회선을 더 느리게 만든» 사고를 겪었다(위 `preload` 주석의
     * 7.3s → 11.4s). 정상 버퍼링 중에도 `networkState`가 순간 IDLE로 보이는 창이 있어서,
     * 그 한 틱을 «고장»으로 읽으면 받던 것을 끊고 처음부터 다시 받게 된다.
     * 그래서 **연속 두 틱**이 같은 진단을 내야 다시 문다 — 3초는 아무것도 안 받으면서
     * 재생도 못 하는 상태가 «일시적 흔들림»일 수 없는 길이다.
     * ⚠️ 단, `v.error`가 이미 서 있으면 **확정된 실패**라 기다릴 이유가 없다 — 즉시 문다.
     *    신고된 그 상태가 정확히 이것이었다(`error.code 3` = MEDIA_ERR_DECODE).
     */
    let stalledTicks = 0;
    const watchdog = window.setInterval(() => {
      if (!alive) return;
      if (blocked) { window.clearInterval(watchdog); return; }
      /** 첫 프레임이 왔고 돌고 있다 — 감시 끝. */
      if (v.readyState >= 3 && !v.paused) { window.clearInterval(watchdog); return; }
      /** 아직 받는 중이면 기다린다(느린 회선). 끊으면 더 느려진다. */
      if (v.networkState === 2) { stalledTicks = 0; return; }
      stalledTicks += 1;
      if (v.error == null && stalledTicks < 2) return;
      if (retried) {
        /** 두 번 물어도 안 열린다 — 안 올 움직임을 약속하지 않는다. */
        window.clearInterval(watchdog);
        setStarted(true);
        return;
      }
      retry();
    }, STALL_RETRY_MS);

    return () => {
      alive = false;
      window.clearInterval(watchdog);
      v.pause();
      v.currentTime = 0;
    };
  }, [inView, reduced, index]);

  /**
   * 고른 편이 **실제로 첫 프레임을 그렸나.** 그전까지는 포스터가 떠 있는데, 포스터는 게임의
   * 정지 화면이라 «곧 움직인다»가 아니라 «그냥 사진»으로 읽힌다 — 편집장 판정
   * «웹사이트 들어가면 바로 게임이 로딩이 안 되는데?»(2026-08-29)가 그 상태였다.
   *
   * 🔴 **고장이 아니라 기다림이다.** 실측(보통 4G, 같은 서버 A/B): 영상이 화면에 들어온 뒤
   *    첫 프레임까지 **빨리 훑으면 3.2초 · 천천히 내려가면 0.7~1.0초**. 크롬·사파리 둘 다
   *    정상 재생하고 파일도 라이브와 바이트 동일이다. 660×1050 한 편이 718KB라 이건 물리다 —
   *    더 줄이려면 화질을 되돌려야 하는데 그게 애초에 고친 것이다.
   * 그래서 «받는 중»을 **말이 아니라 빛으로** 알린다(아래 sheen). 스피너는 이 지면의 언어가 아니다.
   */
  const [started, setStarted] = useState(false);
  useEffect(() => { setStarted(false); }, [index]);

  /**
   * ## 🔴 «핑크 화면» — 두 번 고쳤고, 첫 번째는 **내가 만든 회귀**였다
   * 편집장 신고 ①(2026-08-30): «앞에 게임 진입화면인지 핑크 화면이 1~2초 보이고 게임 시연이 보인다».
   * 핑크는 지면 카드의 `bg-peach`다 — 포스터도 첫 프레임도 아직 안 칠해진 동안 그 바닥이 보인다.
   *
   * 🔴 그때 «세 장을 다 받는 게 문제»로 읽고 `poster`를 고른 편에만 달았다. **틀렸다.**
   *    라이브 실측(2026-08-30): 세 jpg는 어차피 **썸네일이 받는다**(`initiatorType: "img"`,
   *    셋 다 229ms에 시작). 임계 경로는 1바이트도 안 줄었고, 대신 **안 고른 편에 칠할 그림이
   *    사라져서** 그 편을 탭하면 포스터도 없이 맨 peach가 1초 보였다 — 편집장 신고 ②가 그것이다.
   *    즉 증상을 **더 눈에 띄게** 만든 변경이었다.
   * → 되돌렸다. 포스터는 **언제나 세 편 다**. 파일은 썸네일이 이미 받고 있으므로 **공짜**다.
   *    이제 콜드인 편을 눌러도 그 게임의 정지 화면이 즉시 뜨고, 그 위로 빛이 훑는다.
   * ⚠️ 「포스터를 줄여서 임계 경로를 줄인다」로 다시 가지 말 것 — 같은 파일을 썸네일이 받는 한
   *    아무것도 안 줄고 이 구멍만 다시 생긴다. 줄이려면 **썸네일과 포스터를 다른 파일로** 갈라야 한다.
   */
  const [warm, setWarm] = useState(false);
  /**
   * 🔴 걸쇠는 **첫 프레임**에 선다 — 그 순간부터 나머지 둘을 받는다.
   *
   * ## 중간에 두 번 더 늦췄다가 되돌렸다 (2026-08-30) — 근거는 실측이다
   * 「아직 받는 중인 첫 편과 나머지 둘이 대역폭을 다툰다」고 보고 `canplaythrough`로,
   * 다시 「`buffered`가 길이를 덮을 때」로 늦췄다. **그 걱정은 실측으로 반증됐다.**
   * 첫 편의 `waiting`을 **시각과 버퍼로 분해**해 보니 셋 다 `currentTime 0`이었다:
   *   · 재생 시작 직전(버퍼 0) — 빛이 덮는 구간이고 «끊김»이 아니다
   *   · 루프 경계 ×2(버퍼 9.5초·10초 = 이미 다 받은 상태) — 6ms 만에 재개, 사람 눈에 안 보인다
   * **재생 중 진짜 끊김은 0이었다.** 즉 다투는 일이 애초에 없었다.
   *
   * 반대로 늦춘 대가는 컸다: 편집장이 도착 직후(첫 편을 다 받기 전) 두 번째 편을 누르면
   * 그 편은 아직 `preload="none"`이라 **콜드 다운로드**가 시작된다 — 신고된 «1초» 그것이다.
   * 앞당긴 판 실측: 도착 1.5초 뒤 두 번째 편을 눌러도 **1ms**에 재생.
   * ⚠️ 늦추는 방향으로 다시 가려면 **`currentTime > 0`인 `waiting`을 먼저 실측할 것.**
   *    `waiting` 횟수만 세면 시작 전·루프 경계까지 «끊김»으로 잘못 읽는다(내가 두 번 그랬다).
   */
  useEffect(() => { if (started) setWarm(true); }, [started]);


  /** 썸네일 탭 = 그 편으로. **편을 바꾸는 유일한 길**이다(자동 전환 없음) */
  const pick = (i: number) => setIndex(i);

  return (
    <div ref={nearRef} className="flex flex-col items-center gap-5">
      {/* 화면 카드 — 폰 세로 비율. 바닥은 무대와 같은 peach라 로딩 중에도 흰 구멍이 안 생긴다
          (`GameStage`가 아이리스 바깥을 같은 색으로 까는 것과 같은 이유). */}
      {/* 지면 비율 = 그 영상의 비율. 세로는 9:14.3(390×620 촬영), 가로는 16:10(1440×900).
          ⚠️ 세로를 실기기 비율(9:19.5)로 두면 폭 220px에서 높이가 476px가 되어 폰 랜딩에서
             한 화면을 거의 다 먹는다. 620으로 찍어 350px로 줄였다(편집장 지적 2026-08-29). */}
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden rounded-[22px] bg-peach shadow-xl',
          variant === 'wide'
            ? 'w-full max-w-[760px] aspect-[16/10]'
            : 'w-[220px] aspect-[390/620]',
        )}
      >
        {GAME_DEMO_CLIPS.map((c, i) => (
          <video
            key={c.slot}
            ref={(el) => { videos.current[i] = el; }}
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
            poster={clipSrc(c.slot, variant, 'jpg')}
            /**
             * 🔴 **명령형으로 만지면 안 된다.** `preload`를 JSX에 `"none"`으로 박아 두고 이펙트에서
             * `v.preload = 'auto'`로 올렸더니, 다음 리렌더에서 React가 `none`으로 **되돌려 놓고
             * 받던 것을 끊었다** — 미리받기를 넣었는데 오히려 느려졌다(실측: 느린 4G에서 7.3s → 11.4s).
             * 그래서 상태로 **그린다**. 고른 편만, 그리고 근처에 왔을 때만 `auto`다:
             *   · **첫 편이 돌기 시작하면 나머지 둘도 받는다**(`warm` 걸쇠) — 아래 🔴
             *   · `reduced`면 재생을 안 하므로 받지도 않는다
             *
             * ## 🔴 «버벅거림 0»이 계약이다 (편집장 2026-08-30)
             * «웹사이트 들어가면 끊김없이 바로 게임이 시작되고, 다음 게임을 클릭해도 끊김·버벅거림
             * 없이 항상 일관되게». 종전 구조는 그걸 **구조적으로 못 지켰다** — 나머지 둘이 영영
             * `none`이라 탭하는 순간 콜드 다운로드가 시작되고, 그 사이가 곧 버벅거림이다.
             * 라이브 실측(2026-08-30, 캐시 빈 컨텍스트): «새벽 오솔길»을 처음 탭하면
             * `readyState 1` · `error.code 3`으로 **얼어붙었다**.
             *
             * → 첫 편이 **첫 프레임을 그린 뒤** 나머지 둘을 받는다. 사람이 썸네일을 누르기까지는
             *   최소 몇 초가 걸리므로, 그때는 이미 받아져 있다.
             * ⚠️ **첫 화면 무게는 안 늘어난다** — 걸쇠가 서기 전(=시연이 아직 안 돌 때)에는
             *    여전히 한 편뿐이다. 늘어나는 것은 «시연을 실제로 본 사람»의 그 다음 몇 초뿐이고,
             *    그 사람은 이미 이 지면에 머무르기로 한 사람이다.
             */
            preload={!reduced && (near || inView) && (i === index || warm) ? 'auto' : 'none'}
            muted
            loop
            playsInline
            disablePictureInPicture
            aria-label={c.alt}
            onPlaying={() => { if (i === index) setStarted(true); }}
            /* 파일이 깨졌거나 코덱이 없어도 빛을 끈다 — 위 catch와 같은 이유(안 올 움직임 약속 금지) */
            onError={() => { if (i === index) setStarted(true); }}
          >
            {/**
              * 🔴 **mp4(H.264) 한 벌만 준다** (2026-08-30). 종전엔 webm(VP9)을 먼저 주고 mp4를 폴백으로 뒀다.
              * 라이브에서 얼어붙던 것이 **전부 webm 쪽**이었다(`error.code 3` = MEDIA_ERR_DECODE,
              * 파일은 다 받아 놓고 디코더가 넘어진다). H.264는 하드웨어 디코드 지원이 가장 넓고
              * 사파리가 이미 쓰던 경로라 **검증된 길**이다.
              * 💡 게다가 우리 인코딩에선 **mp4가 더 가볍다**(같은 촬영본 기준) — 화질을 안 내주고 얻는다.
              * ⚠️ `*.webm` 파일은 **지우지 않고 남겨 둔다**. 되돌리기가 `<source>` 한 줄이어야지
              *    재촬영이 되면 안 된다(`*.tall.*`을 남긴 것과 같은 이유).
              */}
            <source src={clipSrc(c.slot, variant, 'mp4')} type="video/mp4" />
          </video>
        ))}

        {/* 받는 동안 — 포스터 위로 빛이 한 번씩 훑는다. «사진»과 «곧 움직일 것»을 가르는 신호다.
            reduced-motion이면 애초에 재생을 안 하므로(위) 이 표시도 뜨지 않는다. */}
        {!started && !reduced && (
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
            <span className="animate-sheen absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </span>
        )}
      </div>

      {/* 게임 고르기 — **텍스트 알약이 아니라 그 게임의 실제 장면**이다(편집장 판정 2026-08-29
          "게임 선택 배지가 안 이쁘다"). 포스터가 이미 있으므로 문자로 설명할 이유가 없다.

          🔴 상태를 **테두리로 말하지 않는다.** 이 리포의 마감 언어는 «두꺼운 색 테두리 + 옅은
             채움 조합 금지»(AppendixDemo 헤더 — 편집장 "촌스러움" 판정)이고, 상태는 **채움
             강도**가 진다. 그래서 고른 것은 또렷하고 나머지는 물러난다. 무지개/코랄 정체성은
             라벨 위 **작은 점 하나**에만 남긴다(같은 문서의 "작은 점·배지에만").
          ⚠️ `ring`·`outline`으로 되돌리지 말 것 — 그게 정확히 반려된 모양이다. */}
      <div className="flex items-start justify-center gap-2.5 sm:gap-3">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <button
            key={c.slot}
            type="button"
            aria-pressed={i === index}
            onClick={() => pick(i)}
            className={cn(
              'group flex w-[84px] sm:w-[104px] flex-col items-center gap-1.5 rounded-xl transition',
              'motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-4',
              'focus-visible:outline-primary',
              i === index ? 'opacity-100' : 'opacity-55 hover:opacity-85',
            )}
          >
            <img
              src={clipSrc(c.slot, variant, 'jpg')}
              alt=""
              aria-hidden
              loading="lazy"
              decoding="async"
              className={cn(
                'h-[52px] sm:h-[60px] w-full rounded-xl object-cover transition',
                'motion-reduce:transition-none',
                i === index ? 'shadow-md saturate-100' : 'shadow-sm saturate-[.65]',
              )}
            />
            <span className="flex items-center gap-1">
              {/* 무지개 정체성은 이 점 하나에만 — 고른 것에만 켜진다 */}
              <span
                aria-hidden
                className={cn(
                  'h-1.5 w-1.5 rounded-full transition motion-reduce:transition-none',
                  i === index ? 'bg-primary' : 'bg-transparent',
                )}
              />
              <span
                className={cn(
                  TILE_CAPTION,
                  i === index ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground',
                )}
              >
                {c.label}
              </span>
            </span>
          </button>
        ))}

        {/* 「+21」 — 시연 셋 오른쪽에서 **나머지가 있다는 사실**만 말한다(편집장 2026-09-20).
            수의 출처·되돌아온 경위는 `gamePlayDemoCopy.ts`의 `GAME_STAGE_TOTAL` 주석.

            🔴 **버튼이 아니다.** 옆 셋은 누르면 그 영상이 뜨지만 이 칸에는 열 것이 없다
               (나머지 21종은 랜딩에 자산이 없다). 눌리는 것처럼 생긴 죽은 칸을 두면 그게
               거짓말이라, 칸의 폭도 셋보다 좁게 잡아 «네 번째 게임»으로 안 읽히게 했다.
            🔴 상태를 **테두리로 말하지 않는다** — 위 주석의 마감 언어 그대로 채움만 쓴다.
               테두리를 두르면 이 칸만 «누를 수 있는 것»처럼 보이는 역효과까지 겹친다.
            🔴 라벨 활자는 옆 셋과 **같은 상수**를 쓴다(`TILE_CAPTION`). 같은 값을 한 번 더
               적으면 임의 활자 게이트 건수가 늘어난다 — 지금 기준선에 딱 붙어 있다. */}
        <div className="flex w-14 sm:w-16 flex-col items-center gap-1.5">
          <span
            aria-hidden
            /* 그림자는 장식이 아니라 **평면을 맞추는 값**이다 — 옆 썸네일이 `shadow-sm`이라
               그림자가 없으면 이 칸만 지면에 파인 구멍처럼 읽힌다(실측 후 추가).
               채움을 옅은 그라데이션으로 둔 것도 같은 이유 — 평평한 한 색은 «빈 칸»이 된다.

               🔴 잉크 `/85`는 취향이 아니라 **대비 하한**이다. 판정은 그라데이션의 **짙은 끝**
                  (채움 35%)에서 하고, 16px 굵은 글자는 large text가 아니라 4.5:1을 요구한다.
                  기계 실측(잉크 불투명도별 · 짙은 끝 / 옅은 끝):
                    · /75 = 4.83 / 5.22  ← 통과는 하지만 여유가 0.33뿐
                    · /85 = 6.31 / 6.97  ← 지금 값
                    · /100 = 9.39 / 10.72 (고른 칸 라벨과 같아져 «눌리는 것»으로 보인다)
                  같은 자리에서 **옅은 잉크 + 옅은 채움**이 4.27로 미달한 이력이 바로 아래
                  칩 주석에 있다(2026-08-29). 채움을 올리면 이 수를 **다시 잰다.** */
            className="flex h-[52px] sm:h-[60px] w-full items-center justify-center rounded-xl bg-gradient-to-b from-peach/35 to-peach/15 shadow-sm text-sm sm:text-base font-bold text-foreground/85"
          >
            +{GAME_DEMO_MORE_COUNT}
          </span>
          <span aria-hidden className={cn(TILE_CAPTION, 'font-semibold text-muted-foreground')}>
            {GAME_MORE_TILE_COPY.caption}
          </span>
          <span className="sr-only">{GAME_MORE_TILE_COPY.srLabel}</span>
        </div>
      </div>
    </div>
  );
};
