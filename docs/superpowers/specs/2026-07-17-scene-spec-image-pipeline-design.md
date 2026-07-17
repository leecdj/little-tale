# 책 페이지 이미지 장면 구조화(SceneSpec) — 설계 (2026-07-17)

> Phase 2 일관성 · 이미지 트랙. 계기 = 실플레이 QA(2026-07-17, friendship s0 스크린샷 10장 — helpee 픽스 PR#234 배포 전 플레이).
> 절대룰 **#8**(주인공 일관성 흐름) — 전 변경 **옵셔널 순수 추가**. 카드 파이프라인 검증 원칙(사전 명시 > 사후 재롤 ·
> identity 고정 · 참조 이름 호명) 이식.

## 0단계 — 목표 · 성공기준

**목표:** 이미지 경로의 장면 소스를 자유 산문 beat에서 **결정론 SceneSpec**(캐스트 매니페스트 + 서술형 액션 +
장소 + 군중 정책 + 페이지 감정)으로 교체해, ① 등장인물 통제(무단 등장·부재 0) ② 그림 속 글자·말풍선 0
③ 페이지별 표정 지시 ④ helpee 정체 고정을 한 구조로 달성한다.

**성공기준:**
1. **파일럿 렌더 육안**(friendship s0 A/B 실생성, before = 2026-07-17 스크린샷 10장):
   글자·말풍선 0/20 · helpee 동일 개체 + traitByWorld 정체 일치 20/20 · 무단 군중 0 · 표정=페이지 감정.
   Vision judge 금지 — 육안 우선(PoC 교훈).
2. **주인공·helper 무회귀**(절대룰 #8): 같은 렌더에서 확인. 기존 참조·락 경로 코드 무변경 or 순수 추가만.
3. **완전 폴백**: SceneSpec 부재 시 전 경로 현행 동작 — LLM 폴백·옛 템플릿·strong(park) 무영향.
4. **기계 게이트**: SceneSpec 결정론 스냅샷 · 인용부 잔존 0 · 48경로 캐스트 규칙 · NO-TEXT 블록 방출 —
   `npm test`·`npm run typecheck` 그린.

## 진단 (2026-07-17 실측 — 스크린샷 10장 + 코드 grep)

- **NO-TEXT 가드 0건**(`grep prompts/*.ts`) → 글자 오염 5/10장(p4 "끼익찍찍"·p5 결심 외침 대문짝·p6 "뱅막!"·
  p7 말풍선·p17 "해냈타! 만세!"). beat의 따옴표 대사·의성어가 그대로 SCENE으로 유입.
- **beat = 옛 LLM 산문 지시서의 유용(流用)**: 결정론화(PR#107) 이후 산문은 storyText가 맡는데, 이미지는 여전히
  beat(`sceneFromBeat`, `previewAsync.ts:93`)를 소비 — 대사·연출지시·선택에코 혼입. 실측: p9 무단 다람쥐
  (goal value "손을 꼭 잡아 주기" 유입), p11 주객전도(친구 대신 주인공이 미끄러짐).
- **emotion 필드 사장**: outline에 `EMOTIONS[i]` 존재하나 이미지 요청 미탑재(`grep PreviewStory` 0건) —
  표정 지시가 제네릭.
- **helpee 정체 미명세**: trait "수줍지만 다정한 새 친구 아이"(종 없음) → 초상이 세계관 밖 크리처(날개 솜뭉치).
  참조는 "같게"만 보장, "무엇"인지는 못 정함.
- **군중 무통제**: 기린·곰·양 임의 등장 → 캐스트 혼동 + 서사 모순(텅 빈 그네 서사인데 붐비는 놀이터).
- **참조 메커니즘 자체는 작동 실증**: 참조 붙은 페이지(p4·5·14·17) 동일 개체. (등장판정 픽스 = PR#234 배포됨.)

## 확정 결정 (사용자 승인 2026-07-17)

- **D1** helpee 정체 = **세계관 조건부 저작** — `traitByWorld` 2벌(animal/human), 주인공 유형으로 선택.
  초안 AI(카드 identity note 방식) → 편집장 승인.
- **D2** 군중 = **기본 무인 + 페이지별 옵트인**(`distant-few`).
- **D3** 접근 = **B안: SceneSpec 결정론 조립**. C안(장면 48경로 전수 저작)은 파일럿 부족 시에만 승격(YAGNI).
- **D4** 롤아웃 = friendship s0 파일럿 → 육안 게이트 → 6테마 확산 → 구 등장판정(pages 힌트·이름추론) cleanup.

## 설계

### 1. SceneSpec 타입 — 신규 `_shared/prompts/companionSceneSpec.ts`

```ts
type SceneCastMember = {
  ref: "hero" | "helper" | "helpee";
  name: string;               // sub() 치환 후 표시명
  expression: string;         // 페이지·역할별 감정 (예: hero=worried, helpee=scared)
  action?: string;            // 이 인물의 핵심 동작 한 구 (서술형)
};
type SceneSpec = {
  version: 1;
  cast: SceneCastMember[];    // 등장인물 단일 소스 — 여기 없으면 그리지 않는다
  action: string;             // 장면 서술 1~2문장 — 인용부·연출지시·의성어 타이포 없음
  place?: string;             // "배경 > 세부위치" (예: 놀이터 > 정글짐)
  crowd: "none" | "distant-few";
  emotion: string;            // 페이지 무드 = EMOTIONS[i]
};
```

### 2. 조립 — `companionBook.ts` `buildAuthoredBookOutputs` (순수 추가)

- outline20 행에 `sceneSpec?: SceneSpec` 추가. **beat는 병렬 유지**(시트·검수·LLM 폴백용) — 이미지만 갈아탄다.
- **cast**: v2 페이지맵 공통 **캐스트 프리셋 20행**(p1~2 hero만 · p3~5 hero+helpee* · p6~9 hero+helper ·
  p10~18 hero+helper+helpee* · p19 hero+helper · p20 hero+helpee*) ∩ goal의 helpee 유무. helpee 행은
  PR#234 실등장 대조표 [3,4,5,10~18,20]과 정확히 일치(같은 근거 데이터).
  goal별 예외 = 기존 `helpee.pages` 재사용(의미 승격: 참조 힌트 → 캐스트 명단 — PR#234가 이 설계의 입력이 됨).
- **action**: beat 조립 재료(팔레트 저작 문장) 재사용 + 신규 `sceneSafe()` 변환기 —
  ① 인용문 `"X" 하고 외친다` → 서술형(인용부 제거, 화행 동사 유지) ② 연출지시 괄호 제거(기존 `sceneFromBeat`
  로직 이관) ③ 의성어는 **파일럿 실측 후 결정**(NO-TEXT 블록이 1차 방어).
- **place**: `state.background` + 세부위치 유도 — p8 = `obstaclePlay` 장소, p11~13 = `challengeSet` crisis 장소.
- **crowd**: 프리셋 기본 `none`, p17(축하)만 `distant-few`. 팔레트 override 여지 남김.
- **expression**: `EMOTIONS[i]` 기반 + 역할 규칙 소테이블(위기: helpee=scared·helper=surprised, 절정: 전원 joyful).

### 3. 스레딩 (전부 옵셔널 — 폴백 = 현행)

`outline20.sceneSpec` → 프론트 `authoredPagesInRange`(previewAsync.ts)가 동반 반환 → `fetchPageImageOnce`
body에 `sceneSpec` → `generate-images` → `buildPageImagePrompt` options. **등장판정**: sceneSpec 있으면
cast가 단일 소스(helper/helpee 참조 첨부 = cast 포함 시에만), 없으면 현행 판정(이름 포함 OR pages 힌트) 폴백.

### 4. 렌더러 — `image.ts` (순수 추가)

- `buildSceneBlock(sceneSpec)`: **CAST MANIFEST**("EXACTLY these N characters in this scene — do NOT add any
  other character") + 인물별 표정·동작·참조 순번 + crowd 지시. SceneSpec 있을 때 기존 `SCENE FOR THIS PAGE`
  산문과 제네릭 EXPRESSION 블록을 대체.
- **`NO_TEXT_BLOCK` 상수 신규**: 글자·말풍선·간판·타이포 전면 금지. **전 페이지 경로 공통 추가**(SceneSpec
  유무 무관) — 무조건 무해한 가드이고 legacy 경로의 기존 결함(P2 대사스트립 22.5%)에도 즉효라 공통 적용.
  이것만은 순수 추가가 아니라 전역 프롬프트 변경이므로 파일럿 렌더에서 부작용(의성어 연출 소실 등) 함께 확인.

### 5. 팔레트 — `companionPalette.ts` (데이터)

- helpee 타입 확장: `traitByWorld?: { animal: string; human: string }` (기존 `trait`는 폴백으로 유지).
- 저작 대상: helpee 마킹 goal 전수(adventure 3 · magic 3 · family 3 · friendship 2 ≈ 11개) × 2벌.
  identity 3요소(주색·형태 표식·소품) + 카드 함정 13 준수. 초안 AI → 편집장 승인.
- helper는 현행 유지(종 이미 고정 — 사람 세계에서도 펫으로 자연).

### 6. 초상 생성 — `helperPortrait.ts`

`generateHelperPortrait`에 world 인자(동물/사람 — `payload.character` 유형으로 프론트가 판정) 추가 →
`traitByWorld` 선택해 초상 프롬프트에 주입. 실패 폴백(null) 현행 유지.

## 스코프 · 영향

| 파일 | 변경 | 보호/#8 |
|---|---|---|
| `_shared/prompts/companionSceneSpec.ts` (신규) | 타입 + 조립기 + `sceneSafe()` | — |
| `_shared/prompts/companionBook.ts` | sceneSpec 방출 | 순수 추가 |
| `_shared/prompts/companionPalette.ts` | helpee `traitByWorld` 저작 | 데이터만 |
| `_shared/prompts/image.ts` | `buildSceneBlock` + `NO_TEXT_BLOCK` | #8 — NO-TEXT만 전역, 나머지 순수 추가 |
| `supabase/functions/generate-images/index.ts` | sceneSpec 수취·전달 (+배포) | #8 종단 — 순수 추가 |
| `src/pages/PreviewStory.tsx` · `src/lib/previewAsync.ts` | sceneSpec 스레딩 + 판정 승격 | 폴백 유지 |
| `src/lib/helperPortrait.ts` | world 선택 | 폴백 유지 |
| `src/lib/bookTypes.ts` · `_shared/types.ts` | 옵셔널 타입 | — |

**배포**: `chat-summary-titles`(sceneSpec 방출) + `generate-images`(렌더러) — main 머지 후.

## 스코프 밖 (deferred)

- 장면 묘사 48경로 전수 저작(C안) — 파일럿 게이트 미달 시에만.
- 가족책 다중 조연 2명+ — 기존 BACKLOG 항목, helper/helpee 안정 후.
- legacy(비 companion)·strong 경로의 SceneSpec — park (NO-TEXT 공통 블록 혜택만).
- 하얀 엣지(QA ②) — 별도 트랙(`imageFullBleedCrop` 가드).

## 구현 순서 (스텝별 성공기준 — 증거 없이 완료 처리 금지)

- **Step 1** 타입 + 캐스트 프리셋 + SceneSpec 조립기 + 유닛(결정론 스냅샷 · 48경로 캐스트 규칙) — 코드 경로 무변경, test 그린.
- **Step 2** `sceneSafe()` 변환기 — 인용부 잔존 0 게이트 테스트.
- **Step 3** 렌더러(`buildSceneBlock`·`NO_TEXT_BLOCK`) — 프롬프트 스냅샷 테스트(캐스트 가드·NO-TEXT 방출).
- **Step 4** 스레딩(프론트+엣지) — sceneSpec 없이 현행과 byte-동일 프롬프트(폴백 검증).
- **Step 5** friendship helpee `traitByWorld` 저작(goal.0/1 × 2벌) — 편집장 승인.
- **Step 6** 파일럿 렌더 friendship s0 A/B — 성공기준 1·2 육안 게이트(before 스크린샷 대비, 라벨 매핑 아티팩트 형식).
- **Step 7** 6테마 helpee 저작 확산 + 구 판정 cleanup — 별도 브랜치.

## 리스크

- **프롬프트 과밀**(3참조 + 블록 추가)로 지시 희석 → 파일럿 실측, 블록 압축 레버.
- **의성어 처리 미결** → 파일럿 A/B(NO-TEXT만 vs NO-TEXT+의성어 제거)로 결정.
- **캐스트 프리셋 ↔ 테마 서사 불일치**(예: nature 고슴도치 "내내 함께") → `helpee.pages` override로 흡수, 시트 육안.
- **NO-TEXT 전역 적용 부작용**(의성어 연출 소실) → 파일럿에서 legacy 경로 1권도 스팟 확인.
