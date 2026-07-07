# Little Tale — Design System (확정 스펙 · as-is)

> **목적.** `src/` UI의 **단일 기준**. Cursor / Claude Code는 이 문서·토큰·프리미티브를 따른다.
> **마지막 코드 동기화:** 2026-07-08 (`grep font-serif|font-display|font-sans`, `PreviewStory.tsx`, `index.css`).
> **범위.** `src/` 코드만. `dist/`·`build/`·`node_modules/`는 건드리지 않는다.
> **표기 규칙.** **[유지]** · **[교체]** · **[추가]** · **[확정 as-is]** = 현재 출고 기준.

---

## 0. 재스타일 규칙 (에이전트 지침 — 먼저 읽기)

1. **토큰 우선.** 색·라운딩·그림자·모션은 반드시 CSS 변수/Tailwind 토큰으로. 컴포넌트에 하드코딩 hex 금지. 색은 **전부 HSL 채널값**.
2. **스타일링 방식 유지.** Tailwind v3 + shadcn/ui + `cva()` + `cn()`. CSS Modules / CSS-in-JS 도입 금지.
3. **변경 최소 원칙.** [유지] 항목은 구조·API를 건드리지 않는다. [교체]/[추가]만 반영.
4. **폰트 = `font-sans` 단일** — 새 화면에 `font-serif`/`font-display` 추가 금지 **[확정 2026-07-08]**.
5. **모션은 §6의 한 세트로 통일.** 기존 `animate-pop/float/celebrate`를 §6 규칙으로 재정의.
6. **진행 표시는 §7.6 "별 트레일" 컴포넌트로 통일** (점 진행 표기).
7. **기능적 이모지는 유지, 시스템 아이콘만 통일** (§9).
8. 접근성/i18n(§10)은 필수: 터치 타깃 ≥44px, 한글 `break-keep`, 읽어주기, ko/en.
9. 다크모드는 이번 버전 없음 (라이트 토큰만).

---

## 1. 기술 스택 · 스타일링 방식 **[유지]**

- **Tailwind CSS v3.4** + **shadcn/ui**(`style: default`, `baseColor: slate`, `cssVariables: true`) + **Radix UI** 프리미티브.
- 유틸: `class-variance-authority`(`cva`), `tailwind-merge`+`clsx`(`cn`).
- PostCSS: `tailwindcss` + `autoprefixer`만.
- 아이콘: **lucide-react** (§9 통일 방침 적용).
- CSS Modules / styled-components / Emotion **미사용**.

---

## 2. 타이포그래피 **[확정 as-is · 2026-07-08]**

> **전역 `font-sans` 단일 스택** — Quicksand + Gowun Dodum. `font-serif` / `font-display` **앱 UI에서 사용 안 함**.
> `tailwind.config.ts`에 serif·display 패밀리는 /_design 비교·레거시용으로만 남김.

### 단일 역할
| 클래스 | 스택 | 용도 |
|---|---|---|
| **`font-sans`** (기본) | Quicksand / Gowun Dodum | **전 화면** — body, 제목, 버튼, 채팅, 플립북, `.drop-cap` |

### 도입 (적용됨)
1. `index.html` — Google Fonts 링크 ✅
2. `tailwind.config.ts` — `fontFamily.sans` ✅
3. `body`, 모든 페이지 컴포넌트 — `font-sans` (명시 또는 상속) ✅

### 크기·굵기로 위계 (폰트 패밀리 대신)
- 히어로 h1: `font-sans font-bold tracking-tight`
- 섹션 h2: `font-sans font-semibold`
- 플립북 본문: `text-[22px] sm:text-[25px] leading-[1.85]`. 드롭캡: `.drop-cap` (sans 700, primary)
- 강조 CTA: `variant="hero"` + `font-extrabold`
- 한글: `break-keep`, `antialiased` **[유지]**

---

## 3. 색상 토큰 (HSL) **[유지 + 추가]**

`src/index.css` `:root`에 HSL 채널값. Tailwind는 `hsl(var(--token))`로 매핑.

### 코어 · 브랜드 **[유지]**
| 토큰 | HSL |
|---|---|
| `--background` | `40 30% 97%` |
| `--foreground` | `220 15% 20%` |
| `--card` / `--card-foreground` | `0 0% 100%` / `220 15% 20%` |
| `--muted` / `--muted-foreground` | `240 20% 94%` / `220 10% 50%` |
| `--border` `--input` `--ring` | `220 12% 90%` / `220 12% 92%` / `12 80% 62%` |
| `--primary` / `--primary-foreground` | `12 80% 62%` / `0 0% 100%` (따뜻한 코랄) |
| `--secondary` | `155 35% 68%` (세이지) |
| `--accent` | `205 65% 78%` (스카이) |
| `--destructive` | `0 55% 60%` |

### 동화적 팔레트(장면색) **[유지]**
`--lilac 265 45% 78%` · `--mint 155 35% 68%` · `--peach 18 85% 72%` · `--sky 205 65% 78%`
→ Tailwind의 `bg-lilac`/`bg-peach`/`from-sky` 등으로 노출 유지.
### 장면·본문 보조 **[추가]**
- `--paper: 40 50% 98%` (플립북 종이 화면)
- `--ink: 28 30% 22%` (동화 본문용 따뜻한 먹색 — 순수 흑보다 다정)
> 나머지 장면색은 기존 토큰 재사용. 새 hex 발명 금지.

### PreviewStory 전용 **[추가 · 확정]**
`src/index.css` `:root`:
- `--hardcover` / `--hardcover-hi` — 하드커버 보드 테두리 톤
- `--gold` — 보드 링
- `--stage-top` / `--stage-bottom` — 무대 그라데이션 (현재 밝은 코랄·피치 톤과 정합)

---

## 4. 라운딩 **[유지]**

`--radius: 1rem`. `lg=var(--radius)`, `md=calc(-2px)`, `sm=calc(-4px)`.
관습: 버튼/입력/카드 `rounded-xl`, 버튼 lg `rounded-xl`·xl `rounded-2xl`, 큰 선택 카드/챗 버블 `rounded-2xl~3xl`, 알약형 CTA/칩 `rounded-full`.

---

## 5. 그림자 **[유지]**

`--shadow-soft/medium/large/xl` (먹색 저투명, 얕음). 카드 `shadow-lg hover:shadow-xl`, 버튼 `shadow-sm`(CTA는 `shadow-md hover:shadow-lg`), 내비 `backdrop-blur-xl` + `bg-card/80`.
아이 대상 컬러 CTA는 **컬러 그림자** 허용: `shadow-[0_6px_16px_hsl(12_80%_60%/.4)]` 패턴.

---

## 6. 모션 언어 **[교체 → 하나의 규칙으로 통일]**

> 기존 `animate-wiggle/float/pop/celebrate`, config의 `bounce-gentle/float/fade-in/scale-in`을 **아래 세트로 재정의**한다. `tailwindcss-animate`는 유지.

### keyframes (config `theme.extend.keyframes` + `animation`)
| 이름 | 정의 | 지속/반복 | 용도 |
|---|---|---|---|
| `pop` | `scale .85→1.04→1` + opacity 0→1 | 0.3~0.35s, 등장 시 **순차 지연**(stagger 30~90ms) | 선택 버튼·그리드 아이템·챗 선택지 **등장** |
| `bob` | `translateY 0→-4px` | 3~3.5s 무한 | 마스코트 "이야기 친구" 아바타 |
| `shim` | `background-position -200%→200%` | 2.2~2.4s 무한 linear | 코팅 **생성 중** 카드(그라데이션 스윕) |
| `twinkle` | `scale .7→1.15` + opacity | 1.8s 무한, 개별 지연 stagger | 마법 **반짝임**(별 스파클) |
| `spin` | `rotate 360deg` | 0.9s 무한 linear | 코팅 생성 로더 링 |
| `flip` | `rotateY 0→-155deg` + 그림자 심화 | ease-in-out | **페이지 넘김**(플립북, 3D `perspective`) |

### 인터랙션 피드백 (전역 규칙)
- 트랜지션: `transition-all duration-150 ease` (transform + box-shadow).
- hover: `-translate-y-0.5 scale-[1.01~1.02]`, 그림자 상승.
- active(press): `scale-[.95~.97]` → 통통 눌림. (shadcn 버튼 기존 `active:scale-[0.97]`와 정합.)

### 위치 힌트
**등장=`pop`(stagger) · 대기="마법의 시간"(`shim`+`spin`+`twinkle`) · 넘김=`flip` · 눌림=scale-down · 마스코트=`bob`.**
로딩(코팅 생성)은 지루한 스피너가 아니라 "코팅가 그려지는 마법 같은 시간"으로 연출 → 반짝임 + 로더 링 + "✨ 그리는 중…" 안심 라벨.

---

## 7. 컴포넌트 스펙

### 7.1 Button `src/components/ui/button.tsx` **[유지 + 조정]**
- `cva` 베이스: `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 active:scale-[0.97] focus-visible:ring-2 ring-ring ring-offset-2` **[유지]**.
- variant `default·outline·secondary·ghost·link·destructive·hero(from-primary to-peach)·cute(from-lilac to-sky)·mint·sky` **[유지]**.
- size `sm·default·lg·xl·icon` **[유지]**.
- **[조정]** 아이 대상 주요 CTA는 `font-extrabold`(800) + 컬러 그림자 + 큼직한 높이(h-12~14). 텍스트는 Quicksand.

### 7.2 Card **[유지]**
`rounded-xl border-border/60 bg-card shadow-lg hover:shadow-xl transition-all duration-300`. Header/Title/Description/Content/Footer 구성 유지. 아이 대상 카드 제목은 `font-sans` `font-semibold` (제품 플로우).

### 7.3 Input / Label **[유지]**
Input `h-12 rounded-xl border-input bg-card px-4 text-base`, 포커스 `ring-2 ring-primary/30 border-primary/50`. **[조정]** placeholder는 더 친근한 카피(예: "예: 별이 ⭐", "루비라면 어떻게 할까? 이야기해줘…").

### 7.4 ChatBubble **[추가]** (AI 대화 화면)
- AI 버블: `bg-card border border-border rounded-[18px_18px_18px_5px] p-3.5 shadow-sm`. 상단에 마스코트 아바타 + "이야기 친구" 라벨. 본문 Quicksand 500.
- 사용자 버블: `bg-primary text-white rounded-[20px_20px_6px_20px]`, 우측 정렬, 컬러 그림자.
- 각 AI 버블 하단 **읽어주기** 컨트롤(🔊 아이콘 + "읽어줄게").
- 타이핑 인디케이터: 점 3개 `translateY` 순차 전동(0/.2/.4s).

### 7.5 ChoiceButton **[추가]** (선택형 분기)
- 큰 좌측정렬 카드: `bg-card border-2 rounded-2xl p-3 shadow-md`, 좌측 컬러 아이콘 타일 + 라벨.
- 테두리색 = 장면색(sky/sage/peach) 로테이션. 등장 시 `pop` stagger. hover/active 피드백.
- 숫자 배지(1/2/3) 대신 **색·아이콘**으로 구분.

### 7.6 ProgressStars **[추가 → 진행 표시 통일]**
> **점(dot) 진행은 전부 이 컴포넌트로 교체.**
- 채워진 별(`fill=primary`) = 완료, 흐린 별(`primary/20~30`) = 예정, 사이 연결선. 현재 위치 별은 `drop-shadow(0 0 5px hsl(12 80% 60%/.8))`로 빛남.
- clip-path 별(아이콘 세트 확정 전 임시): `polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)`. → 확정 시 lucide `Star`(fill) 변형으로 교체(§9).
- 용도: 캐릭터 3단계(1·2·3), AI 대화(장면 진행), 플립북(쪽수). **하나의 메타포**.

### 7.7 IllustrationPlaceholder **[추가]**
실제 AI 코팅 교체 전 자리표시:
`repeating-linear-gradient(45deg, rgba(0,0,0,.045) 0 7px, transparent 7px 14px)` + 장면색 배경 + 라디얼 키. 좌하단 monospace 라벨로 내용 명시. 실제 화면에선 생성 이미지로 대체.

---

## 8. 화면별 스펙 (전체 흐름)

> **as-is (2026-07-05 코드):** 각 절 아래 *(코드)* = 현재 구현. *(목표)* = DESIGN to-be. 상세 = `docs/UI-CONSISTENCY-AUDIT.md`.

> 흐름: **캐릭터 만들기(3단계) → AI 대화(StoryStudio) → 플립북 읽기(PreviewStory)**. 상단 진행은 §7.6 별 트레일로 일관.

### 8.0 랜딩 (HomePage)
- *(as-is 2026-07-08)* hero=카드·초록밴드·WaveDivider·`SampleSpreadStagger`(데스크탑 288px·1.2×)·`TestimonialsMarquee`·Footer.
- **Hero**: h1 `font-sans font-bold` + 신뢰배지 / 우측 `BookCreationCard`↔`StoryDetailsCard`.
- **섹션 h2**: `font-sans font-semibold`.
- **후기 카드 표기**: `{childName} 작가` / `{age}세 · {relation}` — placeholder 10개, 수집 UI 없음.

### 8.1 캐릭터 만들기 — 3단계
레퍼런스: `Little Tale - Character Flow (kid-friendly)`.
- *(코드)* **1·3단계 ✅** — SelectableTile·ProgressStars·Mascot (`BookCreationCard`, `StoryDetailsCard`).
- *(코드)* **2단계 ❌ defer** — `CharacterImageSelection` UI 없음. 초상은 StoryStudio Q&A 중 백그라운드 생성.
- **1단계** 주인공 만들기: 작가 이름 → 주인공 종류 → 주인공 이름.
- **2단계** *(목표)* 그림체 고르기: shim+spin+twinkle + 캐러셀.
- **3단계** 이야기 설정: 레벨 · 테마 · 언어. CTA "✨ 이야기 시작하기!".

### 8.2 AI 대화 — StoryStudio
레퍼런스: `Little Tale - AI Chat (kid-friendly)`.
- *(코드)* **부분 ✅** — ChatBubble·Mascot·companion display/value·peach 힌트·TTS 토글·버블 reveal.
- *(코드)* **미완** — preview-offer ChatBubble 통일 · ChoiceButtons 배선 · ProgressStars · shim 로딩.
- *(코드)* **자유입력 제거됨** (companion 선택형 only, `:2004`) — § 목표 "자유 입력+🎤"와 불일치(제품 결정).
- 마스코트 + "이야기 친구" 라벨.
- 큰 컬러 ChoiceButton(§7.5) + *(목표)* 자유 입력.
- 읽어주기 · 타이핑 인디케이터.

### 8.3 플립북 읽기 — PreviewStory
- *(as-is 2026-07-08)*
- **폰트**: 책 전역 `font-sans` (`PAGE_SHELL`, 표지, 본문, 뒷표지, `.drop-cap`). `font-serif` 사용 금지.
- **무대**: 밝은 코랄·피치 `storybook-pattern` + 하드커버 보드(`--hardcover`, `--gold` 링). 책등 장식선 없음.
- **표지**: 삽화 원본 그대로(하단 어두운 wash 없음), 제목·저자 하단 정렬.
- **삽화 리본** (`computePreviewImageProgress`): 진행 바 + 우측 슬롯 — 무료 `🎨 그림 완성 중 · N/2` ↔ 2/2 완료 시 `variant="hero"` 결제 버튼(배지 자리, ~1.2×). 보조문 `무료 미리보기 2장 · 🔒 N장 더`는 결제 전 항상.
- **유료 후**: 같은 슬롯 `🎨 그림 완성 중 · N/20`.
- **컨트롤**: ReadAloudPlayer(`font-display`) + PersonaPicker + 플립 내비. 모바일 하단 고정 바.
- *(미완)* TTS 문장 하이라이트 · ProgressStars 쪽수 · IllustrationPlaceholder 통일.

---

## 9. 아이콘 통일 **[교체]**

> 현재: 직접 그린 SVG 라인 아이콘 + lucide 혼용, 섹션마다 스트로크 제각각.
- **시스템 아이콘은 lucide-react 단일 세트로 통일**: 스트로크 1.75~2px, 크기 20/24, 라운드 캡. 내비·컨트롤(뒤로가기, 저장, 스피커, 마이크, 재생, 타이핑 등)에 적용. **직접 그린 SVG 폐기.**
- **별/스파클/체크/재생**: clip-path 별·유니코드 대신 lucide `Star`(fill 변형)·`Sparkles`·`Check`·`Play`로 교체.
- **기능적 이모지는 유지**: 주인공 종류(🦁🐰…), 이야기 종류(🗺️🚀…), 레벨(🌱🌳)은 **선택 토큰**이라 장식이 아님 → 유지. 출판 브랜드 일러스트 토큰으로 교체(별도 과제).

---

## 10. 접근성 · i18n **[유지 + 강화]**
- 터치 타깃 ≥44px(`.touch-target`), 주요 CTA 48px+.
- 한글 `break-keep` 전역, `antialiased`, `.safe-bottom`.
- **읽어주기(TTS)**: 모든 이야기 텍스트/AI 버블에 제공, 재생 중 문장 하이라이트.
- 언어: `ko` / `en` 선택(3단계에서 선택). 카피는 아이 눈높이(존댓말·다정한 말투).
- 색상 대비: 본문 텍스트는 `--ink`/`--foreground`로 확실한 배경 위 대비 확보(장식 위 저대비 색상 텍스트 금지).

---

## 11. 마이그레이션 요약 (2026-07-08 현재)

| 영역 | as-is (출고) | 비고 |
|---|---|---|
| 폰트 | **전역 `font-sans` 단일** | serif/display UI 미사용 |
| 색 토큰 | 코어+동화+`paper`/`ink`+Preview `hardcover`/`gold`/`stage` | `index.css` |
| 모션 | pop/bob/shim/twinkle/marquee + shadcn animate | §6 |
| 진행 표시 | 캐릭터·채팅=ProgressStars / Preview=삽화 리본 바 | 별도 메타포 |
| PreviewStory | sans 책·리본 CTA·인라인 결제·ReadAloud | §8.3 |
| 후기 | 홈 placeholder만, 팝업·수집 UI 없음 | MVP |

---

## 12. 확인하지 않음 / 범위 밖
- `.dark` 다크모드: 미정의(설정만 존재). 이번 버전 없음 → 라이트 토큰만.
- `src/App.css`: Vite 스타터 잔재, 디자인 토큰 아님.
- 브랜드 일러스트 토큰(기능 이모지 대체): 별도 과제.
- 실제 AI 코팅 파이프라인/모델: 디자인 범위 밖(placeholder만 규정).
