---
adr: 0010
status: accepted
date: 2026-07-15
topic: dialogue
supersedes:
superseded-by:
---

# ADR-0010: companion 챗 전용 텍스트 오버라이드 (챗≠북 이원 렌더)

## Context

Sprout companion 챗의 저작 문장(팔레트)은 챗 버블과 동화책 비트가 **같은 필드를 공유**한다(`ep.sense/situation/glimpses/climaxes/echoes` 등 → 챗 렌더러 `renderAuthoredTurn` + 북 조립 `companionBook.ts` 양쪽 소비). 사용자 확정 제품 결정(2026-07-15, PR #201): 챗은 4-6세 템포를 위해 **초간결**(버블 2~3개, 버블당 ~1문장)이어야 하지만 **동화책 본문 품질은 불변**이어야 한다. 팔레트 원문을 줄이면 책이 같이 빈약해지므로 한 소스로는 두 요구를 동시에 만족할 수 없다.

## Decision

1. **챗 전용 오버라이드 필드 신설** — 원문 필드 옆에 `*Chat` 형제 필드(예: `situationChat`, `glimpseChat: [A?, B?]`, `climaxChat`, `echoChat`, 이후 다이어트 라운드에서 `senseChat`·`greetingsChat`·`crisisIntroChat` 등 확장). 챗 렌더러만 `ep.xxxChat ?? ep.xxx`로 소비하고, **북 조립(companionBook/Prose/BookSheet)은 절대 `*Chat`을 참조하지 않는다**(불변식 — grep으로 검증 가능).
2. **저작 원칙**: `*Chat` 값은 원문의 핵심 사건만 남긴 초간결 재저작(원문 어휘 재사용, 새 이미지 도입 금지). 인접 턴이 재진술하는 중복 문장·분위기 묘사가 삭제 대상. 질문의 지시 대상(선행사)·이름 토큰·다음 테마 훅(작별)은 유지.
3. 분기형 필드는 `[string?, string?]` — 정의된 분기만 오버라이드, `undefined`는 원문 폴백.

## Consequences

- (+) 챗 템포와 북 풍부함을 독립적으로 튜닝 가능. 오버라이드 삭제 = 즉시 원복(완전한 one-way 아님).
- (−) **이원 진실**: 원문을 고치는 편집자는 `*Chat` 동기도 확인해야 한다(시트의 턴 시트가 챗 버전을 렌더하므로 검수 면적에는 노출됨).
- (−) **워크북/codegen 미반영 상태**: 팔레트 수기 편집분이라, xlsx→팔레트 codegen 도입 시 `*Chat` 열을 워크북 스키마에 추가하지 않으면 재생성이 오버라이드를 덮어쓴다. codegen 설계 시 필수 반영 항목.
- 검증: `companionAuthoredRun.test.ts` 간결 가드(버블 수·질문⊅카드) + 시트 가드(생성물 동기) + 북 시트 diff 0(북 불변).
