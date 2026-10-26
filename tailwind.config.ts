import type { Config } from "tailwindcss";
// [조각 극장] 궤도 기하는 src/lib/pieceTheoryGeometry 하나가 진실 — 반지름을 여기 다시 적지 않는다.
// (초판은 34/31을 config와 컴포넌트에 각각 적어 뒀다. 한쪽만 고치면 도착 순간 조각이 점프하고
//  물결↔반짝임 인과가 조용히 깨진다 — 화면은 계속 그럴듯해서 아무도 모른다.)
// 확장자 `.ts`를 붙이는 이유: 이 파일을 node:test 러너(pieceTheaterGeometry.test.ts)가 그대로
// import 해서 "config의 궤도 = 기하 단일소스"를 대조한다. Node ESM은 확장자 없는 경로를 못 푼다.
import { pieceTourFrames } from "./src/lib/pieceTheaterGeometry.ts";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      screens: {
        // 가로 폰(짧은 뷰포트) 전용 — 태블릿 가로(높이>520)·데스크탑 짧은 창(pointer: fine)은 제외
        short: { raw: "(orientation: landscape) and (max-height: 520px) and (pointer: coarse)" },
        /**
         * 책 펼침(두 장)을 켜는 폭 — 랜딩 부록 시연(`AppendixDemo`)이 쓴다.
         *
         * 888 = 지면 한 장이 설계 기준 420px가 되는 최소 화면폭이다. 시연 폭은
         * `min(840, 화면폭 − 48)`이고 그 절반이 지면 한 장이라, 840이 나오려면 화면이 888은
         * 돼야 한다. 종전에는 `sm`(640)에서 폈고 640~888 구간의 지면은 296~420px여서
         * 낱말 칩이 두 줄로 깨지고 예시 질문 끝이 잘렸다(700px 실촬영 2026-08-06).
         *
         * ⚠️ 이름 있는 화면으로 두는 이유: `min-[888px]` 임의 변형은 이 설정에서 규칙이
         *    아예 생성되지 않아 조용히 무시됐다(실측 — 시트에 888 미디어 규칙 0건).
         *    typecheck·test·build가 전부 통과하므로 육안으로만 잡힌다.
         */
        spread: "888px",
      },
      fontFamily: {
        // 한글 폴백은 반드시 굵기축이 있는 서체여야 한다.
        // Gowun Dodum은 400 한 벌뿐이라 font-semibold/bold/extrabold(157개 선언)가
        // 전부 브라우저 합성 볼드로 렌더됐다 — 라틴(Quicksand)만 진짜 굵기를 가져서
        // 같은 문장 안에서 한글만 힘이 빠져 보였다(2026-07-25 미감 감사).
        // Gothic A1 = 둥근 인상이라 Quicksand와 한 세트로 읽히고 400~800 실굵기 제공.
        sans: ['Quicksand', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Gowun Batang', 'ui-serif', 'Georgia', 'serif'],
        display: ['Quicksand', 'Jua', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // [2026-10-11 편집장 «폰트가 섞여 이상해»] 새 랜딩(별 퀘스트)과 같은 제목 글꼴 — 라틴·물음표까지 Jua로(`display`는 라틴이 Quicksand라 «?»만 다른 글꼴로 섞였다).
        jua: ['Jua', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // 책 **본문 산문 전용** [편집장 결정 2026-09-03 · D4 ③].
        // 한글은 Gowun Dodum 그대로(인상 판정 2026-07-26 확정값을 안 건드린다), 라틴만
        // Newsreader로 바꾼다 — 영어 본문이 가장 안 읽히는 쪽이라 이득이 거기 몰리고,
        // Newsreader는 진짜 700을 갖고 있어 대사 굵기가 라틴에서만이라도 합성이 아니게 된다.
        // ⚠️ 이 패밀리는 `BookProse` 하나만 쓴다. 표지·부록·UI는 여전히 `font-sans`다
        //    (DESIGN.md §2 «font-serif 앱 UI 사용 안 함»의 예외는 본문 산문 한 곳뿐).
        // ⚠️ `index.html`의 Newsreader 링크에 **600·700이 실려 있어야** 진짜 굵기가 온다.
        book: ['Newsreader', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // 책 **대사(“ ”) 전용** 글꼴 [편집장 2026-10-09 «quote랑 아닌 것 차이가 있어야» → 2026-10-10 «개구 손글씨가 잘 안 읽힌다»].
        // 주아(둥근 고딕, 한 굵기) + 대사색(`text-book-dialogue`). font-bold를 붙이지 않는다(가짜 굵기).
        dialogue: ['Jua', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        lilac: {
          DEFAULT: "hsl(var(--lilac))",
          foreground: "hsl(var(--lilac-foreground))",
        },
        mint: {
          DEFAULT: "hsl(var(--mint))",
          foreground: "hsl(var(--mint-foreground))",
        },
        peach: {
          DEFAULT: "hsl(var(--peach))",
          foreground: "hsl(var(--peach-foreground))",
        },
        sky: {
          DEFAULT: "hsl(var(--sky))",
          foreground: "hsl(var(--sky-foreground))",
        },
        "report-sky": {
          DEFAULT: "hsl(var(--report-sky))",
          ink: "hsl(var(--report-sky-ink))",
        },
        paper: "hsl(var(--paper))",
        "book-paper": "hsl(var(--book-paper))",
        ink: "hsl(var(--ink))",
        "book-dialogue": "hsl(var(--book-dialogue))",
        "book-caption": "hsl(var(--book-caption))",
        hardcover: {
          DEFAULT: "hsl(var(--hardcover))",
          hi: "hsl(var(--hardcover-hi))",
        },
        gold: "hsl(var(--gold))",
        /* 밀리 아바타 배경과 같은 크림 — 사유·실측은 index.css의 `--milli-cream` 주석 */
        "milli-cream": "hsl(var(--milli-cream))",
        "hero-from": "hsl(var(--hero-from))",
        "hero-to": "hsl(var(--hero-to))",
        "hero-ink": "hsl(var(--hero-ink))",
        "footer-ink": "hsl(var(--footer-ink))",
        "footer-ink-dim": "hsl(var(--footer-ink-dim))",
        "primary-ink": "hsl(var(--primary-ink))",
        /* 랜딩 「Step. N」 전용 — **큰 글자 전용**이다. 근거·실측값은 index.css의 그 주석 */
        "step-ink": "hsl(var(--step-ink))",
        stage: {
          top: "hsl(var(--stage-top))",
          bottom: "hsl(var(--stage-bottom))",
        },
      },
      /**
       * [S19 · 감사 F-2] radius 스케일 **단조 복원**.
       * 이전엔 lg/md/sm만 토큰이고 xl 이상은 Tailwind 기본값이라 **이름과 크기가 역전**했다:
       *   sm 12 · md 14 · lg 16 · xl **12** · 2xl 16 · 3xl 24   ← xl < lg, 2xl == lg
       * 결과로 (a) 버튼 sm이 default보다 둥글고 (b) 챗버블 꼬리가 본체보다 둥글고
       * (c) `rounded-2xl` 재정의가 시각 no-op였다 — 팀이 두 이름을 다른 값으로 믿게 만드는 함정.
       *
       * 기존 음수 패턴(−4/−2/0)을 그대로 위로 대칭 확장한다: +2/+4/+8.
       *   sm 12 · md 14 · lg 16 · xl 18 · 2xl 20 · 3xl 24  (단조 증가)
       * 3xl은 24px로 **기존과 동일** — 가장 넓게 쓰이는 큰 곡률은 시각 변화가 없다.
       * 실제 변화는 xl(12→18)·2xl(16→20) 두 단계뿐이고, 둘 다 "이름값대로" 커지는 방향이다.
       */
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "calc(var(--radius) + 2px)",
        "2xl": "calc(var(--radius) + 4px)",
        "3xl": "calc(var(--radius) + 8px)",
      },
      // src/index.css의 --shadow-* 토큰을 Tailwind 유틸리티에 매핑한다.
      // 이 블록이 없으면 shadow-sm/md/lg/xl이 전부 Tailwind 기본값(순수 검정)으로 나가고
      // 토큰은 정의만 된 채 아무도 안 쓰는 상태가 된다(2026-07-25 감사에서 발견).
      // 컴포넌트의 shadow-* 표기는 그대로 두고 "의미"만 토큰으로 교체하는 것이 이 매핑의 목적.
      boxShadow: {
        sm: "var(--shadow-soft)",
        DEFAULT: "var(--shadow-soft)",
        md: "var(--shadow-medium)",
        lg: "var(--shadow-large)",
        xl: "var(--shadow-xl)",
        "2xl": "var(--shadow-2xl)",
      },
      keyframes: {
        /**
         * 부록 슬롯 3 — **틀린 조각의 흔들림**. 이게 유일한 오답 피드백이다:
         * 부정음·문구·차감 없음(`game-design` 스킬 "스테이크≠벌"). 되돌아가는 모션이 이미 말한다.
         */
        "wiggle": {
          "0%, 100%": { transform: "translateX(0)" },
          "25%": { transform: "translateX(-5px)" },
          "75%": { transform: "translateX(5px)" },
        },
        "rotate-hint": {
          "0%, 15%": { transform: "rotate(0deg)" },
          "45%, 70%": { transform: "rotate(-90deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
        "bounce-gentle": {
          "0%, 100%": {
            transform: "translateY(0)",
          },
          "50%": {
            transform: "translateY(-8px)",
          },
        },
        "float": {
          "0%, 100%": {
            transform: "translateY(0px)",
          },
          "50%": {
            transform: "translateY(-12px)",
          },
        },
        "fade-in": {
          "0%": {
            opacity: "0",
            transform: "translateY(10px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
        // ⚠️ pop keyframe을 여기 추가하지 말 것 — src/index.css @layer utilities에 동명
        //    @keyframes pop + .animate-pop이 이미 있고, CSS는 나중 선언이 이겨서 여기 정의는
        //    그림자(dead code)가 된다(2026-07-30 PR#549 검수). 수정은 index.css 한 곳에서.
        "scale-in": {
          "0%": {
            opacity: "0",
            transform: "scale(0.95)",
          },
          "100%": {
            opacity: "1",
            transform: "scale(1)",
          },
        },
        bob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-4px)" },
        },
        // [S10] 아바타 숨쉬기 — bob급 진폭(48px 원에서 ~2px). 사고 시간(최장 체류)에
        // 초상이 "죽은 인형"으로 멎지 않게. reduced-motion 킬리스트(index.css §6)에 등재.
        breathe: {
          "0%, 100%": { transform: "scale(1) translateY(0)" },
          "50%": { transform: "scale(1.04) translateY(-1px)" },
        },
        shim: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        twinkle: {
          "0%, 100%": { transform: "scale(0.7)", opacity: "0.6" },
          "50%": { transform: "scale(1.15)", opacity: "1" },
        },
        flip: {
          "0%": { transform: "rotateY(0deg)" },
          "100%": { transform: "rotateY(-155deg)" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(calc(-50% - 0.5rem))" },
        },
        // [2026-07-31] 무박스 그리드 전용 등장 — pop(scale) 대체. DESIGN.md §6 참조.
        // y는 12px로 작게: 8~16px를 넘기면 페이드가 아니라 "슬라이드"로 읽힌다.
        "rise-in": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "none" },
        },
        // 좌측 룰이 위에서 아래로 그어진다. origin-top을 소비처에서 반드시 함께 줄 것.
        "draw-in": {
          from: { opacity: "0", transform: "scaleY(0)" },
          to: { opacity: "1", transform: "scaleY(1)" },
        },
        // [2026-08-01] 표지 바이라인 전용 — 이름이 왼쪽부터 "쓰여진다". draw-in(세로 룰)의 가로 형제.
        // clip-path로만 공개해 **글자 자체는 움직이지 않는다** — pop을 무박스 텍스트에 금지한 것과 같은
        // 이유다(§6). 아직 못 읽는 아이도 "지금 내 이름이 적히고 있다"를 형태로 본다.
        "write-in": {
          from: { clipPath: "inset(0 100% 0 0)" },
          to: { clipPath: "inset(0 0 0 0)" },
        },
        // [2026-08-01] 삽화 도착 — 사진이 현상되듯 자리를 잡는다.
        // pop(scale .85→1.04→1)을 쓰지 않는 이유: 그림이 튀어 산만하고, 페이지 프레임 안에서
        // 오버슈트가 잘려 보인다. 도착을 알리되 읽기를 방해하지 않는 최소 진폭(1.03→1)만 쓴다.
        "develop-in": {
          from: { opacity: "0", transform: "scale(1.03)" },
          to: { opacity: "1", transform: "none" },
        },
        // [조각 극장] 삽화 도착 순간 — 떠 있던 조각들이 가운데로 빨려 들어가며 사라진다.
        // to만 두는 이유: from은 각 조각의 인라인 슬롯 위치(left/top/rotate)가 제각각이라
        // 요소별 현재값에서 출발해야 한다 — CSS 애니메이션은 to만 있으면 그렇게 동작한다.
        "piece-gather": {
          to: { left: "42%", top: "38%", transform: "scale(0.1)", opacity: "0" },
        },
        // [조각 극장 · 피치 마법진] 고리·빛훑기의 회전. 카드는 이제 여기 타지 않는다(pieceTourFrames 주석).
        "piece-orbit": { to: { transform: "rotate(360deg)" } },
        "piece-orbit-ccw": { to: { transform: "rotate(-360deg)" } },
        // 조각 순회 — 회전 0, translate만(무대 크기 상자 기준). 생성 = pieceTourFrames.
        "piece-tour": pieceTourFrames(),
        // 심장 박동 — 그림이 태어날 자리. 후광 레이어의 scale/opacity만 건드린다.
        // box-shadow 애니메이션(옛 구현)은 매 프레임 페인트를 다시 만든다 — 삽화 5장을
        // 굽는 동안 도는 화면이라 합성기에서 끝나는 transform/opacity로 바꿨다.
        "piece-core-pulse": {
          "0%, 100%": { transform: "translate(-50%, -50%) scale(1)", opacity: "0.55" },
          "50%": { transform: "translate(-50%, -50%) scale(1.45)", opacity: "0.9" },
        },
        // 심장이 내보내는 물결 — 마법진을 훑고 사라진다. 3장이 시차를 두고 겹친다.
        "piece-ripple": {
          "0%": { transform: "translate(-50%, -50%) scale(0.15)", opacity: "0" },
          "18%": { opacity: "0.5" },
          "100%": { transform: "translate(-50%, -50%) scale(2.5)", opacity: "0" },
        },
        // 안개 오라 — 크게 숨쉬며 도는 색면. 회전+scale이라 blur 필터 없이 부드럽다.
        "piece-aura": {
          "0%, 100%": { transform: "rotate(0deg) scale(1)" },
          "50%": { transform: "rotate(180deg) scale(1.18)" },
        },
        // 심장의 별빛 광채 — 천천히 돌며 크기가 숨쉰다. 박동(2.6s)과 다른 주기여야
        // 두 겹이 한 덩어리로 굳지 않고 빛이 일렁이는 것처럼 보인다.
        "piece-glint": {
          "0%, 100%": { transform: "rotate(0deg) scale(0.82)", opacity: "0.4" },
          "50%": { transform: "rotate(180deg) scale(1.12)", opacity: "0.8" },
        },
        // 조각이 빛을 머금는 순간 — 물결이 지나갈 때 살짝 부푼다.
        // ⚠️ filter: brightness를 쓰지 않는다(검수 지적). 이 화면은 삽화 여러 장을 굽는 동안
        //    도는데, filter는 transform/opacity와 달리 매 프레임 레이어를 다시 래스터화해
        //    구형 iOS Safari에서 GPU 메모리를 압박한 전례가 있다. 밝기 대신 조각 위에 겹친
        //    빛 장막(piece-flare-veil, opacity만)이 같은 "머금는다"를 합성기 안에서 만든다.
        "piece-flare": {
          "0%, 62%, 100%": { transform: "scale(1)" },
          "76%": { transform: "scale(1.09)" },
        },
        // 빛 장막 — 조각 위에 겹친 흰 오버레이의 투명도만 움직인다(페인트 없음).
        "piece-flare-veil": {
          "0%, 62%, 100%": { opacity: "0" },
          "76%": { opacity: "0.28" },
        },
        // 별가루 한 알 — 부유(translateY)와 반짝임(opacity·scale)을 **한 애니메이션**에 담는다.
        // 옛 구현은 animate-float 상자 안에 animate-twinkle 알갱이를 넣어 별 하나가 노드 2개·
        // 애니메이션 2개를 썼다(16알 = 32개). 한 겹 주기 안에서 opacity가 두 번 오르내리게 해
        // 같은 "제각각 반짝인다"를 절반 비용으로 만든다. 알마다 duration·delay가 달라 격자로 안 보인다.
        "piece-mote": {
          "0%, 100%": { transform: "translateY(0) scale(0.8)", opacity: "0.25" },
          "25%": { opacity: "1" },
          "50%": { transform: "translateY(-9px) scale(1.1)", opacity: "0.4" },
          "75%": { opacity: "0.95" },
        },
        // 대기 문구를 훑는 빛 — background-position만 움직인다(글자는 제자리).
        // 쉬는 구간(60%~100%)을 길게 둬서 "계속 번쩍이는 배너"가 아니라 가끔 빛나는 글자가 된다.
        "piece-caption": {
          "0%": { backgroundPosition: "160% 0" },
          "60%, 100%": { backgroundPosition: "-60% 0" },
        },
        // 도착 금빛 스윕 1회 — 결제 게이트 티저 공개와 같은 마무리 반짝.
        "piece-finsweep": { to: { left: "120%" } },
      },
      animation: {
        "wiggle": "wiggle .3s ease-in-out",
        "rotate-hint": "rotate-hint 2.4s ease-in-out infinite",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "bounce-gentle": "bounce-gentle 2s ease-in-out infinite",
        "float": "float 3s ease-in-out infinite",
        "fade-in": "fade-in 0.4s ease-out",
        "scale-in": "scale-in 0.3s ease-out",
        bob: "bob 3.2s ease-in-out infinite",
        // 4.2s = 성인 안정호흡(분당 ~14회)보다 느린 "잠든 숨" 페이스 — 눈에 띄지 않게 살아있음
        breathe: "breathe 4.2s ease-in-out infinite",
        shim: "shim 2.3s linear infinite",
        twinkle: "twinkle 1.8s ease-in-out infinite",
        flip: "flip 0.6s ease-in-out forwards",
        marquee: "marquee var(--marquee-duration,40s) linear infinite",
        // both = 지연 대기 중에도 from 상태(투명)를 유지 → stagger 중 깜빡임 방지
        "rise-in": "rise-in 0.34s cubic-bezier(0.2,0.7,0.3,1) both",
        "draw-in": "draw-in 0.42s cubic-bezier(0.2,0.7,0.3,1) both",
        // 0.8s = 이름 2~4자가 "그어지는" 속도. 0.4s면 페이드로 읽히고, 1.2s를 넘기면 기다림이 된다.
        // linear인 이유: 손으로 쓰는 속도는 일정하다 — ease-out을 쓰면 끝에서 미끄러진다.
        "write-in": "write-in 0.8s linear both",
        "develop-in": "develop-in 0.5s cubic-bezier(0.2,0.7,0.3,1) both",
        // 0.6s = justArrived 창(700ms) 안에 끝나는 최대 길이 — 창이 닫히면 오버레이가
        // 언마운트되므로 그보다 길면 수렴이 중간에 끊겨 보인다.
        "piece-gather": "piece-gather 0.6s cubic-bezier(0.6,-0.1,0.3,1) both",
        // 26s = "천천히 도는 의식" — 빠르면 로딩 스피너로 읽힌다. 고리(7s)는 시선을 끄는 쪽.
        // piece-tour는 카드마다 음수 delay로 위상을 나눈다(인라인 style) — 주기는 하나여야
        // 조각들이 같은 원 위에서 등간격을 지킨다.
        "piece-tour": "piece-tour 26s linear infinite",
        "piece-ring": "piece-orbit 7s linear infinite",
        "piece-ring-slow": "piece-orbit-ccw 17s linear infinite",
        // 빛훑기 — 무대 전체를 도는 넓은 쐐기. 고리보다 느려야 "훑는다"로 읽힌다.
        "piece-sweep": "piece-orbit 9s linear infinite",
        "piece-aura": "piece-aura 14s ease-in-out infinite",
        "piece-glint": "piece-glint 8.5s ease-in-out infinite",
        "piece-caption": "piece-caption 5.2s ease-in-out infinite",
        "piece-core": "piece-core-pulse 2.6s ease-in-out infinite",
        // 물결 주기 2.6s = 심장 박동과 같다. 3장 시차(0 / .87 / 1.73s)는 인라인 delay.
        "piece-ripple": "piece-ripple 2.6s ease-out infinite",
        // 조각 반짝임도 같은 2.6s — 물결이 고리에 닿는 76% 지점에서 부푼다.
        "piece-flare": "piece-flare 2.6s ease-in-out infinite",
        "piece-flare-veil": "piece-flare-veil 2.6s ease-in-out infinite",
        // 기본 주기. 알마다 인라인 animationDuration으로 흔든다(3.4~5.2s).
        "piece-mote": "piece-mote 4s ease-in-out infinite",
        // 0.18s 지연 + 0.45s = 0.63s 종료 — 수렴(0.6s)과 함께 justArrived 창(700ms) 안.
        "piece-finsweep": "piece-finsweep 0.45s ease-in-out 0.18s both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
