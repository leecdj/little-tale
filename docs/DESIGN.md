# Little Tale — Design System (TARGET 스펙 · 확정)

> **목적.** 이 문서는 **확정된 2b 스토리북 방향**의 *목표(to-be)* 스펙이다.
> Cursor / Claude Code가 이 문서를 유일한 기준으로 삼아 **`src/` 컴포넌트를 재스타일**한다.
> **범위.** `src/` 코드만. `dist/`·`build/`·`node_modules/`는 건드리지 않는다.
> **표기 규칙.** 각 항목은 변경 성격을 표기한다 — **[유지]** 기존 그대로 · **[교체]** 기존 값을 바꿈 · **[추가]** 신규.
> **레퍼런스 목업(시각 기준).** `Little Tale - Landing (2b Storybook Spreads)` · `Little Tale - Character Flow (kid-friendly)` · `Little Tale - AI Chat (kid-friendly)` · `Little Tale - Flipbook Reading (kid-friendly)`. 값이 안 맞으면 목업된 쪽을 우선한다.

---

## 0. 재스타일 규칙 (에이전트 지침 — 먼저 읽기)

1. **토큰 우선.** 색·라운딩·그림자·모션은 반드시 CSS 변수/Tailwind 토큰으로. 컴포넌트에 하드코딩 hex 금지. 색은 **전부 HSL 채널값**.
2. **스타일링 방식 유지.** Tailwind v3 + shadcn/ui + `cva()` + `cn()`. CSS Modules / CSS-in-JS 도입 금지.
3. **변경 최소 원칙.** [유지] 항목은 구조·API를 건드리지 않는다. [교체]/[추가]만 반영.
4. **폰트는 반드시 이 문서대로 도입** (현재 코드에 커스텀 폰트 없음 → 추가 필요).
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

## 2. 타이포그래피 **[교체]**

> 현재 코드: 커스텀 폰트 없음(시스템 sans). **아래를 도입한다.**
> ⚠️ **핵심: 앱 텍스트의 대부분이 한글이다.** Quicksand·Newsreader는 라틴(영문·숫자) 전용이라 한글을 커버하지 못한다 → **한글 전용 페이스를 폰트 스택에 함께** 넣어 글리프 폴백으로 한글도 예쁘게 렌더한다. 방향 = **둥글·친근**(확정, 2026-07-01). /_design에서 실제 한글 렌더로 최종 눈확인.

### 폰트 패밀리 (라틴 + 한글 페어링)
| 역할 | 라틴 | 한글 | 웨이트 | 용도 |
|---|---|---|---|---|
| **UI / 아이 대화 본문** (`font-sans`) | `Quicksand` | `Gowun Dodum` (고운돋움, 둥근 산세·가독성) | Quicksand 400·500·600·700 / Gowun Dodum 400 | 버튼, 라벨, 입력, 챗 버블 본문, 선택지, 내비 |
| **이야기 글** (`font-serif`) | `Newsreader` | `Gowun Batang` (고운바탕, 부드러운 바탕체) | Newsreader 400·500(+it 500) / Gowun Batang 400·700 | 플립북 본문, 히어로·타이틀 제목, 완성 출판 헤드라인 |
| **재미 제목/큰 CTA** (`font-display`) | `Quicksand` 700 | `Jua` (주아, 동글동글 귀여움) | — | 히어로 카피, 단계 타이틀, "이야기 시작하기!" 류 |

> 글리프 폴백 원리: 스택에 라틴 폰트를 앞, 한글 폰트를 뒤에 두면 브라우저가 **글자별로** — 영문/숫자는 라틴 폰트, 한글은 한글 폰트 — 자동 선택한다.

### 도입 방법
1. `index.html` `<head>`에 추가 (라틴 2 + 한글 3):
   ```html
   <link rel="preconnect" href="https://fonts.googleapis.com">
   <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
   <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,500&family=Quicksand:wght@400;500;600;700&family=Gowun+Dodum&family=Gowun+Batang:wght@400;700&family=Jua&display=swap" rel="stylesheet">
   ```
2. `tailwind.config.ts` → `theme.extend.fontFamily`:
   ```ts
   fontFamily: {
     sans:    ['Quicksand', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
     serif:   ['Newsreader', 'Gowun Batang', 'ui-serif', 'Georgia', 'serif'],
     display: ['Quicksand', 'Jua', 'ui-sans-serif', 'system-ui', 'sans-serif'],
   }
   ```
3. `body`는 기본 `font-sans`. 이야기 글엔 `font-serif`, 재미 제목·큰 CTA엔 `font-display` 적용.

> **후보 확정 절차:** /_design 페이지가 위 조합(+ 대안: Gaegu 손글씨, Noto Sans KR/Nanum Myeongjo 깔끔)을 **실제 한글 문장으로 나란히** 렌더 → 폰에서 확인 → 최종 락. 폰트 교체 비용 = link 1줄 + config 1줄로 사실상 0.

### 크기·굵기 관습
- 히어로/섹션 제목: `font-serif` `font-medium`(500), `tracking-tight`. 크기는 clamp로 반응형.
- 카드 제목(`CardTitle`): `font-serif` 500 또는 `text-2xl font-semibold` (컨텍스트에 맞게).
- 이야기 본문(플립북): `font-serif` 400, `leading-relaxed`(≈1.7), 아이 가독성 위해 큰 사이즈(모바일 ≥17px, 데스크탑 ≥22px). 첫 글자 드롭캡은 `font-serif` 500 + coral.
- 라벨: `font-sans` 800(선택 UI의 핵심 라벨은 굵게) / shadcn `Label`은 기존 500 유지 가능.
- 버튼: `font-sans` 800 (아이 대상 CTA), 시스템 버튼은 600~700.
- 한글: 전역 `break-keep`, `antialiased` **[유지]**.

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

### 목업에서 쓴 장면 키 색 팔레트 **[추가·선택]**
목업은 위 토큰의 밝은 변형을 배경 그라데이션에 사용했다. 확정: 다음 두 색만 토큰화 추가(텍스트/보드 대비 확보용):
- `--paper: 40 50% 98%` (플립북 종이 화면)
- `--ink: 28 30% 22%` (동화 본문용 따뜻한 먹색 — 순수 흑보다 다정)
> 나머지 장면색은 기존 토큰 재사용. 새 hex 발명 금지.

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
`rounded-xl border-border/60 bg-card shadow-lg hover:shadow-xl transition-all duration-300`. Header/Title/Description/Content/Footer 구성 유지. 아이 대상 카드 제목은 `font-serif`.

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
레퍼런스: `Little Tale - Landing (2b Storybook Spreads)`.
- *(코드)* **✅ 대부분 완료** — hero=카드·초록밴드·WaveDivider·SampleSpreadStagger·TestimonialsMarquee·Footer. 가치제안 inline SVG 4개 잔존.
- **Hero** (데스크탑 `lg:grid-cols-[1fr,1.1fr]` / 모바일 세로 스택): 좌=카피(h1 `font-display`)+신뢰배지, 우/모바일하단=**실제 캐릭터 생성 카드**(BookCreationCard 1↔2 StoryDetailsCard). 별도 생성섹션·체크리스트 없음.
- **구조**: Hero → 3걸음(초록 밴드) → **4 스프레드(`SampleSpreadStagger`)** → 왜 부모님들 → 후기(marquee) → FAQ → CTA 밴드 → Footer.
- **초록톤**: `bg-secondary/15`.
- **제목**: 섹션 h2 `font-serif`.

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
레퍼런스: `Little Tale - Flipbook Reading (kid-friendly)`.
- *(코드)* **부분 ✅** — react-pageflip·font-serif·ReadAloudPlayer·PersonaPicker·PDF·inline 결제.
- *(코드)* **미완** — paper/ink·IllustrationPlaceholder·ProgressStars·드롭캡·TTS 하이라이트·다크우드·완성 출판🎉·공유·작가귀속/부록.
- 펼침 스프레드 · flip 전환 · 별 트레일 · 다크 배경 *(목표)*.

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

## 11. 마이그레이션 요약 (현재 → 목표)

| 영역 | 현재(as-is) | 목표(to-be) | 성격 |
|---|---|---|---|
| 폰트 | 시스템 sans | Quicksand(UI) + Newsreader(이야기) | [교체] |
| 색 토큰 | 코어+브랜드+동화 팔레트 | 유지 + `--paper`/`--ink` 추가 | [유지+추가] |
| 라운딩/그림자 | rounded-xl, 얕은 그림자 | 유지 + 컬러 그림자 CTA | [유지] |
| 모션 | wiggle/float/pop/celebrate 혼재 | pop/bob/shim/twinkle/spin/flip 통일 규칙 | [교체] |
| 진행 표시 | 점(dot) | 별 트레일 컴포넌트 | [교체] |
| 챗 UI | MessageCircle + 숫자 배지 | 마스코트 아바타 + 컬러 ChoiceButton | [교체] |
| 로딩 | 도트+텍스트 | "마법의 시간"(shim+spin+twinkle) | [교체] |
| 플립북 | — | 그림책 스프레드 + flip 전환 | [추가] |
| 아이콘 | 직접 SVG + lucide 혼용 | lucide 단일 세트, 기능 이모지 유지 | [교체] |
| 스타일링 방식 | Tailwind+shadcn+cva | 동일 | [유지] |

---

## 12. 확인하지 않음 / 범위 밖
- `.dark` 다크모드: 미정의(설정만 존재). 이번 버전 없음 → 라이트 토큰만.
- `src/App.css`: Vite 스타터 잔재, 디자인 토큰 아님.
- 브랜드 일러스트 토큰(기능 이모지 대체): 별도 과제.
- 실제 AI 코팅 파이프라인/모델: 디자인 범위 밖(placeholder만 규정).
