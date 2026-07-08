---
adr: 0001
status: superseded
date: 2026-07-05
topic: dialogue
supersedes:
superseded-by: 0002
---

# ADR-0001: companion 대화를 단일 structured 콜로 — 선택은 힌트 버튼, 질문은 몰입형

## Context

companion 대화(아이가 만든 캐릭터가 in-world 1인칭으로 질문, 아이가 자기 이름으로 답)를 개선한 "커밋 A"(feat/companion-refine, 머지·배포됨, flag OFF)가 **실측 judge 3.6/10**(이전 3.0과 동급, flag ON 비권고)을 받았다.

근본원인 진단(dialogue-immersion-judge + 자기반박 3라운드):
1. **커밋 A의 70/30 "구체적 두 갈림길" 설계가 결함.** Q2~Q10 9턴 전부 "A할까 B할까?" = 메뉴 읽는 사회자. 리모컨("나 뭐 할까?")을 메뉴로 바꿨을 뿐 둘 다 공식. 스펙 "질문은 고르기(X) 발명(O)" 위반.
2. **이진 선택은 질문 텍스트가 아니라 힌트 UI에 구조적으로 박혀 있다** — 아이 입력=힌트 2개 클릭(`story-hints/index.ts:37`)이 지배적(4-6세 자유입력 거의 안 씀). 질문만 열어도 아이는 여전히 2택.
3. **질문·힌트가 별도 LLM 콜** → 미스매치(#6) 구조적 잔존 + 턴당 2~4 직렬 콜.
4. `deriveCompanionState`(상태 원장)가 직전 답을 이기고 stale 항목을 끌어와 상태 혼선 유발(순net 해로움).

두 실패모드 사이에서 진동: 빈 위임(3.0) ↔ 이진 메뉴(3.6). 프롬프트만 또 만지면 세 번째 공식화 우려.

## Decision

companion 질문·힌트 생성을 **단일 structured-output(JSON) 콜**로 통합한다:
- 루비가 한 콜에서 `{ say, hints[2], (선택)consequenceSeed }`를 저작.
- **`say` = 몰입형 열린 질문** — 직전 답의 감각적 결과 + 루비 자신의 반응 + 뿌리박힌 상황. **선택지 나열 금지**(질문 텍스트에 "A할까 B할까" 넣지 않음).
- **`hints[2]` = 그 상황에서 루비가 할 구체 행동 2개** — 이진 선택을 **버튼(제자리)에** 둔다. 같은 콜이 저작하므로 질문·힌트 100% 싱크(#6 해소).
- 다음 턴 `say`가 **고른 힌트의 결과를 물성으로 회수**(choice→consequence 강제).
- **`deriveCompanionState` 제거**, 직전 답 1개를 강조하는 방식으로 대체.
- **멱등:** 저장/누적 상태 0, say/hints는 요청 입력(character·answers)의 순수 함수로 구성. 비결정은 gpt 샘플링뿐(상태오염 아님).
- flag-gated·Sprout-first·OFF byte-동일 유지. system base static(캐싱 보존).

## Consequences

**쉬워지는 것:**
- 이진 메뉴 결함 해소(질문 열림 + 선택은 버튼).
- #6(질문↔힌트 미스매치) 구조적 소멸.
- 비용/지연 ~2배 절감(턴당 2~4콜 → 1콜; best-of는 JSON 스키마 자기순응으로 축소).
- 상태 혼선 제거(deriveCompanionState 삭제).

**어려워지는 것 / 리스크:**
- **되돌리기 어려움(one-way door):** 프론트 계약 변경(story-questions 4곳 + story-hints 1곳 → 단일 응답포맷) + story-hints 폐기/흡수.
- JSON 모드가 산문 품질 약간 저하 가능(→ `say`는 free-text로).
- 스키마를 system base에 박으면 캐시 무효화(→ schema 짧게·안정).
- **여전히 못 고치는 것:** ① 캐릭터 will(프롬프트-craft, 리모컨 진자 리스크 잔존 — 스토리별 '루비 목표' 상태로 완화) · "아이가 발명"(힌트 UI=2택 구조상 불가; 자유입력 채택=v2 STT 영역). 이 둘이 진짜 천장.

**검증 게이트:** 구현 후 on-fork 답변으로 **N≥3 재judge**. ~5 못 넘으면 "캐릭터가 아이에게 묻기" 프레이밍 자체를 재검토(이 ADR supersede).

## Alternatives

- **프롬프트-only A.1**(질문에서 이진 갈림길만 제거, 2-콜 유지) — **기각.** 자기반박 3라운드: (a) 리모컨 진자 회귀 (b) 힌트-메뉴 그대로(아이 여전히 2택) (c) #6·디커플 미해결. 천장≈지금. 가역이지만 불충분.
- **커밋 A 그대로 flag ON** — 기각. 실측 3.6 실패.
- **프레이밍 폐기**(캐릭터가 아이에게 묻는 구조 자체 재검토) — 보류. Alt 3(단일콜+몰입질문+버튼선택)를 아직 안 써봤으므로, 한 번 더 시도 후 실패 시로 연기.
