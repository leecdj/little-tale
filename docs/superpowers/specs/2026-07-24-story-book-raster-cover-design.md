# 성장 책 래스터 표지 — 설계 (2026-07-24)

> 후속: [[growing-story-book]] 벡터 PR#442 머지 완료. 이 스펙은 벡터 표지(`StoryBook`의 `.sb-panel` SVG 대역)를 **래스터 일러스트로 교체** + Q10 탄생 책 정합.

## 목표 · 성공 기준

**목표**: `StoryBook` 표지의 "이야기 풍경 쌓기"(해→언덕→길→나무)를 **플랫 파스텔 그림책 질감의 래스터**로 만들어 따뜻함을 입힌다. 책 틀·책등·펼침·fly-to는 **무변경**(PR#442에서 검증됨).

**성공 기준 (검증 가능)**:
1. 표지 4장이 선택카드/씬 배경과 **화풍 정합**(육안).
2. 40~68px 실크기에서 **성장(1→4)이 읽힌다**.
3. `<img onError>` → 현재 SVG `CoverScene` 폴백으로 **안 깨짐**.
4. `StoryBook` 책 틀·책등↔펼침·fly-to 슬롯 **무회귀**(typecheck+test+브라우저).
5. Q10 탄생 책이 **자란 표지(state 4)와 일치**.

## ① 자산

- **4장** (universal, 6테마 공통), `public/assets/covers/book-cover-{1..4}.webp`, **정사각 1:1**.
  - 1 = 빈 초원 + **해**
  - 2 = +**언덕·길**
  - 3 = +**나무**
  - 4 = **완성 풍경**(꽃·무지개 아치 등 소량 — 따뜻한 마무리)
- **조각0(빈 표지)** = 그림 없음 → `bookCoverSrc(0)` 는 `null`, 종이색 패널만.
- 스타일 = 플랫 파스텔 그림책, 파스텔 락(coral·peach·cream·mint·sky·lilac), **글자 절대 금지**, 정사각. die-cut 스티커 테두리 없음(풍경이 패널을 채움).

### 프롬프트 (STYLE 기반 · 체인)
- 공통 STYLE(=`gen_choice_cards.ts:35-39` 변형): `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. Warm pastel palette. A tiny cozy storybook landscape filling a square frame. Cheerful, cozy, for ages 4-8. Absolutely no text, no letters, no words, no captions anywhere in the image.`
- **체인 참조 규율** — 증분 일관성:
  - state 1 참조 = `public/assets/scenes/adventure-1.webp`(flat 세계·팔레트 앵커) + `Add: a bright round smiling sun in the upper right over an empty pale-green meadow with a soft sky.`
  - state 2 참조 = `book-cover-1.new.webp` + `Keep the exact same scene, style, colors. Add ONLY: soft rolling green hills and a winding pale path.`
  - state 3 참조 = `book-cover-2.new.webp` + `Keep the exact same scene... Add ONLY: one round leafy tree on the left.`
  - state 4 참조 = `book-cover-3.new.webp` + `Keep the exact same scene... Add ONLY: a few small flowers and a soft rainbow arc; make it feel finished and lush.`
  - 각 요청에 `Use the attached reference image; keep the same scene/style/colors, add only the described element.` 접두.

## ② 생성 스크립트

`scripts/gen_book_cover.ts` — `scripts/gen_author_face.ts` 복제:
- `MODEL = "gemini-2.5-flash-image"`(고정, 프리뷰 금지), `GEMINI_API_KEY` from `.env`.
- 순차 체인(1→2→3→4, 직전 `.new.webp`를 다음 참조로). 각 단계 PNG→`cwebp -q 85`→`.new.webp`, 라이브 미덮음.
- 실행 `node scripts/gen_book_cover.ts [1 2 3 4]`(인자 없으면 전량, 인자=해당 상태만 재롤).

## ③ 배선

- `src/lib/bookCoverArt.ts`: `bookCoverSrc(completed: number): string | null` → `completed<1 ? null : \`/assets/covers/book-cover-${Math.min(4,completed)}.webp\``. (`choiceCardArt.ts` 미러.)
- `StoryBook.tsx`의 `.sb-panel`: `bookCoverSrc(completed)` 있으면 `<img onError→SVG CoverScene>`, 없으면 종이색. `CoverScene`는 **폴백 컴포넌트로 유지**(삭제 금지).
- 책 틀·책등 눈금·`data-story-fragment`·펼침·`FLY_DURATION_MS` **무변경**.

## ④ Q10 탄생 책 업그레이드

`SceneInterstitial.tsx:96-117`의 `book` 글리프 탄생 → **완성 표지(state 4) + CSS 책 틀**의 큰 버전으로 교체(96px+). 조각 5개 수렴 연출은 유지, 최종 `book` 글리프만 자란 책으로. → "내가 키운 그 책이 태어남" 일관성(성공기준 5).

## ⑤ 검수 워크플로

1. `.new.webp` 4장 생성.
2. **라벨 매핑 아티팩트**(이미지+상태 라벨 나란히, data-URI 임베드 — `card-review-artifact` 원칙)로 사용자 확인.
3. 픽/재롤(`node scripts/gen_book_cover.ts 3` 식 단일 재생성).
4. 승인분만 `.new`→라이브 수동 교체(라이브 안 덮는 스테이징 원칙).

## 리스크 · 범위 밖

- **40px 마진 이득**: 래스터가 SVG보다 안 나으면 폴백(현 SVG) 유지 — 잃을 것 0.
- **체인 드리프트**: 참조에도 모델이 장면을 다시 그릴 수 있음 → 육안 게이트+재롤로 잡음. 3회 재롤 상한(카드 규칙 준용) 후 사람 판단.
- **범위 밖**: 테마별 표지(universal 유지) · 책 틀 재설계 · in-app 동화책 표지 생성(`generate-images` cover — 별개 시스템, 혼동 금지).

## DoD

typecheck 클린 · npm test · docs-lint · 브라우저 390/1440 육안(성장 1→4 + 폴백 + Q10) · 콘솔 0 · 독립 리뷰 · 브랜치 격리(`feat/story-book-raster-cover`, base main).
