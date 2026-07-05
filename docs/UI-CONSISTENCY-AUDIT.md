# UI 일관성 감사 — 마스터 체크리스트

> **마지막 코드 검증: 2026-07-05** (문서 추정 아님 — `grep`·파일 read).
> 파운데이션 이후 **전 화면이 프리미티브 + 토큰을 쓰는가**를 스캔한 인벤토리.
> 화면별 UI 개편 시 해당 항목을 소진한다.

## 요약 (2026-07-05)

| 영역 | 상태 |
|------|------|
| 디자인 시스템(토큰·폰트·모션·프리미티브) | ✅ **완료** |
| 랜딩 HomePage | ✅ **대부분 완료** — 가치제안 inline SVG 4개 잔존 |
| 캐릭터 퍼널 BookCreation/StoryDetails | ✅ **완료** (SelectableTile·ProgressStars) |
| StoryStudio | 🟡 **부분** — ChatBubble/ChoiceButtons/ProgressStars 미배선 |
| PreviewStory | 🟡 **부분** — 플립북 동작 O, §8.3 비주얼 목표 미달 |
| v2 shop 진입점 | ✅ **숨김** (`ENABLE_PHYSICAL_GOODS=false`) |

- **raw `<button>`** — 약 10곳 잔존 (ChoiceButtons 내부·MyLibrary 탭·PreviewStory retry·PersonaPicker·ReadAloudPlayer·TopNav·SampleSpreadStagger·SelectableTile 래퍼·Login ghost 링크)
- **색 토큰** — 대체로 준수. 잔여: Login `bg-[#FEE500]`, BookCreationCard ACCENT_COLORS `bg-red-500`류(컬러피커 실색=의도적), StoryStudio `orange/amber` stageBackgrounds
- **폰트** — `font-display`/`font-serif` 랜딩·PreviewStory 본문에 배선됨

## 원칙

일관성은 빅뱅 리팩터가 아니라 **화면 개편에 흡수**. 공통(토큰·lint)만 별도.

---

## 화면별 (심각도 · 코드 근거 · 조치)

### ✅ HomePage.tsx — **완료 (잔여 경미)**

| 항목 | 2026-07-05 코드 |
|------|------------------|
| hero `font-display` | `:95` ✅ |
| hero=BookCreationCard/StoryDetailsCard | `:141` ✅ |
| 초록 밴드 `bg-secondary/15` | `:160` 등 ✅ |
| WaveDivider | import + 5곳 ✅ |
| SampleSpreadStagger | `:214` (구 `SampleSpreadGallery` 대체) ✅ |
| TestimonialsMarquee + mint 별 | `TestimonialsMarquee.tsx:27` ✅ |
| 하단 CTA `variant="hero"` | `:355` ✅ |
| 3걸음 SVG 26곳 | **번호 원형 UI로 교체됨** — SVG 아님 ✅ |
| 가치제안 inline SVG | `:235-276` 4개 — **토큰 hsl 사용, lucide 미전환** 🟡 |

### ✅ BookCreationCard.tsx — **완료**

| 항목 | 코드 |
|------|------|
| 선택 UI → SelectableTile | `:156`, `:217`, `:255` ✅ |
| ProgressStars + Mascot | `:120-121` ✅ |
| ACCENT_COLORS `bg-red-500`류 | `:45-52` — **컬러피커 실색, 유지** (의도) |

### ✅ StoryDetailsCard.tsx — **완료**

- SelectableTile 테마/언어/레벨 `:85`, `:114`, `:136` ✅
- ProgressStars `current={3}` `:68` ✅

### 🟡 StoryStudio.tsx — **부분 완료**

| 항목 | 상태 | 근거 |
|------|------|------|
| ChatBubble (일반·companion reveal) | ✅ | `:1863`, `:1888` |
| preview-offer Mascot+"이야기 친구" | 🟡 | Mascot ✅, **ChatBubble 아님** `:1787-1854` |
| 힌트 peach 토큰 + display/value | ✅ | `:1940-1958` |
| ChoiceButtons 컴포넌트 | ❌ | 커스텀 Button 2개 |
| ProgressStars | ❌ | `Progress` 바 `:1736` |
| 제목 SelectableTile | ✅ | `:1567` |
| stageBackgrounds orange/amber | ❌ | `:1540` |
| 자유입력 Input | ❌ 제거됨 | `:2004` (companion 선택형 전용) |

### 🟡 PreviewStory.tsx — **부분 완료**

| 항목 | 상태 |
|------|------|
| react-pageflip + font-serif | ✅ |
| ReadAloudPlayer + PersonaPicker + PDF | ✅ |
| `bg-paper`/`text-ink` | ❌ (DesignPreview swatch만) |
| IllustrationPlaceholder | ❌ |
| ProgressStars 쪽수 | ❌ |
| TTS 문장 하이라이트 | ❌ |
| ImagePage retry raw `<button>` | ❌ `:81` |
| v2 굿즈 CTA | ✅ `ENABLE_PHYSICAL_GOODS` 게이트 `:1222` |

### 🟡 MyLibrary.tsx

- 탭 `:125`, `:140` raw `<button>` → Tabs/Button 🟡
- book-shop CTA | ✅ `ENABLE_PHYSICAL_GOODS` 게이트 `:280`

### 🟡 Login.tsx

- 카카오 `:70` `bg-[#FEE500]` 하드코딩 🟡
- ghost 링크 raw button 🟡

### ⛔ BookShop / GoodsShop — **v2 제외**

- 라우트 `ENABLE_PHYSICAL_GOODS=false`로 비노출 (`App.tsx:52-53`) ✅
- MVP에서 리스타일·수정 안 함

### 🟡 공용 컴포넌트

| 컴포넌트 | 상태 |
|----------|------|
| ChatBubble | ✅ Mascot·토큰·비대칭 라운딩 |
| ChoiceButtons | ✅ 스타일 / ❌ **생산 UI 미연결** (DesignPreview만) |
| ChoiceButtons `hoveredIndex` | ❌ dead state `:18` |
| PersonaPicker | 🟡 raw button |
| ReadAloudPlayer | 🟡 raw button (스타일은 토큰) |
| TopNav | 🟡 로고 raw button |
| Footer | ✅ 진녹 + 사업자정보 + 주소 (`Footer.tsx`) |
| IllustrationPlaceholder | 🟡 hatch만, 라디얼 키 없음 |
| ImageGenLoader | 🟡 halftone, shim 아님 |

### 🟢 이미 양호

ResetPassword · Cart · Checkout · OrderTracking · SelectableTile · ProgressStars · Mascot · WaveDivider · TestimonialsMarquee

---

## 공통 소과제 (미완)

- **토큰 추가**: `--kakao`(카카오 옐로) — Login `:70`
- **lint 룰**(후속): raw `<button>`·하드코딩 hex 감지
- **`/_design` 제거** — 폰트 락 후 (현재 DEV only, 프로덕션 안전)

---

## 문서 stale 주의 (2026-07-05)

아래는 **옛 감사/백로그 주장이 코드와 불일치** — 이 파일이 정본:

- ~~BookCreationCard raw button 6곳~~ → SelectableTile ✅
- ~~HomePage 3걸음 SVG 26곳~~ → 번호 원형 UI ✅
- ~~v2 shop CTA 노출~~ → ENABLE_PHYSICAL_GOODS=false ✅
- ~~Footer 사업자정보 없음~~ → BUSINESS_INFO + 주소 ✅
