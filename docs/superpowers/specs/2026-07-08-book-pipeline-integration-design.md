# Companion 북 파이프라인 연동 — Design

- 날짜: 2026-07-08
- 상태: 구현 완료 (본 라운드 커밋 eb5d8e5..bece5ce + 정정 4fde1a8) — 잔여는 시트 검수 라운드
- 선행: 2026-07-07 완전저작 전환 (6테마 저작 완료, 검수 규칙 29항목, 브랜치 `feat/companion-full-authored`)
- 관련: ADR-0006 (완전 저작 전환), `docs/content/voice-bible.md` (저작 기준 — 요약·제목에도 적용)

## 편집장 결정 3개 (2026-07-08 승인 — 이 스펙의 전제, 재논의 없음)

1. **요약 = 완전 사전저작** — 에피소드(시드×A/B) 소유, 완주 즉시 팝업 (LLM 대기 소멸).
2. **제목 = 경로별 3개 사전저작 + ~~아이 이름~~ 주인공 이름 슬롯** — 48경로(6테마×시드4×A/B)×3 = 144개, 시트 검수. (→ 정정 §0)
3. **책 20p = 아웃라인 저작 + 산문 LLM (하이브리드)** — 산문 완전저작은 이름·외형 조합 폭발이라 기각. 아웃라인(무슨 일이 몇 페이지에서 일어나는가)은 저작 체계가 소유, 문장화만 LLM.

+ 점검 4: ① 이름·테마·시드 연동 감사 ② 미리보기 결말 노출 버그 ③ 제목→PreviewStory 전환 ④ 구 분석·아웃라인 LLM 경로 정리.

---

## §0. 편집장 정정 — 북 세계 규칙 (2026-07-08 2차 검수, 구현 반영 완료)

**책 = 주인공(캐릭터) 단독의 모험. 아이는 책 내용에 등장하지 않는다** — 표지 작가명(authorName)으로만 존재. 챗의 "함께 모험" 컨셉은 몰입 장치로 챗 전용이다. (기존 LLM 경로도 같은 원칙 — `stripCompanionAddress`가 분석·리페어 입력에서 아이 호칭 제거, `storyAnalyzer.ts:121` · `generate-story-pages:314`.)

챗 재료 → 북 산출물 시점 변환 규칙 (`companionBook.ts`의 `bookSafe`가 기계 집행):

| 챗의 것 | 책에서는 |
|---|---|
| 아이의 선택(카드 value, "-기" 중립형) | 주인공의 행동 (선택이 플롯이 됨 — 공동 저자의 실체) |
| "우리가/우리는/우리를/우리한테/우리도" (아이+주인공) | 주인공 토큰({주인공:이가}·{주인공:이는}·{주인공:을를}·{주인공}한테·{주인공}도)으로 변환. 소유형 "우리 집"류는 유지(주인공+동행으로 읽힘 — 시트 검수 면적) |
| 위기·조력자·소품·배경 | 그대로 (책 세계의 실체) |
| **북 유입 금지**: {이름} 호명 · "네 덕분"(공 돌리기) · "네가 ~"(아이 지칭) · 작별 인사(farewells/farewellByGoal) · 작별 카드(pickedValue(9)) | 포함 재료는 폐기 → 주인공 프레임 폴백. 가드: 북 산출물 전체에 아이 이름 유출 0 (48경로 테스트) |
| [I4] "아이 행동이 절정" | "주인공 행동이 절정" (자동 해결 금지 동일) |

- 요약 = **4문장** (사건 → 주인공 출발 → 위기 되짚기 → 절정+그림책). 위기는 시드 고정(선택 무관)이라 언급 가능, 해결 방식은 결과 수준만. 가드: ≤5 세그먼트(간투 포함).
- 제목 = 시중 그림책 문법 3결: ① 주인공 슬롯(`{주인공}의 …`) ② 사물/서사압축 ③ 말걸기·의성어·질문. 아이 이름 금지, ≥1개는 무슬롯.

---

## AS-IS — 완주 후 파이프라인 진단 (2026-07-08 코드 대조)

```
[Q10 답변] → StoryStudio.tsx:1282 완주 분기
  → chat-summary-titles 호출 (75s timeout, :1318-1339)
      콜#1 analyzeStoryAnswers — gpt-4o 12필드 분석 (index.ts:106-114) ← companion에도 항상 실행
      콜#2 outline20+factPack+titleSuggestions(3)+summary_ko tool call — gpt-4o (index.ts:137-154)
      콜#3 (조건부, STORY_GEN_V2 게이트 결함 시) targeted repair (index.ts:196-248)
      companion 관여는 mustInclude override뿐 (deriveInjectedMustIncludeV2, index.ts:97)
  → 요약+제목 Dialog (StoryStudio.tsx:1621-1796) — LLM 완료까지 대기
  → "동화책 만들기" → sessionStorage 저장 + navigate("/story-studio/preview") (async flow ON)
  → PreviewStory에서 generate-story-pages (본생성 gpt-4o + 조건부 beat-enrich + 조건부 repair)
```

진단에서 확정된 사실 (✅ = file:line 대조 완료):

- ✅ **미리보기 결말 노출 버그 실재**: `PreviewStory.tsx:1090`의 텍스트 잠금이 `isPreviewAsyncFlowEnabled() && isTextLocked(...)` — `VITE_PREVIEW_ASYNC_FLOW`가 OFF/미설정인 환경에서는 미결제 상태로 **20페이지 전문(절정·결말 포함)이 잠금 없이 렌더**된다 (이미지만 2장 제한, `:1082`). 플립북은 항상 전 페이지를 렌더(`:1078`)하므로 잠금 prop이 유일한 방어선.
- ✅ **companion 세션에도 분석 LLM 콜이 낭비성으로 실행**: `chat-summary-titles/index.ts:104-127` — `companionNative` 판정(`:94`) 후에도 `analyzeStoryAnswers`를 무조건 호출. 이미 구조화된 선택지 답(optionId)을 다시 자유텍스트 분석시킨다.
- ✅ **childName이 zod 스키마 밖**: `chat-summary-titles/index.ts:56-59`, `generate-story-pages/index.ts:93-96` — raw JSON 캐스팅, 길이 제한 없음 (`chatSummaryTitlesBodySchema`에 필드 부재, `validateRequestBody.ts:75-85`).
- ✅ **optionId는 generate-story-pages까지 실려가지만 소비 0건** — goal·helper 선택 구조가 `factPack.mustInclude` 평문으로만 희석 도달.
- ✅ **summary_ko·titleSuggestions는 DB 컬럼 자체가 없음**, factPack/outline20은 in-progress 저장에서 누락 (`buildProgressPayload`, `StoryStudio.tsx:1561-1569`) — 재개 세션은 완주 산출물이 세션 안에서만 유효. (이 라운드는 현행 유지 — Non-goal 참조.)
- ✅ 팔레트에 요약·제목·아웃라인 필드는 전무 (`ThemePaletteV2`, `companionPalette.ts:182-209`). 시트는 코드→시트 byte-diff 가드 (`companionSheet.test.ts` — 시트는 팔레트의 파생 뷰).

---

## TO-BE 아키텍처 — "완주한 경로가 책 계약을 결정론으로 산출한다"

챗과 동일한 원칙을 완주 이후로 연장: **companion(sprout) 완주 세션의 요약·제목·아웃라인·factPack은 전부 팔레트 저작물의 결정론 조립**. LLM은 산문화(generate-story-pages)에만 남는다.

```
[Q10 답변] → chat-summary-titles (companionNative 분기)
   LLM 0콜 결정론 조립 (~0.3-0.5s):
     summary_ko        = episodes[seed].summaries[branch]        ({이름} 치환)
     titleSuggestions  = episodes[seed].titles[branch] (3개)     ({이름} 치환)
     outline20         = buildAuthoredOutline20(theme, seed, choices)   ← 순수 함수
     factPack          = 팔레트 조립 (mustInclude = 기존 deriveInjectedMustIncludeV2)
     storyBible        = 기존 buildStoryBible (이미 로컬 조립 — 무변경)
     storyAnalysis·consistencyChecks = 결정론 합성 (응답 shape 보존용)
   → 응답 계약(필드 구성) 무변경 — 프론트·generate-story-pages 소비 코드 그대로
[Dialog 즉시 오픈] → [PreviewStory] generate-story-pages: 산문 LLM 유지 (아웃라인 저작이므로 beat-enrich 불필요)
```

- **분기 조건**: `companionNative && optionId 파생 성공`(deriveGameStateV2). 레거시 no-optionId companion 세션은 기존 휴리스틱 파생(`deriveInjectedMustInclude`)으로 **동일 결정론 조립** — LLM 경로로 떨어지지 않는다. Strong/OFF는 기존 LLM 경로 byte-동일 보존.
- branch(A/B) 파생: 선택된 goal optionId → `goalIndex`, `branch = (goalIndex === seed%4) ? A : B` (rotatedPairV2 규약 — `companionPalette.ts:1902-1906`).

### ① 팔레트 확장 — SeedEpisode 북 필드 (요약·제목은 에피소드 소유)

```ts
export type SeedEpisode = {
  // ... 기존 필드 무변경 ...
  /** [북 연동] 완주 요약 — Dialog 팝업 본문. branch별 2-3문장, {이름} 슬롯 허용. */
  summaries?: [string, string];
  /** [북 연동] 제목 3개 × branch. {이름} 슬롯 — 3개 중 최소 1개는 슬롯 없는 제목 (이름 부재 폴백). */
  titles?: [[string, string, string], [string, string, string]];
  /** [북 연동] 아웃라인 비트 지목 수정 승격분 — 페이지번호 → branch별 비트 문장 (§② 조립 기본값 override). */
  beatOverrides?: Partial<Record<number, [string, string]>>;
  /** [북 연동] 책 전용 신규 비트 — 도입(p1-2)·결말(p19-20)은 챗에 대응물이 없어 저작 필수. branch별. */
  bookIntro?: [string, string];   // p1-2 도입 비트 (무대·아이 소개 — 서술형)
  bookEnding?: [string, string];  // p19-20 결말 비트 (하루의 닫힘 — 서술형)
};
```

- 저작 규칙 (voice-bible 체크리스트 전 항목 + 추가):
  - 요약: 상황+목표+절정 예고 2-3문장. **선택 종속 내용(조력자·해결 방식·전진 카드) 언급 금지** — 에피소드 소유를 지키기 위한 경계 (선택의 반영은 책 본문 몫). {이름} 허용.
  - 제목: 4-6세 어휘, 대시(—) 금지 [K1], 경로 3개는 서로 첫 어절이 달라야 함 [D4 준용]. `{이름}의 반짝 별빛 모험` 꼴 — 조사 결합은 기존 `koreanJosa` 유틸.
  - {이름} 치환·이름 부재 폴백은 renderAuthoredTurn의 기존 치환 유틸을 재사용해 서버에서 일원화.
- 위치: 필드는 `companionPalette.ts`(SeedEpisode), **조립 로직은 신규 `_shared/prompts/companionBook.ts`** — 팔레트(2098줄)는 데이터, 북 조립은 별도 모듈로 분리.
- **미저작 폴백** (파일럿 기간 5테마): 필드는 옵셔널 — 부재 시 summary = situation+goal value 기계 조립문, titles = goal label 변형 3종, bookIntro/Ending = greeting·farewell 재사용. 결정론 기계 조립(LLM 아님)이며 저작 라운드에서 순차 대체 — 챗 라운드의 플레이스홀더 관례와 동일.

### ② 아웃라인 조립 계약 — 턴→페이지 맵 (순수 함수)

`buildAuthoredOutline20(theme, seed, choices)` — choices = deriveGameStateV2 파생(goal·helper·solutions·play/advance/celebrate/rest 선택). 반환 = `PageContext[20]` **완전체** (beat뿐 아니라 storyAct·tensionLevel·visualMood·pageRole·presentCharacters·emotion까지 결정론 — enrichOutline20 불필요).

| 페이지 | 비트 소스 (전부 기저작 팔레트 문장) | storyAct |
|---|---|---|
| 1-2 | `bookIntro` (신규 저작) + greeting·배경 | 1 기 |
| 3-4 | episode `sense` + 선택한 explore/approach의 value·result | 1-2 |
| 5-6 | episode `situation` + goal `introFrag`·`goalResults[branch]` | 2 승 |
| 7-8 | helper `introFrag`·result | 2 |
| 9-10 | 위기1 `crisisIntros`·선택 solution result | 3 전 |
| 11-12 | `glimpses`·mids/advance 선택 result | 3 |
| 13-14 | 위기2 `crisisIntros`·선택 solution result | 3-4 |
| 15-16 | `climaxes[branch]` (아이 행동이 절정을 만든다 [I4]) | 4 절정 |
| 17-18 | celebrate result + `echoes[branch]` | 5 결 |
| 19-20 | `farewells[branch]` + `bookEnding` (신규 저작) | 5 |

- **비트는 LLM 입력이지 아이 노출 문장이 아니다** — 그래서 신규 저작은 도입·결말 등 챗에 대응물이 없는 비트로 한정하고, 나머지는 기저작 문장 조립. 단 조립 시 챗 구어("우리가~")를 서술 재료형으로 변환하는 규칙을 조립 함수가 소유 (기존 value "-기" 필드 우선 사용).
- **편집장 지목 수정 경로**: 시트(§⑤)에서 특정 페이지 비트를 고치면 → `beatOverrides`로 승격 → 가드 테스트가 동기 강제. 협업 원칙(AI 초안 → 지목 수정 → 규칙 승격) 그대로.
- factPack 조립: `protagonistGoal`=goal value, `keyLocations`=[background], `keyCharacters`=[아이, helper], `conflictSeed`=위기1 crisis, `mustInclude`=기존 deriveInjectedMustIncludeV2 (무변경), `storySpine`(V2 ON 시)=situation·위기·climax·farewell 4문장 조립.
- STORY_GEN_V2 ON/OFF 어느 쪽이든 companion 결정론 경로는 동일 산출물 (V2 전용 필드는 항상 채워서 반환 — 스키마 분기 소멸은 이 경로에 한정).

### ③ 프론트 — 요약 팝업 즉시

- `StoryStudio.tsx:1282` 완주 분기: 호출·상태 배선 무변경 (응답이 ~0.5s로 빨라져 Dialog가 사실상 즉시 오픈). "이야기 요약과 제목을 만들고 있어요..." toast(:1301-1304)는 companion 경로에서 제거 또는 "우리 이야기가 완성됐어!"로 교체.
- 75s timeout 유지 (Strong/OFF 경로 공유) — companion 경로 단축은 하지 않는다 (분기 추가 리스크 > 이득).
- Dialog·제목 선택 UI(SelectableTile 3 + 직접입력) 무변경.

### ④ 점검 4 — 진단 결과와 수정

1. **이름·테마·시드 연동 감사**: (a) `childName`을 `chatSummaryTitlesBodySchema`·`generateStoryPagesBodySchema`에 정식 편입 (길이 제한 포함, raw 캐스팅 제거). (b) {이름} 치환을 서버 조립 시점으로 일원화 — 프론트에 슬롯 문자열 노출 0 (전수 스냅샷이 가드). (c) `variationSeed`·theme 전송 사이트 전수 감사 (story-questions/chat-summary-titles/generate-story-pages — resume 복원 포함). (d) generate-story-pages의 죽은 optionId 페이로드는 문서화만 (제거는 cleanup 라운드).
2. **미리보기 결말 노출**: `PreviewStory.tsx:1090` 텍스트 잠금을 플래그 무관 상시화 — `isLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}`. (isTextLocked가 이미 결제 여부를 보므로 결제 유저 무영향.) + 배포 env `VITE_PREVIEW_ASYNC_FLOW` 상태 확인을 검증 게이트에 포함. ⚠️ 구 flag-OFF "글 전부 무료"는 당시 의도된 동작이었으나 전환 누수로 재분류 — 편집장 확인 필요 (아래 검수 포인트).
3. **제목→PreviewStory 전환**: finalTitle(`StoryStudio.tsx:1669`) → sessionStorage → PreviewStory 커버(`:1075 CoverPage`) 경로 감사 — 저작 제목({이름} 치환 완료본)이 표지·뒷표지·책장 저장(final_title)까지 손실 없이 도달하는지 실측 + 갭 수정. (감사 결과 갭이 크면 별도 서브태스크로 분리.)
4. **구 LLM 경로 정리**: companion 결정론 분기에서 콜#1(분석)·콜#2(요약 tool call)·콜#3(repair) 도달 불가. `generate-story-pages`의 beat-enrich(`BEAT_ENRICH_ENABLED`)는 저작 아웃라인에 무의미 — companion 아웃라인에는 스킵 (플래그 자체는 Strong용 보존). 제거가 아니라 **분기 우회** — Strong/OFF가 같은 코드를 쓰므로 함수 삭제는 없음 (2026-07-07 라운드의 "소멸"과 다른 점).

### ⑤ 시트 — `docs/content/companion-book-{theme}.md` 신설 (테마당 1파일)

- 구성: 경로(시드×A/B)별 [요약 / 제목 3 / 아웃라인 20행 표(페이지·비트·소스 표기)]. 조립 비트는 `(조립: cs1.s0.result)`처럼 출처 표기 — 편집장은 문장만 보고 지목 수정, 승격 위치는 AI가 판단.
- 기존 패턴 그대로: `buildCompanionBookSheet(theme)` (신규, `companionSheet.ts` 병렬 모듈) + byte-diff 가드 테스트. 기존 챗 시트(`companion-script-*.md`, 787줄)와 분리 — 검수 단위가 다름 (챗=턴, 북=완주 산출물).

---

## 저작량 계약 (테마당)

| 항목 | 수량 | 문장 수 |
|---|---|---|
| summaries | 시드4 × A/B | 8 (각 2-3문장) |
| titles | 8경로 × 3 | 24 |
| bookIntro / bookEnding | 시드4 × A/B × 2종 | 16 |
| beatOverrides | 검수에서 발생분만 | 0~ |

≈ 신규 저작 48-60문장/테마 × 6테마 (챗 라운드 110-140/테마 대비 절반 이하). 초안 AI → 편집장 검수 (시트 8경로 전부 렌더 — 챗 라운드와 같은 검수 면적).

## 검증 게이트

1. **유닛** (node:test): buildAuthoredOutline20 결정론·PageContext 완전체·register 변환, {이름} 치환·조사·이름 부재 폴백, branch 파생(A/B), factPack 조립.
2. **전수 스냅샷**: `companionAuthoredRun.test.ts` 확장 또는 병렬 파일 — 48경로 완주 → summary/titles/outline20 조립: 금지어 0 · 대시 0 [K1] · {이름} 슬롯 누락 0 · 제목 3개 첫 어절 비중복 · outline 비트 공백 0.
3. **시트 byte-diff 가드**: `companion-book-{theme}.md` ↔ `buildCompanionBookSheet` (기존 패턴).
4. **typecheck + npm test** — 증거 첨부.
5. **실플레이**: 마법 테마 완주 → 팝업 즉시(체감 <1s) → 제목 선택 → 표지 제목 확인(점검③) → 미결제 미리보기에서 3p+ 텍스트 잠금 확인(점검②) → 책 20p 생성 품질 체감.
6. **산문 델타**: 같은 완주 입력으로 아웃라인 저작 전/후 judge 채점 비교 (STORY_GEN_V2 측정 병목과 별개 — 상대 비교만).

## 구현 순서 (plan 서브태스크 후보)

1. **점검 코드 선행 3건** (저작 무관, 즉시 가치): 결말 노출 잠금 상시화(②) / childName zod 편입(①) / 제목→표지 경로 감사(③).
2. **팔레트 타입 + companionBook.ts 조립 함수 + 유닛 테스트** — 마법 테마 저작 선탑재 (파일럿), 5테마는 조립 폴백으로 동작.
3. **chat-summary-titles 결정론 분기** + 구 LLM 경로 우회(④) + 프론트 toast 정리(③절).
4. **시트 빌더 + byte 가드 + 전수 스냅샷 확장**.
5. **마법 북 시트 검수** (편집장) → 실플레이 1회 → **5테마 확장** (테마당 검수 루프 — 챗 라운드와 동일 프로토콜).
6. 검증 게이트 전체 → BACKLOG/CLAUDE.md 갱신 → 머지·배포는 기존 잔여(챗 시트 3테마 검수·실플레이)와 함께.

## 정직한 천장 / Non-goals

- **요약·제목의 선택 반영 한계**: 에피소드 소유라 같은 시드×branch면 조력자·해결 선택이 달라도 요약·제목이 같다 — 개인화 체감은 책 본문(선택이 비트로 들어감)이 담당. 수용된 트레이드오프 (조합 폭발 방지).
- **산문 품질은 여전히 LLM 확률** — 아웃라인 저작은 구조를 고정할 뿐 문장은 generate-story-pages validator+repair가 기존대로 방어.
- Non-goal: 재개(resume) 세션의 완주 산출물 DB 영속화(summary/titles 컬럼·factPack/outline 저장 — 별도 라운드), Strong companion-native, 표지 전용 생성 스텝 복원, optionId 죽은 페이로드 제거, 프론트 순수 조립(0ms).

## 검수 포인트 (편집장 확인 요청 — 스펙 내 추천 결정 4개)

1. **아웃라인 = 조립 + 부분 저작(도입·결말·override)** — 8경로×20비트 전량 신규 저작 대신. 시트에는 20행 전부 렌더되므로 검수 면적은 동일, 신규 저작만 절약. (전량 저작 원하시면 §② 표의 조립 칸이 전부 저작 필드로 바뀜 — 테마당 +160문장.)
2. **미리보기 텍스트 잠금 상시화** — 구 "flag OFF면 전문 무료"를 버그로 재분류해 제거.
3. **북 시트는 별도 파일** (`companion-book-{theme}.md`) — 챗 시트에 섹션 추가 대신.
4. **팝업 즉시 = chat-summary-titles 결정론화** (엔드포인트·응답 계약 유지) — Q10 챗 응답에 실어 보내는 0콜 방식 대신 (블라스트 반경 최소).
