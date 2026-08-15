# Little Tale — Design System (확정 스펙 · to-be)

> **목적.** `src/` UI의 **단일 기준**. Cursor / Claude Code는 이 문서·토큰·프리미티브를 따른다.
> **이 문서 = to-be 디자인 스펙.** 현재 구현이 스펙과 얼마나 일치하는지는 코드가 진실(P1) — 잔여 갭은 `docs/BACKLOG.md` §UI 잔여에서 추적한다.
> **범위.** `src/` 코드만. `dist/`·`build/`·`node_modules/`는 건드리지 않는다.
> **표기 규칙.** **[유지]** · **[교체]** · **[추가]** · **[확정]** = 고정된 디자인 결정(변경 시 새 결정으로 대체).

---

## 0. 재스타일 규칙 (에이전트 지침 — 먼저 읽기)

1. **토큰 우선.** 색·라운딩·그림자·모션은 반드시 CSS 변수/Tailwind 토큰으로. 컴포넌트에 하드코딩 hex 금지. 색은 **전부 HSL 채널값**.
2. **스타일링 방식 유지.** Tailwind v3 + shadcn/ui + `cva()` + `cn()`. CSS Modules / CSS-in-JS 도입 금지.
3. **변경 최소 원칙.** [유지] 항목은 구조·API를 건드리지 않는다. [교체]/[추가]만 반영.
4. **폰트 = `font-sans` 단일** — 새 화면에 `font-serif`/`font-display` 추가 금지 **[확정]**.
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

## 2. 타이포그래피 **[확정]**

> **전역 `font-sans` 단일 스택** — Quicksand + Gowun Dodum. `font-serif` / `font-display` **앱 UI에서 사용 안 함**.
> `tailwind.config.ts`에 serif·display 패밀리는 /_design 비교·레거시용으로만 남김.
>
> **한글 서체 = Gowun Dodum 유지 [확정 · 2026-07-26 — 사용자 미감 판정].**
> Gothic A1(400~800 실굵기)로 교체했다가 **되돌렸다.** 인상이 제품과 안 맞는다는 판정.
> **대가를 알고 유지하는 것**임을 남긴다: Gowun Dodum은 굵기축이 없어 400 한 벌만 실린다.
> 따라서 `font-semibold/bold/extrabold` 선언(약 157개)은 한글에서 **브라우저 합성(가짜) 볼드**로 렌더된다.
> 라틴(Quicksand)만 진짜 굵기를 가져 한 문장 안에서 한글 쪽이 상대적으로 가늘게 보인다.
> → **위계를 굵기에 의존하지 말고 크기·색·여백으로 설계할 것.**
> 나중에 다시 교체한다면 **`index.html` 폰트 링크 · `fontFamily.sans`** 두 곳을 함께 바꾼다
> (서체 스택을 하드코딩하던 `.drop-cap`은 2026-08-05에 삭제됐다 — §2 본문 조판 참조).

### 단일 역할
| 클래스 | 스택 | 용도 |
|---|---|---|
| **`font-sans`** (기본) | Quicksand / Gowun Dodum | **전 화면** — body, 제목, 버튼, 채팅, 플립북 |

### 도입 (적용됨)
1. `index.html` — Google Fonts 링크 ✅
2. `tailwind.config.ts` — `fontFamily.sans` ✅
3. `body`, 모든 페이지 컴포넌트 — `font-sans` (명시 또는 상속) ✅

### 크기·굵기로 위계 (폰트 패밀리 대신)
- 히어로 h1: `font-sans font-bold tracking-tight`
- 섹션 h2: `font-sans font-semibold` — **예외 없음**. 문장형 h2(랜딩 브랜드 선언문)도 동일 토큰.
  한때 "선언문은 문장으로 읽혀야 하니 굵기 생략" 예외를 뒀다가 **철회했다**(2026-07-31):
  근거로 든 "한글 가짜 볼드"는 모든 h2에 똑같이 적용되므로 특정 h2만 빼는 근거가 못 된다.
  §2가 말하는 건 "굵기를 쓰지 마라"가 아니라 **"위계를 굵기에만 의존하지 마라"**다.
- **책 본문 조판 [확정 · 2026-08-05 편집장 승인]** — 렌더러는 `BookProse`(BookPages.tsx) 하나, 데스크톱·모바일 **같은 규칙**:
  - **저작된 줄바꿈을 그대로 렌더한다.** 산문은 한 줄 = 한 호흡으로 저작돼 있고(전수 720쪽·5,140줄, 쪽당 중앙 7줄) 품질 게이트도 그 줄을 센다. 통짜 `<p>`로 접으면 그 리듬이 사라진다 — **줄을 임의로 합치거나 재분해하지 말 것.**
  - 크기 `text-[26px]`(데스크톱) / `text-[17px]`(모바일), 줄간격 `leading-[1.55]`, 저작 줄 사이 `mt-[0.28em]`. 줄간격을 좁게 두는 이유 = 리듬을 줄바꿈이 만들기 때문. 줄 사이 여백은 **자동 줄바꿈(wrap)과 저작 줄바꿈을 눈으로 구분**시키는 장치다. 데스크톱을 23→26px로 올린 근거(2026-08-14) = 시거리가 폰의 약 2배라 같은 px가 더 작게 보인다.
  - 정렬 `text-left` **[변경 2026-08-14 · 종전 `text-center`]**. 저작 줄은 길이가 제각각이라(4~20자) 가운데로 놓으면 줄마다 시작점이 흔들리는데, 글자를 해독 중인 4~8세는 그 시작점을 눈으로 다시 찾아야 한다. **데스크톱만 바꾸지 않는다** — 한 줄 수용 글자 수가 폰 ≈21자·데스크톱 ≈18자로 비슷해 가운데가 한쪽에서 문제면 다른 쪽에서도 문제다(저작 줄 중앙값 15자). 조판 규칙을 화면별로 가르지 않는다.
  - **대사(따옴표 구간)만 `text-book-dialogue`** — 크기·굵기는 지문과 동일, 색만 다르다. `--primary` 금지: 종이(`--paper`) 위 대비 **2.91:1**로 일반(4.5:1)·큰 글자(3:1) 기준 둘 다 미달이다. 이 토큰은 **6.94:1** 전 크기 통과. 대비 기준면은 흰색이 아니라 `--paper` — 판면이 `from-paper via-white to-paper`라 그쪽이 최악값이다.
  - **대사는 색 + 이탤릭 두 축, 굵기는 얹지 않는다** **[변경 2026-08-14]**. 채도를 72%→48%로 내린 이유 = 대사가 "튀는" 원인이 밝기가 아니라 채도였기 때문(톤을 내리자 대비도 5.87→6.94:1로 함께 올랐다). 톤을 내려 약해진 구분을 기울기가 받는다. ⚠️ **한글에 이탤릭 자형이 없다** — Gowun Dodum은 400 한 벌이라 브라우저 합성 기울임이다. 그 사실을 알고 채택한 결정이니 "합성이라서" 되돌리지 않는다(되돌릴 근거는 실기기 육안 판정뿐). 같은 합성이어도 **볼드는 여전히 금지**다 — §2 위 "한글 가짜 볼드" 참조. 기울기는 **책 본문 대사에만** 건다: 토큰 `--book-dialogue`를 공유하는 부록(`ListenAndFind`)·랜딩 시연은 색만 따라간다.
  - **드롭캡 없음.** `float:left`가 가운데 정렬과 싸워 첫 글자만 왼쪽으로 튀던 결함으로 삭제. 정렬이 왼쪽으로 바뀌어 선행 조건은 풀렸지만 **재도입은 별도 결정**이다(회귀 테스트가 부재를 강제한다).
- 채팅 본문(ChatBubble): `text-[18px] sm:text-[20px]` + `font-medium` — 아동 가독 스케일(그림책 16–24pt 권장 연구 근거). 선택 카드 라벨: `text-[16px] sm:text-lg`
- 강조 CTA: `variant="hero"` + `font-extrabold`
  - **상단바 메인 CTA(`동화책 만들기`·`내 책장`)도 같은 `hero`다** **[변경 2026-08-14 · 종전 `bg-primary` 단색]**. 브랜드 전환 색은 하나여야 하는데 상단바만 단색 코랄이라, 같은 "시작하기"를 랜딩 본문(그라데이션)과 두 색으로 말하고 있었다. 크롬만 낮춘다 — `shadow-sm`(hero 기본 `0 6px 16px` 글로우는 랜딩 한복판 큰 버튼용이라 56px 바 안에선 버튼이 떠 보인다). 높이 `h-11 sm:h-9`는 불변.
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
| `--primary` / `--primary-foreground` | `12 80% 62%` / **`var(--hero-ink)`** (따뜻한 코랄 + 코코아 잉크) |
| `--secondary` | `155 35% 68%` (세이지) |
| `--accent` | `205 65% 78%` (스카이) |
| `--destructive` | `0 55% 60%` |

> 🔴 **`--primary-foreground`는 `bg-primary` 위 잉크 전용이다. "흰색"이 아니다.**
> 2026-08-14에 순백(`0 0% 100%`)에서 `var(--hero-ink)`로 바뀌었다 — 순백은 `--primary`(명도 62%)
> 위에서 **3.01:1로 AA 미달**이었다. 새 값을 만들지 않고 히어로 CTA가 2026-07-26에 같은 문제를
> 풀며 정한 `--hero-ink`를 재사용한다(§히어로 CTA ③안 "밝기를 지키고 글자를 어둡게"). 실측 **4.83:1**.
>
> **어두운 배경 위 흰 글씨에는 `text-white`를 쓴다.** 이 토큰을 쓰면 글씨가 사라진다.
> 같은 변경에서 오용 **5파일 13곳**을 분리했다 — 오버레이 3종(`bg-foreground/60~70`) ·
> 책장 커버 그라데이션·아이콘 버튼(`bg-ink/35`, `from-ink/85`) · 미리보기 inset 하이라이트.
> ⚠️ **`--primary`(브랜드 주색)는 건드리지 않는다** — 명도 조정은 전 화면 blast radius에
> 심미 판정이 필요하다(A안 기각, 편집장 판정 2026-08-14).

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

`--radius: 1rem`(16px). **6단계 전부 토큰** — 이름 순서 = 크기 순서(단조):

| 토큰 | 공식 | px |
|---|---|---|
| `sm` | `calc(var(--radius) - 4px)` | 12 |
| `md` | `calc(var(--radius) - 2px)` | 14 |
| `lg` | `var(--radius)` | 16 |
| `xl` | `calc(var(--radius) + 2px)` | 18 |
| `2xl` | `calc(var(--radius) + 4px)` | 20 |
| `3xl` | `calc(var(--radius) + 8px)` | 24 |

⚠️ **한 단계라도 토큰에서 빼지 말 것** — 빠진 단계는 Tailwind 기본값으로 새고, 그때 `xl`(기본 12px)이 `lg`(16px)보다 작아져 **이름과 크기가 역전**한다(2026-07-26 감사 F-2: 버튼 sm이 default보다 둥글고, 챗버블 꼬리가 본체보다 둥글고, `rounded-2xl` 재정의가 시각 no-op였다). 타입도 테스트도 안 걸리는 조용한 실패라 `src/lib/radiusScale.test.ts`가 CI에서 단조성을 강제한다.

관습: 버튼/입력/카드 `rounded-xl`, 버튼 lg `rounded-xl`·xl `rounded-2xl`, 큰 선택 카드/챗 버블 `rounded-2xl~3xl`, 알약형 CTA/칩 `rounded-full`.

---

> ⚠️ **불투명도 수식어는 Tailwind 기본 스케일 값만 쓴다** (0·5·10·20·25·30·40·50·60·70·75·80·90·95·100).
> 스케일 밖 값(예: `/22`)은 **클래스가 아예 생성되지 않는다** — `bg-*`는 조용히 투명해지고
> **`fill-*`은 SVG 기본값(검정)으로 폴백해 검은 띠가 된다**(2026-07-26 WaveDivider 실사고).
> typecheck·test·build가 전부 통과하므로 **육안 확인으로만 잡힌다.** 임의 값이 꼭 필요하면 `/[0.22]` 형식.

## 5. 그림자 **[유지]**

`--shadow-soft/medium/large/xl` (먹색 저투명, 얕음). 카드 `shadow-lg hover:shadow-xl`, 버튼 `shadow-sm`(CTA는 `shadow-md hover:shadow-lg`), 내비 `backdrop-blur-xl` + `bg-card/80`.
아이 대상 컬러 CTA는 **컬러 그림자** 허용: `shadow-[0_6px_16px_hsl(12_80%_60%/.4)]` 패턴.

---

## 6. 모션 언어 **[교체 → 하나의 규칙으로 통일]**

> **[승격 — 게임화 1단계]** StoryStudio 인터뷰 화면의 모션은 스프링 물리가 1급: `motion`(LazyMotion `domAnimation` strict + `m.*`만, 루트 `MotionConfig reducedMotion="user"`) + `canvas-confetti`(호출마다 `disableForReducedMotion`, 색=토큰 런타임 참조 `src/lib/confettiColors.ts`). 아래 CSS keyframes는 정적·주변 UI용 보조. 색 규율(토큰만·새 hex 금지)은 모든 수단에 동일.

> 기존 `animate-wiggle/float/pop/celebrate`, config의 `bounce-gentle/float/fade-in/scale-in`을 **아래 세트로 재정의**한다. `tailwindcss-animate`는 유지.

### keyframes (config `theme.extend.keyframes` + `animation`)
| 이름 | 정의 | 지속/반복 | 용도 |
|---|---|---|---|
| `pop` | `scale .85→1.04→1` + opacity 0→1 | 0.3~0.35s, 등장 시 **순차 지연**(stagger 30~90ms) | 선택 버튼·**박스가 있는** 그리드 아이템·챗 선택지 **등장** |
| `rise-in` + `draw-in` | rise: opacity 0→1 + `translateY 12px→0` / draw: `scaleY 0→1`(origin-top) | 0.34s / 0.42s, stagger 70ms | **무박스(카드 배경·테두리 없는) 그리드** 등장 — 브랜드 선언문·"순간" 리스트. ⚠️ 랜딩 "왜 Little Tale"은 **2026-08-14 모션 제거**(편집장) — 그래서 `draw-in`은 현재 사용처 0 |
| `bob` | `translateY 0→-4px` | 3~3.5s 무한 | 마스코트 "이야기 친구" 아바타 |
| `shim` | `background-position -200%→200%` | 2.2~2.4s 무한 linear | 코팅 **생성 중** 카드(그라데이션 스윕) |
| `twinkle` | `scale .7→1.15` + opacity | 1.8s 무한, 개별 지연 stagger | 마법 **반짝임**(별 스파클) |
| `spin` | `rotate 360deg` | 0.9s 무한 linear | 코팅 생성 로더 링 |
| `flip` | `rotateY 0→-155deg` + 그림자 심화 | ease-in-out | **페이지 넘김**(플립북, 3D `perspective`) |
| `breathe` | `scale 1→1.04` + translateY -1px | 4.2s 무한 | **활성** 아바타 숨쉬기 — TypingIndicator·마지막 AI 메시지만(opt-in, 스크롤백 동시 맥동 금지) |
| `ww-card-nudge` *(index.css)* | translateY/rotate 미세 워블 | 0.9s **1회** | 카드 8~10s 무입력 넛지 — 반복 금지, shimmer(anticipateGame) 세트 제외 |
| `ww-stage-mote` *(index.css)* | 상승 + 페이드(가시 구간 45%) | 16~19s 무한, 딜레이 분산 | 무대 빛입자 — 동시 가시 평균 1개(극저빈도), reduced-motion=컨테이너 숨김 |
| `ww-cue-glow` *(index.css)* | **opacity만** 0.4↔1 (변형 없음) | 1.5s 무한 | **부록 낱말놀이 스피커** — "이걸 눌러야 시작된다"(편집장 2026-08-15). 버튼 **본체가 아니라 형제 span의 후광**만 숨쉰다 — 본체를 흐리면 비활성으로 읽히고, 그게 2026-08-06에 `animate-pulse`가 폐기된 사유다. 누르면 사라진다(`cued`). reduced-motion = 정지하되 후광은 남는다 |
| `write-in` | `clip-path inset(0 100% 0 0)→inset(0)` | 0.8s **linear** 1회 | **표지 바이라인**("○○ 지음") — 이름이 왼쪽부터 쓰여진다. `draw-in`의 가로 형제 |
| `develop-in` | opacity 0→1 + `scale 1.03→1` | 0.5s 1회 | **삽화 도착**(뷰어 페이지 이미지) — 자리표시가 그림으로 바뀌는 순간 |

### 인터랙션 피드백 (전역 규칙)
- 트랜지션: `transition-all duration-150 ease` (transform + box-shadow).
- hover: `-translate-y-0.5 scale-[1.01~1.02]`, 그림자 상승.
- active(press): `scale-[.95~.97]` → 통통 눌림. (shadcn 버튼 기존 `active:scale-[0.97]`와 정합.)

> **`pop` vs `rise-in`/`draw-in` 판단 기준 [2026-07-31]** — `pop`은 `scale`이라 **"박스가 튀어나오는" 물성 모션**이다.
> 카드 배경·테두리가 있으면 튈 면이 있어 맞지만, **무박스**(텍스트만)에 쓰면 글자가 커졌다 작아져 읽기를 방해한다.
> → 박스 있으면 `pop`, 박스 없으면 `rise-in`(글) + `draw-in`(좌측 룰). 되돌리지 말 것.
> y는 12px 고정 — 8~16px를 넘기면 페이드가 아니라 슬라이드로 읽힌다.
> **[2026-08-14] 이건 "모션을 쓴다면 무엇을"의 규칙이지 "모션을 써야 한다"가 아니다.** 랜딩
> "왜 Little Tale" 그리드는 등장 모션 자체를 걷어냈다(편집장) — 스크롤이 닿는 순간 네 항목이
> 지연을 두고 나타나 읽기 시작이 늦어졌다. 정보 섹션의 기본값은 **모션 없음**이다.

> **`write-in`·`develop-in`은 뷰어(책) 전용 [2026-08-01]** — 챗·랜딩에 쓰지 말 것.
> 둘 다 **"이 순간이 일어나고 있다"를 보여주는 서사 모션**이지 UI 상태 전환이 아니다(그래서 0.5~0.8s로
> UI 표준 0.15~0.3s보다 길다). 남용하면 화면당 1~2개 원칙(§UX 과잉모션)을 깨고 읽기를 방해한다.
> `write-in`은 **글자를 움직이지 않는다** — clip-path로만 공개한다. 글자가 커지거나 밀리면 `pop` 금지 사유와 같은 문제가 된다.

### 위치 힌트
**등장=`pop`(stagger, 박스 있을 때) / `rise-in`+`draw-in`(무박스) · 대기="마법의 시간"(`shim`+`spin`+`twinkle`) · 넘김=`flip` · 눌림=scale-down · 마스코트=`bob`.**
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
- AI 버블: `bg-card border border-border rounded-[18px_18px_18px_5px] p-3.5 shadow-sm`. 상단에 마스코트 아바타 + "이야기 친구" 라벨. 본문 Quicksand 500, `text-[18px] sm:text-[20px]`(아동 가독 스케일).
- 사용자 버블: `bg-primary text-white rounded-[20px_20px_6px_20px]`, 우측 정렬, 컬러 그림자.
- 각 AI 버블 하단 **읽어주기** 컨트롤(🔊 아이콘 + "읽어줄게").
- 히스토리 미니 카드(힌트 답변, `HintCardBody`): ChoiceCard 동일 크롬, 라벨 `text-[15px] sm:text-base` 중앙 정렬. 폭 `w-[173px] sm:w-[250px]` — 아이가 "내가 고른 것"을 확인하는 대상이라 선택지 버튼보다 우선(2026-07-18 +20%).
- 타이핑 인디케이터: 점 3개 `translateY` 순차 전동(0/.2/.4s).

### 7.5 ChoiceCards **[교체]** (그림 선택지 카드 — 게임화 1단계)
`src/components/ChoiceCards.tsx` — 2열 그리드 카드. 데스크탑은 `lg:max-w-[80%] lg:mx-auto`로 폭 80%(카드 427→341px) — 칼럼 확대(§8.2) 후 탭 타깃이 과대해진 것 보정. 모바일은 100% 유지. 카드 크롬은 CSS(이미지에 굽지 않음):
- 바탕 `bg-card rounded-2xl shadow-lg border-2`, 일러스트 영역 정방형, 하단 라벨 띠.
- 테마 톤(테두리·띠·타일) = 동화적 팔레트 고정 매핑: adventure=`sky` · magic=`lilac` · friendship/family=`peach` · growth/nature=`mint` (`src/lib/cardTone.ts`). 라벨 텍스트는 `text-foreground`(선두 이모지 strip), `text-[16px] sm:text-lg` 가로·세로 완전 중앙 정렬.
- 일러스트: `/assets/choice-cards/{optionId}.webp` → 없으면 테마 글리프 SVG(§7.11 GameGlyph) 대형 표시 — 절대 깨지지 않는 폴백(`src/lib/choiceCardArt.ts`). 이모지 시각 요소 금지.
- 등장 = 스프링 오버슛(`m.button`, stiffness 420) + stagger 70ms + 등장 SFX, 탭 = 스프링 스쿼시 `whileTap scale .92` + 선택 SFX 단일음 고정, 데스크탑 hover = `scale 1.05`. 선택 직후 = 선택 카드 스프링 확대(**scale 1.1**·z-10) + 비선택 카드 축소·dim(scale .9·opacity .3) — 확대가 페인트되도록 onSelect(답변 전송)는 300ms 지연. ⚠️ 구 스펙 1.25는 360px 뷰포트에서 우측 gutter를 뚫어(카드폭 159×1.25 = +20px) 폐기 — §10 오버플로 룰의 실증 사례(2026-07-22).

### 7.6 ProgressStars **[추가 → 진행 표시 통일]**
> **점(dot) 진행은 전부 이 컴포넌트로 교체.**
- 채워진 별(`fill=primary`) = 완료, 흐린 별(`primary/20~30`) = 예정, 사이 연결선. 현재 위치 별은 `drop-shadow(0 0 5px hsl(12 80% 60%/.8))`로 빛남.
- clip-path 별(아이콘 세트 확정 전 임시): `polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)`. → 확정 시 lucide `Star`(fill) 변형으로 교체(§9).
- 용도: 캐릭터 3단계(1·2·3). AI 대화(sprout·companion)는 §7.8 StoryFragments로 대체 — Strong/OFF 경로만 별 유지. **플립북 쪽수는 §8.3 `PageStrip`** — 별을 쓰지 않는다(점은 목적지가 숫자라 "어디로 가는지"를 못 말한다).

### 7.7 IllustrationPlaceholder **[추가]**
실제 AI 코팅 교체 전 자리표시:
`repeating-linear-gradient(45deg, rgba(0,0,0,.045) 0 7px, transparent 7px 14px)` + 장면색 배경 + 라디얼 키. 좌하단 monospace 라벨로 내용 명시. 실제 화면에선 생성 이미지로 대체.

### 7.8 PieceTracker + MomentReward **[교체 — 보상 순간 B]** (조각 성장 + 중앙 순간)
> 실플레이 판정(2026-07-24): 무대 위 성장 책(StoryBook, 코너 상주)은 "구석에 오브젝트가 추가된 느낌"이라 순간 보상이 약했다. **책→조각 중심**으로 전환: 완성 순간을 **화면 중앙에서 크게** 터뜨리고, 누적은 **하단 트래커**가 성장으로 보인다. 책은 Q10 탄생(§7.9)의 최종 보상으로만 남긴다.

- `src/components/ui/PieceTracker.tsx` — **하단 중앙**(선택카드 위 줄, 아이 시선 안) 조각 5개 트래커. 채울 자리 5개가 처음부터 보이고(빈 슬롯 홈), 채울수록 gem이 **커지고·연결선이 그려지고·발광이 강해진다**(escalation). 4/5="거의 다 왔어요", 5/5="이야기가 완성돼요"(부드러운 카드 알약, 이모지 없음 — 톤앤매너). fly-to 대상 = 각 슬롯 `[data-reward-slot]`.
- `src/components/ui/MomentReward.tsx` — 장면 완성 순간 **화면 중앙(마스코트 근처)에서 조각이 팡**(파티클 버스트 + 링 웨이브 + "이야기 조각!"/"마지막 조각!" 라벨) → 트래커 슬롯으로 곡선 비행 → 착지 폭발(수집음+슬롯 채움). 1~1.5초 **비블로킹**(풀스크린 금지 — 반복 피로). 5번째(Q10)는 착지 후 §7.9 책 탄생으로 이어진다.
- **색/개수 단일소스**: `src/lib/rewardPieces.ts`(`TOTAL_PIECES=5`, `pieceColor`: **무지개 순** coral(빨)→peach(주)→gold(노)→mint(초)→sky(파), `GEM_PATH`). 새 hex 금지(토큰만) — 무지개 "남·하" 토큰은 만들지 않았다(조각이 다섯이라 빨주노초파로 채워진다 · 편집장 D2-A 2026-08-05). ⚠️ 이 배열은 부록 낱말 카드와 **챗 조각 트래커·장면 보상·Q10 책 탄생이 공유**한다 — 순서를 바꾸면 피날레 색도 함께 바뀐다(`FINALE_TOKEN`이 배열 끝에서 파생).
- **위치 계약**: 힌트카드와 자리 안 겹침(위 줄) + 조각 모임은 선택 '후'라 힌트카드가 사라진 뒤(시간 분리). 헤더엔 질문 수 텍스트 + 읽어주기·음악·저장 버튼(하단 읽어주기 전용 바 제거).
- 구 `StoryBook.tsx`(코너 성장 책)는 제품 경로에서 미사용(§7.9 피날레는 완성 표지 래스터를 계속 사용) — `/_design` 갤러리에만 잔존, 후속 정리 대상.

### 7.9 SceneInterstitial **[추가]** (장면 경계 — 게임화 1단계)
`src/components/SceneInterstitial.tsx` — 장면 완성(2문항)마다 풀스크린 1.8초, 탭 스킵. 배경 `--stage-top→--stage-bottom` 그라데이션 + `/assets/scenes/{theme}-{i}.webp`(없으면 그라데이션만). 입장 시 `canvas-confetti` 버스트(색=토큰 런타임 참조 `src/lib/confettiColors.ts`, `disableForReducedMotion`) + 메시지 카드 스프링 팝(stiffness 380) + 팡파레 SFX. 패턴명: **누적-성장(collect-and-grow)** — 사용자 행동 누적이 화면 성장으로 보이는 패턴 (컨페티=글리프 파티클 `src/lib/confettiShapes.ts`).

### 7.10 MascotReaction **[추가]** (선택 직후 리액션 — 게임화 1단계)
`src/components/MascotReaction.tsx` — 선택 직후 0.8~1.2초, 마스코트 초상 키프레임 트랙(점프 squash&stretch·빙글·하트·흔들기 랜덤, 제자리 복귀 불변식) + 글리프 파티클 솟구침. 텍스트 리액션 금지(다음 say[]가 받아줌). SFX·햅틱은 `useSfx`(localStorage `lt-sfx-muted`)를 따름.

### 7.11 GameGlyph **[추가]** (게임 글리프 SVG 세트 — 이모지 대체)
`src/components/GameGlyph.tsx` + `src/lib/gameGlyphs.ts` — 파티클(star/heart/sparkle/swirl)·진행 조각(piece)·피날레 책(book)·테마 폴백(compass/wand/bond/home/sprout/leaf) 12종. 색은 토큰 그라데이션만(`hsl(var(--sky))` 등 — 새 hex 금지). **게임화 화면에서 이모지는 시각 요소로 사용 금지** — 선택지 display의 선두 이모지는 라벨에서 strip.

### 7.12 StageBackdrop **[교체]** (채팅방 테마 배경 — 게임화 2단계 피벗)
`src/components/studio/StageBackdrop.tsx` — sprout·companion 한정 풀스크린 배경 레이어(`/assets/scenes/{theme}-{i}.webp` opacity **0.92** [2026-07-26 확정 — 초안 0.16→0.55→0.78→0.92. **blur는 걸지 않는다**(일러스트가 뭉개짐), 불투명도만], 장면 전환 크로스페이드 3.2s + `page-flip` SFX, 없으면 기존 그라데이션). 채팅 UI는 StudioChatLog 그대로 — 분할 무대는 2026-07-12 사용자 판정으로 기각.

**무대 조명 3겹 [확정 · 2026-07-26 CEO]** — 농도만으로는 화면이 산만했다. 원인은 어두움이 아니라 **배경과 대화가 같은 거리에 선 것**(깊이 부재). 세 겹이 한 세트로 움직이며, 하나만 바꾸면 나머지가 대가를 치른다:
1. `.stage-air` — 배경에 공기원근 `saturate(.50) brightness(.88)` [2026-08-02 CEO 확정 — 실앱 A/B 5종 렌더 판정]. **blur 금지 원칙 유지** — 형태·선·디테일 무손실.
   - **밝기 방향이 뒤집혔다**: 옛 값은 `brightness(1.05)`로 밝기를 올렸다(공기원근 교과서). 그러나 배경은 명도 97% 아이보리(`--background`) 위에 0.92로 합성돼 이미 밝은 쪽이라, 더 올리면 배경이 앞으로 나온다 — "색·밝기가 세다"(2026-08-02)의 원인. 이제 −12%로 내려 **객석을 어둡게 하고 무대를 띄운다**.
   - **채도·밝기는 한 쌍**: −50%는 과거 반려된 −38%보다 더 낮지만, 그 반려("우유빛으로 바램")는 밝기 +5%에서의 결과였다. 창백함은 채도가 아니라 `낮은 채도 × 높은 밝기`의 곱이다. 밝기를 되돌리면서 채도만 유지하면 우유빛이 재발한다.
   - **불투명도로 대신하지 않는다**: 아이보리 위 합성이라 농도를 내리면 흰색을 섞는 것과 같아 더 창백해진다(0.92 유지 — B안 기각, 실앱 렌더로 확인).
2. `.stage-scrim` — 글이 앉는 상단(0→40%)·하단(74→100%)에만 `--background` 스크림. **가운데 40~74%는 알파 0**(그림의 주인공 자리). 상하 양쪽 = CEO "균형" 판정.
3. 머티리얼 saturate 하향 — 본문이 놓이는 면에서는 색 증폭이 역효과(§2 머티리얼 주석). `material-thick` 0.58/180% → **0.74/105%**, `material-regular` 0.66/170% → **0.80/110%**.

실측(씬 전수 137장 · 말풍선 본문 최악 대비): **6.76:1 → 9.83:1**, 중앙값 9.45 → **11.50:1**, AAA(7:1) 미달 4장 → **0장**.

**stage-air 재조정 후 재실측 [2026-08-02]** — 배경을 어둡게 하면 반투명 말풍선(흰 0.74 + 뒤 0.26)도 함께 어두워지므로 본문 대비가 **내려간다.** 그래서 값 변경과 함께 다시 쟀다. 전수 **268장**(세로+`-wide` 전부), 합성 순서를 그대로 재현한 계산 실측(`saturate → brightness → 0.92 합성 → 스크림 → 머티리얼 0.74`, blur는 블록 평균 32×16으로 근사, 말풍선이 앉는 세로 8~78% 구간의 최악값):

| | 최악 | 중앙값 | AAA(7:1) 미달 |
|---|---|---|---|
| 옛값 `.72 / 1.05` | 7.59:1 | 9.08:1 | 0장 |
| **새값 `.50 / .88`** | **7.50:1** | **8.73:1** | **0장** |

→ 대비 손실은 **0.09**, AAA는 268장 전부 유지. ⚠️ 위 137장 수치(9.83)와는 **측정 방법이 달라 직접 비교 불가**(표본 수·샘플 구간·blur 근사 방식이 다름) — 같은 방법으로 비교해야 하는 것은 이 표의 두 줄이다.

> **재현·재측정**: `node scripts/measure_stage_contrast.mjs` (`dwebp` 필요). **위 네 겹 중 하나라도 만지면 다시 돌린다** — `.stage-air`·`BACKDROP_OPACITY`·`.stage-scrim` 알파·`material-thick` 알파는 한 세트라 하나를 바꾸면 본문 대비가 함께 움직인다.

### 7.13 RotateHintOverlay **[교체 · 2026-07-18]** (동화책 전용 가로 유도 — 비차단)
> **적용 범위 축소**: 채팅(StoryStudio)에서 제거, **동화책(PreviewStory)에만** 유지 — 채팅은 세로가 몰입감이 낫다는 사용자 결정.
> **노출 조건 수정**: `min-height: 768px` 게이트 제거(→ `pointer: coarse`). iOS Safari는 주소창·탭바가 레이아웃 뷰포트를 깎아 iPhone 14 Pro Max 세로(실효 745px)조차 768 미만이라 **오버레이가 전혀 안 떴다**(실사용 리포트 + 745px 재현 확인).
> **가로 읽기 계약**: 가로 폰은 **스크롤 0** — 헤더는 `short:absolute`로 띄워 높이 0, 완료 섹션 `short:hidden`, 책은 `SHORT_CHROME_PX`(190) 예산으로 역산. 회전 시 `HTMLFlipBook`은 `key`로 remount(아래 §8.3).

`src/components/RotateHintOverlay.tsx` — 세로 폰 진입 시 "폰을 옆으로 눕히면 동화책이 커져요!" 반투명 레이어(`bg-foreground/60 backdrop-blur-sm`) + 폰 회전 글리프(`rotate-hint` keyframe, `motion-reduce:animate-none`). 노출 = `(orientation: portrait) and (max-width: 767px) and (pointer: coarse)`. 해제 = 탭 아무 곳/"이대로 볼래요"/회전 감지 → sessionStorage `lt-rotate-hint-dismissed`, 세션 1회. 장착 = **PreviewStory 전용**.

---

## 8. 화면별 스펙 (전체 흐름)

> 아래는 화면별 **to-be 스펙**만 기술한다. 현재 코드가 스펙과 어디까지 일치하는지·잔여 구현 갭은 `docs/BACKLOG.md` §UI 잔여에서 추적한다.

> 흐름: **캐릭터 만들기(3단계) → AI 대화(StoryStudio) → 플립북 읽기(PreviewStory)**. 진행 표시는 §7.6 별 트레일(캐릭터 3단계) / §7.8 이야기 조각(AI 대화 sprout·companion) / §8.3 페이지 스트립(플립북)으로 화면마다 다르다.

### 8.0 랜딩 (HomePage)
- **Hero**: h1 `font-sans font-bold` + 신뢰배지 / 우측 `BookCreationCard`↔`StoryDetailsCard`.
- **섹션 h2**: `font-sans font-semibold`.
- **후기 카드 표기**: `{childName} 작가` / `{age}세 · {relation}` — placeholder 10개, 수집 UI 없음.

### 8.1 캐릭터 만들기 — 3단계
레퍼런스: `Little Tale - Character Flow (kid-friendly)`.
- **1단계** 주인공 만들기: 작가 이름 → 주인공 종류 → 주인공 이름.
- **2단계** 그림체 고르기: shim+spin+twinkle + 캐러셀.
- **3단계** 이야기 설정(`StoryDetailsCard`): **이야기 유형** · **동화책 언어**(ko/en/ja/zh/es). 레벨 선택 UI 없음 — 런타임은 sprout 단일. 보조문: *질문은 한국어로 진행돼요. 완성된 책은 선택한 언어로 만들어져요.* CTA "이야기 시작! 🚀".

### 8.2 AI 대화 — StoryStudio
레퍼런스: `Little Tale - AI Chat (kid-friendly)` + 게임화 1단계 스펙(`docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md`).
- 마스코트 + "이야기 친구" 라벨. 읽어주기 · 타이핑 인디케이터.
- 칼럼 폭: 헤더 `max-w-3xl lg:max-w-4xl` · 채팅 로그/선택 영역 `max-w-2xl lg:max-w-4xl` — 데스크탑 좌우 여백 축소.
- 가로 폰(`short` 스크린 = landscape & max-height 520 & pointer coarse, `tailwind.config.ts` — 데스크탑 짧은 창 제외): 힌트 카드 가로형 컴팩트(`short:flex-row`, 이미지 `short:w-24`) + 헤더/로그/입력 간격 축소(`short:py-1/2`) + 회전 유도 §7.13.
- 선택지 = 그림 카드 2열(§7.5 ChoiceCards) — 자유 입력 없음(D2). 이모지 시각 요소 금지(§7.11).
- 선택 직후 마스코트 리액션(§7.10) + SFX(피치 변주)·햅틱, 장면 완성(2문항)마다 인터스티셜(§7.9, 컨페티).
- 진행 = 하단 중앙 조각 트래커 + 중앙 순간 팡(§7.8 PieceTracker/MomentReward, sprout·companion). 헤더엔 질문 수 텍스트 + 읽어주기·음악·저장 토글(하단 읽어주기 전용 바 제거, 2026-07-24).
- 무대 모드(sprout·companion): 채팅 UI 유지 + 풀스크린 테마 배경(§7.12) + 앰비언트 BGM(테마 6루프, 상시 일관 볼륨, 낭독 중 덕킹, 음소거 연동). Strong/OFF = 배경·BGM 없음.

### 8.3 플립북 읽기 — PreviewStory
- **폰트**: 책 전역 `font-sans` (`PAGE_SHELL`, 표지, 본문, 뒷표지). `font-serif` 사용 금지. 본문 조판 규격은 §2 "책 본문 조판".
- **무대**: 밝은 코랄·피치 `storybook-pattern` + 하드커버 보드(`--hardcover`, `--gold` 링). 책등 장식선 없음.
- **표지**: 삽화 원본 그대로(하단 어두운 wash 없음), 제목·저자 하단 정렬.
- **페이지 스트립** (`PageStrip` · 책 아래 한 줄) **[전면 개편 · 2026-08-04]**: 칸 하나 = 쪽 하나, 탭하면 그 쪽으로. **진행 표시는 이 하나뿐이다 — 별도 진행 바 금지.**
  - 한 줄이 넷을 동시에 말한다: **진행**(지나온 칸) · **생성**(빈 칸이 그림으로 채워짐) · **잠금**(접힌 칸) · **부록**(`--sky` 칸 + `GameGlyph`).
  - **잠긴 구간은 한 칸으로 접는다** — 미결제는 표지+무료F+접힌본문1+무료부록1+접힌부록1 = 8칸(가로 스크롤 0), 결제하면 전 칸이 펼쳐진다. 다 늘어놓으면 잠금 칸이 대부분이라 "자물쇠 벽"이 된다.
  - 접힌 잠금 칸의 목적지 = 첫 잠긴 쪽(CTA 게이트) = `resolveJumpTarget`. **부록 칸은 이 함수를 지나지 않는다** — 무료 슬롯이 본문 무료 경계보다 뒤라 통과시키면 결제 게이트로 튕긴다.
  - 칸은 `<button>` + roving tabindex(현재 칸만 탭 정지점, ←→ 이동). 좌표 계산 없음 = 스크롤과 탭이 안 싸운다.
  - **폐기**: 삽화 완성 리본(책 위) · 읽기 위치 바 · 부록 위치 바 · 보조문 `무료 미리보기 F장 · 🔒 N장 더`. 얇은 12px 선은 "여기 눌러라"를 아이에게 말하지 못했고 목적지가 숫자라 어디로 가는지도 몰랐다.
- **해금 CTA**: 스트립이 "무엇이 잠겼나", 이 버튼이 "어떻게 여나". `variant="hero"` 전폭(데스크탑). `computePreviewImageProgress`는 이 CTA 노출과 완독 카드 트리거로만 남는다 — 바를 그리지 않는다.
- **컨트롤**: ReadAloudPlayer(`font-display`) + PersonaPicker + 플립 내비. 모바일 하단 고정 바.
- **가로 폰 (읽기 모드) [확정 · 2026-07-18]**: 계약 = **스크롤 0으로 책+읽어주기가 한 화면**.
  - 치수: `computeSquareFlipDims`(폭≥768)는 vh<520에서 `(vh − SHORT_CHROME_PX 190) / DESKTOP_BOOK_SCALE`로 역산. 폭<768 소형 폰은 `computeMobileSpreadDims`가 `short` 예산(헤더 0·하단바 84·여백 16)으로 계산 — 하단바 56 과소계상이 책 상단을 12px 잘랐던 것 수정.
  - 크롬: 헤더 `short:absolute`(흐름 높이 0, 아이콘만 떠 있음)·제목 숨김, 완료 섹션 `short:hidden`, 컨트롤 간격 `short:mt-2/space-y-2/pt-2`.
  - **회전 remount [필수]**: `mobileSpread` 전환은 자식 구성을 통째로 바꿔 react-pageflip의 직접 DOM 조작이 React와 충돌 → `removeChild`/`insertBefore` NotFoundError로 **뷰어가 백지**가 됐다(기존 버그, origin/main 재현). `<HTMLFlipBook key={mobileSpread ? "spread" : "double"}>`로 remount하고 `startPage`로 읽던 위치를 잇는다.
  - 모바일 "새 이야기 만들기" CTA는 제거(세로·가로 공통) — 읽기 화면을 비운다.
  - **읽기 몰입 토글 [확정 · 2026-07-18]**: 모바일(세로·가로)에서 하단 읽기 도구를 접어 책을 키운다. 보이는 상태의 토글(`Maximize2`)은 **컨트롤 행 안 같은 라인**에 둬 별도 줄을 안 만들고, 숨긴 상태에서는 `도구 보기` pill이 우하단에 뜬다. 치수는 크롬 예산을 `44px`로 낮춰 역산 — react-pageflip은 init 시점 치수만 쓰므로 `key`에 토글 상태를 포함해 remount(위치는 `startPage`로 유지). 실측: 가로 264→385(+60%), 세로 541→605(+12%).
  - 실측: 932×430·844×390·667×375 모두 scrollHeight = 뷰포트, 읽어주기 노출. 회전 유도 §7.13.
- TTS 문장 하이라이트·IllustrationPlaceholder(§7.7) 통일도 이 화면에 적용한다.

---

## 9. 아이콘 통일 **[교체]**

> 현재: 직접 그린 SVG 라인 아이콘 + lucide 혼용, 섹션마다 스트로크 제각각.
- **시스템 아이콘은 lucide-react 단일 세트로 통일**: 스트로크 1.75~2px, 크기 20/24, 라운드 캡. 내비·컨트롤(뒤로가기, 저장, 스피커, 마이크, 재생, 타이핑 등)에 적용. **직접 그린 SVG 폐기.**
- **별/스파클/체크/재생**: clip-path 별·유니코드 대신 lucide `Star`(fill 변형)·`Sparkles`·`Check`·`Play`로 교체.
### 이모지 전면 금지 **[확정 · 2026-07-25 — 구 "기능적 이모지는 유지" 조항 폐기]**

> **UI에 렌더되는 이모지는 예외 없이 금지한다.** 구 조항은 주인공 종류(🦁🐰…)·이야기 유형을 "선택 토큰이라 장식이 아님"으로 허용했으나, 그 결과 **아이가 가장 먼저 만지는 화면**(캐릭터 만들기 1·2단계 20개)이 우리가 통제하지 못하는 그래픽으로 채워졌다. 이모지는 OS·플랫폼마다 다르게 렌더돼 **어떤 그림을 보여줄지 우리가 정할 수 없고**, 팔레트도 따르지 않으며, 라벨과 의미가 어긋나기도 한다(예: 라벨 "망토" ↔ 🦸 사람 이모지). 같은 제품의 채팅 화면은 §7.11로 이미 이모지를 금지하고 있어 규칙이 서로 반대였다.

- **대체 수단 2가지, 그 외 금지**
  - **의미를 가진 그림**(주인공 종류·시그니처 아이템·성격·낭독 목소리·상태 일러스트) → **`GameGlyph` 토큰 SVG**(§7.11). 색은 토큰 그라데이션만, 새 hex 금지.
  - **시스템 아이콘**(자물쇠·시계·카드·스피커·팔레트 등) → **lucide-react**(위 스트로크 규칙).
- **금지 범위 = 렌더되는 문자열 전부** — JSX 텍스트, 버튼/제목 라벨, `emoji:` 필드, toast 문구, 진행 배지 텍스트.
- **금지 범위 밖(=데이터·주석)**
  - **선택지 카드 원문**(`gameSlots.ts`·`companionBranchFallback.ts` 등): 선두 이모지는 `stripLeadingEmoji`가 렌더 전에 제거하므로 **UI에 안 나온다**. 저작 편의를 위한 데이터이고, 카드 `item` 단어 계약(책 조립 가드)에 묶여 있어 **임의 편집 금지**.
  - **코드 주석의 화살표·경고 기호**(`→` `⚠️` 등)는 UI가 아니므로 대상 아님.
- **신규 화면 체크**: 이모지를 쓰고 싶어지면 그 자리는 글리프가 없다는 뜻 → **글리프를 먼저 만든다.**
- **명시적 예외 1건 — 국기 [확정 · 2026-07-26]**: 동화책 언어 선택(`StoryDetailsCard`의 `LANGUAGES`)의
  🇰🇷🇺🇸🇯🇵🇨🇳🇪🇸는 **유지한다.** 국가/언어 식별은 국기가 가장 빠르고 대체할 자체 아이콘 세트가 없다.
  이 예외는 **이 한 곳뿐**이며, 다른 곳에 국기를 쓰거나 예외를 확대 적용하지 않는다.

---

## 10. 접근성 · i18n **[유지 + 강화]**
- 터치 타깃 ≥44px(`.touch-target`), 주요 CTA 48px+.
- 한글 `break-keep` 전역, `antialiased`, `.safe-bottom`.
- **읽어주기(TTS)**: 모든 이야기 텍스트/AI 버블에 제공, 재생 중 문장 하이라이트.
- **동화책 언어**: 3단계에서 5개 언어(ko/en/ja/zh/es) 중 선택 → 완성 20페이지 본문·표지 텍스트 생성 언어. **질문·AI 대화는 한국어 고정.** 카피는 아이 눈높이(존댓말·다정한 말투).
- 색상 대비: 본문 텍스트는 `--ink`/`--foreground`로 확실한 배경 위 대비 확보(장식 위 저대비 색상 텍스트 금지).
- **모바일 가로 오버플로 금지 (2026-07-22 신설 — 실증: 힌트카드 확대·저장/로그인 팝업 우측 침범)**:
  - **팝업/다이얼로그/오버레이**는 뷰포트 폭 clamp가 베이스 책임 — `ui/dialog.tsx`가 `w-[calc(100%-2rem)]`로 좌우 16px gutter를 보장한다. **소비처에서 `w-full`·`mx-*`로 재정의 금지** — fixed+translate 중심 배치에서 margin은 폭을 줄이지 않고 중심을 밀어 한쪽이 뷰포트를 뚫는다.
  - **transform 확대 연출**(scale·translate)은 레이아웃 밖이라 overflow 계산에 안 잡힌다 — 확대분이 컨테이너 여백(gutter)을 넘지 않는지 **최소 뷰포트 320px 기준으로 계산해 주석에 남길 것**, 또는 `overflow-hidden` 부모 안에서만.
  - 새 고정폭(`w-[NNNpx]`)·`sm:max-w-*`(모바일 미적용) 컴포넌트는 360px에서 넘치지 않는지 확인 후 도입.

---

## 11. 확인하지 않음 / 범위 밖
- `.dark` 다크모드: 미정의(설정만 존재). 이번 버전 없음 → 라이트 토큰만.
- `src/App.css`: Vite 스타터 잔재, 디자인 토큰 아님.
- 브랜드 일러스트 토큰(기능 이모지 대체): 별도 과제.
- 실제 AI 코팅 파이프라인/모델: 디자인 범위 밖(placeholder만 규정).

---

## 12. 사운드 팔레트 **[확정 · 2026-08-03 편집장 청취 선택]**

> 원칙: **아이 손이 닿는 모든 곳이 소리로 대답한다** (닌텐도 문법 — `PRODUCT.md` §경험 품질 기준).
> 시작은 첫 터치 후(브라우저 자동재생 정책상 강제) · 전역 뮤트 토글 상시 노출 · 뮤트 시 발화 0.

**확정 팔레트 (4곳)** — 청취 원형(합성 레시피 포함) = `scripts/sound_board.html` (30안 중 편집장 청취 선택). 2026-08-03 **전수 실측 청취**로 10 → 7, 2026-08-05 입장음 ① 폐지로 6, 같은 날 **동화책 화면 = 배경음악만** 판정으로 ⑦⑨ 폐지 → **4**:

| # | 위치 | 확정안 | 성격 |
|---|---|---|---|
| 2 | 힌트 카드 탭 | 물방울 | 하강 플링크 — **팔레트에서 가장 큰 챗 소리**(아래 크기 규칙) |
| 5 | 페이지 넘김 | 하프 이슬 | 오르골 2방울 — **고음 노이즈(쇳소리) 금지**. 종이 성분은 폐지 |
| 8 | 결제 성공 (부모) | 차임 2음(상행) | 솔→도 — 짧고 신뢰감 (토스 문법) |
| 10 | 책장 카드 탭 (이어하기) | 팡파레 마중 | **재방문 = 축제** — 화려하게 (편집장 확정) |

**동화책 화면(`PreviewStory`)의 소리 계약 [확정 · 2026-08-05 편집장]**: 이 화면에서 나는 소리는 **배경음악 + 넘김음 + 사용자가 누른 목소리(낭독·부록 낱말)** 뿐이다. 읽는 화면에 테마 BGM을 깐 뒤(§S1)로 그 위에 효과음을 겹치면 **음악 층이 둘**이 된다 — 새 큐를 이 화면에 붙이려면 먼저 "배경음악만"이라는 이 줄을 고쳐야 한다.

**폐지 (번호는 재사용하지 않는다)**: ③ 내 답 보내기 · ④ 친구 답 도착 · ⑥ 그림 완성(붓 마무리) · 종이 넘김 3겹 합성(`paperFlipSfx.ts`, 파일째 삭제) · 캐릭터 초상 공개(`fragment-embed` 재사용분) — 이상 2026-08-03 청취 판정. **① 입장 로고음(별가루 상승) · ⑦ 생성 대기 앰비언트(마법 가루 아르페지오) · ⑨ 해금 팡파레 — 2026-08-05 편집장.** 사유는 하나로 모인다 — **한 사건에 한 소리, 화면이 이미 말하는 것에는 소리를 얹지 않는다. 그리고 배경음악이 흐르는 화면 위에는 층을 더 얹지 않는다.** 챗 한 턴에 네 소리(도착·등장·탭·보내기)가 겹쳐 대화를 덮었고, 넘김은 한 권에 스무 번 나는 마찰음이었다. ①은 챗 진입을 무대 BGM이 이미 열어 주는데 그 위에 겹쳤다. ⑦은 **팔레트 유일의 루프**로 읽는 화면 BGM 위에서 수십 초를 함께 울렸고(기다림은 조각 극장이 말한다), ⑨는 컨페티·토스트·결제 성공음 ⑧에 이은 같은 사건의 **세 번째 화자**였다 — 계속 울리는 배경음을 남기고 한 번 울고 마는 효과음을 뺀다.

- **크기 규칙 (실측 기준, 2026-08-03)**: **아이가 한 행동이 화면이 한 일보다 커야 한다.** 실측에서 카드 등장(−20.8dB)이 카드 탭(−29.6dB)보다 9dB 컸다 — 손이 닿은 쪽이 더 조용한 역전. 등장을 −1.5dB 낮추고(`sfxCore.SFX_VOLUME`) 탭을 3.1배 올려 뒤집었다. 새 소리를 넣을 땐 **행동음보다 크지 않은지** 먼저 잰다.
- **일관성 축**: 챗은 물방울 하나(2)로 줄었고, 완료·재방문(8·9·10)이 화려 축 — 잦은 소리는 작고 하나, 드문 소리는 화려하게.
- **구현 = Web Audio 합성, 자산 0개** (스프린 결정 2026-08-03): `src/lib/uxSfx.ts`가 위 4곳 전량. 레시피는 청취 원형(`scripts/sound_board.html`)의 이식이라 **들은 것이 곧 제품 소리**다 — **음정·길이·엔벨로프는 임의로 "개선"하지 않는다. 음량은 예외**(위 크기 규칙대로 편집장 판정으로만 조정). 선례 = `gameAudio.ts`. 배선 진실 = `uxSfxWiring.test.ts`의 `WIRED`/`RETIRED`/`NOT_YET_WIRED`.
- **교체 2건 (기존 확정을 덮는 결정 — 명시 기록)**: ⑴ 카드 탭 mp3 `card-select`(2026-07-12 확정) → 물방울 합성. 겹쳐 울리면 뭉개지므로 mp3 호출을 빼고 **햅틱만** 남겼다. ⑵ 해금 차임 `scene-complete` 재사용 → 전용 팡파레.
- **과다발화가 이 팔레트의 최대 위험**(실사고 2건, 검수 2026-08-03): 새 큐를 더할 땐 **몇 번 우는가**를 먼저 답할 것. **루프 큐는 현재 0개다**(⑦ 폐지) — 다시 만든다면 정지 핸들 반환 + 소비처 cleanup 계약을 함께 되살려야 한다(안 끄면 다음 화면까지 따라간다). 입장음 ①은 "게이트 뒤에서만" 계약으로 이 위험을 막고 있었으나 2026-08-05 폐지 — 다시 넣는다면 같은 위치 계약이 다시 필요하다.
- **제스처 밖에서 우는 큐는 축복 엘리먼트로** (2026-08-05): mp3 큐(`useSfx`)는 원래 "탭 시점 재생"만 가정해 `new Audio()`를 썼는데, 조각 착지음·장면 완성음은 탭이 아니라 **애니메이션 콜백/타이머**에서 운다 → iOS가 거부한다. `audioUnlock`의 전용 SFX 풀에서 빌려 쓴다(낭독 풀과 분리 — 섞으면 목소리가 잘린다).
- **햅틱**: iOS 웹 미지원으로 보류(P2) — §6 모션 언어 + 소리가 촉각을 대신한다.
- **미결**: 낭독(TTS) 목소리 톤.
