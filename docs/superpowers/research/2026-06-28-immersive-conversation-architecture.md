# 리서치 1 — 몰입형 공동창작 대화 AI 아키텍처 (StoryState)

> deep-research 결과 (2026-06-28). 104 agents · 22 소스 · 25 주장 적대적 검증(19 확정 / 6 기각).
> 원본 JSON: `tasks/wlzhtpl43.output` (세션 scratch).

## 질문
Little Tale(4-8세 아이가 AI와 10-15문항 대화 → 자기 20p 동화책 공동창작)의 **순수 프롬프트 체이닝**이 턴 누적 시 (1) 질문 단조·반복 (2) 답변 복붙 (3) **질문-힌트 매핑 안 됨**을 일으킴. 이게 stateless 구조 한계인지, 어떤 아키텍처로 풀어야 하는지.

## 결론 (강한 수렴)
**질문과 힌트가 공유하는 명시적·구조화된 `StoryState`를 도입하고, 둘을 "같은 상태에서 파생되는 하나의 결합된 단계"로 만든다.** (독립 2개 LLM 호출 폐기)

학술(StoryState·SCORE·Drama Llama·Dramamancer·Narrative Studio) + 제품(AI Dungeon Story Cards/Memory)이 일관되게 같은 패턴: **상태 추적과 텍스트 생성을 분리**하고, 작은 상태 레이어가 "다음에 어떤 내용이 나올 수 있나"를 결정, LLM은 그 게이트된 상태에서 표면 텍스트만 생성.

## 핵심 권장 (4)
1. **질문-힌트 드리프트 = 구조적 해소.** 같은 StoryState에서 한 번에 생성 → 두 번째 비조율 호출 자체 제거. PEER 시퀀스도 prompt+scaffolding을 하나의 결합 단위로 설계(교육학적 일치).
2. **agentic ❌.** 무거운 자율 플래너 말고 **가벼운 결정론적 상태 레이어 + 매 턴 얇은 해석/갱신 스텝**. tool/agentic은 오히려 multi-turn 일관성 저하(검증된 trade-off). 질문 루프엔 tool 불필요.
3. **상태 ≠ 히스토리 욱여넣기.** 현 방식(히스토리를 프롬프트에)이 인정된 multi-turn 약점. 구조화 상태가 정석.
4. **점진 마이그레이션 확정 가능.** 기존 edge function 보존, StoryState 레이어를 위에 얹음.

## StoryState 필드 (경험적 공통)
- **인물 시트**(외형/속성 lock) ← 기존 `characterLock`/`visualAnchor`
- **세계/테마 설정**
- **장면 제약**(per-page)
- **약속 요소**(도입→회수, 체호프의 총) ← 기존 `commitmentRegistry`/`mustInclude`
- **서사 아크 위치** ← 기존 `Phase A-F`

→ **마이그레이션 = 신규 인프라가 아니라 기존 흩어진 구조를 하나의 StoryState로 통합.**

## 캐싱 충돌 해결
StoryState를 프롬프트 **동적(user) 부분**으로 주입 → 정적 system base(캐시) 보존. 10-15턴이라 요약/임베딩 검색 불필요.

## ⚠️ 정직한 한계 (오버셀 금지)
- 6개 주장 기각. 특히 "공유 상태가 baseline보다 일관성 *개선*"(StoryState 자체 비교주장)은 **0-3 기각**.
- → **메커니즘은 탄탄히 지지되나, "stateless보다 낫다"는 정량 우위는 이 소스들로 미입증. 우리가 직접 A/B 검증해야.**
- 소스 다수 2025-26 preprint, 일부 이미지-스토리북(대화엔 유추 적용). 4-8세 연령별 질문설계 근거는 PEER/CROWD 외 얇음.

## Open Questions (설계 시 답할 것)
1. 10-15턴용 **최소 StoryState 스키마**? 요약/검색 필요 있나(없을 듯).
2. StoryState를 prompt caching의 동적부에 어떻게 실어 캐시 유지?
3. 기존 구조(characterLock/commitmentRegistry/mustInclude/Phase)를 **그대로 StoryState로 재구성** 가능한가(=통합 vs 신규)?
4. 상태-파생 단일 질문+힌트가 아동 공동창작에서 실제로 드리프트를 줄이는지 — **자체 A/B 필요**.

## 핵심 소스
- StoryState (arXiv:2602.01305) — typed state object, localized edit
- Dramamancer (UIST'25) — interpretation/instantiation 분리, storylet 게이팅
- Drama Llama (arXiv:2501.09099) — minimal drama manager, authored triggers
- SCORE (arXiv:2503.23512) — symbolic state tracking(연속성 오류 검출)
- Narrative Studio (arXiv:2504.02426) — entity graph grounding
- AI Dungeon Story Cards/Memory — 선택적 주입 상태 저장
- Anthropic "Building Effective Agents" — workflow vs agent 판단
- DEC/Reading Rockets — PEER/CROWD dialogic reading
