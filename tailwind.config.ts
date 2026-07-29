import type { Config } from "tailwindcss";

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
        paper: "hsl(var(--paper))",
        ink: "hsl(var(--ink))",
        hardcover: {
          DEFAULT: "hsl(var(--hardcover))",
          hi: "hsl(var(--hardcover-hi))",
        },
        gold: "hsl(var(--gold))",
        "hero-from": "hsl(var(--hero-from))",
        "hero-to": "hsl(var(--hero-to))",
        "hero-ink": "hsl(var(--hero-ink))",
        stage: {
          top: "hsl(var(--stage-top))",
          bottom: "hsl(var(--stage-bottom))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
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
        // DESIGN.md §6 — 등장 전용(순차 지연 stagger 30~90ms와 함께 사용)
        pop: {
          "0%": { opacity: "0", transform: "scale(0.85)" },
          "70%": { opacity: "1", transform: "scale(1.04)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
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
      },
      animation: {
        "rotate-hint": "rotate-hint 2.4s ease-in-out infinite",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "bounce-gentle": "bounce-gentle 2s ease-in-out infinite",
        "float": "float 3s ease-in-out infinite",
        "fade-in": "fade-in 0.4s ease-out",
        pop: "pop 0.32s ease-out both",
        "scale-in": "scale-in 0.3s ease-out",
        bob: "bob 3.2s ease-in-out infinite",
        shim: "shim 2.3s linear infinite",
        twinkle: "twinkle 1.8s ease-in-out infinite",
        flip: "flip 0.6s ease-in-out forwards",
        marquee: "marquee var(--marquee-duration,40s) linear infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
