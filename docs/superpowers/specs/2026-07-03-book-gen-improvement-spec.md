# Book-Gen 품질 개선 — 2레이어 설계 스펙 (S6)

**작성일:** 2026-07-03 · **성격:** 설계(빌드 전) · **상태:** design-reviewer 검토 대기
**근거 (데이터):** S2 삼각측량 2×2 요인설계 — [`../plans/2026-07-03-book-gen-bottleneck-triangulation.md`](../plans/2026-07-03-book-gen-bottleneck-triangulation.md), 메모리 `book-gen-quality-investigation`
**우선순위:** 제품 핵심 output(동화책 품질) · ⚠️ **결제 후 유료 콘텐츠** → flag+프로브 안전 롤아웃 필수 · **싼 gpt-4o 유지**(모델 교체 파킹).

---

## 0. 근거 — S2가 데이터로 확정한 것 (재논쟁 금지)

블라인드 book-gen-judge(동결 12차원 /10), N=4 A/B/C · N=2 D:

| Judge /10 | gpt-4o(싼) | Opus(센) |
|---|---|---|
| 자동 outline | **A=3.25** | D=4.85 |
| 손-outline | **B=6.03** | C=7.43 |

- **Planner 효과 +2.68**(모델 고정) · **모델 효과 +1.50**(설계 고정). 가산적, Planner≈모델 1.8배.
- **결정적: B(좋은설계+싼gpt-4o)=6.03 > D(나쁜설계+비싼Opus)=4.85** → 병목=**설계(Planner)**. 모델 교체는 park(캐싱락·비용 2.5-3.5×·새 벤더 — 무엇보다 Planner가 더 크고 싸다).
- S3 적대검증: 순서·크기·분해 **입증**. ⚠️ 잔여 리스크: 손-설계의 "복선 열쇠 발명"을 자동 Planner가 재현할지 미검증 → **본 스펙의 §6 수용테스트가 이걸 정면 측정한다.**

---

## 1. 근본원인 (S2 + 코드 확인)

### 1-A. 자동 Planner는 **지시는 있는데 안 따른다** (핵심)
[`summary.ts:306-316`](../../supabase/functions/_shared/prompts/summary.ts#L306) `STORY_GEN_V2` 프롬프트는 **이미** 구체 갈등·씨앗=해결열쇠(복선)·아크앵커(climax p15/darkest p12)·generic 접착제 금지를 지시한다. 그러나 실측 자동 outline(별이/가족)은:
- `foreshadowing` 필드 **전 페이지 미채움** (복선 0)
- `storyAnalysis.conflictSeed = "용기 부족"` (지시가 금지한 **추상어**)
- p12 `darkest` 역할인데 beat = "가족이 춤춤"(역할 모순), p15 climax = "사과"(씨앗=열쇠 아님)
→ **레버는 "프롬프트 추가"가 아니다** (있는데 안 따름). **레버 = outline 자체를 검증+repair.** 현 [`outlineComposer.validateOutline20`](../../supabase/functions/_shared/pipeline/outlineComposer.ts)은 mustInclude 60% 커버리지만 검사 — 복선/역할-beat 정합/갈등 구체성/climax=열쇠 **검증 0**. (본편 페이지엔 repair 게이트가 있는데 **outline엔 없다.**)

### 1-B. 문체가 4-6세 리듬에 안 맞는다 (사용자 실측)
좋은 설계(C/C-mid=7점대)에서도 프로즈가: ① 페이지 90-120자(4-6세 그림책은 40-70자 다수) ② telling 잔존("가슴이 철렁") ③ 의성어 과다(거의 매 페이지) ④ 길이 획일(=AI 느낌). **이건 구조가 아니라 문체 레이어 문제** — 스토리는 손대지 말고 문체만.

---

## 2. 범위 — 2 레이어, flag `STORY_GEN_V2` 뒤, gpt-4o 유지

- **레이어 1 (구조): outline 검증+repair.** 자동 Planner outline을 결정론 검증 → 실패 시 1콜 repair(chat-summary 내부). 지시추가 아님, **정합 강제.** → A 3.25 → 6.0 방향.
- **레이어 3 (문체): style-editor = 기존 repair 게이트 확장.** 결정론 문체 검증기(길이·의성어밀도·길이변주) + 편집자 repair(telling→showing, **걸린 페이지만**) + merge-gate. → 연령 리듬.
- **제외(파킹):** 모델 교체(별건 결정) · 이미지 파이프라인 무변경 · full-book LLM-judge(의미 천장) · 손-outline을 프로덕션에 넣는 것(그건 실험 도구지 제품 아님).

**레이어 2(작가/generate-story-pages 프롬프트)는 최소 변경** — sprout LEVEL_SPEC에 "핵심 목소리"만 가볍게(과부하 금지); 미세 리듬은 레이어 3이 담당(관심사 분리).

---

## 3. 아키텍처

```
아이 Q&A → chat-summary-titles LLM → outline20/factPack/storyBible
              │
   [레이어 1] validateOutline20+ (복선/역할-beat/갈등구체/climax=열쇠/tension)
              │  실패 시 → outlineRepair (1콜 gpt-4o, 실패 슬롯만 재작성) → merge
              ▼
   generate-story-pages (작가 gpt-4o) → 20p
              │
   validatePages (기존 5 + v2)  ⊕  [레이어 3] styleValidators (길이·의성어·변주)
              │  실패 페이지 → repair 게이트(기존) + 편집자 프롬프트 → mergeByScore
              ▼  20p 출고
```

---

## 4. 레이어 1 — outline 검증 + repair (구조)

**위치:** 신규 `_shared/pipeline/postProcessors/outlineValidators.ts`(순수) + `chat-summary-titles/index.ts`에 repair 배선. flag ON에서만.

**결정론 검증 (LLM 불요):**
1. **복선 존재**: `foreshadowing.payoffPage` 채운 페이지 ≥1, payoffPage가 climax(p15±) 부근을 가리키나.
2. **역할-beat 정합**: `assignPageRoles`(결정론, climax p15/darkest p12/inciting p4/circle-back p19)의 각 역할 페이지 beat이 역할과 **모순 안 되나** — darkest 페이지 beat에 긍정어(춤·웃음·신남) 있으면 fail(현 A의 진짜 버그).
3. **갈등 구체성**: `factPack.conflictSeed`/`storySpine.conflict`에 추상 토큰("거리감·오해·용기 부족·소중함") 있으면 fail. (regex 블랙리스트)
4. **climax=씨앗열쇠**: `storySpine.climax`가 `childElements` 중 하나를 해결 열쇠로 참조하나(문자열 포함 휴리스틱 + repair 프롬프트가 강제).
5. **tension 곡선**: 단조/역행(예 darkest보다 climax가 낮음) 감지.

**repair (실패 시 1콜):** "이 outline의 다음 문제만 고쳐라(스토리 소재는 유지): [실패 목록]. 복선 하나를 심고 climax에서 회수. darkest 페이지는 가장 어두운 순간으로. 추상 갈등을 구체 사건으로." → 재검증 → **좋아졌을 때만 교체**(page repair의 mergeByScore 패턴 재사용). 실패 페이지 없으면 콜 0.

**✅ 급소 해소(design-reviewer + 코드 확인):** `foreshadowing`은 **v2 스키마에 이미 존재**([summary.ts:490-494](../../supabase/functions/_shared/prompts/summary.ts#L490)) — `storySpine`(465)·`pageRole`(484)·`causalLink`(489)·`thematicElement`(495)·`childElements`(481)도 전부. 양 미러(`types.ts:255`·`bookTypes.ts:321`) 정합. **그리고 A는 flag ON이었다** — 실측 `A_planner_output.json`에 `storySpine`·`pageRole`·`causalLink`가 채워져 있고 이 필드들은 `if (v2)`(summary.ts:463)에서만 주입됨 = 배포 chat-summary가 `STORY_GEN_V2=on`. → **원인 확정: 스키마 부재 아님. `foreshadowing`이 `required`에 없어(493) gpt-4o가 optional 중첩필드를 통째 생략 + conflictSeed 추상("용기 부족") + beat이 결정론 role과 모순.** 즉 **"필드는 있는데 안 채운다"** → 레버 = **검증+강제 repair** (스키마 변경 아님). Layer 1 전제 확증.

---

## 5. 레이어 3 — style-editor (기존 repair 게이트 확장, 문체)

**위치:** 신규 `_shared/pipeline/postProcessors/styleValidators.ts`(순수) + `generate-story-pages/index.ts` repair 게이트에 합류(신규 콜 X — 기존 repair 1콜에 편집 지시 추가).

**결정론 문체 검증 (LLM 불요 — 사용자 4개 중 3개):**
- **① 길이**: sprout 페이지 목표 **40-70자**(strong 별도). 초과 페이지 플래그.
- **③ 의성어 밀도**: 페이지당 의성/의태어 **≤2** (라이브러리 `soundWordsLibrary` 매칭). 초과 플래그.
- **④ 길이 변주**: 전 페이지 글자수가 획일(표준편차 낮음)이면 플래그 = **AI스러운 단조로움 방지용**. ⚠️ **정정(사용자)**: "일부러 짧은 '앗!' 페이지 삽입" **금지**(그것도 AI 느낌). 목표 = **자연스러운 변주** — 긴장 높은 beat(p9·p15)은 자연히 짧고 강하게, 평온한 beat은 길게. repair 지시 = "억지 단문 넣지 말고 장면 강도에 따라 길이가 자연히 달라지게."
- **②(telling→showing)**: 기존 `lessonValidator` 확장(정규식에 "가슴이 철렁·마음이 무너·설렘이 가득" 류 추가).

**편집자 repair (걸린 페이지만, 기존 게이트에 프롬프트 추가):**
> "너는 30년 경력 유아 그림책 편집자다. **이야기·대사·복선·반전은 절대 바꾸지 말고**, 4-6세 부모 낭독 리듬으로 **문체만** 다듬어라: 긴 문장은 짧게 나누고, 감정 설명은 행동으로, 의성어는 필요한 곳만 남겨라. 어떤 페이지는 아주 짧아도(예 '앗!') 좋다."

**가드 (필수):** (a) 프롬프트에 "대사·복선(자장가)·반전 보존" 명시 (편집이 클라이맥스 훼손 차단). (b) `mergeByScore`로 **나빠지면 원본 유지**(기존 안전망 재사용). (c) styleValidators는 대사 안의 텍스트는 길이 카운트에서 완화(대사는 짧게 세지 않음).

---

## 6. 검증 / 수용테스트 (S3 잔여리스크 정면 측정)

**측정 도구:** 배포 fn 직접 호출(run_gen 방식) + 블라인드 book-gen-judge(동결 12차원) — S2와 동일 하니스. 모든 판단 **N=4 평균**.

- **수용테스트 #1 (레이어1 — 가장 중요):** flag ON + 레이어1로 **자동 Planner** 재생성 → 별이/가족 N=4가 **A 3.25 → 얼마나 6.0(=손-설계)쪽으로** 오르나. 이게 "발명 자동화" 리스크의 실측. 목표 = 명확한 상승(예 ≥4.5); B(6.0)에 못 미쳐도 개선이면 부분 성공.
- **수용테스트 #2 (레이어3 — 문체):** 페이지 글자수 분포(40-70 목표 비율)·의성어밀도·길이변주 결정론 지표 + telling 카운트 하락 + **사용자 낭독 판정**(C-mid 톤이 4-6세에 맞나).
- **회귀 가드:** flag OFF byte-동일(기존 프로브) · 다른 테마 1개(adventure)로 일반화 스팟체크(별이 과적합 방어) · typecheck+node:test.

---

## 7. 안전 / 롤아웃

- **flag OFF byte-동일**: 신규 검증기·repair는 `isStoryGenV2Enabled()` 뒤에만. 순수함수는 node:test.
- **⏱ 타임아웃 예산(급소):** 현 본생성 110s + repair 30s ≈ 150s 한도 슬랙 ~10s([generate-story-pages/index.ts:125](../../supabase/functions/generate-story-pages/index.ts#L125)). **레이어3은 새 콜 아님(기존 repair 1콜에 합류)** — 예산 안. **레이어1은 chat-summary 안(별도 함수, 페이지 생성 전)** — 페이지 타임아웃과 독립. → 둘 다 통짜 새 패스 금지.
- **유료 콘텐츠**: main 머지 후 배포 → 프로브 N=4 → 확인 후 flag ON. repair 실패 시 원본 출고(fail-open).
- **배포 대상:** `chat-summary-titles`(레이어1), `generate-story-pages`(레이어3).

---

## 8. 단계 (제안)

- **S6.1 감사(빌드 전):** book-gen-auditor로 (a) v2 tool schema에 `foreshadowing`/`storySpine` 실존 여부(레이어1 급소), (b) 기존 repair 게이트 재사용 지점, (c) validateOutline20 현 상태 확인. **A 복선 0의 진짜 원인부터 확정.**
- **S6.2 레이어 3 먼저(저위험·독립출하):** styleValidators + 편집 repair. 빠른 문체 개선, 구조와 무관.
- **S6.3 레이어 1(큰 레버):** outlineValidators + outlineRepair. 수용테스트 #1.
- 각 단계 spec 세부 → 구현(TDD) → reviewer → **N=4 재측정**.

---

## 9. 미결 / 리스크

- **최대 리스크(S3):** 레이어1 outline-repair도 gpt-4o라 "복선 열쇠 발명"을 못 할 수 있음. → 수용테스트 #1이 이걸 숫자로 판정; 만약 자동 천장이 낮으면(예 <4.5) 그때 모델 레버(+1.5) 재검토 or 수용+피벗. **빌드가 이 판정을 대체하지 않는다.**
- 레이어3 편집이 대사/복선 훼손 → 가드(§5) + merge-gate.
- 별이/가족 1케이스 과적합 → §6 회귀 가드의 타테마 스팟체크.
- **결정 필요(사용자):** 단계 순서(레이어3 먼저 vs 레이어1 먼저), 수용테스트 #1의 합격선.

---

## 10. design-reviewer 반영 (2026-07-03)

**검토 판정**: one-way door 아님(전부 flag 뒤). 관통+AI계약 변경이라 검토 대상. 스펙이 지목한 급소(스키마 부재)는 **허위경보**(§1-A·§4 정정 완료). 아래 5개 실질 위험을 반영:

1. **[해소] flag 상태**: A=3.25는 **flag ON, Layer1 없음** 확정(위 §4 증거). → 수용테스트 #1(A→Layer1)은 flag효과가 안 섞인 **Layer1 순효과**를 측정(reviewer가 우려한 confound는 A가 이미 flag-ON이라 비해당). 단 스펙에 이 baseline 정의를 명시(=현 프로덕션 = flag ON + Layer1 없음).

2. **[반영] 검증기 = 계약 vs 프록시 분류(Goodhart 방지)**: Layer1 5검증 중 **계약(존재=목표)** = #2 역할-beat 모순·#3 추상어 블랙리스트 → 감점 게이트 OK. **프록시(존재≠품질)** = #1 payoffPage 존재·#4 climax=열쇠 문자열포함 → **감점 게이트 금지, repair 프롬프트 지시로만.** (필드 도배 게이밍 차단; CLAUDE.md 작업계약.) Layer3 styleValidators(길이·의성어·변주)는 결정론 계약이라 게이트 OK.

3. **[반영] style-merge-credit(급소)**: `mergeByScore`(pageRepair.ts:50)는 `validatePages` 5-검증 점수만 봄 → 문체(길이·의성어)는 그 점수에 없어 **편집이 조용히 버려짐**(v2가 겪은 구멍). → Layer3은 반드시 `V2_MERGE_PENALTY`(index.ts:313) 패턴의 **STYLE_MERGE_PENALTY**를 merge score에 반영. node:test로 "5-검증 동점·문체만 개선 페이지가 교체되나" 검증.

4. **[결정필요] 편집 vs 재작성 한-콜 충돌**: 기존 repair 콜은 "품질미달 페이지 **재작성(파괴)**"인데 Layer3 편집은 "문체만 **보존편집**" — 상충. 한 프롬프트에 뭉치면 LLM이 어느 쪽도 못 함. **옵션**: (a) 한 콜 유지하되 페이지별로 "재작성 타깃 / 편집 타깃"을 분리 지시(우선순위 명시), (b) 편집을 별도 콜로 분리(관심사 분리 확실하나 +1콜 → 타임아웃 예산 재계산). → §7 "새 콜 없음" 전제와 트레이드.

5. **[반영] Layer1 repair 타임아웃 예산**: chat-summary는 이미 순차 2콜(analyzeStoryAnswers maxRetries=3 + 메인 45s). Layer1 repair=3번째 콜 → **`timeoutMs`(예 20s)·`maxRetries=0`·fail-open** 명시 + `[timing]` 로그 추가. Edge 플랫폼 총 타임아웃 내 확인(실측).

6. **[반영] Blast radius — 프론트 재전송/영속화**: `StoryStudio.tsx:1211,1528`가 `outline20`/`factPack`을 상태로 받아 generate-story-pages에 **재전송** + `storyPersistence`로 DB 저장. → Layer1 repair는 반드시 **`result.outline20` in-place 갱신**(pageRole 덮어쓰기 index.ts:154 패턴)해서 프론트가 repair본을 받게. 별도 변수만 쓰면 orphan(검증본≠전송본). DB write가 repair **이후**인지 코드 순서 확인. 신규 산출필드를 프론트로 안 보내면 `bookTypes.ts` 미러 변경 불요(현 `outlineValidation`은 소비처 0=로깅만).

7. **[반영] false-positive 가드**: #2(darkest 긍정어)·#3(추상어) 블랙리스트는 프록시성 → adventure 등 **타 테마 정상 outline**에 돌려 false-positive율 측정 후 튜닝(§6 회귀가드를 검증기 튜닝에도).

**빌드 순서 조정**: S6.1 감사의 초점을 "스키마 실존"(이미 답)에서 **"flag ON에서 gpt-4o가 optional 복선/storySpine을 실제 몇 % 채우나(N=1~2 프로브)"**로 이동 — Layer1 진짜 baseline 확정.

### 사용자 결정 3개 (빌드 전) → **§11 객관 패널이 이 3개를 대체(측정 먼저)**
1. ~~단계 순서~~ → 패널: **구조(레이어1) 먼저, 문체(레이어3) 별도·나중**(한 변수씩).
2. ~~편집 콜 구조~~ → 패널: **좁은 targeted repair**(결핍 필드만, full-attention).
3. ~~합격선~~ → 패널: **A′ 한 실험이 답**(아래 §11).

---

## 11. 객관 패널 3인 (2026-07-03) — 계획 개선 (블라인드 건축가 2 + 적대 도전자 1)

**목적**: "이게 최선인가"를 저·사용자 아닌 독립 에이전트로 판정.

**수렴 (3인 독립 일치 = 객관 검증)**: ✅ 방향(outline 고치기) 정확 · ✅ **스키마 필드 required 승격**(만장일치, ~0비용, presence 100%) · ✅ **outline-레벨 검증 신설**(현 v2Validators는 페이지텍스트만 — outline 미검증이 진짜 구멍) · ✅ few-shot 주레버 금지(동질화, 커밋 5c9f546에서 데임) · ✅ **레이어3를 구조와 안 묶음**(한 변수씩) · ✅ **큰 것 짓기 전 싼 실험 먼저**.

**핵심 통찰 (건축가 B — A vs 도전자 화해)**: +2.68 = 두 조각.
1. **위생(hygiene)** — 빈 필드·추상갈등·darkest=춤·교훈결말. gpt-4o가 못 해서가 아니라 **optional+300줄 프롬프트에 묻혀 건너뜀** → **자동화 가능(다수)**.
2. **발명(invention)** — 어느 씨앗이 열쇠가 되나(포도=자장가). **약한 reasoner엔 어려움(소수 잔여)**.
→ **좁은 targeted repair는 위생 고침**(전체 outline 보여주고 "이 갈등 추상적→구체로" 그 필드만=full-attention fill), **발명 못 고침**(같은 약한 주사위 재굴림). repair가 +2.68의 **~60-75%(위생)** 캡처, 발명 잔여는 Opus-Planner 트리거.

**개정 레이어1**:
1. 구조 필드 **required**(storySpine→factPack.required; conflict·foreshadowing.{hint,payoffPage}·causalLink→outline-item required).
2. **outline 검증기(순수)**: conflict 구체성(추상 블랙리스트)·foreshadow plant∧payoff(마지막1/3 + payoff페이지 beat이 hint참조)·darkest(p12) emotion∉{joyful,triumphant,proud,content}·ending≠교훈요약.
3. 실패 시 **1콜 좁은 targeted repair** → 재검증 → mergeByScore. chat-summary 내(45s 예산, 페이지 타임아웃 무관).
4. **게임 가능 검증(beat-vs-role emotion)은 로깅만** — relabel로 게이밍 가능 → 게이트 금지(도전자#4+design-reviewer). 하드 구조 체크만 게이트.

**모델 레버(예약, 유일 정당 위치)**: 위생 고친 뒤 잔여가 발명품질이면 → **Planner만 Opus로**(writer 아님). **캐싱락은 chat-summary에 미적용**(질문/힌트·page-gen과 별개 — B 확인), 비용 <3%. 단 **위생 먼저**(안 그러면 구조강제 vs 모델교체 효과 교란).

**레이어3(문체)**: 별개·나중·작음(대부분 page-gen측 + sprout LEVEL_SPEC=C-mid 규칙). 구조와 안 묶음(측정 오염 방지).

**🎯 다음 = 단 하나의 싼 실험(빌드 최소화)**:
**A′ = 자동outline + {required + outline검증 + 1 targeted repair} + 같은 gpt-4o**, 고정 별이 Q&A **N=4**(A=3.25·B=6.03과 직접 비교), outline 검증기 pass-rate pre/post 로깅.
- A′ → **~6 = 위생이 병목 → 싼 승리, Opus 불요, 완료.**
- A′ → **~4.8(D 부근) 정체 = 잔여=발명 → Opus-Planner 셀 트리거(다음 단일변수).**
→ 이 한 실험(~$0.02·수분)이 메모리가 flag한 "실제 자동-Planner 천장"을 직접 답하고, repair가 진짜 채우는지 데이터로 확인.
