# 이미지 파이프라인 3:4 → 1:1 정사각 — Design

**Goal:** 동화 삽화·미리보기·플립북·PDF를 **1:1 정사각형**으로 통일한다. 캐릭터 **초상은 3:4 전신 유지**(일관성 앵커·전신 필수). 플립북은 **Option A**: 데스크탑 좌=그림/우=글 spread 유지, **각 페이지 셸을 정사각형**.

**결정 근거:**
- 제품: 정사각형 삽화가 채팅 미리보기·모바일 플립북에 더 자연스럽다는 방향.
- design-reviewer(2026-07-07): cross-cutting one-way door — APPROVE WITH CONDITIONS.
- 사용자 확정(2026-07-07):
  - Option A (spread + square page)
  - **초상 3:4 전신 유지** (페이지만 1:1; reference·Vision anchor는 세로 전신이 유리)
  - 옛 책장 3:4 이미지 **수용** (재생성 없음)
  - 배포 전후 Q3 커버 혼재 **수용**
  - PDF **이번 스프린 포함** (정사각 이미지 영역 + 하단 텍스트)

**Scope:** `generate-images` 산출물(미리보기·페이지·표지), 프론트 표시·플립북, PDF.  
**Out of scope:** `generate-character-images` 비율/프롬프트 변경, `GoodsShop.tsx` v2 굿즈, `priorPagesBlock` "1:1 원칙"(서사 계약 — aspect 아님).

**Supersedes:** CLAUDE.md·Pillar ③-core의 "모든 페이지 3:4" 서술 → 본 스프린 완료 후 1:1로 갱신.

---

## 아키텍처 (3층)

```
① API층     imageGenerationConfig: aspectRatio "3:4" → "1:1"
            generate-images (page, cover) — 배포 필수
            generate-character-images — 변경 없음 (3:4 전신 유지)

② 생성 참조  초상(3:4) ──reference──► 1:1 페이지/표지
            Vision → CHARACTER LOCK → 모든 page prompt (기존 흐름)

③ 표현층    PreviewOfferBubble, PreviewStory flipDims, IllustrationPlaceholder,
            SampleSpreadStagger, BookShop, generateStoryPdf
```

**일관성 원칙:** 출력 픽셀 비율 ≠ reference 비율이어도 캐릭터 일관성은 **reference + lock**으로 유지된다. 초상을 1:1로 바꿀 필요 없음.

---

## ① API층 — 페이지·표지 1:1

### 변경
| 파일 | 변경 |
|------|------|
| `supabase/functions/_shared/prompts/imageGenerationConfig.ts` | `aspectRatio: "1:1"` |
| `imageGenerationConfig.test.ts` | assert `"1:1"` |
| `generate-images/index.ts` | (이미 config 사용 — 변경 없거나 주석만) |

### 배포
```bash
supabase functions deploy generate-images
```
`generate-character-images` **배포 불필요** (초상 3:4 유지).

### Phase 0 게이트 (go/no-go)
- config만 1:1로 바꾼 뒤 `type: page`·`type: cover` 각 1장 생성.
- 반환 이미지가 **정사각형**인지 확인 (픽셀 또는 육안).
- 실패 시 전체 스프린 중단.

---

## ② 캐릭터 초상 — 3:4 전신 유지 (명시적 비변경)

### 유지 이유
- `GLOBAL_RULES`: FULL BODY head-to-toe, 1024×1792 세로 — **전신 필수** 요구와 정합.
- 1:1 전신은 캐릭터가 프레임 대비 작아져 Vision·reference 품질 리스크.
- UI `BookCreationCard` `aspect-square` 썸네일은 `object-cover`로 세로 초상 크롭 — 기존과 동일.

### 검증 (회귀 방지)
- 초상 코드 **무변경**이어도 Phase 1에서 **1:1 페이지 1권** 생성 시 캐릭터 일관성 육안 확인 (3:4 reference → 1:1 output).

---

## ③ 표현층 — Option A 플립북

### PreviewStory `flipDims` (핵심 수학)

**현재:** `pageH ≈ max(75vh, 440)`, `pageW ≈ (spread-gutter)/2` — **독립** → 세로 직사각형 페이지.

**목표:** `pageW === pageH` (정사각형 단면).

**제안 알고리즘 (데스크탑):**
```
maxSpread = min(95vw, 1200)
gutter = 8
pageH = min(max(round(75vh), 440), 480)   // 상한으로 과대 방지
pageW = min(round((maxSpread - gutter) / 2), pageH)
pageH = pageW   // 정사각형 강제 — 최종 side = min(pageW, pageH) 한 값
```

**모바일:** 단일 페이지 flip — `pageW = pageH = min(maxSpread, round(85vw), 480)` 등.

**spread 레이아웃:** 변경 없음 — `ImagePage`(좌) + `TextPage`(우).

**ImagePage:** `object-cover` 유지; 1:1 이미지 + 1:1 셸 → **크롭 0** (주석 갱신).

### PreviewOfferBubble
- `aspect-[3/4]` → `aspect-square`
- `max-w` 축소 (예: `20rem`) — 정사각형이 채팅에서 과대하지 않게

### 기타 UI
| 파일 | 변경 |
|------|------|
| `IllustrationPlaceholder.tsx` | `aspect-square` |
| `SampleSpreadStagger.tsx` | `aspect-square` |
| `BookShop.tsx` | 책 썸네일 `aspect-square` |
| `GoodsShop.tsx` | **제외** (v2) |

---

## ④ PDF — 정사각 이미지 + 하단 텍스트

### 현재
`generateStoryPdf.ts`: A4 세로, 이미지 `height: 62~64%` + `object-cover`.

### 목표
- 이미지 영역: **가로 100% × 높이 = 가로** (정사각형 박스)
- 그 아래: 본문 + 페이지 번호
- 표지 `coverHtml`도 동일 패턴 (정사각형 이미지 블록 + 제목)

### 검증
- 결제 완료 책 1권 PDF 다운로드 — 이미지 잘림·여백 육안.

---

## 혼재·레거시 정책 (수용)

| 케이스 | 정책 |
|--------|------|
| 책장 기존 3:4 저장 이미지 | 수용 — 정사각 셸에 `object-cover` 크롭. 재생성 없음. |
| 배포 전 Q3 미리보기 커버(3:4) + 배포 후 1:1 본문 | 수용 — 드문 엣지. 무효화 로직 없음. |
| `priorPagesBlock` "1:1 원칙" | **수정 금지** — outline 1beat=1page 서사 계약 |

---

## 검증 체크리스트 (DoD)

- [ ] `npm test` — `imageGenerationConfig.test.ts` 포함 pass
- [ ] `npm run typecheck` pass
- [ ] Phase 0: API 1:1 스모크 2장 (page + cover)
- [ ] E2E: Q3 미리보기 → 정사각 버블
- [ ] E2E: 20p 플립북 — 페이지 셸 정사각, 좌그림 크롭 없음
- [ ] 캐릭터 3스타일 × 1권 — 20p 외형 일관성 (초상 3:4 유지 전제)
- [ ] PDF 1권 — 정사각 이미지 + 텍스트
- [ ] `supabase functions deploy generate-images` 안내

---

## 리스크

| 리스크 | 완화 |
|--------|------|
| Gemini가 aspectRatio 무시 | Phase 0 스모크 |
| flipDims 데스크탑 spread 과대 | `side` 상한 480px |
| grep 시 priorPagesBlock 오탐 | aspect 변경 grep 범위 한정 |
| gpt-4o caching | 무관 (Gemini만 변경) |

---

## design-reviewer 조건 충족

- [x] 초상 1:1 BLOCK 해제 — **3:4 유지**로 대체
- [x] 혼재 정책 명시
- [x] priorPagesBlock 보호
- [x] PDF 스코프 포함

**Status:** Approved for implementation (user sign-off 2026-07-07).
