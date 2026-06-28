# StoryState 설계 스펙 — 질문 엔진 + 동화책 품질 (Tier 3-A)

> 근거: 리서치1(아키텍처) · 리서치2(wow+그림책 품질) · 코드 매핑 · 사용자 합의(2026-06-28).
> 원칙(사용자): **저위험 · 점진 · 기존 edge function 보존 · 모든 연동 검증 가능 · 빠름보다 정합**.

## 0. 풀려는 문제 (현재 증상 → 원인)
| 증상 | 원인 |
|---|---|
| 질문 단조·반복 | 매 턴 히스토리만 던짐, "뭘 이미 다뤘나" 모름 |
| 답변이 책에 복붙 | 답변을 재료로 *재창작*하는 강제력 약함 |
| **질문↔힌트 매핑 안 됨** | 질문·힌트가 **독립 LLM 호출**, 공유 상태 없음 → 드리프트 |
| 완성된 책이 밋밋 | 글이 그림을 *중복 설명* + 인물만 일관(6차원 중 1) |

## 1. 핵심 아키텍처 — "이야기 기억판"(StoryState)

**한 줄:** 질문·힌트가 *같은 StoryState를 읽고*, 질문 호출이 *그 기억판을 갱신*한다. (두 함수 보존, 추가 호출 0)

### 1.1 매 턴 흐름 (점진형 — Option A)
```
아이 답변
  ↓
[story-questions 호출]  입력: StoryState + 새 답변
  출력: { 다음 질문, StateDelta(기억판 갱신분) }   ← 질문 생성하며 상태도 같이 업데이트(피기백, 추가호출 X)
  ↓
client: StoryState ← merge(StoryState, StateDelta)   (+ DB write-through, Phase 2 인프라)
  ↓
[story-hints 호출]  입력: 갱신된 *같은* StoryState
  출력: 힌트 (← 질문과 같은 상태에서 파생 → 드리프트 불가)
```
- **두 edge function 그대로**(보존). 차이는 "둘 다 같은 StoryState를 받는다" + "질문이 상태 델타도 낸다".
- StoryState는 **client 보유 + DB 동기화**(기존 stateless 모델 유지 — edge는 매번 전체 받음).
- (선택, 나중) 두 호출을 하나로 합쳐 `{질문,힌트,델타}` 한 번에 — *저위험 검증 후 최적화*. 지금은 안 함.

### 1.2 agentic? ❌
무거운 자율 플래너 X. **결정론적 상태 + 얇은 갱신 스텝**(질문 호출에 피기백). 리서치: agentic은 multi-turn 일관성 오히려 저하.

## 2. StoryMemory 스키마 (기존 구조 통합 — 신규 아님)

> ⚠️ 이름 = **`StoryMemory`** ("이야기 기억판"). `bookTypes.ts`의 기존 `StoryState`(config/chapters)와 충돌 회피 — reviewer 지적 반영.

대부분 이미 존재(통합). `StoryAnalysis`·`commitmentRegistry`·`factPack`·`characterLock`·Phase를 하나로. **M1 구현(`src/lib/storyMemory.ts`)이 정(正):**

```ts
interface StoryMemory {
  protagonistName: string; protagonistType: string;   // ← characterLock / MainCharacter
  theme: string; level: 'sprout'|'strong';            // ← worldBuilding
  // 누적 재료 (← StoryAnalysis 점증)
  locations: string[]; sideCharacters: string[];      // sideCharacters=이름만(M1). 전체 SideCharacterInfo(appearance lock)는 캐릭터 일관성 배선 시 후속
  objects: string[]; actions: string[];
  // 약속 / 갈등 (← commitmentRegistry / mustInclude)
  commitments: { element: string; introducedAtQ: number; resolved: boolean }[];
  conflictSeed?: string;
  phase: 'A'|'B'|'C'|'D'|'E'|'F'; questionNumber: number;   // ← Phase A-F
  // 드리프트 방지 트래킹
  coveredIntents: string[]; usedOpeners: string[];    // ← PHASE_INTENT / openerVariety
  answeredFacts: { q: number; intent: string; keywords: string[] }[];
}
interface StoryMemoryDelta {  // M2에서 질문 LLM이 채움, 전부 optional
  newLocations?, newSideCharacters?, newObjects?, newActions?: string[];
  newCommitments?, resolvedCommitments?, answerKeywords?: string[]; conflictSeed?: string;
}
```
- **순수 함수(M1 완료)**: `buildInitialStoryMemory` · `mergeStoryMemory(memory, delta, turn)` · `renderStoryMemoryForPrompt`. node:test 7개.
- **갱신**: 매 턴 질문 호출이 델타 반환 → client `mergeStoryMemory`. intent/opener는 client가 결정론적으로 채움(TurnMeta).
- **캐싱**: `renderStoryMemoryForPrompt` 결과를 프롬프트 **동적(user) 부분**에 주입 → 정적 system base(캐시) 보존.

### 2.1 Deno edge 타입 공유 전략 (reviewer 지적 — M2 전 결정)
- TS 타입(`StoryMemory`/`StoryMemoryDelta`)은 **client(src) 소유.** edge(Deno)는 import 불가.
- edge(story-questions)는 **LLM tool-output JSON 스키마**로 Delta를 *생성*만 (전부 optional string[]이라 스키마 단순·안정).
- client 수신 시 **`normalizeDelta`(알려진 키만 수용)** 런타임 가드 → 중복정의 드리프트 차단. (M2 작업)

### 2.2 M2 호출부 영향 (reviewer 지적 — 동시 갱신 필수)
story-questions 응답이 `{question}` → `{question, stateDelta, turnMeta}`로 확장 시 **소비처 동시 갱신**: `StoryStudio.tsx` 4곳(L663·L827·L972·L1210) + `HomePage.tsx` warmup. (M2 플랜에 task로)

- ⚠️ 룰 #7: 신규 `storyMemory.ts`는 src(보호 디렉토리 무관). edge 확장 시 pipeline/·storybook/ 내부 *최소 변경* + 영향분석.

## 3. wow / 몰입 설계 (리서치2 — 대화)
이미 가진 PEER/CROWD 위에 *추가*:
1. **행위성**: 아이가 "선택자"가 아니라 "저자". 매 답이 실제로 StoryState를 바꿈(눈에 보이게).
2. **번갈아 같이 짓기**: 면접 X. AI가 이야기 한 스푼 보태고(Expand) 아이가 방향 정함. (turn-taking joint storytelling)
3. **되살림(callback)**: 질문이 StoryState의 *아이가 만든 요소*를 직접 호명 ("깡총이가 잃어버린 친구를...").
4. **on-topic 유도**: 질문이 아이를 *이야기 안으로* 끌어옴(딴 길 방지 — 몰입이 효과를 매개).
5. **감정 3종 공학**: Joy(상호작용) · Anticipation(목표 명확·다음 단계 예고) · Trust(심판 톤 0, scaffolding).

## 4. 동화책 글 작성 원칙 (리서치2 — 결과물) ⭐ 사용자 합의 반영
**"글 줄이기"가 아니라 "역할·리듬·품질 설계"** (한국 명작 = 글 풍부):
1. **글은 풍부하게** (시중 책에 안 밀리게) — 양 안 줄임.
2. **단, 그림과 안 겹치게**: 글=속마음·소리·대사·감정결·시간흐름 / 그림=외형·배경·표정. (중복 = 밋밋의 원인)
3. **리듬 변주**: 대부분 풍부, *절정 1-2p만* 짧게(드라마). (전체 짧게 X)
4. **6차원 일관성**: 시간·공간·인물·사건·스타일·테마 (지금 인물만 → 6개 다).
5. **페이지 넘김 장치**: 짝수 p 끝 "다음 장 궁금".
6. **자가채점 루브릭(Caldecott 5)**: 예술기법·이야기의 회화적 해석·스타일 적합·plot을 그림으로 전달·아이 몰입. → 20p가 "시중 책 이기나" 체크.

## 5. 참조 팔레트 (테마×연령 12칸, 내부 레시피 — 유저 비노출)
`Record<StoryTheme, Record<WriterLevel, FlavorBlend>>` (기존 PHASE_INTENT_BY_THEME와 동형):
- 4가지 맛: ①깊이·감동(명작) ②재미·유머(인기작) ③리듬·반복·낭독 ④상호작용·서프라이즈
- 각 맛 = *기술 + 예시 책 앵커*(제목 나열 X, 기술 가르치기). 예: ②=《비둘기…》/《안 돼,데이비드!》의 반복+반전 웃음, ③=《곰 사냥…》 후렴.
- 배합 예: 모험+Strong = ②③④↑ ①↓ / 우정+Sprout = ①③↑ / 마법+Strong = ④↑↑.
- 12칸 초안은 구현 플랜에서 작성 → 사용자 조정.

## 6. 점진 마이그레이션 (저위험, 단계별 검증)
| 단계 | 내용 | 검증 |
|---|---|---|
| **M1** | `StoryState` 타입 + 순수 빌더/머지 로직(신규 파일) + node:test | 단위테스트 |
| **M2** | story-questions: StoryState 입력 + StateDelta 출력 추가 (기존 출력 보존) | 실제 질문 생성, 드리프트 전후 비교 |
| **M3** | story-hints: 같은 StoryState 입력 → 힌트 파생 | 질문↔힌트 매핑 확인 |
| **M4** | client: StoryState 보유·merge·DB 동기화 배선 | 이어하기 복원 |
| **M5** | 본편 글 원칙(§4) + 6차원 일관성 + Caldecott 루브릭 자가채점 | 실제 책 1권 채점 |
| **M6** | 12칸 팔레트 배합 | 테마별 톤 확인 |
- 각 단계 독립 배포 가능, 실패 시 그 단계만 롤백. edge function *교체 아님, 입출력 확장*.

## 7. 검증 (⚠️ 리서치1 경고: "stateless보다 낫다"는 우리가 입증해야)
- **A/B**: 같은 캐릭터·테마로 (기존 vs StoryState) 책 각 1권 → 드리프트(질문반복·힌트불일치)·책 품질(Caldecott 5점) 비교.
- 순수 로직(빌더/머지/델타추출)은 node:test로 결정론 검증.
- reviewer 에이전트로 단계별 DoD.

## 8. 리스크
- StoryState 델타 추출이 LLM 의존 → 부정확 시 상태 오염. 완화: 결정론 폴백(키워드/intent는 코드로) + LLM은 보조.
- 캐싱: StoryState가 매 턴 바뀌어 동적부에 → 정적 base만 캐시(설계대로면 영향 0, 측정 필요).
- 룰 #7: 보호 디렉토리 최소 변경, 영향분석 필수.

## 다음
이 스펙 사용자 검수 → `writing-plans`로 M1부터 bite-size 구현 플랜 작성 → 단계별 구현·배포·검증.
