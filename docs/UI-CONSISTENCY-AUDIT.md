# UI 일관성 감사 — 마스터 체크리스트 (2026-07-01)

> 파운데이션(디자인 시스템) 이후, **전 화면이 프리미티브 + 토큰을 쓰는가**를 스캔한 인벤토리.
> 화면별 UI 개편 spec의 작업 지도. **각 화면 개편 시 해당 화면 항목을 소진**한다.
> ⚠️ Explore가 발췌 기반이라 일부 라인은 추정 — **구현 시 심볼 grep으로 정확 라인 재확인**.

## 요약
- 디자인 시스템 준수율 ≈ 65~70%.
- **raw `<button>` ≈ 14곳** (선택형 UI·탭·카드선택·텍스트링크).
- **색 토큰 준수 ≈ 95%** — 위반: HomePage SVG 26곳 HSL 하드코딩, Login 카카오 `bg-[#FEE500]`, BookCreationCard ACCENT_COLORS `bg-red-500`류 ~10.
- **폰트**: `font-display` 0곳(큰 제목 미적용), `font-serif` 부분(PreviewStory 본문 등 21곳).

## 원칙 — 일관성은 별도 리팩터가 아니라 "화면 개편에 흡수"
각 화면을 개편할 때 그 화면의 위반을 같이 없앤다(빅뱅 리팩터 금지). 공통(토큰 추가·lint)만 별도 소과제.

---

## 화면별 (심각도 · 파일:라인 · 조치)

### 🔴 HomePage.tsx (랜딩 spec에서)
- SVG 아이콘 인라인 HSL **26곳** (`:192-221` 3단계 아이콘, `:352-392` 가치제안 아이콘) → 토큰 색(`text-primary` + `fill="currentColor"` 등).
- 주 CTA가 `variant="default"`(단색) → **`hero`**(그라데이션)로.
- 큰 제목 `font-display`/`font-serif` 미적용 → 적용.

### 🔴 BookCreationCard.tsx (캐릭터 카드 — 랜딩 hero로 이동, 최우선)
- 캐릭터 종류 `:148-166`, 시그니처 아이템 `:215-239`, 좋아하는 색 `:263-283` = raw `<button>` 선택형 → 선택형 프리미티브(Button/RadioGroup 패턴).
- `ACCENT_COLORS` `:42-52` = `bg-red-500`류 Tailwind 직접색 ~10 → 토큰 매핑.

### 🟡 StoryDetailsCard.tsx (캐릭터플로우 spec)
- 테마/언어/레벨 선택 raw `<button>` (추정 `:87,122,149`) → 선택형 프리미티브. **라인 재확인 필요.**

### 🟡 StoryStudio.tsx (대화 spec)
- 인라인 미리보기 말풍선(추정 `:840-865`)이 ChatBubble 대신 raw div → ChatBubble/프리미티브로.
- raw `<button>` 1곳(추정 `:1472`) → Button. **1860줄 대파일 — 정확 라인 재확인.**
- 질문/답변 큰 텍스트 serif 검토.

### 🟡 PreviewStory.tsx (플립북 spec)
- 재시도 버튼 `:72-79` raw `<button>` → Button.
- 잠금 상태 텍스트박스 `:51-56` 손수 div → 프리미티브 카드.
- TextPage `:98`은 이미 serif ✓ / ImagePage 잠금텍스트 `:54` 기본 → serif 정합.

### 🟡 MyLibrary.tsx
- 탭 버튼 `:125`, `:140` raw `<button>` → Button 또는 Tabs.

### 🟡 Login.tsx
- 카카오 `:70` `bg-[#FEE500]` → 토큰(`--kakao` 추가 or `bg-yellow-300`).
- "비번찾기/돌아가기" `:111,115` raw `<button>` → Button `variant="ghost"`.

### ⛔ BookShop.tsx / GoodsShop.tsx — **v2, 일관성 작업 제외**
- BookShop = 실물책 제작, GoodsShop = 굿즈 제작 → **절대룰 #1의 v2**. MVP 디지털-only라 **화면 자체를 손대지 않는다**(리스타일 X). 감사가 스캔에 포함했으나 **제외 확정**.
- ⚠️ **오히려 진입점을 숨겨야 함** (MVP에 노출되면 안 됨):
  - `PreviewStory.tsx:1047-1059` "굿즈도 만들어보세요 / 굿즈 구경하기" 블록(→ /goods-shop) 숨김.
  - `MyLibrary.tsx:281` "주문하기"(→ /book-shop) 숨김.
  - (선택) `/book-shop`·`/goods-shop` 라우트 DEV 가드 or 제거.
  - (`Checkout.tsx:133` "디지털 파일만 제공, 실물 인쇄 없음"은 디지털-only 확인 문구 → 유지.)
  - → 별도 소과제 `chore/hide-v2-shop-entries` (랜딩과 분리).

### 🟡 공용 컴포넌트
- ChoiceButtons `:33-59` raw `<button>`(토큰 색은 준수) → 선택형 프리미티브 검토.
- PersonaPicker `:19-36` (보이스 선택) raw `<button>` → Button.
- ReadAloudPlayer `:116` 재생/일시정지 raw `<button>` → Button.
- TopNav `:28-38` 로고 raw `<button>` → Button `variant="ghost"`.

### 🟢 이미 양호
ResetPassword · Cart · Checkout · OrderTracking · Footer · ChatBubble(Mascot·토큰 준수).

---

## 공통 소과제 (화면 무관, 한 번)
- **토큰 추가**: `--kakao`(카카오 옐로), ACCENT_COLORS 팔레트 토큰화.
- **lint 룰**(후속): raw `<button>`·하드코딩 hex 감지 → 미래 드리프트 자동 차단.
- 신규 선택형 프리미티브 필요성 검토(SelectableCard/RadioButtonGroup) — 캐릭터/테마/굿즈 선택이 같은 패턴이라 1개로 통합 가능.
