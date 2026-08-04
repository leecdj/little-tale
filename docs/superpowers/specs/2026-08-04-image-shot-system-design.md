# 그림 샷 시스템 (S3) — 설계

- 날짜: 2026-08-04 · 작성 AI · 승인 편집장(D21 승인 완료, 세부는 이 문서에서 확정)
- 상태: **설계 확정 · 구현 미착수**
- 선행 완료: D19(그림이 `storyText`를 본다) · 글자 오염 줄 선별 · 흰 테두리 실측 크롭 — 전부 라이브
- 상위 설계: 5층(L1 불변 / L2 무대 / **L3 샷** / L4 인물 / L5 순간) 중 **L3**

---

## 0. 목표와 성공기준

**목표** — 15장이 한 권처럼 일관되면서 **장마다 다른 눈으로** 보이게 한다. 지금은 15장이 전부
"주인공이 화면 가운데 크게"라 일관되지만 밋밋하다.

**성공기준**

| # | 기준 | 검증 |
|---|---|---|
| S1 | 15장 전부에 샷이 배정된다 | 전수 단위테스트 — 미배정 0 |
| S2 | 원경이 4장 이하 | 남발하면 다시 다 똑같아진다 |
| S3 | 사물만 있는 장이 정확히 1장 | 편집장 승인 사항 |
| S4 | 같은 입력 → 같은 샷 (결정론) | 같은 페이지 2회 호출 deepEqual |
| S5 | 미저작 경로는 현행과 동일 | 샷 없으면 프롬프트에 CAMERA 블록 미탑재 |
| S6 | 원경에서 주인공이 실제로 작다 | 렌더 표본 육안 — 기계 판정 불가 |

**비목표** — 경로별 샷 저작(구조가 같으므로 1벌 공용), 표지 샷(별도 계약), 부록 그림.

---

## 1. 🔴 먼저 — 지금 프롬프트가 원경·사물샷을 막고 있다

D21을 승인받았지만 **그냥 필드를 더한다고 먹지 않는다.** 세 곳이 정면으로 충돌한다.

| # | 어디 | 문구 | 무엇과 충돌 |
|---|---|---|---|
| C1 | `image.ts:275-276` | "The main character's face must stay **clearly visible and unobscured**" | **원경**(얼굴이 작아짐) · **사물샷**(얼굴 없음) |
| C2 | `image.ts:65` | "do NOT omit anyone on this list — every numbered character **MUST be visible in the frame**" | **사물샷**(인물 0) |
| C3 | `companionSceneSpec.ts` `isValidSceneSpec` | `s.cast.length > 0` | **사물샷이 wire 검증에서 기각된다** → 산문 폴백으로 떨어짐 |

C3이 가장 단단하다 — 코드가 cast 0을 **부정한 페이로드로 본다.** 이건 원래
"cast를 부분 수리하지 않는다(all-or-nothing)"는 옳은 계약인데, 사물샷은 그 계약의 예외가 아니라
**cast가 0인 정상 장면**이다. 계약을 넓혀야 한다.

그리고 `image.test.ts:101`이 C1 문구의 존재를 단언한다 — 그 테스트도 샷 인식으로 바뀐다.

> 앞선 아티팩트에서 `STYLE_KIT.composition`("character as clear focal point")을 충돌로 지목했는데
> **정정한다** — storyBible 경로는 `PAGE_ILLUSTRATION_SAFETY_BLOCK`을 쓰고 거기엔 composition이 없다.
> 실제 범인은 위 C1~C3이다.

---

## 2. 샷 어휘 — 7개

그림책이 실제로 쓰는 만큼만 둔다. 늘리면 저작이 흔들리고 모델이 헷갈린다.

| 값 | 우리말 | 무엇을 보여주나 | 인물 크기 |
|---|---|---|---|
| `establishing` | 원경 | **무대가 주인공**. 세계를 처음/다시 보여줄 때 | 화면의 ~1/5 |
| `full` | 중경 | 몸 전체가 움직인다 | 전신 |
| `medium` | 근경 | 표정과 손이 같이 보인다 | 허리 위 |
| `close` | 근접 | 감정 또는 발견. **절정이 가장 가깝다** | 얼굴/손 |
| `high` | 부감 | 위에서 내려다봄 — 갇힘·작아짐 | 작게, 위에서 |
| `low` | 앙각 | 아래서 올려다봄 — 큼·경외 | 크게, 아래서 |
| `object` | 사물 | **인물 없음.** 사물 하나가 화면을 채운다 | 없음 |

`object`는 엄밀히는 프레이밍이 아니라 cast 문제지만, **프롬프트에서 한 축으로 다루는 것이 단순하다.**
따로 두면 "cast 0 + close" 같은 조합을 매번 조립해야 하고 실수가 는다.

---

## 3. 15장 배정 — 전 경로 공용 1벌

샷은 **비트 구조**가 정한다. 비트 맵이 48경로 공용이므로 샷도 공용이다. 저작 1벌.

| p | 비트 | 샷 | 왜 |
|---|---|---|---|
| 1 | 무대 도착 | `establishing` | 세계를 처음 보여준다 |
| 2 | 놀이 | `full` | 몸 전체가 움직인다 |
| 3 | 낌새·발견 | `full` | 다가가는 동작 |
| 4 | 첫 시도 → 실패 | `close` | 손안의 것 — 후렴 1자리 |
| 5 | 결심 + 조력자 등장 | `medium` | 두 얼굴이 마주 본다 |
| 6 | 무대 이동 | `establishing` | **무대가 바뀐다** |
| 7 | 걸림돌·웃음 | `full` | 둘의 몸짓이 코미디다 |
| 8 | 본 무대 도착 | `establishing` | 무대의 크기가 보여야 한다 |
| 9 | **위기** | `high` | 둘러싸인 것이 위에서 보인다 |
| 10 | 착지 + 후렴 2자리(또 실패) | **`object`** | §4 — 숨을 고르고 다음 장을 세운다 |
| 11 | **절정** | `close` | **가장 가까이.** 잎 하나와 눈 |
| 12 | 축하 | `full` | 뛰는 몸이 다 보인다 |
| 13 | 회수 | `medium` | 되돌아온 것을 만진다 |
| 14 | 고마움 | `close` | 마주 보는 두 얼굴 |
| 15 | 작별 | `establishing` | **1장과 같은 자리, 다른 빛** |

**원경 4장**(1·6·8·15) — S2 충족. 전부 **무대가 바뀌거나 닫히는 자리**다.
1장과 15장이 같은 구도라, 글의 원점 회귀를 **그림으로도** 닫는다.

`low`(앙각)는 이 15장 맵에 자리가 없다. 어휘에는 두되 **미사용**으로 시작한다 —
구조 대상이 나무 위에 있는 경로(s0B 아기 새 · s2B 아기 부엉이)에서 p8을 `low`로 바꾸는 것이
자연스러운데, **경로별 예외를 여는 순간 1벌 공용이 깨진다.** 첫 렌더 표본을 보고 판단한다.

---

## 4. 사물샷을 10장에 두는 이유와 대가

**편집장 승인**: "사물만 있는 페이지 1장 정도는 있으면 좋겠다."

10장은 **마지막 실패**의 자리다. 둘이 함께 찾았는데도 또 세 잎이다. 여기서 주인공을 빼고
**실패의 증거물만** 보여주면 좌절이 조용해지고, 페이지를 넘기면 11장의 "…넷!"이 온다.
**페이지 넘김이 곧 반전이 된다.**

### 대가 — 정직하게

10장에는 `%SOL1_ACT%`(아이가 고른 해결)가 있다. 사물샷이면 **그 선택이 그림에 안 보인다.**
텍스트에는 남지만, "아이가 공동 저자"는 이 제품의 핵심 차별점이라 공짜가 아니다.

**대안 후보 — 4장** (슬롯이 없는 유일한 전반부 페이지)
- 장점: 아이 선택 손실 **0**
- 단점: 이야기 초반이라 "숨 고르기" 효과가 약하고, 3장에서 막 발견했는데 4장에 인물이 없으면 흐름이 끊긴다

**판단**: 10장을 택한다. ③의 목적이 "다음 장을 세게 만드는 것"인데 그 효과는 절정 직전에서만 나온다.
조력자의 활약 자체는 9·11장에 남아 있어 **완전히 사라지지는 않는다** — 그 특정 동작만 안 보인다.

⚠️ 첫 렌더 표본에서 10장이 허전하면 **4장으로 옮긴다.** 되돌리기 쉬운 결정으로 둔다(테이블 한 줄).

---

## 5. 기술 설계

### 5.1 타입

```ts
// companionSceneSpec.ts
const SHOT_VALUES = ["establishing", "full", "medium", "close", "high", "low", "object"] as const;
export type SceneShot = (typeof SHOT_VALUES)[number];
export const SCENE_SHOTS: ReadonlySet<SceneShot> = new Set(SHOT_VALUES);

export type SceneSpec = {
  // …기존
  /** [S3] 카메라. 없으면 프롬프트에 CAMERA 블록 미탑재(현행 동작). */
  shot?: SceneShot;
};
```

기존 `CAST_REF_VALUES` 패턴을 그대로 따른다 — 리터럴 배열 하나에서 런타임 Set과 유니온 타입을 둘 다 파생.
**손복제 드리프트를 만들지 않는다.**

### 5.2 배정 — 결정론 테이블

```ts
const SHOT_BY_PAGE: Record<number, SceneShot> = { 1: "establishing", 2: "full", … 15: "establishing" };
```

`buildSceneSpecForPage(page, …)`가 `SHOT_BY_PAGE[page]`를 싣는다. 경로 인자를 받지 않는다 — 공용이다.

⚠️ **이 표는 15장 기준이다.** 본문이 15p로 전환되기 전에는 20p 페이지 번호와 어긋난다.
그래서 **15p 엔진 전환과 같은 커밋**에 들어간다. 미리 넣으면 20p 책에서 샷이 엉뚱한 장에 걸린다.

### 5.3 사물샷일 때 cast

`shot === "object"`이면 `cast: []`. 그 결과:

- **C3 해소** — `isValidSceneSpec`의 `cast.length > 0`을 완화한다. 단 무조건이 아니라
  **`shot === "object"`일 때만** 0을 허용한다. 그래야 "cast가 실수로 비었다"와 구분된다.
- **C2 해소** — `buildSceneBlock`의 SCENE CAST 블록을 분기. cast 0이면
  "NO CHARACTERS — render the object alone. Do not add any person, animal, or creature."
- **C1 해소** — 얼굴 문구를 샷별로:
  - `object` → 얼굴 문구 **미탑재**
  - `establishing` → "the character is small in the frame; convey emotion through **silhouette and posture**, not facial detail"
  - 그 외 → 현행 문구 유지

`image.test.ts:101`(얼굴 문구 단언)은 **샷별 분기 테스트로 교체**한다.

### 5.4 프롬프트 문구

```
================================
CAMERA — THIS PAGE ONLY
================================
{샷별 한 문장}
The art style, character design, palette, and setting stay EXACTLY the same as other pages.
Only the camera changes.
================================
```

마지막 두 줄이 핵심이다. **샷을 바꾸라고만 하면 모델이 "다른 장면"으로 이해해 화풍까지 흔든다.**
"카메라만 움직인다"를 매번 못 박는다.

샷별 문장(초안):

| 샷 | 문장 |
|---|---|
| `establishing` | wide establishing shot from a distance — the setting is the subject; the character occupies roughly one fifth of the frame |
| `full` | full shot — the character's whole body is visible, mid-action |
| `medium` | medium shot from the waist up — face and hands both readable |
| `close` | close-up — the face (or the single object being held) fills much of the frame |
| `high` | high angle looking down — the character appears small and enclosed by the surroundings |
| `low` | low angle looking up — the subject towers over the viewer |
| `object` | still-life close-up of the object alone — NO characters anywhere in the frame |

### 5.5 티저와 표지

`previewTeaserScene.ts`도 `buildSceneSpecForPage`를 부른다(`TEASER_PAGE`). 티저는 **곤경 표지**라
샷이 이미 ADR-0033으로 정해져 있다 — **샷 필드를 싣지 않는다**(미탑재 = 현행). 별도 계약을 건드리지 않는다.

---

## 6. 게이트

| 게이트 | 기준 | 등급 |
|---|---|---|
| 전수 배정 | 1~15 전부 샷이 있다 | 차단 |
| 원경 상한 | `establishing` ≤ 4 | 차단 |
| 사물샷 개수 | `object` 정확히 1 | 차단 |
| 사물샷 cast | `object`면 `cast.length === 0`, 아니면 ≥1 | 차단 |
| 결정론 | 같은 page 2회 호출 deepEqual | 차단 |
| 무회귀 | shot 미탑재 시 프롬프트에 CAMERA 블록 없음 | 차단 |
| 샷 다양성 | 서로 다른 샷 값 ≥ 4종 | 경고 |

전부 순수 함수라 **렌더 없이** 검사된다.

---

## 7. 순서와 의존

```
15p 엔진 전환 ─┬─ S3 샷 배정표 (이 문서)
               └─ L2 무대 4단계 (S4)
```

**S3는 15p 전환에 매달려 있다** — 배정표가 15장 번호다. 다만 §5.1·5.3의 **타입·검증·프롬프트 분기는
페이지 번호와 무관**하므로 먼저 들어갈 수 있다. 그러면 15p 전환 커밋은 테이블 한 줄만 추가하면 된다.

**권장 분할**
1. 타입 + `isValidSceneSpec` 완화 + `buildSceneBlock` 샷 분기 + 프롬프트 문구 (페이지 무관, 지금 가능)
2. `SHOT_BY_PAGE` 테이블 (15p 전환과 같은 커밋)
3. 렌더 표본 15장 → 편집장 육안 → `low` 채택 여부·사물샷 위치 확정

---

## 8. 미결

| # | 항목 | 상태 |
|---|---|---|
| U1 | 원경에서 캐릭터 일관성 판정이 어려워진다 | 얼굴이 작으면 참조 대조가 힘들다. **표본을 보고** 원경 장수를 줄일지 판단 |
| U2 | `low` 채택 여부 | 어휘엔 두되 미사용으로 시작. 경로별 예외를 여는 순간 1벌 공용이 깨진다 |
| U3 | 사물샷 위치 10장 vs 4장 | 10장으로 시작, 허전하면 4장으로. 테이블 한 줄 |
| U4 | 조명 4단계(L2)와의 상호작용 | 원경 + 저녁빛이 겹치면 인물이 실루엣으로만 남을 수 있다. S4 표본에서 함께 본다 |
