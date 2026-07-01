# 랜딩 리파인 (색·물결·애니) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline) 또는 subagent-driven-development. Steps use checkbox (`- [ ]`).

**Goal:** 랜딩을 목업에 마감 — R1(히어로 CTA 제거·초록밴드 코랄→mint·Footer 진녹·물결 divider) + R2(후기 marquee·히어로 제목 CSS 리빌·샘플 stagger+embla). 핵심 로직 무터치.

**Architecture:** HomePage.tsx + Footer.tsx 표현 리스킨 + 신규 컴포넌트 3(WaveDivider·TestimonialsMarquee·SampleSpreadStagger). 외부 컴포넌트는 로직만 이식, 우리 토큰/카드 스타일로 리스킨. **framer-motion 안 씀**(히어로 리빌=CSS). 화면이라 유닛테스트 대신 typecheck + 시각 체크포인트.

**Tech Stack:** React+TS, Tailwind+shadcn, embla-carousel-react(설치됨), lucide. reduced-motion 3곳 배선.

## Global Constraints
- 토큰만(하드코딩 hex/hsl 금지, 컬러그림자 §5 예외). 애니=이식+리스킨(각진/아바타/muted 버림).
- 핵심 로직(퍼널 step→navigate·결제·AI) 무터치. BookCreationCard/StoryDetailsCard 내부 무변경.
- R1-B 코랄→mint는 **초록밴드 섹션 내부만**(흰 배경 코랄 유지).
- `prefers-reduced-motion`: index.css 화이트리스트에 신규 애니 추가.
- typecheck(tsconfig.app.json)+`npm test` 그린. 브랜치 `feat/landing`, main 직접 머지/배포 금지. 커밋 끝 Co-Authored-By.

---

# R1 — 색·레이아웃

## Task 1: R1-A 히어로 CTA 버튼 제거
**Files:** Modify `src/pages/HomePage.tsx` (히어로 CTA div)

- [ ] **Step 1:** 히어로 좌측 CTA 블록(`{/* Primary CTA */}`의 `<div className="flex flex-col sm:flex-row gap-3 pt-1">` ~ 닫는 `</div>`, "무료로 시작하기"+"어떻게 만드나요" 두 Button 포함) 전체 삭제. (`scrollToCreation`은 하단 CTA 2곳에서 계속 쓰이므로 함수·import 유지. `ChevronRight`가 이 블록에서만 쓰였으면 lucide import에서 제거 — `grep -n "ChevronRight" src/pages/HomePage.tsx`로 확인.)
- [ ] **Step 2:** `npm run typecheck` → 에러 0(미사용 import 정리).
- [ ] **Step 3:** Commit `feat(landing): 히어로 중복 CTA 버튼 제거 (카드가 hero에 있음)`

## Task 2: R1-B 초록밴드 코랄 → mint
**Files:** Modify `src/pages/HomePage.tsx` (3걸음·후기 섹션 내부)

> ⚠️ 초록밴드(3걸음 `bg-secondary/15`, 후기 `bg-secondary/15`) **내부 요소만**. 흰 배경(가치·FAQ) 코랄은 유지. 3걸음과 가치 카드가 별개 map인지 확인(3걸음=`:172` map, 가치=`:277` map — 별개).

- [ ] **Step 1: 3걸음 섹션 코랄→mint.** 3걸음 카드(현재 `bg-primary` accent bar·스텝 배지, `text-primary` 메타, SVG `hsl(var(--primary))`)를 secondary/mint로:
  - accent bar `bg-primary` → `bg-secondary`
  - 스텝 배지 `bg-primary text-primary-foreground` → `bg-secondary text-secondary-foreground`
  - 아이콘 래퍼 `bg-primary/10` → `bg-secondary/15`, 메타 `text-primary`+`<Clock>` → `text-secondary-foreground`
  - SVG `fill="hsl(var(--primary))"` → `fill="hsl(var(--secondary))"`, `hsl(var(--foreground))` 유지(어두운 디테일)
  (3걸음 섹션 범위 내에서만 grep·치환.)
- [ ] **Step 2: 후기 섹션 별점 mint.** `<Star ... className="... text-primary fill-primary" />`(후기 섹션 `:369`) → `text-mint fill-mint`.
- [ ] **Step 3:** `npm run typecheck` → 0. `npm run dev`로 3걸음·후기가 초록 위 초록톤, 흰 섹션 코랄 유지 육안.
- [ ] **Step 4:** Commit `feat(landing): 초록밴드 내부 코랄→mint (3걸음·후기 별점)`

## Task 3: R1-C Footer 진녹 (사업자정보는 이미 있음)
**Files:** Modify `src/components/Footer.tsx`

> Footer는 HomePage 하단에만 렌더(reviewer 확인). BUSINESS_INFO는 이미 실제값. 배경만 진녹.

- [ ] **Step 1:** `<footer>` className 교체:
```tsx
    <footer className="bg-secondary-foreground text-secondary/80 px-5 py-10 text-xs">
```
그리고 내부 대비 조정: `Little Tale` 제목 `text-foreground` → `text-secondary`(밝게), `<dt>` `text-muted-foreground/80` → `text-secondary/60`, `<dd>` `text-foreground/90` → `text-secondary/90`, © 줄 `text-muted-foreground/70` → `text-secondary/50`.
- [ ] **Step 2:** `npm run typecheck` → 0. dev로 HomePage 하단 진녹+밝은텍스트 대비 육안.
- [ ] **Step 3:** Commit `feat(landing): Footer 진녹 배경 (다크 세이지)`

## Task 4: R1-D 물결 divider + 하단 CTA 진녹
**Files:** Create `src/components/WaveDivider.tsx`; Modify `src/pages/HomePage.tsx`

- [ ] **Step 1: WaveDivider 작성.**
`src/components/WaveDivider.tsx`:
```tsx
import { cn } from "@/lib/utils";

interface WaveDividerProps {
  /** 물결 채움 색 = 아래(또는 위) 섹션 배경 토큰 클래스의 fill. 예: "fill-secondary/15" */
  fillClass: string;
  /** true면 상하 반전(섹션 위쪽 경계용) */
  flip?: boolean;
  className?: string;
}

/** 섹션 사이 물결 구분자. 위 섹션 끝(또는 아래 섹션 시작)에 배치. 높이는 모바일 낮게. */
export const WaveDivider = ({ fillClass, flip, className }: WaveDividerProps) => (
  <div className={cn("w-full overflow-hidden leading-[0]", flip && "rotate-180", className)} aria-hidden>
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="w-full h-[32px] sm:h-[48px]">
      <path className={fillClass} d="M0,32 C240,64 480,0 720,24 C960,48 1200,8 1440,32 L1440,60 L0,60 Z" />
    </svg>
  </div>
);
```
- [ ] **Step 2: 초록밴드 진입/이탈에 물결 배치.** 3걸음 섹션(`bg-secondary/15`)의 시작 전·끝 후, 후기 섹션 시작 전·끝 후에 `<WaveDivider fillClass="fill-secondary/15" />`(끝) / `flip`(시작) 삽입. 섹션 사이 직선 경계가 물결로 보이게. (배치 후 색 이음새 dev 육안 — 강도/높이 조정.)
- [ ] **Step 3: 하단 CTA 밴드 진녹.** 최종 CTA `<section>`(현재 `bg-gradient-to-br from-primary/6 via-peach/6 to-lilac/6`)를 `bg-secondary-foreground text-secondary` 로. 내부 텍스트·버튼 대비 조정(제목 밝게, 버튼 `variant="hero"` 유지 or 밝은 버튼).
- [ ] **Step 4:** `npm run typecheck` → 0. dev 육안.
- [ ] **Step 5:** Commit `feat(landing): 물결 divider + 하단 CTA 진녹`

### ▶ 체크포인트 1 (R1 끝): dev + 모바일 뷰포트 + 목업 대조. 색·물결·Footer 확인 후 R2.

---

# R2 — 애니메이션

## Task 5: R2-E 후기 marquee (10개)
**Files:** Modify `tailwind.config.ts`(marquee keyframe); Create `src/components/TestimonialsMarquee.tsx`; Modify `src/pages/HomePage.tsx`(후기 섹션 교체)

- [ ] **Step 1: tailwind에 marquee keyframe/animation 추가.** `theme.extend.keyframes`에:
```ts
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(calc(-50% - 0.5rem))" },
        },
```
`animation`에: `marquee: "marquee var(--marquee-duration,40s) linear infinite",`
- [ ] **Step 2: TestimonialsMarquee 작성** (우리 카드 스타일·이니셜·별점 mint, 10개, ×2 복제 seamless, hover 정지, 좌우 페이드):
```tsx
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Review { text: string; name: string; detail: string; }

const Card = ({ r }: { r: Review }) => (
  <div className="w-[280px] shrink-0 bg-card rounded-2xl p-5 border border-border/60 shadow-sm">
    <div className="flex gap-0.5 mb-3">
      {[...Array(5)].map((_, j) => <Star key={j} className="w-3.5 h-3.5 text-mint fill-mint" />)}
    </div>
    <p className="text-sm text-foreground/80 mb-4 leading-relaxed break-keep">{r.text}</p>
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/15 to-peach/15 flex items-center justify-center text-sm">{r.name[0]}</div>
      <div>
        <p className="text-xs font-semibold text-foreground">{r.name}</p>
        <p className="text-[11px] text-muted-foreground">{r.detail}</p>
      </div>
    </div>
  </div>
);

export const TestimonialsMarquee = ({ reviews }: { reviews: Review[] }) => (
  <div className="relative w-full overflow-hidden">
    <div className="flex gap-4 w-max animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center">
      {[...reviews, ...reviews].map((r, i) => <Card key={i} r={r} />)}
    </div>
    <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[hsl(var(--secondary)/0.15)] to-transparent" />
    <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[hsl(var(--secondary)/0.15)] to-transparent" />
  </div>
);
```
(marquee가 `-50%` 이동 + ×2 복제라 seamless. 페이드는 초록밴드색과 맞춤.)
- [ ] **Step 3: HomePage 후기 섹션 교체.** 후기 `<section>` 내부 grid(`:360-384`)를 `<TestimonialsMarquee reviews={REVIEWS} />`로. `REVIEWS` 배열(10개, spec §5 문안)을 HomePage 상단 상수 또는 컴포넌트에 정의. 헤더("부모님 후기")·초록밴드 유지.
- [ ] **Step 4:** `npm run typecheck`→0. dev로 후기 흐름·hover정지·모바일 페이드 육안.
- [ ] **Step 5:** Commit `feat(landing): 후기 marquee 10개 (별점 mint)`

## Task 6: R2-F 히어로 제목 CSS 리빌
**Files:** Modify `src/pages/HomePage.tsx`(히어로 h1)

- [ ] **Step 1:** 히어로 h1(`:86`)에서 죽은 `animate-[gradient_3s...]` 제거. 제목을 조각 래퍼로 감싸 stagger:
```tsx
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.2] tracking-tight text-foreground">
                <span className="inline-block animate-fade-in" style={{ animationDelay: "0ms" }}>우리 아이가 직접 만드는</span>
                <span className="block mt-2 animate-fade-in bg-gradient-to-r from-primary via-peach to-primary bg-clip-text text-transparent" style={{ animationDelay: "140ms" }}>
                  세상에 하나뿐인 동화책
                </span>
              </h1>
```
(그라데이션 span은 통째 유지 = 안 깨짐. `animate-fade-in`은 opacity+translateY 기존 keyframe. 조각별 delay로 순차. `bg-[length:200%]` 제거 — 정적.)
- [ ] **Step 2:** `npm run typecheck`→0. dev로 로드 시 제목 순차 페이드+상승, 그라데이션 안 끊김 육안.
- [ ] **Step 3:** Commit `feat(landing): 히어로 제목 CSS 온-로드 리빌 (죽은 gradient 클래스 제거)`

## Task 7: R2-G 샘플 stagger(데스크탑) + embla(모바일)
**Files:** Create `src/components/SampleSpreadStagger.tsx`; Modify `src/pages/HomePage.tsx`(SampleSpreadGallery→Stagger)

- [ ] **Step 1: SampleSpreadStagger 작성.** 데스크탑=스택 회전, 모바일=embla 스와이프. 우리 북커버 스타일(rounded, aspect-[3/4]):
```tsx
import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { cn } from "@/lib/utils";

export const SampleSpreadStagger = ({ images }: { images: string[] }) => {
  const [order, setOrder] = useState(images.map((_, i) => i));
  const move = (dir: number) => setOrder((o) => {
    const n = [...o];
    if (dir > 0) n.push(n.shift()!); else n.unshift(n.pop()!);
    return n;
  });

  return (
    <>
      {/* 데스크탑: 스택 회전 */}
      <div className="relative hidden md:block h-[440px]" style={{ perspective: 1000 }}>
        {order.map((imgIdx, pos) => {
          const rel = pos - Math.floor(order.length / 2);
          const isCenter = rel === 0;
          return (
            <button
              key={imgIdx}
              type="button"
              onClick={() => rel !== 0 && move(rel)}
              className={cn(
                "absolute left-1/2 top-1/2 w-[240px] rounded-2xl overflow-hidden border border-border/60 shadow-lg transition-all duration-500 ease-in-out",
                isCenter ? "z-20" : "z-10 hover:brightness-100 brightness-95",
              )}
              style={{
                transform: `translate(-50%,-50%) translateX(${rel * 150}px) translateY(${isCenter ? -8 : rel % 2 ? 12 : -4}px) rotate(${isCenter ? 0 : rel * 3}deg) scale(${isCenter ? 1 : 0.9})`,
              }}
              aria-label={`샘플 ${imgIdx + 1}`}
            >
              <img src={images[imgIdx]} alt={`동화책 샘플 ${imgIdx + 1}`} className="w-full aspect-[3/4] object-cover" loading="lazy" />
            </button>
          );
        })}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex gap-2 z-30">
          <button onClick={() => move(-1)} className="w-11 h-11 rounded-full bg-card border border-border/60 shadow-sm flex items-center justify-center hover:bg-muted/40 touch-target" aria-label="이전"><ChevronLeft className="w-5 h-5" /></button>
          <button onClick={() => move(1)} className="w-11 h-11 rounded-full bg-card border border-border/60 shadow-sm flex items-center justify-center hover:bg-muted/40 touch-target" aria-label="다음"><ChevronRight className="w-5 h-5" /></button>
        </div>
      </div>

      {/* 모바일: embla 스와이프 (가운데 + peek) */}
      <MobileEmbla images={images} />
    </>
  );
};

const MobileEmbla = ({ images }: { images: string[] }) => {
  const [ref] = useEmblaCarousel({ align: "center", loop: true, dragFree: false });
  return (
    <div className="md:hidden overflow-hidden" ref={ref}>
      <div className="flex gap-3 px-[15%]">
        {images.map((src, i) => (
          <div key={i} className="shrink-0 basis-[70%] rounded-2xl overflow-hidden border border-border/60 shadow-md">
            <img src={src} alt={`동화책 샘플 ${i + 1}`} className="w-full aspect-[3/4] object-cover" loading="lazy" />
          </div>
        ))}
      </div>
    </div>
  );
};
```
- [ ] **Step 2: HomePage 교체.** import를 `SampleSpreadStagger`로 바꾸고 스프레드 섹션의 `<SampleSpreadGallery .../>` → `<SampleSpreadStagger images={[...4장]} />`. (기존 `SampleSpreadGallery.tsx`는 소비처 0 되면 삭제 or 잔존 — cleanup은 후속. 이 태스크선 교체만.)
- [ ] **Step 3:** `npm run typecheck`→0. dev **데스크탑**(스택 회전·prev/next)+**모바일 375px**(스와이프·peek·overflow 안 터짐) 육안. embla 첫 도입이라 여기서 집중 확인.
- [ ] **Step 4:** Commit `feat(landing): 샘플 stagger(데스크탑)+embla 스와이프(모바일)`

### ▶ 체크포인트 2 (R2 끝): dev + 모바일 + 목업. 애니 3종 매끄러움·안 터짐 확인.

---

## Task 8: reduced-motion 배선 + 최종 검증
**Files:** Modify `src/index.css`

- [ ] **Step 1: reduced-motion 화이트리스트에 marquee + 리빌.** index.css `@media (prefers-reduced-motion: reduce)` 블록에 `.animate-marquee,` 추가. (히어로 리빌 `animate-fade-in`은 등장 1회라 유지 or 추가 — 판단.)
- [ ] **Step 2:** `grep -n "prefers-reduced-motion" src/index.css` 로 marquee 포함 확인.
- [ ] **Step 3: 전체 검증.** `npm run typecheck`→0. `npm test`→그린. `git diff feat/ui-foundation-clean --stat -- src/pages src/components` = HomePage.tsx·Footer.tsx·신규 3개만.
- [ ] **Step 4:** Commit `chore(landing): reduced-motion에 marquee 추가`

### 최종: reviewer(전체 브랜치) + audit 재실행(랜딩 위반 0 증명) + finishing.

---

## Self-Review 메모
- **Spec 커버리지**: A=T1·B=T2·C=T3·D=T4·E=T5·F=T6·G=T7·reduced-motion=T8. 후기 10개=T5. 갭 없음.
- **placeholder**: 없음. 화면=typecheck+시각 게이트 명시.
- **타입 일관성**: `Review{text,name,detail}`, `SampleSpreadStagger{images}`, `WaveDivider{fillClass,flip}`. 기존 카드 API 무변경.
- **정정 반영**: Footer=HomePage만(사업자정보 기존)·리빌=CSS(framer-motion 없음)·그라데이션 안 쪼갬·reduced-motion 3곳(marquee whitelist+embla 무autoplay+리빌).
- **안전**: 핵심로직 무접촉. G(stagger)·물결·embla는 체크포인트 시각판정이 본체.
