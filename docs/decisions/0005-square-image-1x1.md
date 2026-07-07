---
adr: 0005
status: accepted
date: 2026-07-07
topic: images
supersedes:
superseded-by:
---

# ADR-0005: 스토리북 페이지·표지·미리보기 이미지를 1:1 정사각으로 생성

## Context

- 기존 페이지/표지/미리보기 삽화는 Gemini `imageConfig.aspectRatio: "3:4"` 세로 비율.
- 플립북 UI는 좌=그림·우=글 spread(Option A)인데, 세로형 삽화는 정사각 페이지 셸 안에서 상하 크롭이 발생.
- 캐릭터 초상(portrait)은 `generate-character-images`에서 3:4 전신 — Vision anchor·선택 UI와 결합되어 있어 변경 시 일관성·UX 리스크 큼.

## Decision

- **페이지·표지·미리보기(Q4 티저 포함)** 이미지: `buildImageGenerationConfig` → **`1:1`** (`imageGenerationConfig.ts`).
- **캐릭터 초상**: **3:4 유지** (`generate-character-images` 미변경).
- **플립북**: `computeSquareFlipDims`로 정사각 page shell; spread 레이아웃(좌그림/우글) 유지.
- **PDF**: 정사각 이미지 블록 + 아래 텍스트.
- **기존 책장 3:4 URL**: `object-cover`로 수용(재생성 없음).
- **GoodsShop**: MVP v2 범위 밖 — 3:4 유지.

## Consequences

**쉬워지는 것**
- 플립북·미리보기·PDF에서 삽화 크롭 감소, 정사각 프레임과 API 출력 일치.
- `priorPagesBlock`의 "1:1 원칙"(outline beat 매핑)과 용어 충돌 없음 — 서로 다른 계약.

**어려워지는 것**
- 배포 전후 생성 이미지 비율 혼재(수용).
- 초상 3:4 + 페이지 1:1 혼합 — 캐릭터 lock은 Vision anchor로 유지, 구도만 달라짐.

## Alternatives

- **전부 1:1(초상 포함)**: 선택 UI·Vision 파이프라인 변경 폭 큼 → 기각.
- **UI만 정사각, API 3:4 유지**: object-cover 크롭 지속 → 기각.
- **플립북 세로 페이지 유지**: spread 내 그림/글 비율 불균형 → 기각.
