# UI 일관성 감사 — 마스터 체크리스트

> **마지막 코드 검증: 2026-07-08** (`rg font-serif|font-display`, `PreviewStory.tsx`, `TestimonialsMarquee.tsx`, `SampleSpreadStagger.tsx`).
> **디자인 정본:** `docs/DESIGN.md` (as-is 스펙). 이 파일은 화면별 잔여 갭 인벤토리.

## 요약 (2026-07-08)

| 영역 | 상태 |
|------|------|
| 디자인 시스템(토큰·폰트·모션·프리미티브) | ✅ **완료** |
| 폰트 | ✅ **전역 font-sans 단일** |
| 랜딩 HomePage | ✅ **완료** — 가치제안 inline SVG 4개만 잔존 |
| 캐릭터 퍼널 BookCreation/StoryDetails | ✅ **완료** |
| StoryStudio | 🟡 **부분** — ChoiceButtons·ProgressStars 미배선 |
| PreviewStory | ✅ **핵심 완료** — sans 책·리본 CTA·보드; TTS 하이라이트 등 미완 |
| v2 shop | ✅ **숨김** (`ENABLE_PHYSICAL_GOODS=false`) |

### 폰트 (2026-07-08)

**전역 `font-sans` (Quicksand + Gowun Dodum).** `rg font-serif|font-display src/` → 0건.

> **모바일 PreviewStory:** 이미지·글 분리 플립 → **스프레드 1장(상단 그림+하단 글)** 개편 권장 — §PreviewStory 메모.

---

## 화면별

### ✅ HomePage.tsx

| 항목 | 코드 |
|------|------|
| hero `font-sans font-bold` | `:95` ✅ |
| 섹션 h2 `font-sans` | `:163` 등 ✅ |
| SampleSpreadStagger 1.2× | `288px` desktop / `94%` mobile ✅ |
| TestimonialsMarquee `{아이} 작가` / `{나이}세 · {관계}` | `TestimonialsMarquee.tsx` ✅ |
| 후기 관계 비율 placeholder | 엄마5·아빠2·할머니2·할아버지1 ✅ |
| 가치제안 inline SVG | `:235-276` 🟡 |

### ✅ BookCreationCard / StoryDetailsCard — 완료

### 🟡 StoryStudio.tsx — 부분

| 항목 | 상태 |
|------|------|
| ChatBubble | ✅ |
| ChoiceButtons | ❌ 커스텀 Button |
| ProgressStars | ❌ `Progress` 바 |
| stageBackgrounds orange/amber | ❌ |

### ✅ PreviewStory.tsx — 핵심 완료 (2026-07-08)

| 항목 | 상태 |
|------|------|
| 책 전역 `font-sans` | ✅ `PAGE_SHELL`, 표지, 뒷표지 |
| `.drop-cap` sans | ✅ `index.css:164-171` |
| 삽화 리본 + 슬롯 CTA | ✅ `computePreviewImageProgress` + hero 버튼 배지 자리 |
| 보조문 무료 2장 | ✅ 결제 전 항상 |
| ReadAloudPlayer + PersonaPicker | ✅ |
| 표지 wash 제거·책등 줄 제거 | ✅ |
| TTS 문장 하이라이트 | ❌ |
| 모바일 스프레드(그림+글 한 장) | ❌ **권장 다음 스프린트** |
| ProgressStars 쪽수 | ❌ |
| `bg-paper`/`text-ink` 본문 적용 | ❌ (토큰만 존재) |

### 🟡 MyLibrary · Login · 공용 — 이전과 동일

raw `<button>` 잔존, Login 카카오 `#FEE500` 등 — `docs/DESIGN.md` §12 범위 밖 경미 항목.

---

## 문서 stale 주의

- ~~PreviewStory font-serif~~ → **sans 확정**
- ~~DESIGN.md 3단계 폰트~~ → **전역 sans 단일 (2026-07-08)**

---

## 원칙

일관성은 빅뱅 리팩터가 아니라 **화면 개편에 흡수**. 공통(토큰·lint)만 별도.
