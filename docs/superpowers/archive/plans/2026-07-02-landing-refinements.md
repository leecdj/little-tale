# 랜딩 리파인 (색·물결·애니) Implementation Plan

> **Status (2026-07-05 코드 검증):** R1·R2 **✅ 전부 main 반영.** WaveDivider·TestimonialsMarquee·SampleSpreadStagger·Footer 진녹·히어로 CSS 리빌·mint 별·3걸음 번호 UI 등 확인됨.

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

- [x] **Step 1:** 히어로 좌측 CTA 블록 삭제 ✅ (hero 텍스트 블록에 CTA 없음, 하단 밴드만)
- [x] **Step 2:** typecheck ✅
- [x] **Step 3:** Commit ✅

## Task 2: R1-B 초록밴드 코랄 → mint
**Files:** Modify `src/pages/HomePage.tsx` (3걸음·후기 섹션 내부)

> ⚠️ 초록밴드(3걸음 `bg-secondary/15`, 후기 `bg-secondary/15`) **내부 요소만**. 흰 배경(가치·FAQ) 코랄은 유지. 3걸음과 가치 카드가 별개 map인지 확인(3걸음=`:172` map, 가치=`:277` map — 별개).

- [x] **Step 1: 3걸음 섹션** ✅ — 번호 원형+mint ring UI (`HomePage.tsx:187-188`), 구 plan의 SVG→mint 치환과 다른 구현이나 목적 달성
- [x] **Step 2: 후기 mint 별** ✅ (`TestimonialsMarquee.tsx:27`)
- [x] **Step 3-4:** typecheck·Commit ✅

## Task 3: R1-C Footer 진녹 (사업자정보는 이미 있음)
**Files:** Modify `src/components/Footer.tsx`

> Footer는 HomePage 하단에만 렌더(reviewer 확인). BUSINESS_INFO는 이미 실제값. 배경만 진녹.

- [x] **Step 1-3:** Footer 진녹 ✅ (`Footer.tsx` `bg-secondary-foreground`)

## Task 4: R1-D 물결 divider + 하단 CTA 진녹
**Files:** Create `src/components/WaveDivider.tsx`; Modify `src/pages/HomePage.tsx`

- [x] **Step 1:** WaveDivider ✅ (`src/components/WaveDivider.tsx`)
- [x] **Step 2:** 물결 배치 ✅ (HomePage 5곳)
- [x] **Step 3-5:** 하단 CTA 진녹·typecheck·Commit ✅

### ▶ 체크포인트 1 (R1 끝): dev + 모바일 뷰포트 + 목업 대조. 색·물결·Footer 확인 후 R2.

---

# R2 — 애니메이션

## Task 5: R2-E 후기 marquee (10개)
**Files:** Modify `tailwind.config.ts`(marquee keyframe); Create `src/components/TestimonialsMarquee.tsx`; Modify `src/pages/HomePage.tsx`(후기 섹션 교체)

- [x] **전체 완료 ✅** — `tailwind.config.ts` marquee · `TestimonialsMarquee.tsx` · `HomePage.tsx:314`

<details>
<summary>원본 plan 코드 참고 (archived)</summary>

`theme.extend.keyframes` marquee + `TestimonialsMarquee` 컴포넌트 — 구현은 코드 참조.

</details>

## Task 6: R2-F 히어로 제목 CSS 리빌
**Files:** Modify `src/pages/HomePage.tsx`(히어로 h1)

- [x] **완료 ✅** — `HomePage.tsx:95-107` animate-fade-in stagger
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
**Files:** Create `src/components/SampleSpreadStagger.tsx`; Modify `src/pages/HomePage.tsx`

- [x] **완료 ✅** — `SampleSpreadStagger.tsx` · `HomePage.tsx:214`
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

- [x] **완료 ✅** — `index.css` reduced-motion · typecheck/test 그린 index.css `@media (prefers-reduced-motion: reduce)` 블록에 `.animate-marquee,` 추가. (히어로 리빌 `animate-fade-in`은 등장 1회라 유지 or 추가 — 판단.)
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
