# 책 본문 15장→10장 전환 계획 (ADR-0047)

> 상태: **Phase 0·1 완료**(Phase 1 4배치 전량 머지·배포·실측 — #1321·#1322·#1323·#1326) · **Phase 2 진행 중**(두 벌 병존).
> **브랜치 전략은 §순서 제약이 정본** — 통합 브랜치 원안은 폐기됐다(편집장 결정 1-A, 2026-08-30).
> 결정 원문 = [ADR-0047](../../decisions/0047-book-body-ten-pages.md).
> 파일럿 실물 = family-s0A 편집판 아티팩트(세션 2026-08-30, 회신 v2 반영). 리포 커밋은 Phase 3에서.

**목표**: 48권 전량이 10장 골격으로 라이브(코드·산문·연출·번역·부록 정합).
**성공기준**: ①`npm run verify` + 진행판 6테마 green ②편집장 검수 종결 선언 ③§8.0 배포 후 라이브 실측(결정론 2회 curl byte-동일, 새 책 10/10장) ④부록·공유·결제 카피가 10장 기준으로 자동 추종 확인.

---

## 확정 골격 (family-s0A 파일럿 v2 기준)

| 새 쪽 | 역할 | ← 옛 쪽 | 슬롯 토큰 |
|---|---|---|---|
| p1 | 무대+놀이 (낌새는 끝줄) | 1+2 병합 | `%PLAY_ACT%` |
| p2 | 발견 | 3 | `%APPROACH_ACT%` |
| p3 | 문제 | 4 | — |
| p4 | 결심+조력자 | 5 | `%HELPER_가%` |
| p5 | 이동+걸림돌 | 6+7 병합 | `%OBSTACLE_ACT%` ← **obstaclePlay** |
| p6 | 고비 | 8 | `%MID_ACT%` ← **mids** |
| p7 | 위기 | 9 | — ← **crisisSingle** |
| p8 | 해법 | 10 | `%HELPER_와%`+`%SOL1_ACT%` |
| p9 | 절정 | 11 | — |
| p10 | 보상+마무리 | 12 + 마무리 1~2문장 | `%CELEBRATE_ACT%` |

- 옛 13~15 삭제. 아크 앵커 이동: 곤경 4→**3** · 위기 9→**7** · 절정 11→**9** · 회수 13→**폐지**.
- 병합 원칙: 슬롯 토큰 두 개가 한 쪽에 몰리지 않는다(테마별 병합 지점은 이 원칙으로 재판정 — family는 1+2·6+7이 유일 조합이었다).
- **마무리 워딩 공정**: 각 권 p10 끝 1~2문장. AI가 옛 12~15에서 증류해 초안 → 편집장 편집판에서 전수 확정. 결 = 이야기 속 대상에게 반말 부름 + 미래 동행(1호: family s0A «댕댕아, 내년에도 그다음 해에도 늘 지금처럼 함께하자!»).

## Phase 1 — 선행 무해화 (15장 상태에서 머지 가능, 컷오버 diff 축소)

- [x] **무음 게이트 봉인** (PR 1/4): `check_book_prose.ts` p13(`pages[12]`)·p15(`pages[14]`) corpus 게이트가 장수 불일치 시 무음 통과 → 명시 실패로. `check_scene_data.ts`의 `1..15` 루프 4곳도 동일. `assignPageRoles`(storyStructure.ts:30-34)의 count≠15 비율 폴백 → throw 또는 명시 앵커 요구.
  → **채택**: 명시 앵커표 `PAGE_ANCHORS` + 표에 없는 장수는 throw. 폴백은 `allowUnanchored`로만 열리고, 켠 자리는 **장수를 우리가 못 정하는 호출부 하나**(`chat-summary-titles` — LLM outline 길이, fail-open 유지)뿐. 게이트 둘은 «장수» BLOCK 신설 + 쪽 인덱스를 상수 기준으로. 회귀 0(현행 48권 출력 byte-동일) 실측.
- [x] **접미사·장수 상수화** (PR 2/4): `-15p.json` 리터럴(스크립트 10곳: gen_book_prose·check_book_prose·check_scene_data·check_theme_pipeline·book_workbook_map·translate_book_prose·check_en_word_level·gen_book_review_artifact·extract_scene_extras·gpt_rewrite_books)과 `pages.length !== 15` 하드코딩, `gen_book_review_artifact.mjs`의 15칸 고정(`Array(15)`·`for i<15`), `translate_book_prose.ts:253`의 `of 15` 프롬프트를 공용 상수 모듈로.
  → **채택**: 신규 `scripts/bookProseFiles.ts`가 접미사·규격 정규식·장수를 전부 `STORYBOOK_PAGE_COUNT`에서 파생시킨다(소비처 10곳 배선, `-15p` 리터럴 0건). **전환기 판정 규칙**도 여기서 정했다 — `listProseFiles`가 «현행 접미사 0건인데 다른 장수 후보가 남아 있다»를 **throw**로 세운다. 이걸 안 두면 상수 플립 순간 전 검사가 «대상 0권»으로 조용히 초록이 된다(봉인한 무음과 같은 종류). 회귀 0(6개 스크립트 stdout·검수 HTML·`companionBookProse.ts` 생성물 byte-동일).
- [x] **지금도 깨진 잔재 수리**(전환 무관 버그) (PR 3/4): `generate-story-pages/index.ts:564` 절정 repair 밴드(15~17 — 구 20장 잔재, 현행 15장에서도 p15만 잡음) · `outlineValidators.ts:57` 리터럴 15 · `validateRequestBody.ts` `.max(20)` · `companionBookSheet.ts:61` `page===20` · `companionBook.ts:507` visualMood(`page<=17`)·`:509` CAUSAL 20칸 · `prompts/animation.ts` 20장 프롬프트 · `scripts/gen_book_preview.ts` 20p.
  → **채택**: 전부 상수·앵커에서 파생시켰다. 실제로 라이브에서 틀리고 있던 것 셋 — ①repair 밴드가 p15(**작별**)에 «짧고 강렬하게»를 지시하고 진짜 절정(p11)은 한 번도 안 잡았다(→`climaxRange`) ②`visualMood`가 p14·p15를 "climax"로 찍고 "resolution"은 **한 번도 안 나왔다**(→ structureBlock과 같은 밴드 1-3/4-10/11-12/13-15) ③`CAUSAL`이 20칸이라 앞 15칸만 소비됐는데 그게 **20장 아크 비트**였다(새 p12 축하가 "두 번째 위기가 터졌기 때문"을 받았다 → `PAGE_15_ROLES`에 맞춰 15칸 직접 재저작, 접기 금지). 회귀 테스트 신설(companionBook.test.ts). ⚠️ **배선 확인 결과 `prompts/animation.ts`는 소비처 0건**(배포 목록·config.toml 둘 다 없음) — 리터럴만 상수로 묶고 그 사실을 파일에 명시했다. 실제 정리는 Phase 2 «20장 좀비 정리». 💡 딸림 발견: `companionBookSheet`의 «저작/(조립)» 표기가 `page===20`이라 **p15가 `(조립)`로 잘못 찍히고 있었다** — p15 비트의 출처는 팔레트 `bookEnding`(p1의 `bookIntro`와 한 쌍인 책 전용 저작 필드)이라 챗 재사용이 아니다. 편집장에게 «이 칸을 고치면 챗에도 반영된다»고 거짓말하던 표기다. 시트 6장 재생성으로 정정(동기 가드가 잡았다).
- [x] **심판·문서 잔재** (PR 4/4): `book-gen-judge.md` "20페이지" 루브릭 · `.claude/audit/CONTEXT.md`(20페이지·무료4) · ADR-0019/0030/0034·decisions/README의 "20장" 표기 정정.
  → **채택**: 숫자를 새 숫자로 바꾸지 않고 **상수 이름으로 바꿨다**(커널 룰 — 코드가 진실인 숫자를 문서에 복제하지 않는다). 그래야 Phase 2 플립에 또 드리프트하지 않는다. `CONTEXT.md`는 «무료 4»도 이미 틀려 있었다(현행 `FREE_PREVIEW_PAGES=3`, 2026-08-04에 내렸다) — 같이 정정. **ADR은 기록이라 고쳐 쓰지 않았다**: 살아 있는 계약 문장만 상수로 바꾸고 «결정 당시 20장»을 남겼다.
  → **계획서에 없던 5건 판정**(같은 «20장» 표기) — 가른 선은 «살아 있는 규칙 vs 그때의 기록»이다.
    · **정정: ADR-0027·0029** — 둘 다 규칙·근거 자체는 장수와 무관한데 숫자가 박혀 있던 경우다(0027 «책 본문(20페이지)에 아이는 등장하지 않는다» = 핵심 계약 문장 · 0029 «정의상 20페이지를 만드는 중» = «결제 화면 link 고정» 규칙의 근거).
    · **보존: ADR-0006·0023·0025** — «그때 그렇게 정했다»(0006 LLM 유지)·«그때 그렇게 쟀다»(0023 2026-07-30 원가 실사 · 0025 `20페이지 × 5페르소나 = 100칸` 산술 — 20을 고치면 100까지 위조된다). 숫자가 기록의 일부라 고치면 그때의 결정·측정을 위조하는 것이 된다.
    · 0029는 처음에 «부수 서술»로 보존 쪽에 뒀다가, 검수 지적(0027과 같은 종류)을 받아 정정 쪽으로 옮겼다. 같은 부류를 다르게 판정하면 기준이 기준이 아니게 된다.

## Phase 2 — 코드 골격 (두 벌 병존 · 조각별 머지)

> **작업 규칙** (결정 1-A) — 아래 항목은 **15장 벌을 지우지 않고 10장 벌을 옆에 추가**한다.
> 상수가 15인 동안 10장 벌은 잠들어 있어야 하고(라이브 무변경 실측이 성공기준), 각 조각은
> **정합 테스트를 같은 커밋에** 달고 혼자 머지된다. 상수 플립은 Phase 2의 일이 아니라
> **Phase 3이 끝난 뒤의 마지막 한 줄**이다.
> **순서** (결정 3-A): 앵커·접기표 → (그 앵커를 참조하는) 곡선·연출표·프롬프트 밴드 → 문서·스킬.


- [ ] ~~상수 2벌 플립~~ → **Phase 4로 이동**: `src/lib/storyConstants.ts:22` + `_shared/storyPageCount.ts:11`(동기 테스트가 강제). 두 벌 병존이라 이 한 줄이 **컷오버 그 자체**다 — 48권이 10장이 되기 전에는 누르지 않는다.
- [x] **새 접기표 + 앵커** (슬라이스 1 · `pageMap15.ts`는 그대로 두고 옆에 추가): `PAGE_10_FROM_15 = [2,3,4,5,7,8,9,10,11,12]`(옛1→새1, 옛6→새5 흡수) + `PAGE_10_ROLES`.
- [x] **앵커 재설계** (슬라이스 1·2): `storyStructure.ts` `PAGE_ANCHORS[10] = {곤경3·위기7·절정9·회수 null}`, `climaxRange`를 앵커 파생으로.
  → **채택**: 신규 `pageMap10.ts`(`PAGE_10_FROM_15`·`PAGE_10_ROLES`·`PAGE_COUNT_10`·`PAGE_10_FROM_20`=20→15→10 합성) + `PAGE_ANCHORS`에 10장 줄. **회수는 `circleBack: null`** — 옛 13·14·15가 새 p10 하나로 접혀 되울림 전용 쪽이 사라졌다(`v2Validators`가 climax 배치만 보므로 «resolution 0개»가 안전함을 실측). `climaxRange`는 하드코딩 [10,12]/[11,11]을 **앵커 파생식으로** 바꿨는데 15장 값을 그대로 재현한다(테스트가 강제) — 10장은 [8,9]/[9,9]로, 상한을 `count-1`로 잘라 마지막 쪽(보상+마무리)을 절정 허용범위에서 뺐다.
  → **가드**(전략 성립 조건): `pageMap10.test.ts` 8건 — 접기표 건전성·흡수된 옛 쪽 5개·합성 정합·**앵커↔역할표 대조**·역할 배정·climaxRange 파생·**병존 확인(상수가 아직 15, 15장 벌 생존)**. 런타임 소비처가 0인 동안 이 테스트가 소비처다.
  → 💡 Phase 1의 무음 봉인이 이 확장을 **정확히 잡았다** — `assignPageRoles(10)`이 throw하지 않게 되며 봉인 테스트가 붉어졌다. 앵커표에 줄을 더하는 것은 «설계했다»는 선언이므로 의도된 변화다.
- [ ] 프롬프트 밴드 재저작: `structureBlock.ts`(pp.13-15류) · `summary.ts` · `core.ts` · `constants.ts` arc5 6테마×5막 30문자열 · `beatEnricher.ts` "15페이지" 문구.
  ⚠️ **여기에 `companionBook.ts`의 `visualMood` 리터럴 밴드(`page<=3/10/12`)를 반드시 포함한다** — 슬라이스 2가 5막 분포에서 고친 것과 **똑같은 «Act 5 소멸» 사고가 그대로 재발할 자리**다(10장에서 `page<=12`면 p10까지 전부 climax로 찍혀 resolution이 0개가 된다). 배치 ③이 15장에서 이미 한 번 고친 필드이기도 하다.
- [x] **긴장·표정 곡선 + 5막 분포** (슬라이스 2): `companionBook.ts` TENSION/EMOTIONS/HERO_FACE 10칸 직접 재저작 + `outlineComposer` 10장 분포.
  → **채택**: `CURVES_BY_COUNT` 선택기로 두 벌 병존(상수가 고른다). 곡선은 **접지 않고 역할 기준으로 다시 적었다** — 역할이 그대로인 일곱 쪽은 값도 그대로고, 병합된 세 쪽(p1 무대+놀이 · p5 이동+걸림돌 · p10 보상+마무리)만 새로 저작했다.
  → 🔴 **접기가 5막을 죽이는 자리를 찾았다**: `getPageDistribution`을 기계적으로 접으면 p10이 **D(절정 대역)** 로 태깅되고 **Act 5가 통째로 사라진다**(옛 12 축하 = 20장 17 = D막이 그 쪽의 출처라서). 배치 ③의 `visualMood` 사고(«resolution이 한 번도 안 나왔다»)와 같은 모양. 9/10쪽은 접기가 맞고 **병합된 마지막 쪽만** F로 손으로 못 박았다(`MERGED_TAIL_PHASE`).
  → **가드**: `curves10.test.ts` 10건(절정 단독 최고·해법<절정·위기>고비·걸림돌 부정감정 금지·절정만 triumphant·병합 쪽 전이 표현·사람 전용 부위 금지·5막 전부 생존·병존 확인). 뮤테이션 7종 + 검수가 찾은 2종(p8 정확값·미등록 장수 침묵 폴백) 잡힘. **병합 쪽 «전이 표현» 검사는 프록시임을 코드에 명시**했다(낱말만 끼워도 통과 — 실제 품질은 편집장 몫, CLAUDE.md 계약/프록시 분류).
  → **15장 무변경 실증**: origin/main 대조로 `outline20` 전수 **360행 byte-동일**(6테마×2시드×2분기×15쪽 — 감정·긴장·표정·막·역할·인과·캐스트).
- [~] **이미지 연출표** — 두 부류로 갈라 진행한다(실측: `image.ts` 쪽-키 4표 + `companionSceneSpec.ts` 11표 · 쪽 키 합 ~138).
  - [x] **3a 앵커-키 표는 «복제»가 아니라 «파생»으로** (슬라이스 3a): `SCALE_BY_PAGE`·`MOMENT_BY_PAGE`·`INNER_VISION`(18키)의 키가 **정확히 앵커(4·9·11)** 였다 — 장수를 바꾸면 그 키가 아무 쪽과도 안 맞아 **에러 없이 조용히 사라진다**(«연출이 안 붙음»). 두 벌로 복제하면 드리프트가 열리므로 `arcRoleOfPage`(storyStructure)로 **역할 키잉**했다: 15장에서 byte-동일, 10장에서 자동으로 3·7·9. **이 세 표는 컷오버에 아무 작업도 필요 없다.**
  - [ ] **3b 시퀀스 표는 직접 재저작**: `LIGHT_BY_PAGE`(15) · `LIGHT_CURVE` 3벌(AFTERNOON·family:s0·family:s3, 각 15) · `STAGING_BY_PAGE`(15) — 하루의 흐름·무대 배치라 접기가 아니라 10칸으로 다시 적는다.
  - 📐 **«파생(role-derivation)» ≠ «접기(ratio-fold)»** — ADR-0047이 기각한 것은 쪽 번호를 **비율·포뮬러로 재매핑**하는 접기다(곡선이 어긋난다). 파생은 **편집장이 이미 손으로 확정한 앵커**(`PAGE_ANCHORS` 15·10 두 벌)를 **조인 키로 재사용**하는 것이라 새로 만드는 값이 없다. 표의 키가 정확히 앵커면 파생, 쪽마다 값이 다른 시퀀스면 직접 재저작 — 이 선으로 가른다.
  - [ ] **3c `companionSceneSpec.ts` 11표**(쪽 키 102) — SHOT/ANGLE/CROWD/HELPER·HELPEE. `ANGLE_BY_PAGE`(3키)도 앵커-키라 3a와 같은 파생 대상인지 먼저 판정한다.
- [ ] 테스트 재작성: `pageContract15.test.ts` 금지 정규식을 "15장 표현 금지"로 뒤집기 · `storyStructure.test` · `image.test` 15칸(`length===15`·`Set size 15`) · sceneSpec 무대 4단계 인덱스 배열(`seq[5]/[7]/[12]` 전환 자리) · 워크북 테스트 · `PageStrip.test` 하드코딩(15·16).
- [ ] **저작 기준 문서 3종 개정**: `book-authoring-standard.md` §4 쪽별 역할 계약 · `story-ux-principles.md` 쪽별 표 · `book-structure-standard.md` 골격/테마 시그니처 6종(반복 엔진 p4·p8→p11을 새 앵커 p3·p6→p9 대역으로 재배치).
- [ ] **스킬·렌즈·원장 개정**: `book-rewrite` SKILL(정렬 계약 p7~p11→p5~p9·토큰-쪽 대응·`-15p` 경로) · `book-lens-causality`(p13 회수 렌즈 → p10 마무리 워딩 렌즈) · `book-lens-slots`(p7/8/9→p5/6/7) · `editor-review-ledger.md` 쪽 번호 항목(p2 끝 낌새→p1 끝 · p13 새 정보 금지→폐지 · p10 리드인→p8).
- [ ] **20장 좀비 정리**(지금 무해·배선되면 즉사): `_shared/types.ts` STORY_ACT_INFO(pages 15-17/18-20, 소비처 0건) · migrations의 `COMMENT ... 20 page objects` 3건 · `constants.ts` LANGUAGE_CONFIG.userMessage(PRD-P1-001 삭제 권고 — 이행 여부 이때 판정).

## Phase 3 — 콘텐츠 재저작 (테마 파이프라인 병행 불가 — 순차)

- [ ] **미완 3테마 먼저** growth→magic→nature: 15p 초안을 원료로 10장 직접 저작(book-rewrite 스킬, 3렌즈는 개정 후) + 신규 검수.
- [ ] **완료 3테마** family→adventure→friendship: 재압축, **변경점 중심 검수**(결정 3-A). 첫 테마(family)는 무작위 2권 전량 검수로 결함율 측정 — 결함 시 전량 검수로 승격.
- [ ] 마무리 워딩 48건: AI 초안 일괄 → 편집장 편집판 전수 확정(위 공정).
- [ ] 무대 컬럼 48벌(`companionSceneColumns.ts`) + `companionSceneExtras.ts` 재정렬 — 잔여 40경로 4단계 정합도 이때 10장 기준으로.
- [ ] 영어: 완료 3테마 24권 재번역(`translate_book_prose.ts`, 어휘 래칫 85% 유지) — 미완 3테마 신규 번역은 기존 BACKLOG "[콘텐츠] 영어책" 항목과 합류.
- [ ] 부록: `appendix_word_candidates.ts` 재정렬 + wordArt 도달 낱말 래칫(현 144) 재측정 + "부록 낱말이 산문에 실재" 전수 대조(기존 NEXT 항목과 합류). ⚠️ **낱말이 갈리는 만큼 후속이 따라온다** — 그 낱말의 그림(wordArt)과 부록 TTS 씨딩(`seed_appendix_tts.ts`, 사전 기반)이 딸림 작업이다. 래칫 발화 시 규모를 재고 이 판에서 함께 처리한다. 미완 3테마의 영어 부록 사전(0/4)·팔레트 i18n(0)은 theme-pipeline 4·5단계 그대로 — 진행판 green 성공기준이 강제하므로 별도 체크박스 없이도 못 지나간다.
- [ ] **저작 방법론 문서의 역할 스파인 교체**: `docs/content/companion-authoring-playbook.md`가 «20페이지 역할 스파인 — 골든템플릿 v2»로 **p1~p20 표를 정본처럼** 제시한다 — 15장 전환 때도 안 고쳐진 **2세대 묵은 드리프트**다. CLAUDE.md 라우팅이 «저작 방법론 먼저»로 이 문서를 지목하므로, book-rewrite 중 이 옛 표를 정본으로 오인할 위험이 실재한다. 10장 역할이 확정된 뒤(Phase 2 앵커 재설계) 이 표를 교체한다.
- [ ] 워크북 재생성(`gen_book_workbook.ts`) — 기존 15p baseline 폐기 선언.
- [ ] 표지·티저·제목: 키가 페이지 비의존 — **사건이 바뀐 권만** 갱신.

## Phase 4 — 컷오버·검증·배포·정리

- [ ] **컷오버 = 상수 2벌 플립** (`src/lib/storyConstants.ts:22` + `_shared/storyPageCount.ts:11`) — 두 벌 병존 전략에서 **이 한 줄이 전환 그 자체**다. 누르기 전 조건: 48권 전량 10장 저작 완료 + 10장 벌 정합 테스트 전부 green. 롤백도 이 한 줄.
- [ ] **15장 벌 삭제** — 컷오버·실측이 끝난 뒤 `pageMap15.ts`·15장 앵커·15장 표들을 걷는다(두 벌 병존이 진 빚).
- [ ] `npm run verify` + `npm run theme-pipeline` 6테마 green + book-gen-auditor 감사 + book-gen-judge(10장 루브릭) 표본 채점.
- [ ] §8.0 배포: pull → `edge_deps` 전이 의존 전부 → `--project-ref your-project-ref` 배포 → functions list 확인 → 라이브 실측(결정론 2회 curl byte-동일 + 새 책 완주 10/10 + 부록 진입 p11).
- [ ] 문서·지표 정리: 원가·부하 모델의 "권당 21장" 정정(`rateLimit.ts` 근거 주석 · `2026-07-31-scalability.md` · DASHBOARD 관련 서술) · `uxSfx.ts` 넘김음 판정 기준("열다섯 번째"→열한 번째) · BACKLOG·진행판 갱신 · DEV-LESSONS에 "페이지 수 전환 체크리스트"(무음 게이트·접미사 정규식·혼용 불가·`assignPageRoles` 폴백) 등재.
- [ ] 상수 낡은 주석 일괄 정리: `previewImageProgress.ts:22,106`(20 스케일) · `imageSwap`·`newStorySession`·`pageImagePrompt` 등 "20장" 주석 다발 · `companionCoverArt.ts:15`·`companionCoverCrisis.ts:24`("본편 20p") — 동작 무관이라 컷오버 뒤 한 번에.

## 이 계획이 하지 않는 것 (경계 — 빠뜨린 게 아니라 안 하는 것)

- **책 낭독 TTS 씨딩**(kind:"page") — 재저작 중 보류가 편집장 결정(2026-08-28, BACKLOG). 이 전환이 끝나면 "10장 기준으로 씨딩 가능한 상태"가 되는 것이지, 씨딩 자체는 별도 결정(전역 캐시화 검토 포함).
- **③ 미리보기 재저작** — 6테마 재저작 이니셔티브의 3단계. `⏳재저작-책` 토큰이 이 전환 완료로 성립하면 그때 승격(BACKLOG 트리거 규칙대로).
- **편집장 몫** — 검수 라운드 회신 · 마무리 워딩 48건 확정(AI 초안 위 수정) · 각 Phase PR 머지 버튼. AI가 대신 못 하는 유일한 축.
- **표지·티저·제목 재저작** — 키가 페이지 비의존이라 기본은 불변. 재압축으로 **사건 자체가 바뀐 권만** 그때 갱신(전수 재저작 아님).

## 순서 제약·리스크

- **테마 혼용 배포 불가**: 장수는 전역 상수 — 48권 전량 10장 전에 **상수 플립 금지**. 이건 안 바뀐다.
- **🔴 브랜치 전략 = 두 벌 병존 (편집장 결정 1-A, 2026-08-30)** — 원안이던 «Phase 2~3 통합 브랜치»는 **폐기**한다. 10장 표를 15장 표 **옆에 잠들려 두고 상수가 고르게** 한다: 상수가 15인 동안 10장 벌은 어디서도 안 읽히므로 **조각조각 안전하게 머지**되고, 컷오버는 상수 한 줄, 롤백도 한 줄이다. Phase 1 배치①의 `PAGE_ANCHORS[15]`가 이미 이 모양이라 늘리기만 하면 된다.
  - **원안을 접은 이유**: 통합 브랜치는 48권 저작이 끝날 때까지 안 죽는다 — 그동안 main과 계속 어긋나고, 중간 상태는 `verify`가 붉어 **검증 자체가 불가능**하다. 되돌리려면 브랜치 통째다.
  - **두 벌 병존의 값**: 표가 한동안 두 벌이라 리포가 무겁다. 컷오버 직후 **15장 벌 삭제**가 딸림 작업이다(Phase 4).
  - **이 전략이 요구하는 가드**: 두 벌이 있으면 «15장 벌만 고치고 10장 벌을 잊는» 사고가 난다. 그래서 새 두 벌마다 **정합 테스트(길이·키·앵커)를 같은 커밋에 붙인다** — 이게 없으면 A안은 성립하지 않는다.
- **`check_theme_pipeline --strict`**: 한 테마를 여러 PR로 쪼개면 verify가 붉어진다 — 전환기 판정 규칙은 Phase 1 ②에서 `listProseFiles`가 세웠다(현행 접미사 0건 + 다른 장수 후보 잔존 = throw).
- **배포 창**: 프런트(Vercel)·서버(Supabase) 근접 배포. pre-launch 트래픽 ~0 + 런칭 전 전면 리셋 계획이 호환 부담을 낮춘다.
- **✅ 해소: 릴스→책 그림 이식 C~H의 페이지 커플링** (조사 2026-08-30 · 편집장 결정 2-A) — **커플링은 실재하고 크다.** 이미 라이브인 이식 A·B(PR#1247)가 «곤경 p4 · 위기 p9 · 절정 p11»을 코드에 박아 뒀고, C~H가 더 얹을 자리가 Phase 2가 재저작할 바로 그 표들이다 — `companionSceneSpec.ts` 11표 · `image.ts` 5표(LIGHT·SCALE·MOMENT·STAGING·CURVE) · **쪽 키 ~118개**. → **10장 전환을 먼저 끝내고 C~H를 10장 표 위에 얹는다.** 15장에서 저작하면 10장에서 전부 다시 저작한다.
