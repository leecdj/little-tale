# 랜딩 리파인 (색·물결·애니메이션) — 설계 스펙

**작성일:** 2026-07-02
**브랜치:** `feat/landing` (기존 랜딩 T1-5 위에 이어서)
**타겟:** 목업 `Little Tale - Landing (2b Storybook Spreads)` + [`docs/DESIGN.md`](../../DESIGN.md)
**선행:** `2026-07-01-landing-redesign-design.md` (hero=카드·4스프레드·초록톤 완료)

---

## 1. 목표
랜딩을 목업에 더 가깝게 마감: (R1) 색·레이아웃 정합 + Footer 사업자정보, (R2) 3종 애니메이션 이식·리스킨. **핵심 로직(퍼널·결제·AI) 무터치 = 표현만.**

## 2. 범위
**포함**: HomePage.tsx + 공용 Footer.tsx + 신규 애니 컴포넌트 3 + tailwind(marquee keyframe) + framer-motion 설치.
**제외**: BookCreationCard/StoryDetailsCard 내부(캐릭터플로우 spec), 다른 화면.

## 3. 안전 실행 구조 (게이트)
- spec 확정 → **design-reviewer 1회**(구현 전).
- 스텝별 독립 커밋 + typecheck 그린(한 스텝 롤백 가능).
- **R1 끝 / R2 각 애니 후 시각 체크포인트**(dev+모바일+목업) — 애니 품질은 눈으로만 판정.
- 전체 끝 **reviewer 1회** + **audit 재실행**(랜딩 위반 0 증명).
- 원칙: 위험 안 쌓기(R1→체크→R2), G(stagger)는 R2 마지막.

## 4. 공통 원칙 — "이식·리스킨, 복붙 아님"
외부 3 컴포넌트는 자기 스타일(각진 카드·아바타 사진·muted)을 가짐. **애니 메커니즘만 추출 → 우리 토큰/카드 스타일로 재입힘.** 리뷰 텍스트 전부 새 한국어. 하드코딩 hex/hsl 금지(토큰만).

---

## R1 — 색·레이아웃 (저위험)

### R1-A: Hero CTA 버튼 제거
- Hero 좌측 "무료로 시작하기"(`variant="hero"`)·"어떻게 만드나요"(outline) 두 Button 제거 — 카드가 hero 우측에 있어 중복. (모바일=카피 아래 카드가 바로 옴.)
- `scrollToCreation`이 이 두 버튼에서만 쓰였는지 확인 후 미사용이면 정리(하단 CTA는 유지 → scrollToCreation 유지 가능).

### R1-B: 초록 배경 섹션의 코랄 → mint 톤
초록 밴드(`bg-secondary/15`) 위에 코랄 요소가 튀는 것 정리. **해당 섹션 한정** 코랄→mint/secondary:
- 3걸음 섹션: 스텝번호 배지(`bg-primary`)·상단 accent bar(`bg-primary`)·"자동 생성" 메타(`text-primary`)·SVG(`--primary`) → `--secondary`(또는 `--mint`) 톤.
- 후기 섹션: 별점(`text-primary fill-primary`) → `text-mint fill-mint`(또는 secondary).
- ⚠️ 흰 배경 섹션(가치·FAQ)의 코랄은 유지(브랜드색). **초록 밴드 위에서만** mint.

### R1-C: Footer 진녹 + 사업자 정보 (전 페이지 공용)
`src/components/Footer.tsx` — 배경을 **진한 초록**으로. mint(68% L)는 밝아서 부족 → `bg-secondary-foreground`(155 50% 15% = 다크 세이지) 배경 + 밝은 텍스트, 또는 신규 `--forest` 토큰. **실제 사업자 정보 추가**(통신판매업 법적 공개 요건):
```
상호: 리필(Refeel)
대표자: 이주은
사업자등록번호: 694-01-04225
통신판매업신고번호: 제2026-서울마포-0612호
주소: [비공개 주소]
전화: [비공개 전화번호]
```
> Footer는 전 페이지 공용 → 모든 화면 하단이 진녹으로 통일(사용자 승인). 저위험(표현).

### R1-D: 물결(wave) 섹션 구분 + 하단 CTA 진녹
- 섹션 사이 직선 경계 → **물결 SVG 구분자**(목업). 신규 `src/components/WaveDivider.tsx`(props: `color`, `flip?`) — 위/아래 섹션 배경색을 채워 자연스럽게. 초록 밴드 진입/이탈에 배치.
- 최종 CTA 밴드(`:481` 근처, 현재 `bg-gradient-to-br from-primary/6...`)를 **진녹 배경**(Footer와 같은 다크 세이지)으로.

---

## R2 — 애니메이션 (이식·리스킨, 시각 체크 본체)

### R2-E: 후기 marquee (10개)
- 현재 3-카드 grid(`:354-386`) → **가로 marquee**(자동 흐름). 카드 **우리 스타일 유지**(이니셜 원·별점·이름/세). 별점 mint(R1-B).
- 신규 `src/components/TestimonialsMarquee.tsx` — 이식: `animate-marquee` + 배열 ×N 복제로 seamless loop + hover 일시정지 + 좌우 페이드 그라데이션. **avatar/사진 불필요**(이니셜). tailwind에 `marquee` keyframe 추가.
- 모바일: 카드 폭 `max-w-[260px]` + 자동 흐름 유지 + 좌우 페이드.
- **후기 10개** (아래 §5).
- 섹션 헤더("부모님 후기")·초록 밴드 유지.

### R2-F: Hero 제목 온-로드 리빌 (framer-motion)
- "우리 아이가 직접 만드는 / 세상에 하나뿐인 동화책"에 **페이지 로드 시 단어 순차 페이드+살짝 상승**. ⚠️ 주신 `text-reveal`(스크롤 200vh)은 히어로에 안 맞음 → **온-로드 stagger**로 이식.
- `framer-motion` 설치. `motion.span` per 단어 + `staggerChildren`. 그라데이션 강조("세상에 하나뿐인")는 유지.
- 레이아웃 불변(리빌은 opacity/translateY만). `prefers-reduced-motion` 시 즉시 표시.

### R2-G: 샘플 갤러리 stagger (데스크탑) + embla (모바일)
- 현 `SampleSpreadGallery`(grid+Dialog) → **stagger 캐러셀**로 교체. 우리 4 북커버 이미지·**부드러운 라운드 카드 스타일 유지**(주신 컴포넌트의 각진 clip-path·하드섀도 **버림**).
- 데스크탑: 가운데 카드 크게 + 양옆 회전·오프셋 스택 + prev/next + 클릭 회전. 이식: position 수학·`handleMove`·transform. 우리 토큰으로 리스킨.
- 모바일: `embla-carousel-react`(설치됨) 스와이프 — 가운데 1장 + 양옆 peek(1.2장). 안 터지게 overflow-hidden.
- 클릭 시 확대(라이트박스)는 유지 여부 = 구현 중 판단(중앙 카드가 이미 큼 → 생략 가능).

---

## 5. 후기 10개 (한국어, 새로 작성 — fake 예시 대체)
각 `{ text, name, detail }`. 세대·각도 다양(창의·표현·읽기·완주·재구매·선물·언어·몰입·감동·안전):
1. "아이가 직접 만든 이야기가 책이 되니까 자기 걸 자랑스러워해요. 매일 잠자리에서 읽어달래요." — 수진 님 · 6세 엄마
2. "질문에 답하면서 아이 상상력이 확 살아나요. 제가 생각 못 한 전개를 만들더라고요." — 민호 님 · 7세 아빠
3. "말수 적던 아이가 자기 이야기라 그런지 표현이 부쩍 늘었어요." — 지은 님 · 5세 엄마
4. "30분이 순삭이에요. 아이가 끝까지 집중하는 걸 처음 봤어요." — 현우 님 · 6세 아빠
5. "첫 권 받고 바로 두 번째 만들었어요. 캐릭터를 아이가 정하는 게 핵심인 듯." — 유나 님 · 8세 엄마
6. "할머니 생신 선물로 손주 주인공 동화책을 드렸더니 우셨어요." — 소연 님 · 7세 엄마
7. "영어 버전도 만들 수 있어서 자연스럽게 두 언어를 접해요." — 재현 님 · 6세 아빠
8. "그림이 매 장면 예뻐서 진짜 그림책 같아요. PDF라 태블릿으로 바로 봐요." — 하늘 님 · 5세 엄마
9. "AI가 만든다고 걱정했는데, 내용이 아이에게 딱 맞고 안전했어요." — 다은 님 · 7세 엄마
10. "아이가 '내가 작가야'라고 말할 때 그 표정이 최고예요." — 준서 님 · 8세 아빠

## 6. 신규/변경 파일
| 파일 | 작업 |
|---|---|
| `src/pages/HomePage.tsx` | R1-A/B/D · R2-E/F/G 배선 |
| `src/components/Footer.tsx` | R1-C 진녹+사업자정보 (전역) |
| `src/components/WaveDivider.tsx` | 신규 R1-D |
| `src/components/TestimonialsMarquee.tsx` | 신규 R2-E |
| `src/components/HeroTitleReveal.tsx` | 신규 R2-F (framer-motion) |
| `src/components/SampleSpreadStagger.tsx` | 신규 R2-G (SampleSpreadGallery 대체) |
| `tailwind.config.ts` | marquee keyframe/animation |
| `src/index.css` | (필요 시) `--forest` 다크그린 토큰 |
| `package.json` | framer-motion 설치 |

## 7. 전역 제약
- Tailwind+shadcn+cva/cn. 토큰만(하드코딩 금지, 컬러그림자 §5 예외).
- 애니 3종 = 외부 로직 이식 + 우리 스타일 리스킨(각진/아바타/muted 버림).
- 핵심 로직 무터치. 프리미티브/카드 API 무변경.
- `prefers-reduced-motion` 존중(리빌·marquee·stagger 정지/축소).
- typecheck(tsconfig.app.json) + `npm test` 그린. 화면은 시각 체크포인트가 게이트.
- 브랜치 격리, main 직접 머지/배포 금지.

## 8. 완료 정의
- R1: 버튼제거·초록톤·Footer(진녹+사업자정보)·물결 반영, 목업 정합.
- R2: 후기 marquee(10)·제목 리빌·샘플 stagger(+모바일 embla) 동작·매끄러움(시각 확인).
- framer-motion 설치, marquee keyframe 추가.
- HomePage 위반 0(audit 재실행). 다른 화면 0-터치(Footer 제외=의도된 전역).
- design-reviewer + reviewer 통과 + 시각 체크포인트 통과.
