# Companion 완전 저작(Full-Authored) 전환 — Design

- 날짜: 2026-07-07
- 상태: 검수 대기 (사용자 승인 후 plan 작성 → 구현)
- 선행: 2026-07-06 장면 대본 재설계 (main 머지·배포·실측 완료)
- 관련 ADR: ADR-0006 (완전 저작 전환 — one-way)
- 전제 플레이 로그: 2026-07-07 마법 테마 실플레이 (구조 4대 문제 해소 확인, 톤 문제 + 숨은 결함 3건 발견)

## 결정 (사용자 확정 2026-07-07)

**Sprout companion 챗의 모든 문장을 사람이 사전 저작한다 — 챗 턴 LLM 0콜.**

| | AS-IS (2026-07-06 구조) | TO-BE (완전 저작) |
|---|---|---|
| 질문·카드 | 저작 ✅ | 저작 ✅ (톤 재저작) |
| 직전 선택의 결과 버블 | LLM (validate+2attempt+3단 폴백) | **선택지에 저작 `result`** |
| 장면 묘사·이음새 | LLM + 플래너(세션 1콜) | **저작** (플래너 콜 소멸) |
| Tier2 슬롯 (탐색 명사·놀이 행동) | LLM 생성 + 정규화 | **테마별 저작 풀 + 시드 로테이션** |
| 챗 턴 응답 | 3~8초 (gpt-4o 대기) | **LLM 대기 0** (§⑦ 배선) |
| 폴백 사다리 (tier A/B/C) | 3단 | **소멸** (저작이 곧 본편) |
| 사전 교정 가능 범위 | ~60% | **100%** |
| 20페이지 책 생성 | LLM | LLM **유지** (변경 없음) |

근거 요약 (ADR-0006 상세):
1. 선택-only 전환 후 LLM의 남은 역할은 "표현 다양성"뿐 — 저작으로 대체 가능한 역할.
2. 상태 공간 유한 (10턴 × 2선택 × 시드 4) — 전부 열거·저작 가능한 규모. 상용 명작(80 Days, Fallen London, Choice of Games)이 같은 구조로 검증.
3. 품질 천장이 편집 감각인 제품 — 실플레이에서 어색한 문장은 한 번 고치면 영원히 고쳐짐 (LLM은 프롬프트를 조여도 확률 재발 — 2026-07-07 실측의 "함께 가기 하니까" 비문·3인칭 누수·라벨 누수가 그 증거).
4. 부수 효과: 턴 즉답(유아 몰입), 챗 LLM 비용 0, 장애 지점·폴백 사다리 소멸.
5. 리스크 헤지: `COMPANION_LLM` 플래그로 LLM 양념 복원 가능 (§⑥).

**분기 보존**: 완전 저작은 분기를 없애는 게 아니라 모든 분기를 미리 쓰는 것. 시드 4 × Q1 2 × 탐색 2 × 목표 4 × 조력자 4 × 위기해결 2×2 × Tier2 각 2 = 테마당 수천 플레이스루. 아이의 선택마다 다른 저작 `result`가 나가므로 "내 선택이 이야기를 만들었다"는 체감은 유지·강화된다.

---

## 확정 톤 테이블 (사용자 저작 기준 — 2026-07-07 대화에서 확정)

톤 원칙 4가지 (보이스 바이블의 뼈대, 리서치로 보강 예정):
1. **정보의 시간차 공개**: 지각이 실시간 전개 (감지→궁금→확인→추가 발견). "어 뭐지? 보석이네! 꽃도 있어!"
2. **캐릭터의 무지 = 동등한 시선**: 다 아는 안내자 ❌ → 아이와 똑같이 모르는 단짝.
3. **질문의 경량화**: 발견 시퀀스가 선택지를 이미 보여줬으면 질문은 짧은 열린 문장. 목표/조력자/축하는 옵션 자체가 감정을 담아 낭독될 때 더 좋으므로 낭독형(qFrag) 유지.
4. **몸 동작 어휘 + 현장 비명**: "뛰어갈까"(신체성), 위기는 CCTV 중계가 아니라 캐릭터가 직접 겪는 비명("으악, 발이 푹푹 빠져!").

| 턴 | 패턴 | 확정 질문 골격 (테마 공통 — 시트에서 편집 가능) |
|---|---|---|
| Q1 인사놀이 | 낭독형 | `{이름}아! 우리 여기서 신나게 놀자! {A.qFrag}, {B.qFrag}?` |
| Q2 탐색 | **발견 시퀀스 + 짧은 열린 질문** | `어, 뭐지? {A명사}네! {B명사}도 있어! 우리 어디로 먼저 뛰어갈까?` |
| Q3 목표 | 낭독형 | `{이름}아, 우리 {goalA.qFrag}, {goalB.qFrag}?` |
| Q4 조력자 | 의성어 이동형 낭독 | `{helperA.qFrag}, {helperB.qFrag}?` |
| Q5·Q7 위기 | 현장 비명 + 짧은 질문 | `{crisisQuestion}` (전면 재저작 — 감탄+의성어 오프닝) |
| Q6 전진 | 낭독형 | `자, 출발! {A.qFrag}, {B.qFrag}?` |
| Q8 절정 | 감정 선언 + 공 돌리기 + 낭독 | `우리가 해냈어! {이름} 너 덕분이야! 너무 행복해! {A.qFrag}, {B.qFrag}?` |
| Q9 여운 | 낭독형 (차분) | `휴우, 신나게 모험했더니 조금 졸려… {A.qFrag}, {B.qFrag}?` |
| Q10 작별 | 감정 + 짧은 열린 질문 | `벌써 갈 시간이야? 너무 아쉽다! 헤어지기 전에 우리 뭘 할까?` |

- 질문 버블은 코드 렌더 영역이므로 발견 시퀀스의 수사적 물음표("어, 뭐지?") 허용. 최종 물음표 1개 규칙은 "진짜 질문 1개"로 재정의.
- `{X}네` 조사: `koreanJosa.ts`에 `"이네/네"` pair 추가 (받침 규칙 동일).

---

## 아키텍처 — "선택지가 결과를 들고 다닌다"

```
[세션 시작]  scenePlan = 순수 함수(theme, seed)      ← 플래너 LLM 콜 소멸
[매 턴 N]   버블1 = 직전 선택지의 저작 result        ← optionId 조회 (LLM 소멸)
            버블2 = 저작 장면 문장(해당 턴만: 이음새·위기등장·절정·작별회상)
            질문버블 = 확정 톤 템플릿 + 저작 qFrag   (기존 코드-렌더 확장)
            카드 2개 = 저작 display/value            (기존 유지)
```

모든 문장의 출처가 팔레트(저작물)가 되므로, **팔레트 = 대본 전체**가 된다.

### ① 팔레트 확장 — companionPalette.ts (V3)

기존 `AuthoredOption { id, label, display, value }`에 2필드 추가, 신규 풀 4종 신설:

```ts
type AuthoredOption = {
  id: string; label: string;
  qFrag: string;    // 질문 조각 — "-ㄹ까" 종결 ("깜깜한 별빛을 반짝 켜 줄까")
  display: string;  // 카드 (이모지 1 + ≤18자)
  value: string;    // 책 재료 — "-기" 종결
  result: string;   // ⭐ 신설 — 이 선택의 결과 버블 1-2문장 (다음 턴 첫 버블로 나감)
};
type AuthoredSolution = { id, qFrag?, display, value, item, result };  // result 신설
type ChallengeSetV2 = {
  crisis: string;
  crisisIntro: string;     // ⭐ 신설 — 위기가 터지는 순간의 현장 중계 버블 (구 LLM 버블 대체)
  crisisQuestion: string;  // 재저작 (현장 비명 톤)
  solutions: [AuthoredSolution, AuthoredSolution];
};
type ThemePaletteV3 = {
  backgrounds: string[];
  greetings: string[4];        // ⭐ Q1 버블1 — 배경별 인사 오프닝 (시드와 같은 인덱스)
  playActions: AuthoredOption[4];   // ⭐ Q1 놀이 행동 풀 (구 LLM verb 슬롯 대체)
  explorePairs: ExplorePair[4];     // ⭐ Q2 명사쌍 풀 { a, b: ExploreNoun } — 발견 시퀀스용
  goals: AuthoredOption[4];         // qFrag·result 추가 + 재저작
  helpers: AuthoredOption[4];       // 동일
  challengeSets: ChallengeSetV2[4]; // crisisIntro·result 추가 + crisisQuestion 재저작
  advanceActions: AuthoredOption[4];   // ⭐ Q6 전진 행동 풀
  celebrateActions: AuthoredOption[4]; // ⭐ Q8 축하 행동 풀
  restActions: AuthoredOption[4];      // ⭐ Q9 여운 행동 풀
  farewellActions: AuthoredOption[2];  // ⭐ Q10 작별 카드 (기존 고정 문구의 저작 승격)
  transitions: Record<"S2"|"S3"|"S4"|"S5", string>; // ⭐ 장면 이음새 (구 generic 한 줄 대체)
  climaxByGoal: string[4];   // ⭐ Q8 버블2 — 목표 달성 묘사 (goal 인덱스별, 콜백 소품 포함)
  farewellByGoal: string[4]; // ⭐ Q10 버블1 — 오늘 모험 되짚기 (goal 인덱스별)
};
type ExploreNoun = { noun: string; display: string; value: string; result: string };
```

- 풀 선택은 전부 **시드 로테이션** (`rotatedPairV2` 재사용): 같은 테마+같은 시드+같은 선택 = 같은 대화 (재생 변주는 시드 4 × 선택 조합).
- `result` 저작 규칙: 인과 신호어("~하니까"/"그러자") + 반전/감정, ≤ 2문장, 각 ≤ 40자 권장. ADR-0004 화법("우리", "네 덕분이야") 준수. `{이름}` 슬롯 허용 (렌더 시 치환).
- 조합 폭발 방지 설계: `result`는 **선택지 자신에만** 귀속 (goal과 무관). goal 의존 문장은 `climaxByGoal`·`farewellByGoal` 딱 2곳으로 한정 — 교차 조합 저작 불필요.

### ② 턴별 버블 소스 맵 (계약)

| 턴 | 버블1 | 버블2 | 질문버블 | 카드 |
|---|---|---|---|---|
| Q1 | `greetings[seedIdx]` | — | Q1 골격 + playActions qFrag | playActions pair |
| Q2 | 직전(Q1 playAction).result | — | 발견 시퀀스 + explorePair 명사 | explorePair display |
| Q3 | 직전(Q2 exploreNoun).result | — | Q3 골격 + goals qFrag | goal pair |
| Q4 | 직전(Q3 goal).result | — | Q4 골격 + helpers qFrag | helper pair |
| Q5 | 직전(Q4 helper).result | `transitions.S3` → `crisisIntro`(위기1) | `crisisQuestion`(위기1) | solutions |
| Q6 | 직전(Q5 solution).result | — | Q6 골격 + advanceActions qFrag | advance pair |
| Q7 | 직전(Q6 advance).result | `transitions.S4` → `crisisIntro`(위기2) | `crisisQuestion`(위기2) | solutions |
| Q8 | 직전(Q7 solution).result | `climaxByGoal[goalIdx]` | Q8 골격 + celebrateActions qFrag | celebrate pair |
| Q9 | 직전(Q8 celebrate).result | `transitions.S5` | Q9 골격 + restActions qFrag | rest pair |
| Q10 | 직전(Q9 rest).result | `farewellByGoal[goalIdx]` | Q10 골격 (고정) | farewellActions |

- 위기 턴 버블2는 `transitions` + `crisisIntro` 순서로 최대 2문장 — **위기 턴은 위기가 반드시 서술된 뒤 질문**이 나간다 (2026-07-07 실측 결함 "위기 서술 없이 질문만" 원천 차단).
- 직전 optionId 미존재(레거시 진행 세션·자유입력 흔적) 시: 해당 턴 버블1 = `우리가 {lastChoice value의 -기→-니까 변환} 이야기가 한 걸음 나아갔어!` — 유일하게 남는 결정론 변환 유틸 (구 tier-C 폴백의 비문 수정판). 신규 세션에선 도달 불가.

### ③ 렌더러 — companionTemplates.ts (V3)

- `TIER2_Q`/`TIER1_Q` 롤별 변형 → **확정 톤 골격 1종**으로 교체 (변주는 문형이 아니라 저작 풀 로테이션이 담당 — "~중에 뭐부터 볼까?" 6회 반복 문제의 해법은 골격 다양화가 아니라 골격 자체의 재미).
- `normalizeVerbSlot`/`normalizeNounSlot`/`NOUN_JA_BLOCKLIST`/`fallbackSlotsFor`/`VERB_FALLBACK` — LLM 슬롯 소멸로 **삭제** (프론트 drift 가드 companionBranchFallback도 동반 정리 §⑦).
- `renderAuthoredTurn(q, theme, seed, stateV3)` 신설: §② 소스 맵대로 버블 배열+카드 조립. 순수 함수 — node:test 전 조합 스냅샷 가능.
- 조사 처리: 기존 `josa()` + `"이네/네"` 추가. qFrag·result는 저작 시 조사를 문장 안에 포함하므로 렌더 시 조사 결합은 Q2 발견 시퀀스(`{A}네`)와 폴백 변환뿐.

### ④ 상태층 — companionGameState.ts (유지 + 소폭)

- `deriveGameStateV2`(optionId 기반) 그대로 — 완전 저작의 전제 조건이 이미 구현돼 있음.
- 추가: `lastOptionId` 파생 (직전 답의 optionId — result 조회용). Tier2 저작 풀 옵션도 palette id(`{theme}.play.{i}` 등)를 갖게 되어 `optionById` 조회로 통일 (`t2.q{n}.{a|b}` 임시 id 폐기).
- `deriveInjectedMustIncludeV2`·book-gen 입력(question join·value·stripCompanionAddress) — **무변경**.

### ⑤ 플래너·검증기·폴백 스택 — 소멸

- planOnly LLM 콜·`buildPlannerSystemPrompt`·`buildPlannerUserPrompt`·`validateScenePlan` — 제거. `scenePlan`은 `buildDefaultScenePlan(theme, seed)` 순수 함수가 유일한 진실이 되고, 프론트의 planOnly fetch와 턴 요청의 scenePlan 전달도 제거 (서버가 매 턴 재계산 — 결정론이라 동일).
- `validateCompanionSayV2`·2-attempt 루프·retry instruction·tier A/B/C 폴백·`[companion-fallback]` 로그 — 제거 (저작 경로에 실패 모드가 없음). 3인칭 누수·라벨 누수 검출기도 챗에선 무대상 (저작 검수가 대체).
- `renderCompanionRecent` — LLM 컨텍스트용이었으므로 `COMPANION_LLM` ON 경로 전용으로 강등.

### ⑥ LLM 강등 — `COMPANION_LLM` 플래그 (기본 OFF)

- featureFlags.ts에 `isCompanionLlmEnabled()` 추가 (env `COMPANION_LLM`, 기존 readFlag 패턴).
- OFF(기본): 챗 턴에 외부 콜 0. ON: 저작 버블 조립 **후** LLM이 "감정 한 스푼" 버블 1개를 추가 시도 (additive-only — 저작 문장 변형 금지, 실패·검증 불통과 시 조용히 생략, 폴백 불필요).
- 목적: 배포 후 실플레이 A/B용 리스크 헤지. 저작만으로 충분하면 영구 OFF.

### ⑦ 배선 / 블라스트 반경

**서버 조립 유지 (권장안)** — 턴 응답 = 네트워크 왕복만 (~0.2-0.5s, 기존 3-8s 대비). 프론트 순수 조립(진짜 0ms)은 Deno↔Vite 코드 공유 구조가 필요해 별도 라운드로 미룸 (Non-goal).

| 파일 | 변경 |
|---|---|
| `_shared/prompts/companionPalette.ts` | V3 확장 (①) — 이 라운드 최대 볼륨 (6테마 저작) |
| `_shared/prompts/companionTemplates.ts` | 확정 톤 골격 + renderAuthoredTurn (③), 슬롯 정규화 삭제 |
| `_shared/prompts/companionGameState.ts` | lastOptionId (④) |
| `_shared/prompts/companionScenePlan.ts` | 플래너·validator 삭제, default plan에 저작 transitions 배선 (⑤) |
| `_shared/prompts/companionQuestion.ts` | V2 system base·turn guide → `COMPANION_LLM` 전용 축소 (⑥) |
| `_shared/featureFlags.ts` | `isCompanionLlmEnabled` (⑥) |
| `supabase/functions/story-questions/index.ts` | companionNative 블록: LLM 콜·폴백 제거 → renderAuthoredTurn 호출 (planOnly 분기 제거) |
| `src/` (프론트) | planOnly fetch·scenePlan 전달 제거, companionBranchFallback 정리 (응답 shape는 동일 — sayBubbles/hints 계약 무변경) |
| `docs/content/companion-script-*.md` | ⭐ 신설 — 테마별 대본 시트 6개 (§⑧) |

- **OFF/Strong byte-동일 보존**: companionNative 분기 내부만 변경. `COMPANION_CHAT=off` 및 Strong 경로 무영향.
- 응답 계약(`mapCompanionResponse` shape) 무변경 — 프론트 렌더·TTS·book-gen 입력 전부 그대로.
- 절대룰 #2 무관 (gpt-4o 호출부가 **줄어드는** 방향 — planOnly·턴 콜 제거 후 grep 재확인).

### ⑧ 시트↔코드 동기화 (편집 워크플로)

- 시트 = `docs/content/companion-script-{theme}.md` (테마당 1파일): 턴 시트(Q1-Q10 버블 해부 + 예시 카드) + 팔레트 시트(전 항목 표). **사용자가 편집하는 실물**.
- 편집 규칙 (시트 머리에 명기): `display` 이모지1+≤18자 / `qFrag` "-ㄹ까" 종결 / `value` "-기" 종결 / `result` ≤2문장·인과 신호어 / `crisisQuestion` 물음표 종결 / 금지어(무서운 표현·"선택/골라"·추상어). 조사·문법·코드 반영은 AI 몫.
- 동기화: 사용자 편집(파일 직접 or 채팅 지시) → AI가 팔레트 코드에 반영 → **가드 테스트**가 시트 표의 핵심 칸(qFrag·display·value·result·crisisQuestion)과 코드 팔레트의 불일치를 fail로 잡음 (시트 파서 유닛 테스트 — VERB_FALLBACK drift 가드와 같은 패턴).
- 협업 프로토콜: ① AI가 확정 톤 전량 초안 → ② 사용자 편집(편집장) → ③ AI 동기화+검증 → ④ 테마당 실플레이 1회 체감 확인. 마법 테마 파일럿 → 보이스 바이블 확정 → 5테마 확장.

---

## 저작량 계약 (테마당)

| 항목 | 수량 | 신규 문장 필드 |
|---|---|---|
| greetings | 4 | 4 |
| playActions / advanceActions / celebrateActions / restActions | 4×4 | qFrag·display·value·result ×16 |
| explorePairs | 4쌍(명사 8) | display·value·result ×8 |
| goals / helpers | 4+4 | qFrag·result 신설 + 기존 재검토 ×8 |
| challengeSets | 4세트 | crisisIntro·crisisQuestion 재저작 ×4, solutions result ×8 |
| farewellActions | 2 | 2 |
| transitions | 4 | 4 |
| climaxByGoal / farewellByGoal | 4+4 | 8 |

≈ 문장 110-140개/테마 (그림책 한 권 분량) × 6테마. 초안은 AI(보이스 바이블 기반), 확정은 사용자.

## 검증 게이트

1. **유닛**: renderAuthoredTurn 결정론 (같은 입력=같은 출력), 시드 로테이션 경계, 조사(이네/네 포함), 레거시 폴백 변환("-기→-니까" 비문 케이스), 시트↔코드 가드 (node:test).
2. **전수 스냅샷**: 6테마 × 시드 4 × 대표 경로 — 모든 턴 버블·질문·카드가 저작 사전에서만 조립되는지 + 금지어 0 + `{이름}` 치환 누락 0.
3. **typecheck + 전체 테스트** (`npm run typecheck`, `npm test`) — 증거 첨부.
4. **실플레이**: 마법 테마 완주 → 톤 체감 검수 (사용자) → judge 델타 채점 (이전 전문 대비).
5. **book-gen 정합**: 완주 세션으로 chat-summary-titles coverage ≥ 0.6 확인 (question/value 계약 무변경이므로 회귀 없음 예상 — 실측으로 증명).

## 구현 순서 (승인 후)

1. **구조 라운드** (코드): 팔레트 V3 타입·렌더러·상태·배선 — 마법 테마만 저작 콘텐츠 선탑재 (파일럿). 나머지 5테마는 임시로 기존 콘텐츠 + 기계 변환 qFrag/result 플레이스홀더 (플래그 뒤라 미노출).
2. **마법 시트 검수**: `companion-script-magic.md` 초안 (보이스 바이블 리서치 반영) → 사용자 편집 → 동기화 → 실플레이.
3. **5테마 확장**: 테마별 시트 초안 → 검수 → 동기화 (테마당 1회 검수 세션).
4. 배포·검증 게이트 → `COMPANION_LLM` OFF 상태로 라이브.

## 정직한 천장 / Non-goals

- **재생 다양성 축소**: 같은 테마+시드+선택 = 같은 대화. 이 제품은 "아이 1명이 책 1-2권" 흐름 + 개인화 마법은 책 생성(LLM 유지)에 있으므로 수용. 시드 4 로테이션이 재플레이 변주 담당.
- **"AI와 대화" 서사 약화**: 부모 포지셔닝 이슈 — 마케팅 문구는 "AI가 만드는 책" 중심으로 (챗 즉답은 아이 체감엔 오히려 플러스).
- Non-goal: 프론트 순수 조립(0ms)·Strong companion-native·자유입력 복원·시트 자동 codegen. 각각 별도 라운드.
