# 랜딩(HomePage) 개편 — 설계 스펙

> **구현 상태 (2026-07-05):** **✅ 완료.** 4스프레드 = `SampleSpreadStagger`(plan의 Gallery 대체). landing-refinements(R1·R2)도 main 반영.

**작성일:** 2026-07-01
**브랜치:** `feat/landing` (파운데이션 `feat/ui-foundation-clean` 위)
**타겟:** 목업 `Little Tale - Landing (2b Storybook Spreads)` + [`docs/DESIGN.md`](../../DESIGN.md) + 일관성 감사 [`docs/UI-CONSISTENCY-AUDIT.md`](../../UI-CONSISTENCY-AUDIT.md)

---

## 1. 목표
[HomePage.tsx](../../../src/pages/HomePage.tsx) 하나를 목업 방향(초록톤 스토리북 랜딩)으로 재배치·재스타일. **구조는 이미 존재 → 재빌드 아님**. 동시에 감사가 잡은 HomePage 🔴 위반(SVG 하드코딩·단색 CTA·폰트)을 해소.

## 2. 범위
**포함**: HomePage.tsx 레이아웃/스타일 + 신규 `SampleSpreadGallery` 컴포넌트.
**제외(→ 후속 spec)**:
- **BookCreationCard/StoryDetailsCard 내부**(raw 버튼 선택 UI·ACCENT 색) = **캐릭터플로우 spec**. 이 spec은 카드를 hero로 **재배치 + 컨테이너/핏만** 손댄다(내부 선택 UI 무변경).
- 다른 화면(대화·플립북·보이스 등).

## 3. 사용자 확정 변경 (4)
1. **Hero 우측 = 실제 캐릭터 생성 카드**(BookCreationCard 1단계 ↔ StoryDetailsCard 2단계 제자리 스왑). 기존 `heroIllustration`(`:141-166`) 제거.
2. **"포함된 내용" 체크리스트 패널 제거**(`:296-311`).
3. **별도 "먼저 주인공을 만들어요" 생성 섹션(`:262-315`) 제거** — 카드가 hero로 흡수. (기존 데스크탑 사이드 샘플 + 모바일 샘플 갤러리 `:318-332`도 4-스프레드 섹션으로 통합.)
4. **"완성되면 이런 동화가 돼요" = 샘플 4개, 1-row, 클릭→라이트박스**, **"왜 부모님들이 선택할까요"(`:335`) 바로 위**에 배치.

## 4. 최종 구조 (위→아래)
1. **Hero** — 데스크탑 2단(좌 카피 / 우 카드), 모바일 세로 스택(카피 → 카드).
   - 좌: 소셜배지 · h1(`font-display`, 그라데이션 강조 유지) · 카피 · 신뢰배지 4 · **CTA "무료로 시작하기"(`variant="hero"`)** + "어떻게 만드나요"(`variant="ghost"`).
   - 우/모바일하단: `step===1` → BookCreationCard, `step===2` → StoryDetailsCard (기존 핸들러·state 그대로).
   - CTA onClick = 카드로 스크롤/포커스(모바일 유틸; 데스크탑은 카드가 이미 보임).
2. **3걸음** "한 권이 되기까지, 세 걸음" — **초록 밴드**. SVG 아이콘 인라인 HSL(`:192-221`) → 토큰 색.
3. **완성되면 이런 동화가 돼요** — 신규 `SampleSpreadGallery`: 샘플 4개(storybookSample1-4), 데스크탑 4열/모바일 2×2, 클릭 시 Dialog 라이트박스로 확대.
4. **왜 부모님들이 선택할까요** — 가치 카드 4. SVG 아이콘(`:352-392`) → 토큰 색.
5. **부모님 후기** — 초록 밴드.
6. **FAQ**.
7. **CTA 밴드**(초록) + Footer.

## 5. 초록톤
기존 회색 교차 밴드(`bg-muted/25`)를 **mint/secondary 틴트 밴드**로 교체(예: `bg-secondary/15` 또는 `bg-mint/20`, 목업 대조로 강도 조정). 흰 섹션과 초록 밴드 교차. 하드코딩 hex 금지(토큰만).

## 6. 일관성 해소 (감사 🔴 HomePage, 이 spec에서)
- **SVG 아이콘 인라인 HSL 26곳**(`:192-221`, `:352-392`) → `fill="currentColor"`/`text-primary` 등 토큰. (아이콘 형태는 유지, 색만 토큰.)
- **주 CTA** `variant="default"`+인라인 그라데이션 → **`variant="hero"`**(파운데이션에서 이미 굵기+컬러그림자).
- **큰 제목**(h1/h2) → `font-display` 또는 `font-serif`(파운데이션 폰트).

## 7. 신규 컴포넌트
`src/components/SampleSpreadGallery.tsx` — props `{ images: string[]; className?: string }`. 4 이미지 반응형 그리드 + 각 이미지 클릭 시 shadcn `Dialog`(`@/components/ui/dialog`)로 확대 뷰. 순수 표현(상태 = 열린 이미지 idx). 라이트박스 = 프리미티브 재사용(신규 모달 X).

## 8. 안전 / 보존
- BookCreationCard·StoryDetailsCard의 **props·핸들러·step state(`step`/`character`/`theme`/`language`/`level`, `handleStep1Complete`/`handleStartStory`/`handleBackToStep1`) 무변경** — JSX 위치만 이동.
- 나머지 HomePage 핸들러(`scrollToCreation` 등) 이동에 맞춰 조정(스크롤 타깃이 hero 카드로).
- typecheck 그린. 화면이라 유닛테스트 대신 **dev 시각확인 + 모바일 뷰포트 스크린샷 + 목업 대조**가 게이트.
- **design-reviewer**(구현 전): 카드를 hero로 옮길 때 **funnel step 흐름/핸들러 훼손 위험** + 모바일 스택 레이아웃 + blast radius.

## 9. DESIGN.md 반영
DESIGN.md에 **§8.0 랜딩** 절 추가(이 구조·초록밴드·hero=카드·4스프레드를 codify). 앞으로 랜딩 기준.

## 10. 완료 정의
- [x] 목업 4가지 반영(hero 카드·체크리스트 제거·4스프레드·초록톤) ✅ — `SampleSpreadStagger`
- [x] HomePage 🔴 위반 대부분 해소 ✅ — 가치 inline SVG 4개 잔존
- [x] BookCreationCard SelectableTile ✅ (character-flow)
- [x] typecheck · funnel 동작 ✅
