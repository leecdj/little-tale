# 랜딩(HomePage) 개편 Implementation Plan

> **Status (2026-07-05 코드 검증):** **✅ 대부분 완료 (main).** hero=카드·초록밴드·font-display·4스프레드 섹션 반영. **차이:** plan의 `SampleSpreadGallery`(Dialog 라이트박스) 대신 **`SampleSpreadStagger`**(스택/embla)로 구현됨 — 후속 landing-refinements에서 교체.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** HomePage를 목업(초록톤 스토리북 랜딩)으로 재배치·재스타일 — hero 우측=실제 캐릭터 생성 카드, 4-스프레드 클릭 갤러리, 초록 밴드 + HomePage 일관성 위반 해소.

**Architecture:** HomePage.tsx의 기존 구조를 재배치. 캐릭터 생성 카드(BookCreationCard/StoryDetailsCard)를 생성섹션에서 hero로 이동(핸들러·step state 무변경, JSX 위치만). 신규 `SampleSpreadGallery`(4 이미지 + Dialog 라이트박스). 커스텀 SVG 아이콘 색을 `currentColor`+`text-primary`로 토큰화(형태 유지). 회색 밴드→초록 토큰.

**Tech Stack:** React + TS, Tailwind v3 + shadcn/ui(Dialog), lucide-react. 화면이라 유닛테스트 대신 typecheck + dev 시각확인(모바일 뷰포트) + 목업 대조가 게이트.

## Global Constraints
- Tailwind + shadcn + cva/cn만. 하드코딩 hex/hsl 리터럴 금지(토큰만; 컬러 그림자 DESIGN.md §5 예외).
- **BookCreationCard/StoryDetailsCard 내부 무변경**(props·핸들러·step state) — 이동만. 내부 개편은 캐릭터플로우 spec.
- 다른 화면(pages) 무변경.
- 폰트: 큰 제목 `font-display`/`font-serif`. CTA `variant="hero"`.
- typecheck는 `npm run typecheck`(tsconfig.app.json). `npm test` 그린 유지.
- 브랜치 `feat/landing`. main 직접 커밋/머지/배포 금지(사용자). 커밋 끝 Co-Authored-By.

---

## Task 1: SampleSpreadGallery 컴포넌트 (신규 + 라이트박스)

**Files:**
- Create: `src/components/SampleSpreadGallery.tsx`

**Interfaces:**
- Produces: `<SampleSpreadGallery images={string[]} className?={string} />` — 4 이미지 반응형 그리드(모바일 2열/데스크탑 4열), 이미지 클릭 시 shadcn Dialog 라이트박스로 확대.

- [ ] **Step 1: 컴포넌트 작성**

`src/components/SampleSpreadGallery.tsx`:

```tsx
import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface SampleSpreadGalleryProps {
  images: string[];
  className?: string;
}

export const SampleSpreadGallery = ({ images, className }: SampleSpreadGalleryProps) => {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <>
      <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4", className)}>
        {images.map((src, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpenIdx(i)}
            className="group rounded-2xl overflow-hidden border border-border/60 shadow-md transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] touch-target"
            aria-label={`동화책 샘플 ${i + 1} 크게 보기`}
          >
            <img
              src={src}
              alt={`동화책 샘플 ${i + 1}`}
              className="w-full aspect-[3/4] object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>

      <Dialog open={openIdx !== null} onOpenChange={(o) => !o && setOpenIdx(null)}>
        <DialogContent className="max-w-lg p-2 bg-card">
          {openIdx !== null && (
            <img
              src={images[openIdx]}
              alt={`동화책 샘플 ${openIdx + 1}`}
              className="w-full h-auto rounded-xl"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
```

- [ ] **Step 2: typecheck**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 3: Commit**

```bash
git add src/components/SampleSpreadGallery.tsx
git commit -m "feat(landing): SampleSpreadGallery — 4 스프레드 + Dialog 라이트박스

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 2: Hero에 캐릭터 생성 카드 이동 + 생성섹션 제거 (atomic 퍼널 재배치)

**Files:**
- Modify: `src/pages/HomePage.tsx` (hero `:140-166` 우측 이미지 → 카드 / 생성섹션 `:262-315` 제거 / CTA `:121-128` variant / import 정리)

**Interfaces:**
- Consumes: 기존 `step`/`character`/`setCharacter`/`theme`/`setTheme`/`language`/`setLanguage`/`level`/`setLevel`, `handleStep1Complete`/`handleStartStory`/`handleBackToStep1`, `BookCreationCard`/`StoryDetailsCard`.

> ⚠️ **atomic**: 카드는 step===1/2로 렌더되므로, hero에 넣으면서 **동시에** 기존 생성섹션을 제거해야 이중 렌더가 안 생긴다. 한 커밋.

- [ ] **Step 1: hero 우측 이미지 블록을 생성 카드로 교체**

`src/pages/HomePage.tsx`의 hero 우측(`{/* Hero Image */}` ~ 닫는 `</div>`, 현재 `:140-166`)을 아래로 교체:

```tsx
            {/* Hero: 실제 캐릭터 생성 카드 (퍼널을 hero로) */}
            <div ref={creationRef} id="create" className="scroll-mt-20">
              {step === 1 && (
                <BookCreationCard character={character} setCharacter={setCharacter} onNext={handleStep1Complete} />
              )}
              {step === 2 && character && (
                <StoryDetailsCard
                  character={character}
                  theme={theme} setTheme={setTheme}
                  language={language} setLanguage={setLanguage}
                  level={level} setLevel={setLevel}
                  onBack={handleBackToStep1}
                  onStartStory={handleStartStory}
                />
              )}
            </div>
```

그리고 **hero grid 비율을 카드 쪽으로 넓힌다** (design-reviewer: 50/50이면 카드 내부 `grid-cols-5`가 압축됨). `:77`의 `grid lg:grid-cols-2 gap-8 lg:gap-14 items-center`를 `grid lg:grid-cols-[1fr,1.1fr] gap-8 lg:gap-14 items-start`로 교체(카드 쪽 1.1fr, 상단 정렬). 카드 내부는 무변경 — 컨테이너 폭으로만 해결.
(모바일은 세로 스택으로 카피 위/카드 아래 자동. 카드가 모바일에서도 보이도록 `hidden sm:block`을 쓰지 않는다.)

- [ ] **Step 2: hero 좌측 CTA를 hero variant로**

`:121-128`의 "무료로 시작하기" Button을 교체:

```tsx
                <Button
                  size="lg"
                  variant="hero"
                  onClick={scrollToCreation}
                >
                  무료로 시작하기
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
```

(인라인 그라데이션 className 제거 — hero variant가 대체. `scrollToCreation`은 이제 hero 내 카드로 스크롤 = 모바일에서 카피→카드 이동 유틸.)

- [ ] **Step 3: hero 제목 폰트를 display로**

`:86` h1의 className에 `font-display` 추가(기존 `font-extrabold`는 유지 가능하나 display 우선). 예: `className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.2] tracking-tight text-foreground"`.

- [ ] **Step 4: 기존 생성섹션 전체 제거**

`:261-315`의 `{/* ========== CREATION CARD ... */}` `<section>` 블록 전체 삭제(카드·사이드 샘플·"포함된 내용" 체크리스트 포함 — 카드는 hero로 이동, 샘플은 Task 3 갤러리로, 체크리스트는 제거).

- [ ] **Step 5: 미사용 import 정리**

`heroIllustration` import(`:12`) 제거. `CheckCircle2`가 이 파일에서 더 이상 안 쓰이면 `:10` import에서 제거(grep로 확인: `grep -n "CheckCircle2" src/pages/HomePage.tsx`). storybookSample1-4 import는 Task 3에서 사용하므로 유지.

- [ ] **Step 6: typecheck + funnel 육안**

Run: `npm run typecheck`
Expected: 에러 0(미사용 import 0).

Run: `npm run dev` → `/` 에서 hero에 캐릭터 카드 렌더, 종류 선택→"다음으로"→step2(StoryDetailsCard)→"이야기 시작하기"가 `/story-studio/new`로 이동하는지 확인. 모바일 폭에서 카피↓카드 스택.
Expected: 퍼널 동작 유지, 카드가 hero에 표시.

- [ ] **Step 7: Commit**

```bash
git add src/pages/HomePage.tsx
git commit -m "feat(landing): 캐릭터 생성 카드를 hero로 이동 + CTA hero variant (생성섹션·체크리스트 제거)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 3: 4-스프레드 갤러리 배치 + 모바일 샘플갤러리 제거

**Files:**
- Modify: `src/pages/HomePage.tsx` (모바일 샘플 갤러리 `:318-332` 제거 / "왜 부모님들" `:335` 앞에 SampleSpreadGallery 섹션 삽입 / import)

**Interfaces:**
- Consumes: `SampleSpreadGallery`(Task 1), `storybookSample1-4`(이미 import).

- [ ] **Step 1: import 추가**

`:5-7` 근처 컴포넌트 import에 추가:

```tsx
import { SampleSpreadGallery } from '@/components/SampleSpreadGallery';
```

- [ ] **Step 2: 모바일 샘플 갤러리 섹션 제거**

`:317-332`의 `{/* ========== SAMPLE BOOKS — mobile gallery ========== */}` `<section className="lg:hidden ...">` 블록 전체 삭제(신규 갤러리가 모바일·데스크탑 통합 대체).

- [ ] **Step 3: "왜 부모님들" 섹션 앞에 스프레드 갤러리 삽입**

`{/* ========== PARENT VALUE ... */}`(현재 `:334`) 바로 앞에 삽입:

```tsx
      {/* ========== SAMPLE SPREADS — 완성되면 이런 동화 (클릭→라이트박스) ========== */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-[1100px] mx-auto">
          <div className="text-center mb-8 sm:mb-10">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-foreground mb-2">
              완성되면 이런 동화가 돼요
            </h2>
            <p className="text-sm text-muted-foreground">아이가 주인공인 한 권의 그림 동화책</p>
          </div>
          <SampleSpreadGallery images={[storybookSample1, storybookSample2, storybookSample3, storybookSample4]} />
        </div>
      </section>
```

- [ ] **Step 4: typecheck + 육안**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm run dev` → 스프레드 4개가 "왜 부모님들" 위에 1-row(데스크탑)/2×2(모바일), 클릭 시 라이트박스 확대.
Expected: 정상.

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomePage.tsx
git commit -m "feat(landing): 4-스프레드 클릭 갤러리를 부모가치 위에 배치 (모바일 갤러리 통합)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 4: 초록 밴드 + SVG 아이콘 토큰화 + 제목 폰트 (일관성)

**Files:**
- Modify: `src/pages/HomePage.tsx` (섹션 배경 `bg-muted/25`→초록 토큰 / SVG 아이콘 `hsl(...)`→currentColor / h2 폰트)

**Interfaces:** 없음(스타일만).

- [ ] **Step 1: 회색 밴드 → 초록 밴드**

`src/pages/HomePage.tsx`에서 섹션 배경 `bg-muted/25`를 초록 틴트로 교체(`grep -n "bg-muted/25" src/pages/HomePage.tsx`로 전부 찾아 교체):

```
bg-muted/25  →  bg-secondary/15
```

(secondary = 세이지 민트. 목업 대조로 강도 부족하면 `bg-mint/20`로 상향. 흰 섹션과 교차 유지.)

- [ ] **Step 2: 3-걸음 SVG 아이콘 색 토큰화 (⚠️ 2색 대비 보존)**

> design-reviewer: 이 아이콘들은 **2색**(밝은 fill + 어두운 stroke/디테일). 둘 다 currentColor로 뭉개면 눈·코·입·선이 사라짐. **밝은색↔어두운색을 서로 다른 토큰으로** 매핑해 대비 보존.

`:190-223` 3개 아이콘 SVG에서:
- `hsl(12, 80%, 62%)`(밝은 coral fill) → `hsl(var(--primary))`
- `hsl(12, 60%, 30%)`(어두운 디테일 stroke/fill) → `hsl(var(--foreground))`
(opacity 속성 유지. 결과: coral 채움 + 진한 아웃라인/눈코입 = 2톤 대비 유지, 하드코딩 0.)

- [ ] **Step 3: 가치 섹션 SVG 아이콘 색 토큰화 (동일 2색 매핑)**

`:351-393` 4개 아이콘 SVG도 동일: `hsl(12, 80%, 62%)`→`hsl(var(--primary))`, `hsl(12, 60%, 30%)`→`hsl(var(--foreground))` (opacity 유지).
`grep -n "hsl(12" src/pages/HomePage.tsx` 로 잔여 0 확인.

> 육안 fallback: 2톤 토큰으로도 아이콘이 어색하면 lucide 단일아이콘(text-primary, DESIGN.md §9)으로 교체 — 체크포인트에서 판단.

- [ ] **Step 4: 섹션 제목 폰트**

주요 h2 제목("3단계로 완성되는...", "왜 부모님들이...", "부모님 후기", "자주 묻는 질문")에 `font-serif`(또는 `font-display`) 추가. `text-xl sm:text-2xl font-bold` → `font-serif text-xl sm:text-2xl font-semibold` 패턴. (본문·설명은 sans 유지.)

- [ ] **Step 5: typecheck + hsl 잔여 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `grep -n "hsl(12" src/pages/HomePage.tsx`
Expected: 0건(SVG 하드코딩 전부 토큰화).

Run: `npm run dev` → 초록 밴드 교차, 아이콘이 primary 색, 제목 serif. 모바일 육안 + 목업 대조.

- [ ] **Step 6: Commit**

```bash
git add src/pages/HomePage.tsx
git commit -m "feat(landing): 초록 밴드 + SVG 아이콘 토큰화(currentColor) + 제목 serif (일관성 해소)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 5: DESIGN.md §8.0 랜딩 codify + 최종 검증

**Files:**
- Modify: `docs/DESIGN.md` (§8 앞에 §8.0 랜딩 추가)

- [ ] **Step 1: DESIGN.md에 §8.0 랜딩 절 추가**

`docs/DESIGN.md`의 `### 8.1 캐릭터 만들기` 바로 앞에 삽입:

```markdown
### 8.0 랜딩 (HomePage)
레퍼런스: `Little Tale - Landing (2b Storybook Spreads)`.
- **Hero**: 좌=카피+신뢰배지+CTA(`hero` variant "무료로 시작하기"), 우/모바일하단=**실제 캐릭터 생성 카드**(BookCreationCard 1↔2 StoryDetailsCard 제자리 스왑). 별도 생성섹션·"포함된 내용" 체크리스트 없음.
- **구조**: Hero → 3걸음(초록 밴드) → **완성되면 이런 동화(4 스프레드, 클릭→라이트박스)** → 왜 부모님들 → 후기(초록 밴드) → FAQ → CTA 밴드(초록) → Footer.
- **초록톤**: 섹션 교차 밴드 = `bg-secondary/15`(또는 mint) — 회색 대신.
- **아이콘**: 커스텀 일러스트 SVG는 2색을 토큰화(밝은 fill=`--primary`, 어두운 디테일=`--foreground`)로 대비 보존. 시스템 아이콘은 §9 lucide.
```

- [ ] **Step 2: 전체 검증**

Run: `npm run typecheck` → 에러 0.
Run: `npm test` → 기존 그린 유지(HomePage는 테스트 없음).
Run: `git diff feat/ui-foundation-clean --stat -- src/pages` → HomePage.tsx만(다른 화면 0-터치).
Run: `npm run dev` → 랜딩 전체를 모바일 뷰포트로 목업과 대조. 퍼널(캐릭터→시작) 동작.

- [ ] **Step 3: Commit**

```bash
git add docs/DESIGN.md
git commit -m "docs(design): §8.0 랜딩 codify (hero=카드·4스프레드·초록톤)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Self-Review 메모
- **Spec 커버리지**: §3 변경1=T2 · 변경2=T2(체크리스트 제거) · 변경3(생성섹션 제거)=T2 · 변경4=T1+T3 · 초록톤=T4 · 일관성(SVG·CTA·폰트)=T2/T4 · SampleSpreadGallery=T1 · DESIGN.md §8.0=T5. 갭 없음.
- **placeholder**: 없음. 화면 태스크는 typecheck+시각확인 게이트 명시.
- **타입 일관성**: `SampleSpreadGallery` props(images/className), 카드 핸들러 이름이 기존과 일치. BookCreationCard/StoryDetailsCard 시그니처 무변경.
- **안전**: T2가 카드 이동+생성섹션 제거를 atomic(이중 렌더 방지). funnel 핸들러·state 무변경. T5 Step2 `git diff --stat`로 0-터치 증명. 구현 전 **design-reviewer**(카드 hero 이동의 funnel 훼손·모바일 스택 blast radius).
