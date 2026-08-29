# 랜딩 게임 시연 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 랜딩에 실플레이 영상 3편으로 된 게임 시연 섹션을 추가한다 — 게임 노출이 현재 0건이다.

**Architecture:** 이미 있는 검수 라우트 `/game-demo?slot=`에 주인공 파라미터 하나만 뚫고, playwright로 모바일 세로 뷰포트를 녹화한다. 랜딩 컴포넌트는 `ChoiceDemo`의 문법(뷰포트 진입 시 시작 · 한 바퀴 뒤 정지 · reduced-motion 정지)을 그대로 승계한다. 카피는 별도 lib 파일에 두어 `node --test`가 금칙어와 숫자 정합을 지킨다.

**Tech Stack:** React 18 + TS + Tailwind · playwright(devDep, 캡처 전용) · ffmpeg 8.1.2(로컬) · 테스트 = `node --test`(로직) + vitest/jsdom(컴포넌트)

**Spec:** `docs/superpowers/specs/2026-08-29-landing-game-demo-design.md`

## Global Constraints

- **브랜치**: `feat/landing-game-demo`. `main` 직접 커밋 금지(절대룰 #9). 본인 머지 금지.
- **Edge Function 변경 0건** — 이 작업은 프런트 전용이다. `supabase functions deploy` 하지 않는다.
- **하드코딩 hex·폰트 금지** — `docs/DESIGN.md` 토큰만(`bg-peach/25`, `text-foreground` 등).
- **카피 금칙 4종** (스펙 §5): ①아이가 "배경"을 고른다는 서술 ②학습 효과 주장 ③후기 형식(별점·이름·나이·"후기"·"진짜") ④무조건적 종료 약속("45초 안에 끝나요").
- **확정 카피** — 제목 `이야기가 막힌 순간, 아이가 직접 해요` · 보증 줄 `한 판은 45초를 넘지 않아요. 언제든 건너뛸 수 있어요` · 배지 `24종 게임`.
- **확정 3슬롯 (순서 그대로)**: `adventure.2`(sparkle · 낮의 들판) → `adventure.0`(dodge · 새벽 오솔길) → `friendship.3`(catch · 소풍 언덕).
- **영상 규격**: 무음 · webm(VP9) + mp4(H.264) · 폭 540px · 편당 ≤12초 · 3편 합계 ≤1.8MB · poster jpg ≤60KB.
- **검수**: 비자명 변경이므로 커밋 전 `reviewer` 에이전트 1스폰(편집장 허용 2026-08-29). 커밋 트레일러 `Reviewed-by: reviewer (PASS)`.
- **커밋 메시지**: 한국어 `type(범위): 요약`. 절대 `--no-verify` 금지.

---

## 🔴 실행 중 바뀐 것 — 아래 태스크 본문의 예시 코드보다 **이 절이 우선**이다

플랜을 쓴 뒤 편집장 판정과 실측으로 여러 가지가 바뀌었다(2026-08-29). 태스크 본문의 코드 조각은
착수 시점 스냅샷이라 지금 코드와 다르다 — **실제 계약은 소스와 이 절이다.**

| # | 플랜 원안 | 실제 | 왜 |
|---|---|---|---|
| 1 | 3슬롯 = `adventure.2` · `adventure.0` · `friendship.3` | **`nature.2` · `growth.2` · `adventure.0`** | 스틸을 보고 편집장이 교체. 엔진도 조작도 셋 다 갈린다(쓸기·박자 탭·폴짝)이고 주인공이 3편 중 2편에 선다 — 주인공을 렌더하는 엔진은 8개 중 `dodge`·`rhythm`·`slide` 셋뿐이다 |
| 2 | 영상 한 벌 · `clipSrc(slot, ext)` | **가로·세로 두 벌** · `clipSrc(slot, variant, ext)` | 데스크탑 촬영본을 크롭해 모바일로 쓰려 했으나 **피하기가 무너진다** — 주인공이 화면 왼쪽 고정이고 장애물이 오른쪽에서 와서, 가운데를 자르면 주인공이·왼쪽을 자르면 장애물이 사라진다(실측) |
| 3 | 세로 촬영 = 실기기 390×844 | **390×620** | 9:19.5면 랜딩 세로를 476px 먹는다. 게임이 `h-full`이라 짧은 프레임에 스스로 다시 배치한다 → 350px |
| 4 | 배치 = 챗 시연 다음 | **챗 시연 다음** (그대로) | 한 번 부록 뒤로 옮겼다가 같은 날 되돌렸다. 옮긴 이유(«게임이 앞에 나오면 교육적인 것이 묻힌다»)는 **카피가 진다** — 그래서 제목이 «게임이 있다»가 아니라 «고르기만 하지 않아요»다 |
| 6 | 주인공 = 새로 생성한 3D 초상 | **힌트 카드 823장의 그 아이**(`adventure.advance.2.webp`) | 옷은 같아도 머리색(진갈색 vs 주황)·화풍(3D vs 2D 플랫)이 달라 랜딩에서 다른 아이로 보였다. 생성기(`gen_capture_hero.mjs`)는 삭제 — 되살리려면 git |
| 7 | 보증 줄 = «한 판은 45초…언제든 건너뛰기» | **«딱 한번, 24종 게임이 아이 선택에 따라 나와요»** (편집장 원문) | 시간·출구를 앞세우면 방어적으로 읽힌다(편집장). 시간 대신 **빈도**로 답한다 — «딱 한번»은 24슬롯이 전부 `afterQuestion: 5`라 참이다. 금칙 ④는 조건부로 남겼다(시간을 말하면 «한 판» 한정 강제) |
| 9 | 제목 = AI 초안 | **«고르기만 하지 않아요. 직접 문제를 해결해요.»** (편집장 저작) | 바로 위 챗 시연이 «고르면 다른 책이 나온다»를 증명하므로, 제목이 그 선택을 손으로 받는다. 폰에서 어절이 아니라 **문장 경계**에서 끊기게 `titleParts`로 나눴다 |
| 8 | 금칙 4종 | **5종** | «아이가 만든 주인공이 게임에 나와요»를 추가로 막는다 — 주인공을 렌더하는 엔진이 8개 중 셋뿐이라 **24슬롯 중 13개(54%)**에서만 참이다(실측) |
| 10 | — | «게임이 아이 선택에 따라 나온다»에 대한 AI 이견은 **편집장이 기각** | seed가 랜덤이라 절반이 부정확하다는 이견을 냈고 «내가 준 문구 그대로»로 닫혔다. 기각 기록은 `gamePlayDemoCopy.ts`의 `guarantee` 주석 — **재론 금지** |
| 11 | 재생 = **3편 순차 → 한 바퀴 뒤 정지**(WCAG 2.2.2) | **고른 한 편만 `loop`로 무한 반복 · 자동 전환 없음** | 편집장 판정(머지 후 2차): «버튼이 눌린 것만 시연» · «계속 움직여야 해, 끊기지 않고 무한재생하듯이». 스치듯 보는 사람에게 정지 화면으로 보이던 문제. **WCAG 완화가 «뷰포트 진입»과 «reduced-motion» 둘로 줄었다** — 알고 한 거래다 |
| 12 | 섹션 배경 = **B 피치**(`bg-peach/25` + 물결 두 개) | **크림(페이지 기본) · 물결 없음** | 편집장 «게임 배경색을 “이런 동화책이 완성돼요” 배경색과 동일하게». 같은 색이면 물결은 이음매가 아니라 **크림 위에 뜬 주황 띠**가 된다(과정 섹션의 “내용 없는 크림 띠 56px”과 같은 사고) — 그래서 `bg`와 물결 둘을 **함께** 걷어냈다 |
| 13 | 3슬롯 중 `growth.2`(미술실·rhythm) | **`nature.1`(민들레 꽃밭·sparkle)** | 편집장 «민들레 홀씨 터뜨리는 그 게임». 터뜨리는 쪽은 `nature.1`이다(카드 B «홀씨 톡톡 터뜨리며 가자»); 같은 홀씨 스킨의 `adventure.2`는 «후~ 불기/살랑»이라 지목한 동작이 아니다. 🔴 **주인공이 서는 편이 2→1편**으로 줄었다(rhythm이 빠져서) — 금칙 ⑤가 더 중요해졌다 |
| 14 | `SETTLE_MS = 3600`이면 진입 시연이 잘린다 | **7000** | 편집장 «게임 시연 안의 시연이 있는 장면은 없애자». 프레임 실측으로 nature.2 첫 1초가 어두워진 세상 + «쓱! 하면 모여!» 자막이었다. 진입 시연 총길이는 `GAME_OPEN_MS 450 + DEMO_START_DELAY_MS 2000 + DEMO_MS 3900 = 6350` — 3600은 «뜸»까지만 덮었다. 아울러 sparkle은 목표물이 흘러다녀 고정 좌표로 못 맞히므로 캡처가 `data-alive`에서 **좌표를 읽는** `probe` 제스처를 쓴다 |
| 15 | 촬영 = playwright `recordVideo` · 25fps · 예산 «세 편 합 1.8MB» | **연속 스크린샷 + 게임 시계 늦추기 · 30fps · 예산 «편당 1.2MB»** | 편집장 "빛도 그렇고 어두웠다가 지지직거리고 화질이 굉장히 별로". 원인 셋 다 `recordVideo` 때문이었다 — ①캔버스가 CSS 뷰포트에서 막혀 레티나에서 **0.59×로 늘려 쓰고** 있었다 ②VP8 845kbps로 이미 눌린 것을 다시 눌렀다(이중 압축) ③그래서 방울의 별 반짝임이 흰 얼룩이 됐다. `page.screenshot()`만 DPR을 따르고, fps 부족은 rAF의 ts를 0.35배로 흘려 **게임을 늦춰** 넘었다(유효 91fps). 예산은 애초에 단위가 틀렸다 — `preload="none"`이라 방문자는 한 편만 받는다 |
| 16 | 성공 플래시 = 있는 그대로 | **랜딩 영상에서만 뺀다** | 편집장 "점프할 때마다 어두워졌다가 환해졌다가". 두 게임이 성공 순간 화면 전체를 흰색으로 번쩍인다(`data-fx="flash"`). 급변 프레임 13%(옛 배포본) → 8%(플래시 유지) → **1%**(제거). 두 벌을 보이고 편집장이 «번쩍임만 뺀 것»을 골랐다. 🔴 **게임은 안 건드린다** — 보상은 받는 사람이 있어야 보상이고, 랜딩엔 누르는 아이가 없다. 덤으로 파일이 20% 가벼워진다(783→655KB) |
| 5 | 썸네일 = 텍스트 알약 · 수치 = 알약 배지 | **포스터 썸네일 + 작은 점** · 수치 배지는 **삭제**(`badge` 필드·렌더·대조 테스트 셋 다) | 편집장 "안 이쁘다". 마감 언어가 «두꺼운 색 테두리 + 옅은 채움 금지 · 상태는 채움 강도로»다. 숫자 24는 보증 줄 안으로 들어가 한 페이지에 두 번 나오지 않게 했다 |

그 밖에 캡처 하네스에서 잡은 버그 셋(playwright glob이 주소창 URL에 걸림 · `recordVideo.size`
하드코딩 · 캔버스가 뷰포트보다 크면 업스케일 대신 회색)과 보안 화이트리스트 2회 재작성은
각 커밋 메시지에 남겼다.

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/qaCharacter.ts` **(생성)** | `?character=` 파싱 + 화이트리스트. `qaSeed.ts`와 같은 자리·같은 모양 |
| `src/lib/qaCharacter.test.ts` **(생성)** | 위 파서의 계약 — 외부 URL 거부 |
| `src/pages/GameDemo.tsx` **(수정)** | 하드코딩된 주인공을 파라미터로 갈아끼울 수 있게 |
| `scripts/gen_capture_hero.mjs` **(생성)** | 캡처용 주인공 초상 1장 생성(Gemini) |
| `scripts/capture/hero.webp` **(생성·산출물)** | 그 초상. `public/`이 아니라서 번들에 안 들어간다 |
| `scripts/capture_game.mjs` **(생성)** | playwright 녹화 + ffmpeg 인코딩. 슬롯·입력 타이밍이 여기 상수로 산다 |
| `public/assets/landing-game/*.{webm,mp4,jpg}` **(생성·산출물)** | 영상 3편 + 포스터 3장 |
| `src/lib/gamePlayDemoCopy.ts` **(생성)** | 제목·보증 줄·배지·3편 메타. **문자열의 단일 출처** |
| `src/lib/gamePlayDemoCopy.test.ts` **(생성)** | 금칙 0건 · 배지 숫자 == `GAME_SLOTS` 개수 · 슬롯 키 실존 |
| `src/components/GamePlayDemo.tsx` **(생성)** | 섹션 본체 — 화면 1 + 썸네일 3 |
| `src/components/GamePlayDemo.test.tsx` **(생성)** | 한 바퀴 뒤 정지 · reduced-motion 정지 |
| `src/pages/HomePage.tsx` **(수정, 581행 부근)** | 섹션 배치 + 물결 한 쌍 |

---

## Task 1: `?character=` 파라미터 — 캡처가 진짜 주인공을 태울 수 있게

**Files:**
- Create: `src/lib/qaCharacter.ts`
- Test: `src/lib/qaCharacter.test.ts`
- Modify: `src/pages/GameDemo.tsx` (`DEMO_CHARACTER_SRC` 사용처)

**Interfaces:**
- Consumes: 없음
- Produces: `characterFromSearch(search: string): string | null` — Task 3의 캡처 스크립트가 이 계약에 기대 URL을 만든다.

**왜 화이트리스트가 필요한가**: `/game-demo`는 DEV 게이트가 없는 공개 라우트다(그 파일 주석 — "아이와 실기기에서 열어봐야 답이 나온다"). 파라미터를 그대로 `<img src>`에 흘리면 임의의 외부 이미지를 우리 도메인 화면에 띄울 수 있다. **같은 출처 절대경로만** 받는다.

🔴 **프리픽스 검사로 하지 말 것** — 초안이 `startsWith("/")` · `!startsWith("//")` · `!includes("..")` 셋으로 막았는데 `/\\evil.example.com/x.png`가 **셋을 전부 통과했다**(reviewer 실측 2026-08-29). WHATWG URL은 http(s)에서 경로 선두의 `\\`를 `/`로 정규화하므로 브라우저는 그걸 외부 호스트로 읽는다. 문자열 규칙을 더하는 방식은 변형이 계속 나온다 — **브라우저와 같은 파서**에 태워 호스트가 바뀌는지로 판정한다.

- [x] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/qaCharacter.test.ts`:
```ts
import test from "node:test";
import assert from "node:assert/strict";
import { characterFromSearch } from "./qaCharacter.ts";

test("같은 출처 절대경로만 통과한다", () => {
  assert.equal(characterFromSearch("?character=/__capture/hero.webp"), "/__capture/hero.webp");
  assert.equal(characterFromSearch("?slot=adventure.2&character=/a/b.png"), "/a/b.png");
});

test("외부 URL은 거부한다 — 공개 라우트에 남의 이미지를 띄우지 않는다", () => {
  assert.equal(characterFromSearch("?character=https://evil.example/x.png"), null);
  assert.equal(characterFromSearch("?character=//evil.example/x.png"), null);
  assert.equal(characterFromSearch("?character=data:image/png;base64,AAAA"), null);
  assert.equal(characterFromSearch("?character=../../etc/passwd"), null);
});

test("없거나 비면 null — 호출부가 기본 주인공을 쓴다", () => {
  assert.equal(characterFromSearch(""), null);
  assert.equal(characterFromSearch("?character="), null);
  assert.equal(characterFromSearch("?character=%20%20"), null);
});

/** 🔴 회귀 — 프리픽스 검사 셋을 전부 통과하던 실제 우회(reviewer 2026-08-29) */
test("백슬래시 정규화 우회를 막는다 — 브라우저는 /\\host 를 //host 로 읽는다", () => {
  assert.equal(characterFromSearch("?character=/\\evil.example.com/x.png"), null);
  assert.equal(characterFromSearch("?character=/\\/evil.example.com/x.png"), null);
});

test("퍼센트 인코딩된 상위 이동도 막는다 — 정규화 뒤로 판정한다", () => {
  // 같은 출처로 접히므로 **허용**이 맞다 — 파일시스템이 아니라 HTTP 경로다
  assert.equal(characterFromSearch("?character=/%2e%2e/%2e%2e/etc/passwd"), "/etc/passwd");
});

test("정규화 결과를 돌려준다 — 소비부가 다시 해석할 여지를 없앤다", () => {
  assert.equal(characterFromSearch("?character=/a/./b.png"), "/a/b.png");
  assert.equal(characterFromSearch("?character=/assets/hero.webp?v=2"), "/assets/hero.webp?v=2");
});

/**
 * 🔴 회귀 — 백슬래시 **없이** 뚫리던 이중 파싱 우회(reviewer 2차 실측 2026-08-29).
 * `/..//evil…`은 1차 리졸브에서 origin이 그대로인데(path-absolute로 들어가 경로 중간의 `//`가
 * authority로 안 읽힌다) dot-segment가 접히며 pathname이 `//evil…`이 된다. 그 반환값을
 * 소비부(`img.src`)가 다시 파싱하면 protocol-relative로 외부 호스트가 된다.
 */
test("정규화 결과를 다시 파싱해도 외부로 안 나간다 — 이중 파싱 우회", () => {
  assert.equal(characterFromSearch("?character=/..//evil.example.com/x.png"), null);
  assert.equal(characterFromSearch("?character=/./..//evil.example.com/x.png"), null);
  // ⚠️ 반대 케이스 — 슬래시가 **하나**면 같은 출처 경로로 접혀서 안전하다(실측).
  //    위험 조건은 "호스트처럼 생긴 경로"가 아니라 **정규화 후 선두 슬래시 2개**뿐이다.
  assert.equal(characterFromSearch("?character=/..\\evil.example.com/x.png"), "/evil.example.com/x.png");
});
```

- [x] **Step 2: 실패를 확인한다**

Run: `node --test src/lib/qaCharacter.test.ts`
Expected: FAIL — `Cannot find module './qaCharacter.ts'`

- [x] **Step 3: 최소 구현**

`src/lib/qaCharacter.ts`:
```ts
/**
 * [QA/캡처] URL `?character=` → 게임 데모의 주인공 스프라이트 경로.
 *
 * `/game-demo`는 DEV 게이트가 없는 공개 라우트라(그 파일 주석) 값을 그대로 `<img src>`로
 * 흘리면 임의의 외부 이미지를 우리 화면에 띄울 수 있다. 그래서 **같은 출처 절대경로만** 받는다:
 * `/`로 시작하고 `//`(프로토콜 상대)가 아니며 `..`가 없는 것. 그 외는 전부 null이고,
 * 호출부는 기본 주인공(`DEMO_CHARACTER_SRC`)으로 진다.
 *
 * `qaSeed.ts`와 같은 모양이다 — 검수 파라미터는 한 자리에 모아 둔다.
 */
/**
 * 판정 전용 기준 origin — 순수 함수로 두어야 node --test로 계약을 잠글 수 있다.
 * 리졸브 알고리즘은 origin과 무관하므로 여기서 호스트가 안 바뀌면 실제 origin에서도 안 바뀐다.
 */
const PROBE_ORIGIN = "https://capture.invalid";

export function characterFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get("character")?.trim();
  if (!raw) return null;
  if (!raw.startsWith("/")) return null;
  let u: URL;
  try { u = new URL(raw, PROBE_ORIGIN); } catch { return null; }
  if (u.origin !== PROBE_ORIGIN) return null;   // //host · /\host · 그 밖의 정규화 우회
  if (u.pathname.includes("..")) return null;
  const result = u.pathname + u.search;
  // 🔴 왕복 자가검사 — 한 번의 리졸브만으로는 부족하다. `/..//evil.example.com/x.png`는
  //    1차에서 origin이 그대로인데 pathname이 `//evil…`로 접혀, 소비부가 **다시 파싱하면**
  //    protocol-relative로 외부 호스트가 된다(reviewer 실측 2026-08-29).
  let again: URL;
  try { again = new URL(result, PROBE_ORIGIN); } catch { return null; }
  if (again.origin !== PROBE_ORIGIN) return null;
  return result;
}
```

- [x] **Step 4: 통과를 확인한다**

Run: `node --test src/lib/qaCharacter.test.ts`
Expected: PASS (7 tests)

- [x] **Step 5: `GameDemo.tsx`에 배선한다**

`src/pages/GameDemo.tsx` — import에 추가하고, `DEMO_CHARACTER_SRC`를 넘기던 자리를 바꾼다:
```tsx
import { characterFromSearch } from "@/lib/qaCharacter";
```
컴포넌트 안, `const [params, setParams] = useSearchParams();` 아래:
```tsx
  /**
   * 캡처용 주인공 오버라이드(`?character=`). 없으면 기본 힌트 카드 그림.
   * 랜딩 영상은 **아이가 만든 주인공이 뛰는 것**이 절반이라, 캡처는 진짜 초상을 태워야 한다.
   */
  const heroSrc = characterFromSearch(window.location.search) ?? DEMO_CHARACTER_SRC;
```
그리고 `<GameStage … characterSrc={DEMO_CHARACTER_SRC} …>`로 넘기던 곳을 **전부** `characterSrc={heroSrc}`로 바꾼다.

- [x] **Step 6: 호출부 전수 확인**

Run: `grep -n "DEMO_CHARACTER_SRC" src/pages/GameDemo.tsx`
Expected: 선언 1곳 + 폴백 1곳만 남는다. `characterSrc=` 넘김에는 안 남아 있어야 한다.

- [x] **Step 7: 게이트**

Run: `npm run typecheck && node --test src/lib/qaCharacter.test.ts`
Expected: 둘 다 클린

- [x] **Step 8: reviewer 1스폰 후 커밋**

```bash
git add src/lib/qaCharacter.ts src/lib/qaCharacter.test.ts src/pages/GameDemo.tsx
git commit -m "feat(캡처): /game-demo에 ?character= 주인공 오버라이드 — 같은 출처 절대경로만"
```

---

## Task 2: 캡처용 주인공 초상 1장

**Files:**
- Create: `scripts/gen_capture_hero.mjs`
- Create(산출물): `scripts/capture/hero.webp`

**Interfaces:**
- Consumes: 없음
- Produces: `scripts/capture/hero.webp` — Task 3이 playwright `route.fulfill({ path })`로 이 파일을 `/__capture/hero.webp` 요청에 물린다.

**왜 `public/`이 아닌가**: `public/`에 두면 프로덕션 번들로 복사돼 아무도 안 쓰는 50KB가 실린다. 캡처는 dev에서만 일어나므로 playwright가 요청을 가로채 로컬 파일로 응답한다.

**왜 실제 생성 규약을 따르는가**: 컷아웃(`cutoutPortraitSprite`)이 배경을 자가 판별해 **순백 배경**이면 `uniformBg` 경로(파스텔 몸통 보호)로 간다. 배경이 순백이 아니면 gradient 경로로 떨어져 예전 잠식 사고 계열로 돌아간다. 그래서 프롬프트는 `generate-character-images/index.ts`의 `GLOBAL_RULES`를 그대로 베낀다.

- [x] **Step 1: 생성기를 쓴다**

`scripts/gen_capture_hero.mjs` — `scripts/gen_character_art.mjs`의 `.env` 로더·Gemini 호출부를 그대로 복사하고, 출력 경로와 프롬프트만 바꾼다:
```js
/**
 * gen_capture_hero.mjs — 랜딩 게임 시연 캡처용 주인공 초상 1장 (Gemini)
 *
 * 왜: 랜딩 영상의 설득력 절반이 "내 주인공이 저기서 뛴다"인데, 리포에 생성된 초상 자산이
 *     0건이다(public/characters엔 브랜드 얼굴 하나, character-art는 조립 부품).
 *
 * ⚠️ 배경은 **반드시 순백**이어야 한다. cutoutPortraitSprite가 배경을 자가 판별해
 *    순백이면 uniformBg(파스텔 보호), 아니면 gradient(잠식 위험)로 간다
 *    — spriteCutoutCore.ts 헤더 참조. 그래서 규약은 generate-character-images의
 *    GLOBAL_RULES를 그대로 쓴다.
 *
 * 사용: node scripts/gen_capture_hero.mjs        (GEMINI_API_KEY 필요 — .env)
 * 출력: scripts/capture/hero.webp  (public/이 아니다 — 번들에 안 들어간다)
 */
```
프롬프트 본문:
```js
const PROMPT = `
GLOBAL NON-NEGOTIABLE RULES (must follow exactly):
1) CANVAS & POSE
- Vertical portrait 1024x1792 (NOT square/landscape)
- FULL BODY, head-to-toe, centered, upright standing (NOT rotated)
- Feet near bottom edge, head near top edge; character fills ~80% of frame
2) SINGLE SUBJECT
- EXACTLY ONE character only
3) BACKGROUND
- Simple white background only (plain white #FFFFFF). No gradients, no patterns, no texture.
- No objects/scenery, no vignette, no studio backdrop, no spotlight
4) FORBIDDEN LAYOUT / EXTRAS
- NO frame/border/panel/card/poster/template/UI layout, NO text

CHARACTER (STRICT):
A cheerful 6-year-old child adventurer, short dark hair, round friendly face,
mustard-yellow raincoat, teal shorts, red rain boots, small backpack.
Warm and gentle, facing the viewer, arms relaxed at sides.

STYLE:
3D Pixar-style children's book illustration, soft rounded shapes, warm lighting,
pastel palette, no outlines.
`.trim();
```

- [x] **Step 2: 돌린다**

Run: `node scripts/gen_capture_hero.mjs`
Expected: `scripts/capture/hero.webp` 생성, 콘솔에 크기 출력

- [x] **Step 3: 배경이 순백인지 확인한다**

Run:
```bash
ffmpeg -i scripts/capture/hero.webp -vf "crop=24:24:0:0" -f rawvideo -pix_fmt rgb24 - 2>/dev/null | xxd -l 12
```
Expected: 좌상단 24×24가 전부 `ff ff ff` 근처. 아니면 프롬프트를 다시 돌린다(Gemini는 재시도로 갈린다).
**이게 통과해야 `uniformBg` 경로가 열린다** — 여기서 실패하면 Task 3의 스틸에서 주인공이 뜯긴다.

- [x] **Step 4: 커밋**

```bash
git add scripts/gen_capture_hero.mjs scripts/capture/hero.webp
git commit -m "feat(캡처): 랜딩 영상용 주인공 초상 생성기 + 산출물 1장"
```

---

## Task 3: 캡처 하네스 — 3슬롯 스틸 (편집장 확인 체크포인트)

**Files:**
- Create: `scripts/capture_game.mjs`
- Modify: `package.json` (devDependency `playwright` + `capture:game` 스크립트)

**Interfaces:**
- Consumes: `characterFromSearch`(Task 1)이 받는 URL 형식 · `scripts/capture/hero.webp`(Task 2)
- Produces: `node scripts/capture_game.mjs --still` → `scripts/capture/still-<slot>.png` 3장 · `--video` → `scripts/capture/raw-<slot>.webm` 3편

**슬롯별 입력 타이밍** — 엔진마다 제스처가 다르다(근거 = `src/pages/PlayIndex.tsx`의 `OP` 표):

| 슬롯 | 엔진 | 입력 |
|---|---|---|
| `adventure.2` | sparkle | 화면 중앙부를 0.4초 간격으로 탭 — 떠다니는 홀씨를 터뜨린다 |
| `adventure.0` | dodge | 장애물이 다가올 때 탭(폴짝). 0.9초 주기 |
| `friendship.3` | catch | 떠오르는 물건 위치를 탭. 0.5초 간격 |

- [x] **Step 1: playwright를 devDependency로 넣는다**

```bash
npm i -D playwright && npx playwright install chromium
```

- [x] **Step 2: 캡처 스크립트를 쓴다**

`scripts/capture_game.mjs`:
```js
/**
 * capture_game.mjs — 랜딩 게임 시연 영상/스틸 캡처.
 *
 * 왜 이 방식인가: `/game-demo?slot=`가 **이미 실제 슬롯을 그대로 렌더한다**(그 파일 헤더).
 * 별도 시연 하네스를 만들지 않고 진짜 화면을 녹화한다 — 시연이 제품보다 앞서가지 않는다.
 *
 * 주인공은 `?character=/__capture/hero.webp`로 넘기고, 그 요청을 playwright가 가로채
 * 로컬 파일(scripts/capture/hero.webp)로 응답한다. public/에 두지 않는 이유 = 번들 무게.
 *
 * 사용: npm run dev  (다른 터미널, :8080)
 *       node scripts/capture_game.mjs --still     스틸 3장
 *       node scripts/capture_game.mjs --video     원본 webm 3편
 */
import { chromium } from "playwright";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "scripts/capture");
const HERO = resolve(OUT, "hero.webp");
const BASE = "http://localhost:8080";

/** 폰 세로 — 게임은 화면 전체를 덮는 세로 경험이다(GameStage는 h-full w-full) */
const VIEWPORT = { width: 390, height: 844 };

/** 슬롯별 입력. 좌표는 뷰포트 비율(0~1) — 해상도를 바꿔도 안 깨진다. */
const SHOTS = [
  { slot: "adventure.2", taps: [[0.5, 0.45], [0.35, 0.35], [0.65, 0.4], [0.5, 0.3], [0.4, 0.5], [0.6, 0.55]], everyMs: 400 },
  { slot: "adventure.0", taps: [[0.5, 0.7], [0.5, 0.7], [0.5, 0.7], [0.5, 0.7], [0.5, 0.7], [0.5, 0.7]], everyMs: 900 },
  { slot: "friendship.3", taps: [[0.4, 0.45], [0.6, 0.4], [0.5, 0.55], [0.35, 0.5], [0.65, 0.5], [0.5, 0.35]], everyMs: 500 },
];

/** 아이리스(450ms) + 진입 시연(2000ms 지연 + 연기) 뒤부터 사람이 조작한다 */
const SETTLE_MS = 3600;
/** 한 편의 길이 상한 — 스펙 §3.4 "편당 ≤12초" */
const PLAY_MS = 11_000;

const mode = process.argv.includes("--video") ? "video" : "still";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const shot of SHOTS) {
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 3,
    reducedMotion: "no-preference",
    ...(mode === "video" ? { recordVideo: { dir: OUT, size: { width: 1170, height: 2532 } } } : {}),
  });
  const page = await ctx.newPage();
  await page.route("**/__capture/hero.webp", (r) => r.fulfill({ path: HERO, contentType: "image/webp" }));
  await page.goto(`${BASE}/game-demo?slot=${shot.slot}&character=/__capture/hero.webp`, { waitUntil: "networkidle" });
  await page.waitForTimeout(SETTLE_MS);

  if (mode === "still") {
    // 조작을 두 번 넣어 "게임이 돌고 있는" 프레임을 찍는다 — 정지 화면은 판정에 못 쓴다
    for (const [x, y] of shot.taps.slice(0, 2)) {
      await page.mouse.click(x * VIEWPORT.width, y * VIEWPORT.height);
      await page.waitForTimeout(shot.everyMs);
    }
    await page.screenshot({ path: resolve(OUT, `still-${shot.slot}.png`) });
    console.log(`스틸 ${shot.slot}`);
  } else {
    const until = Date.now() + PLAY_MS;
    let i = 0;
    while (Date.now() < until) {
      const [x, y] = shot.taps[i++ % shot.taps.length];
      await page.mouse.click(x * VIEWPORT.width, y * VIEWPORT.height);
      await page.waitForTimeout(shot.everyMs);
    }
    console.log(`녹화 ${shot.slot}`);
  }
  await ctx.close();   // recordVideo는 context가 닫혀야 파일이 flush된다
}
await browser.close();
console.log("완료 →", OUT);
```

- [x] **Step 3: `package.json`에 스크립트를 넣는다**

```json
"capture:game": "node scripts/capture_game.mjs"
```

- [x] **Step 4: dev 서버를 띄우고 스틸을 뽑는다**

Run (터미널 A): `npm run dev`
Run (터미널 B): `node scripts/capture_game.mjs --still`
Expected: `scripts/capture/still-adventure.2.png` · `still-adventure.0.png` · `still-friendship.3.png` 3장

- [x] **Step 5: 주인공이 온전한지 본다 (게이트)**

3장을 Read 도구로 직접 열어 확인한다. 보는 것: ①주인공이 화면에 있다 ②몸이 투명하게 뜯기지 않았다 ③배경이 슬롯의 세계(들판/새벽 오솔길/소풍 언덕)다.
❌ 뜯겼으면 Task 2 Step 3(순백 배경)으로 돌아간다 — 프롬프트 재시도.

- [x] **Step 6: 🔴 편집장 체크포인트**

스틸 3장을 아티팩트로 발행해 편집장 확인을 받는다. **여기서 슬롯을 바꾸겠다고 하면 `SHOTS` 배열만 고치고 Step 4로 돌아간다** — 영상을 찍기 전이라 비용이 작다.
확인 없이 Task 4로 넘어가지 않는다.

- [x] **Step 7: 커밋** (산출물 png는 커밋하지 않는다 — 스틸은 확인용 중간물)

```bash
echo "scripts/capture/still-*.png" >> .gitignore
echo "scripts/capture/raw-*.webm" >> .gitignore
git add scripts/capture_game.mjs package.json package-lock.json .gitignore
git commit -m "feat(캡처): playwright 게임 캡처 하네스 — 3슬롯 스틸/영상"
```

---

## Task 4: 영상 3편 인코딩

**Files:**
- Create(산출물): `public/assets/landing-game/{adventure.2,adventure.0,friendship.3}.{webm,mp4,jpg}`
- Modify: `scripts/capture_game.mjs` (인코딩 단계 추가)

**Interfaces:**
- Consumes: `scripts/capture/raw-*.webm`(Task 3 `--video`)
- Produces: 9개 파일. Task 5의 `gamePlayDemoCopy.ts`가 이 파일명을 그대로 참조한다.

- [x] **Step 1: 원본을 녹화한다**

Run (터미널 A): `npm run dev`
Run (터미널 B): `node scripts/capture_game.mjs --video`
Expected: `scripts/capture/` 에 webm 3편(playwright가 랜덤 이름으로 떨군다 — 콘솔 순서로 매칭)

- [x] **Step 2: 인코딩 단계를 스크립트에 추가한다**

`scripts/capture_game.mjs` 끝에, `--encode` 모드로:
```js
// --encode: 원본 webm → 배포용 webm/mp4/poster
// 폭 540 · 무음(-an) · 12초 컷. VP9는 CRF가 낮을수록 고화질(31 = 랜딩용 충분).
import { execFileSync } from "node:child_process";
const DIST = resolve(ROOT, "public/assets/landing-game");
function encode(rawPath, slot) {
  mkdirSync(DIST, { recursive: true });
  const vf = "scale=540:-2";
  execFileSync("ffmpeg", ["-y", "-i", rawPath, "-t", "12", "-an", "-vf", vf,
    "-c:v", "libvpx-vp9", "-crf", "31", "-b:v", "0", resolve(DIST, `${slot}.webm`)]);
  execFileSync("ffmpeg", ["-y", "-i", rawPath, "-t", "12", "-an", "-vf", vf,
    "-c:v", "libx264", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    resolve(DIST, `${slot}.mp4`)]);
  // 포스터 = 4초 지점(게임이 한창인 프레임). 첫 프레임은 아이리스가 덜 열려 못 쓴다.
  execFileSync("ffmpeg", ["-y", "-ss", "4", "-i", rawPath, "-frames:v", "1", "-vf", vf,
    "-q:v", "6", resolve(DIST, `${slot}.jpg`)]);
}
```

- [x] **Step 3: 인코딩하고 예산을 잰다**

Run:
```bash
node scripts/capture_game.mjs --encode
ls -l public/assets/landing-game/
du -ch public/assets/landing-game/*.webm | tail -1
for f in public/assets/landing-game/*.webm; do ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done
```
Expected: webm 3편 합계 **≤ 1.8MB** · 각 길이 **≤ 12.0초** · jpg 각 **≤ 60KB**
❌ 넘으면 `-crf`를 34까지 올리거나 `-t`를 10으로 줄인다.

- [x] **Step 4: 포스터 3장을 눈으로 확인한다**

Read 도구로 `public/assets/landing-game/*.jpg` 3장을 연다. 주인공이 보이고 화면이 죽어 있지 않아야 한다. 아니면 `-ss` 값을 바꿔 다시 뽑는다.

- [x] **Step 5: 커밋**

```bash
git add public/assets/landing-game scripts/capture_game.mjs
git commit -m "feat(랜딩): 게임 시연 영상 3편 — adventure.2 · adventure.0 · friendship.3"
```

---

## Task 5: 카피 단일 출처 + 금칙 게이트

**Files:**
- Create: `src/lib/gamePlayDemoCopy.ts`
- Test: `src/lib/gamePlayDemoCopy.test.ts`

**Interfaces:**
- Consumes: `GAME_SLOTS`(`src/lib/gameSlots.ts`) — 배지 숫자 대조용
- Produces: `GAME_DEMO_COPY` · `GAME_DEMO_CLIPS: readonly Clip[]` — Task 6의 `GamePlayDemo.tsx`가 이것만 읽는다

**왜 lib에 두는가**: 컴포넌트 안에 문자열을 박으면 금칙 검사가 jsdom 렌더를 거쳐야 한다. `AppendixDemo`가 같은 문제를 `appendixDemoBeats.ts`로 풀었다 — 값은 lib에, 가드는 `node --test`에.

- [x] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/gamePlayDemoCopy.test.ts`:
```ts
import test from "node:test";
import assert from "node:assert/strict";
import { GAME_DEMO_COPY, GAME_DEMO_CLIPS } from "./gamePlayDemoCopy.ts";
import { GAME_SLOTS } from "./gameSlots.ts";

/** 렌더되는 모든 문장 — 금칙 검사 대상 */
const ALL = [
  GAME_DEMO_COPY.title, GAME_DEMO_COPY.guarantee, GAME_DEMO_COPY.badge,
  ...GAME_DEMO_CLIPS.flatMap((c) => [c.label, c.alt]),
].join(" ");

test("금칙 ① 아이가 배경을 고른다는 서술 — seed는 랜덤이다(qaSeed.ts)", () => {
  for (const bad of ["배경을 고르", "배경을 선택", "고른 배경"]) {
    assert.equal(ALL.includes(bad), false, `금칙어: ${bad}`);
  }
});

test("금칙 ② 학습 효과 주장 — 근거를 요구하는 표시광고 리스크", () => {
  for (const bad of ["학습", "교육 효과", "실력이 늘", "머리가 좋아", "발달에 도움"]) {
    assert.equal(ALL.includes(bad), false, `금칙어: ${bad}`);
  }
});

test("금칙 ③ 후기 형식", () => {
  for (const bad of ["후기", "별점", "만족도", "추천해요"]) {
    assert.equal(ALL.includes(bad), false, `금칙어: ${bad}`);
  }
});

test("금칙 ④ 무조건적 종료 약속 — 「한 번 더」는 횟수 제한이 없다(GameStage.tsx:302)", () => {
  assert.equal(/45초\s*안에\s*끝나/.test(ALL), false);
  assert.match(GAME_DEMO_COPY.guarantee, /한 판/);
});

test("배지 숫자는 GAME_SLOTS 개수와 같다 — 슬롯이 늘면 카피가 깨져서 알게 된다", () => {
  const n = Number(GAME_DEMO_COPY.badge.match(/\d+/)?.[0]);
  assert.equal(n, Object.keys(GAME_SLOTS).length);
});

test("클립 3편의 슬롯 키가 전부 실존한다", () => {
  assert.equal(GAME_DEMO_CLIPS.length, 3);
  for (const c of GAME_DEMO_CLIPS) {
    assert.ok(GAME_SLOTS[c.slot], `없는 슬롯: ${c.slot}`);
  }
});
```

- [x] **Step 2: 실패를 확인한다**

Run: `node --test src/lib/gamePlayDemoCopy.test.ts`
Expected: FAIL — 모듈 없음

- [x] **Step 3: 최소 구현**

`src/lib/gamePlayDemoCopy.ts`:
```ts
/**
 * gamePlayDemoCopy.ts — 랜딩 게임 시연의 **모든 문장과 자산 경로**.
 * 설계: docs/superpowers/specs/2026-08-29-landing-game-demo-design.md §5
 *
 * 여기 두는 이유: 컴포넌트에 문자열을 박으면 금칙 검사가 jsdom 렌더를 거쳐야 한다.
 * `AppendixDemo`가 같은 문제를 `appendixDemoBeats.ts`로 풀었다 — 값은 lib, 가드는 node --test.
 *
 * 🔴 금칙 4종(`gamePlayDemoCopy.test.ts`가 강제):
 *   ① 아이가 "배경"을 고른다는 서술 — seed는 랜덤이다(`qaSeed.ts:3`). 아이가 고르는 것은
 *      테마·Q5 카드(사물이 바뀐다·`resolveGameSlot`)·주인공·게임 여부다.
 *   ② 학습 효과 주장 — 근거를 요구한다(마케팅 감사 F1)
 *   ③ 후기 형식 — 별점·이름·나이·"후기"
 *   ④ "45초 안에 끝나요" — `PLAY_MAX_MS`는 **한 판** 상한이고 「한 번 더」에 제한이 없다
 *      (`GameStage.tsx:302`). 그래서 "한 판은"이 문장에 반드시 들어간다.
 */
export const GAME_DEMO_COPY = {
  title: "이야기가 막힌 순간, 아이가 직접 해요",
  guarantee: "한 판은 45초를 넘지 않아요. 언제든 건너뛸 수 있어요",
  /** 숫자는 GAME_SLOTS 개수와 묶여 있다 — 슬롯이 바뀌면 테스트가 깨진다 */
  badge: "24종 게임",
} as const;

export type GameDemoClip = {
  /** `gameSlots.ts`의 키. 자산 파일명도 이 값이다 */
  slot: string;
  /** 썸네일 라벨 — 세계 이름 */
  label: string;
  /** 영상 대체 텍스트. 장식이 아니라 내용이므로 반드시 있다 */
  alt: string;
};

/** 편집장 선택(2026-08-29). 순서가 곧 재생 순서다. 엔진이 셋 다 다르다 — sparkle · dodge · catch */
export const GAME_DEMO_CLIPS: readonly GameDemoClip[] = [
  { slot: "adventure.2", label: "낮의 들판", alt: "들판에서 날아다니는 홀씨를 톡톡 터뜨리며 지나가는 게임 화면" },
  { slot: "adventure.0", label: "새벽 오솔길", alt: "새벽 오솔길에서 낙엽 더미를 폴짝 뛰어넘는 게임 화면" },
  { slot: "friendship.3", label: "소풍 언덕", alt: "소풍 언덕에서 바람에 떠오른 물건을 톡 잡아 모으는 게임 화면" },
] as const;

/** 자산 경로 — 확장자만 갈아끼운다 */
export const clipSrc = (slot: string, ext: "webm" | "mp4" | "jpg") =>
  `/assets/landing-game/${slot}.${ext}`;
```

- [x] **Step 4: 통과를 확인한다**

Run: `node --test src/lib/gamePlayDemoCopy.test.ts`
Expected: PASS (6 tests)

- [x] **Step 5: 커밋**

```bash
git add src/lib/gamePlayDemoCopy.ts src/lib/gamePlayDemoCopy.test.ts
git commit -m "feat(랜딩): 게임 시연 카피 단일 출처 + 금칙 4종 게이트"
```

---

## Task 6: `GamePlayDemo` 컴포넌트

**Files:**
- Create: `src/components/GamePlayDemo.tsx`
- Test: `src/components/GamePlayDemo.test.tsx`

**Interfaces:**
- Consumes: `GAME_DEMO_COPY` · `GAME_DEMO_CLIPS` · `clipSrc`(Task 5) · `useInViewOnce`(`@/hooks/useInViewOnce`)
- Produces: `export const GamePlayDemo: () => JSX.Element` — Task 7의 `HomePage`가 쓴다

**계약 세 줄** (`ChoiceDemo`에서 그대로 가져온다):
1. 뷰포트에 들어와야 시작한다(`useInViewOnce`) — 그전엔 네트워크 요청도 0건(`preload="none"`)
2. 3편을 순차 재생하고 **스스로 멈춘다** — 무한 자동재생은 WCAG 2.2.2 위반이고, 랜딩에 정지 버튼을 두는 건 과하다
3. `prefers-reduced-motion: reduce`면 자동재생 0, 포스터 정지

- [x] **Step 1: 실패하는 테스트를 쓴다**

`src/components/GamePlayDemo.test.tsx`:
```tsx
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { GamePlayDemo } from './GamePlayDemo';
import { GAME_DEMO_CLIPS } from '@/lib/gamePlayDemoCopy';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** jsdom은 HTMLMediaElement.play를 구현하지 않는다 — 부르면 throw 한다 */
function stubMedia() {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
}

test('영상 3편이 전부 muted·playsinline·preload=none — 랜딩 첫 화면을 안 무겁게 한다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = container.querySelectorAll('video');
  expect(vids).toHaveLength(GAME_DEMO_CLIPS.length);
  vids.forEach((v) => {
    expect(v.muted).toBe(true);
    expect(v.getAttribute('playsinline')).not.toBeNull();
    expect(v.getAttribute('preload')).toBe('none');
    expect(v.getAttribute('poster')).toMatch(/\.jpg$/);
  });
});

test('reduced-motion이면 재생하지 않는다 — 포스터로 정지한다', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {},
  }));
  render(<GamePlayDemo />);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});

test('썸네일 3개가 있고 현재 편만 눌린 상태다 — 수동 전환은 언제나 열려 있다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const thumbs = container.querySelectorAll('button[aria-pressed]');
  expect(thumbs).toHaveLength(3);
  expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
});
```

- [x] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/components/GamePlayDemo.test.tsx`
Expected: FAIL — 모듈 없음

- [x] **Step 3: 구현한다**

`src/components/GamePlayDemo.tsx`:
```tsx
import { useEffect, useRef, useState } from 'react';
import { GAME_DEMO_CLIPS, clipSrc } from '@/lib/gamePlayDemoCopy';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * 랜딩 "게임 시연" — 아이가 게임에서 무엇을 하는지 **재생해서 보여준다.**
 *
 * 🔴 여기 나오는 영상은 **실제 제품 화면을 녹화한 것**이다(연출·모션그래픽 아님).
 *    캡처 = `scripts/capture_game.mjs`가 `/game-demo?slot=`을 그대로 녹화한다.
 *    게임을 고치면 같은 명령으로 다시 뽑는다 — 그 절차가 스펙 §7에 있다.
 *
 * 🔴 형식이 형제 시연 둘과 달라야 한다. 챗 시연(`ChoiceDemo`)은 **세로로 자라고**,
 *    부록 시연(`AppendixDemo`)은 **제자리에서 장을 넘긴다**. 여기는 **화면 하나가
 *    통째로 갈린다** — 게임이 실제로 화면 전체를 덮는 경험이기 때문이다(`GameStage`는
 *    `h-full w-full`). 그래서 지면은 폰 세로 비율 하나로 고정이다.
 *
 * ⚠️ 자동 재생인 이유는 `ChoiceDemo`와 같다 — 클릭을 요구하면 대부분 누르지 않아
 *    시연이 없는 것과 같아진다. 대신 (a) 뷰포트에 들어와야 시작하고 (b) 3편을 돌면
 *    스스로 멈추며(WCAG 2.2.2 — 5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단이 있어야 한다)
 *    (c) reduced-motion이면 포스터로 정지한다. 썸네일 탭은 언제나 열려 있다.
 */
export const GamePlayDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [index, setIndex] = useState(0);
  /** 한 바퀴(3편)를 다 보여줬나 — 그 뒤로는 자동 전환을 하지 않는다 */
  const [done, setDone] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!inView || reduced || done) return;
    const v = videos.current[index];
    if (!v) return;
    void v.play().catch(() => {
      /* 자동재생 차단(저전력 모드 등) — 포스터가 남으므로 화면은 안 죽는다 */
    });
    return () => v.pause();
  }, [inView, reduced, done, index]);

  /** 한 편이 끝나면 다음으로. 마지막이면 멈춘다 — 무한 반복 금지 */
  const handleEnded = () => {
    if (index + 1 >= GAME_DEMO_CLIPS.length) { setDone(true); return; }
    setIndex(index + 1);
  };

  /** 썸네일 탭 = 그 편으로. 사람이 만졌으면 자동 순환은 그만둔다 */
  const pick = (i: number) => { setDone(true); setIndex(i); };

  return (
    <div ref={ref} className="flex flex-col items-center gap-5">
      {/* 화면 카드 — 폰 세로 비율. 기기 흉내(베젤·노치)는 만들지 않는다: 이건 "화면"이지 "기기"가 아니다 */}
      <div className="relative w-[210px] sm:w-[240px] aspect-[9/19.5] rounded-[22px] overflow-hidden shadow-xl bg-peach">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <video
            key={c.slot}
            ref={(el) => { videos.current[i] = el; }}
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
            poster={clipSrc(c.slot, 'jpg')}
            preload="none"
            muted
            playsInline
            disablePictureInPicture
            aria-label={c.alt}
            onEnded={handleEnded}
          >
            <source src={clipSrc(c.slot, 'webm')} type="video/webm" />
            <source src={clipSrc(c.slot, 'mp4')} type="video/mp4" />
          </video>
        ))}
      </div>

      <div className="flex gap-2">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <button
            key={c.slot}
            type="button"
            aria-pressed={i === index}
            onClick={() => pick(i)}
            className={cn(
              'rounded-xl bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-sm transition',
              i === index ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
};
```

- [x] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/components/GamePlayDemo.test.tsx`
Expected: PASS (3 tests)

- [x] **Step 5: 커밋**

```bash
git add src/components/GamePlayDemo.tsx src/components/GamePlayDemo.test.tsx
git commit -m "feat(랜딩): GamePlayDemo — 영상 3편 순차 재생 후 정지, reduced-motion 포스터"
```

---

## Task 7: `HomePage` 배치 + 실측 + 마무리

**Files:**
- Modify: `src/pages/HomePage.tsx` (`<WaveDivider fillClass="fill-mint/20" flip />` 직후, `{/* ========== SAMPLE SPREADS` 주석 앞)
- Modify: `docs/charter/BASELINE.md` (세로 실측 기록)

**Interfaces:**
- Consumes: `GamePlayDemo`(Task 6) · `GAME_DEMO_COPY`(Task 5)
- Produces: 없음 (마지막 태스크)

- [x] **Step 1: 배치 전 세로를 잰다**

브라우저 MCP로 `http://localhost:8080/` 를 390×844로 열고:
```js
document.documentElement.scrollHeight
```
Expected: 숫자 하나. 이게 "전" 값이다 — 적어 둔다.

- [x] **Step 2: 섹션을 넣는다**

`src/pages/HomePage.tsx` import에 추가:
```tsx
import { GamePlayDemo } from '@/components/GamePlayDemo';
import { GAME_DEMO_COPY } from '@/lib/gamePlayDemoCopy';
```
`<WaveDivider fillClass="fill-mint/20" flip />` 바로 아래:
```tsx
      {/* ========== GAME DEMO — 이야기 한복판에서 아이가 직접 한다 ========== */}
      {/* [2026-08-29] 랜딩의 **네 번째 시연**. 자리가 여기인 이유는 시간 순서다:
          24슬롯이 전부 `afterQuestion: 5`라 아이는 **책이 만들어지기 훨씬 전에** 게임을 만난다.
          그래서 ①챗 시연(아이가 말한다) → ②여기(그 안에서 직접 해본다) → ③책 → ④낱말 순이다.

          🔴 형식이 형제 셋과 달라야 한다 — 챗은 세로로 자라고, 부록은 제자리에서 장을 넘기고,
             여기는 화면 하나가 통째로 갈린다. 근거·구현은 `GamePlayDemo.tsx` 헤더.

          🔴 카피는 `gamePlayDemoCopy.ts`가 단일 출처다. 여기서 문자열을 새로 쓰지 말 것 —
             금칙 4종(배경 선택·학습효과·후기형식·무조건 종료 약속)을 node --test가 그 파일에서만 지킨다.

          배경 = **피치**(편집장 결정 2026-08-29 B안). 게임 무대 바닥이 실제로
          `bg-[hsl(var(--peach))]`라(GameStage.tsx) 섹션이 게임 세계의 색을 미리 입는다.
          ⚠️ 물결 채움은 반드시 섹션 배경과 같은 값 — 두 물결 모두 뒤가 페이지 배경(크림)이라
             반투명 `fill-peach/25`가 `bg-peach/25`와 같은 색으로 합성된다(`fillStyle` 불필요). */}
      <WaveDivider fillClass="fill-peach/25" />
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-peach/25">
        <div className="max-w-[1100px] mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="font-sans text-xl sm:text-2xl font-semibold text-foreground break-keep">
              {GAME_DEMO_COPY.title}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground break-keep">{GAME_DEMO_COPY.guarantee}</p>
            <span className="mt-4 inline-block rounded-full bg-card px-3 py-1.5 text-xs font-bold text-primary-ink shadow-sm">
              {GAME_DEMO_COPY.badge}
            </span>
          </div>
          <GamePlayDemo />
        </div>
      </section>
      <WaveDivider fillClass="fill-peach/25" flip />
```

- [x] **Step 3: 게이트를 돌린다**

Run: `npm run verify`
Expected: 전부 클린. 실패하면 고치고 다시 돌린다.

- [x] **Step 4: 브라우저 실측 — 성공기준 S1~S4**

390×844로 `/` 를 열고 각각 확인한다:
- **S1** 섹션 DOM 순서: 챗 시연 다음, 샘플 앞
```js
[...document.querySelectorAll('h2')].map(h => h.textContent.trim())
```
Expected: `이야기가 막힌 순간…`이 `이런 동화책이 완성돼요` **앞**에 있다
- **S4** 히어로에서 영상 요청 0건: Network 패널에서 `.webm`/`.mp4` 요청이 섹션 도달 **전**에는 없다
- **S2** 섹션까지 스크롤 → 3편이 차례로 재생되고 3편째에서 멈춘다
- **S3** `Emulation.setEmulatedMedia`로 `prefers-reduced-motion: reduce` 켜고 새로고침 → 자동재생 0, 포스터 정지

- [x] **Step 5: 배치 후 세로를 재고 원장에 남긴다**

같은 뷰포트에서 `document.documentElement.scrollHeight` 다시 잰다.
`docs/charter/BASELINE.md`에 전/후와 증가분을 한 줄로 기록한다 — 화면을 개편하면 전후를 원장에 남기는 것이 이 리포의 규칙이다.

- [x] **Step 6: 피치 배경을 눈으로 판정받는다**

390px 스크린샷을 찍어 편집장에게 보인다. 과거 `bg-peach/25`가 "너무 주황"으로 반려된 이력이 있으므로(과정 섹션, 2026-08-06) **실화면에서 한 번 더 확인한다.** 반려되면 `bg-peach/25` → `bg-peach/18`로 낮추거나 크림(A안)으로 되돌린다 — 두 물결과 섹션, 세 곳을 같은 값으로.

- [x] **Step 7: reviewer 1스폰 후 커밋·푸시**

```bash
git add src/pages/HomePage.tsx docs/charter/BASELINE.md
git commit -m "feat(랜딩): 게임 시연 섹션 배치 — 챗 시연 다음, 피치 바탕"
git push
```

- [x] **Step 8: PR을 머지 준비 상태로 바꾼다**

PR #1304 본문의 "아직 머지하지 마세요"를 걷어내고, 실측 증거(S1~S4 결과 · 세로 전후 · 영상 무게)를 본문에 붙인다.
⚠️ **배포는 Vercel 자동배포다** — main 머지 후 프로덕션에서 영상 3편이 실제로 재생되는지 한 번 더 실측한다. Edge Function 배포는 없다.

---

## Self-Review 결과

**스펙 커버리지** — S1~S10 전부 태스크에 붙어 있다: S1·S2·S3·S4 = Task 7 Step 4 · S5 = Task 4 Step 3 · S6·S7 = Task 5 · S8 = Task 3 Step 5 · S9 = Task 7 Step 5 · S10 = Task 7 Step 3·7.

**플레이스홀더** — 없음. 모든 코드 단계에 실제 코드가 들어 있다.

**타입 정합** — `characterFromSearch`(T1) · `GameDemoClip`·`GAME_DEMO_CLIPS`·`clipSrc`(T5) · `GamePlayDemo`(T6)가 뒤 태스크에서 같은 이름·같은 시그니처로 쓰인다.

**스펙과 달라진 것 1건** — 스펙 §6이 컷아웃 파스텔 잠식을 "미수정, 일정 위험"으로 적었으나 **코드 확인 결과 이미 고쳐져 있다**(`13ea333d` 초상 전용 uniformBg + `56fcca34` 모서리 3×3 패치). `cutoutPortraitSprite`는 `"auto"` 모드로 배경을 자가 판별한다. 그래서 T1이 일정 위험에서 **확인 절차**(Task 2 Step 3 순백 배경 검사)로 내려갔다. 스펙 §6은 다음 커밋에서 정정한다.
