# sprout 신뢰성 4-레이어 로드맵 (마스터)

> **🔄 새 세션 재개법 (이 대화 기억 없이 시작해도 됨)** — 프롬프트에 붙여넣기:
> *"wonder-words-ai 이어서 하자. `docs/BACKLOG.md` 🧭 로드맵 + 이 스펙 + 메모리 `sprout-reliability-roadmap` 읽고 현 상태를 실측 확인(구조/문서로 '완료·작동' 단정 금지 — DEV-LESSONS W13). Phase 1(sprout 책 신뢰성+결정론)부터 이어가자. 착수 전 목표·성공기준 명시, 첫 스텝 = `generate-story-pages` LLM 재창작 기여 실측."*

> 작성 2026-07-09. **이 세션 진단 기반 통합 로드맵.** BACKLOG 🧭 섹션이 이 문서를 가리킨다(세션 시작마다 로드 → anti-forget 앵커).
> 성격: 여러 기능을 관통하는 전략 로드맵. 각 Phase는 실행 시 자체 spec/plan을 가진다.
> 선행: `2026-07-09-image-quality-and-multiside-consistency-design.md`(Phase 2 세부), `2026-07-09-side-character-consistency-poc-design.md`(B+ 결정).

## North-star

모든 아이(sprout 4-6 · strong 6-8)가 **신뢰성 있게** 다음을 얻는다: 질문 완주 → 제목/표지 → 미리보기 2장 → CTA/결제 → **전체 20페이지 책** — 구조가 항상 온전하고(truncation 0), 화풍 일관·글자 0·주인공/조연 외형 일관. **결정론을 최대화해 LLM 에러를 최소화**(제품 차별점 #5의 실현).

## 진단 요약 (2026-07-09, systematic-debugging Phase 1)

편집장 실측으로 두 전제가 뒤집힘 (교훈 DEV-LESSONS W13):
- **"sprout 완결"은 거짓** — 질문/챗은 작동(`story-questions` companion 경로, `companion-script-*.md`대로)하나, **책이 2장에서 freeze**하고 산문이 `companion-book-*.md`와 다름.
- **"다중조연=strong만"은 거짓** — sprout 저작 가족책(`companion-book-family.md`)에 동생·엄마·할머니 다중조연이 등장.

두 핵심 결함 (code-verified):
- **P2 · 2장 freeze (🔴 매출차단):** 프론트 async 플로우에서 백그라운드 18장 생성이 **150s 타임아웃**(`PreviewStory.tsx:906`)인데 생성은 **~260s** 필요 → 타임아웃 → catch(`:965-971`)가 `length===0`일 때만 에러 → 이미 2장이라 **침묵 삼킴** → 3페이지 row 없어 CTA 렌더 안 됨 → 결제해도 텍스트 복구 X. **Supabase 플랜 무관**(프론트 타임아웃이 먼저 끊음). strong도 동일 재현.
- **P1 · 책이 book-md와 다름 (설계상):** `companion-book-*.md`는 **장면 아웃라인**(파일 헤더 "산문은 LLM이 씀"). `buildAuthoredBookOutputs`는 아웃라인·factPack만(LLM 0콜), 실제 산문은 `generate-story-pages`가 **GPT-4o로 매번 재창작** + repair 패스.

**핵심 수렴:** sprout 산문을 결정론(저작문장+치환, LLM 0콜)으로 바꾸면 P1 해결 + 18장 LLM 백그라운드콜 소멸 → **P2 트리거도 소멸.** 즉 "동화책도 사전설계"는 안정성 nicety가 아니라 매출차단 버그의 근본 치료.

## Phase 0 · 거버넌스 (실수 재발 방지 가드레일)

- **목표:** 매 작업 목표+성공기준 강제 · 이번 교훈 기록 · 문서 정합.
- **성공기준:** docs-lint 통과 · 커널 ≤300줄 · 룰 중복 0 · BACKLOG가 로드맵 반영.
- **작업:** 커널 계약에 "목표+성공기준 0단계" · WORKFLOW §9.1 pre-flight 스텝 · DEV-LESSONS W13 · BACKLOG 로드맵/freeze/배포완료/정합 · 이미지 스펙·메모리 정정.

## Phase 1 · Layer 0 — sprout 책 신뢰성 + 결정론 (본 과제 #1, FULL)

- **목표:** sprout 완주 시 **항상** 표지 + 미리보기 2 + 3장째 CTA + (결제) 나머지 18장. 산문은 저작 의도(book-md)대로. 침묵 freeze 0.
- **성공기준(사전등록):** N회 완주 → 20장 100%(truncation 0) · 텍스트가 저작본과 일치 · CTA 3장째 출현 · 결제 후 잔여 전달 · 생성 시간 목표 이내 · 어떤 실패도 침묵하지 않음(에러+재시도 노출).
- **1a 방어 핫픽스(freeze):** 침묵-삼킴 catch 제거 · 부분/실패 시 재시도·에러 노출 · 부분페이지에서도 CTA/복구 경로 보장 · 150s↔260s 타임아웃 정합(청크 또는 결정론화로 제거). *defense-in-depth: 결정론화 후에도 남긴다.*
- **1b 결정론(근본치료):** sprout 산문 = 저작문장 + 이름/helper/팔레트 치환(LLM 0콜) → book-md 일치 + 18장 백그라운드 LLM콜 소멸. **결정 완료(2026-07-09 측정 — 아래 §측정 결과):** LLM 재창작 개인화 기여 = **0** → 결정론화 정당화. 갭 좁음(어미 변환 + 연출지시 메타-스트립 + 도입/놀이 2p 저작).
- **주의:** Sprout/Strong(#5)·Free/Paid(#6) 양쪽 검증. Edge 변경 시 배포.

## Phase 2 · Layer 1 — 일관성

- **목표:** 모든 책 20p 화풍 동일 · 그림 속 글자 0 · 주인공+주요조연 외형 일관.
- **성공기준:** 글자 ≤1/20 · 화풍 불일치 ≤2/20 · 조연 종/얼굴 일관(육안 1차).
- **작업(세부 = 이미지 스펙):** ① 글자제거(페이지 프롬프트 no-text 강화, 저비용·전유저) ② 다중조연 3a — **sprout 고정캐스트**(테마별 저작 등장인물: family=동생·할머니·helper) 종상속 초상 + 계층형(주요 1-2명 초상, 나머지 텍스트+종규칙) + 하드락 배선 ③ 화풍/여백 실증(깨끗한 프로덕션 20p 생성 → 사전등록 임계로 종결/강화). 3b(strong 다중조연)는 Phase 3에 흡수.
- **의존:** 책이 구조적으로 온전(Phase 1)해야 의미 있음.

## Phase 3 · Layer 2 — strong 확장 (6-8세)

- **목표:** 6-8세용 질문+책을 **안정화된 sprout를 미러**로 구축.
- **성공기준:** sprout와 구조 동형 · 15Q 완주율 · 책 신뢰성 sprout 기준 통과.
- **작업:** 질문 설계(15Q 플로우·힌트 3개·난이도/어휘 상향·더 서사적·팔레트 재밌게) · 책 설계(sprout 결정론 계승, cast/종 슬롯을 질문 구조에 박아 3b 흡수) · port vs extend는 sprout 코드 실측 후(절대룰 #5 고려: 델타가 파라미터면 공유+분기, 구조가 다르면 분리).
- **의존:** **Phase 1(sprout) 견고해야 시작** — 미러링 대상이 깨져 있으면 안 됨.

## 순서 근거

1. **Phase 0 먼저** — 가드레일(성공기준 강제 + 플랜 영속)이 재발 방지. 빠름.
2. **Phase 1(Layer 0)** — 2장 freeze + 결제불가 = 매출차단. 그 위에서 이미지·일관성은 헛일.
3. **Phase 2 일관성** — 책 온전 후.
4. **Phase 3 strong** — 맨 마지막(sprout 미러).

Track 1(글자)은 값싸고 직교 → 어느 페이즈든 병행 가능.

## Phase 1b 측정 결과 (2026-07-09 — 결정론 근거)

측정 도구: `scripts/gen_book_preview.ts`(결정론 아웃라인 → 프로덕션 동일 프롬프트·gpt-4o·검증, repair만 생략). 7권/140p(family s0 A·B 신규 + magic·adventure·friendship·growth·nature 기존), 3권(60p) 페이지별 전수 분류.

- **LLM이 더한 개인화 = 0/60** — 곰인형·동생·할머니·풍선·담요·엉덩이춤·요정·유니콘 등 전부 결정론 비트에서 옴. **구조적 확증:** 메인 생성 프롬프트는 `outline20+factPack`만 받고 아이 원답변(allAnswers) 미수신(companion 경로) → 개인화 토큰은 `deriveInjectedMustIncludeV2`가 답변에서 파생·비트 주입, LLM은 mustInclude 보존만.
- **재창작 실체:** ~75% 비트≈산문(어미 `~다`→`~요` 변환) · 10% terse 2p(p1 도입틀·p2 놀이) 일반적 채움 · **~15% 드리프트/정보손실**(저작문 삭제·연출지시 무시·설교 삽입: 예 s0A p8 "바로 그때!" 훅 삭제, p20 저작문→일반 교훈).
- **측정된 신뢰성 비용:** Quote 없는 페이지 11–14/20(비트 명시 대사 탈락) · 본생성 latency 56s vs 93s(동일 경로 1.7× 편차, repair 제외) → freeze(P2) 트리거.
- **결론:** 결정론화 = 속도/신뢰성 nicety 아니라 **저작 의도 충실도까지 올리는 근본치료**로 실측 확증. 갭 좁음(비트 이미 ~90% 최종 산문).
- **미측정(정직):** temp 0.7 단일 샘플/권 · sprout 전용(strong 프롬프트 다름=Phase 3) · repair 패스 제외.

## 미해결 / 결정 대기

- ~~Phase 1b: LLM 재창작 기여 확인~~ → **닫힘**(위 §측정 결과, 개인화=0).
- Phase 2 계층 규칙 임계(주요조연 cap) = 실 책 데이터로 보정.
- 성공기준의 정량 목표(생성 시간, N회) = Phase 1 설계에서 확정.
