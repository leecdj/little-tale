# 랜딩 개선 시스템 — 설계 (2026-09-17)

> 편집장 결정(결정 브리프 회신 2026-09-17): **1-A** 구조 다섯 이식 · **2-A** 첫 라운드 = 히어로 영상 + 폰 하단 고정 CTA + 숫자 헤드라인 2톤 · **3-A** 섹션 도달 7단계 + CTA 클릭 계측.
> 원본 조사: 마케팅 리포 `~/dev/little-tale-marketing` `make-reel` 파이프라인 구조 · 밀크T 초등·천재교과서·storyclass.ai 픽셀 분석 · 벤치 12곳(2026-09-17 실페치).

## 0. 목표 · 성공기준

**목표**: 랜딩을 «한 번 예쁘게 고치는 것»이 아니라, **고를 수 있고(3안) · 잴 수 있고(층1 자) · 성과로 닫히는(층2 스코어카드)** 반복 가능한 개선 루프로 만든다. 마케팅 리포가 릴스에서 한 것을 랜딩에서 한다.

**성공기준**(검증 가능):
1. `landing-make` 스킬 한 호출로 «벤치 intake → 진단 → 3안 → 스펙 → 심판 → 편집판 → 목업 → 구현 → ship-check → 배포 실측 → 스코어카드 기록»이 **순서대로 강제**된다 — 단계를 건너뛰면 스킬이 다음 단계로 못 간다(문서가 아니라 게이트).
2. `scripts/landing/ship-check.sh` 한 명령이 층1 전부를 묶어 exit 0/1로 답한다.
3. 첫 라운드(2-A 세 장치)가 이 루프를 **실제로 통과해 라이브**된다 — 시스템의 검증은 첫 라운드 자체다.
4. 런칭 2주 뒤 `/admin`에 **섹션 도달 깔때기**가 뜨고, SCORECARD에 규칙 ≥3개가 «📊측정중» 상태로 실려 있다.

## 1. 근거 요약 (스펙이 기대는 사실)

- **벤치**: 첫 화면 가격 0/12 · 주 CTA «무료로 시작» 9/12 · «어떻게 만드나» 블록 6/12 · 제품 시연 재생은 우리만. (2026-09-17 브리프 ③)
- **픽셀**: 밀크T h1 ~83/900·h2 ~53/900 2톤·본문 18/500, 우리 +1단 후 54/700(합성)·36/600·18/400. **우리에게 없는 것은 활자보다 구조 장치** — 하단 고정 CTA, 우측 레일+마스코트, 히어로 영상, 숫자 헤드라인(각주), STEP 색 카드. 우리 폰 페이지 ≈ 9화면(밀크T ≈ 5).
- **자산**: 제품 데모 102s·1080p(`~/Desktop/little tale/Little Tale 제품 데모 (모두의창업 Q5).mp4`, 밀리 내레이션·자막) · 밀리 아바타 · 참인 수(6테마·24무대·본문 10+삽화 10·낱말놀이 4·5목소리·약 15분·48권 저작).
- **금지선**(재론 금지): 효과 단언(TRU-P0-004) · 후기·인원수(감사 F1) · 권위 배지 없음 · «아이에게 말 거는 시각 언어»(페이월 5라운드) · h1 문구·서체(Gowun Dodum, 2026-07-26) · 무게 게이트 **편당 1,200KB**(BASELINE:648).
- **기존 자산 재사용**: `scripts/charter_audit.browser.js`(법1~4·대비) · `scripts/check_type_scale.mjs`(래칫) · `.claude/agents/design-reviewer.md`·`reviewer.md` · `frontend` 스킬(브라우저 증거) · `~/.claude/skills/copydesk`(편집판) · `docs/templates/decision-brief.html`(⓪ 게이트) · `src/lib/experiments.ts`(A/B).

## 2. 시스템 구성 (새로 만드는 파일)

| 종류 | 경로 | 한 줄 |
|---|---|---|
| 스킬 | `.claude/skills/landing-make/SKILL.md` | 오케스트레이터. 단계·게이트·«다음 단계로 못 가는 조건»을 적는다. `make-reel`의 랜딩판 |
| 에이전트 | `.claude/agents/landing-strategist.md` | 진단 + ENERGY-KIT → **3안 + 추천 1**(장치 ≤3/안, 각 안의 «메우는 빈틈» 명시). 코드·카피 안 씀. Tools: Read, Grep, Glob, Bash |
| 에이전트 | `.claude/agents/landing-referee.md` | **첫 방문 부모**. 렌더된 카피를 화면 순서로만 읽고 이진 4문에 답한다(§7). 재작성 금지 · **자문이지 차단 아님**. Tools: Read, Grep |
| 스크립트 | `scripts/landing/fetch-ref.mjs <url>` | CDP로 1280·390 스크린샷 + 활자 히스토그램 + 장치 체크(고정 CTA·레일·영상·숫자·STEP·마스코트) → `docs/landing/refs/<host>/analysis.md` |
| 스크립트 | `scripts/landing/check-spec.mjs` | `landing-spec.json` 계약(§6) — 금칙·수치 근거·장치 ≤3·인접 섹션 레이아웃 중복 |
| 스크립트 | `scripts/landing/ship-check.sh` | 층1 번들(§8). exit≠0이면 PR 금지 |
| 스크립트 | `scripts/landing/measure.mjs` | charter_audit를 CDP로 390·1280 상단 + 전면 스윕 돌려 JSON 반환(오늘 손으로 한 것의 스크립트화) |
| 스크립트 | `scripts/landing/score-rules.mjs` | SCORECARD 표 파서: 미배선 0 · 만료 6개월 · tier-1 상한 · exit 1 |
| 문서 | `docs/landing/ENERGY-KIT.md` | 장치 카탈로그(§4) — «적재하되 다 쓰지 않는다» |
| 문서 | `docs/landing/FIXED-VARIABLE.md` | 고정/변동 표(§5) |
| 문서 | `docs/landing/SCORECARD.md` | 층1/층2 규칙 원장(§10) |
| 문서 | `docs/landing/EYE-CHECKLIST.md` | 층2 눈 체크리스트 15항(§8) |
| 데이터 | `docs/landing/spec/<round>.json` | 라운드별 `landing-spec.json`(§6) — 그 자리에 두는 것이 기록 |

`DESIGN.md`·`charter/BASELINE.md`·`DEV-LESSONS.md`는 그대로 권위다 — 새 문서는 **랜딩 공정 전용**이고 토큰·전/후·기각 원장을 복제하지 않는다.

## 3. 파이프라인 (단계 → 소유자 → 산출물 → 다음 단계로 못 가는 조건)

| # | 단계 | 소유자 | 산출물 | 게이트 |
|---|---|---|---|---|
| 0 | 재진입 모드 선언 | 스킬 | 한 줄(신규 섹션 / 기존 섹션 개선 / 장치 추가 / 전면) | 선언 없이 진행 금지 |
| 0.5 | 벤치 intake(선택) | `fetch-ref.mjs` | `refs/<host>/analysis.md` | 우리 «없는 장치»가 표로 나온다 |
| 1 | 진단 | `measure.mjs` + 퍼널·섹션 도달 쿼리 | `diagnosis.md`(법1~4·대비·무게·도달률·시작률) | 수치 없는 진단 = 무효 |
| 1.5 | 방향 3안 | `landing-strategist` | `concepts.md` — 안마다 장치 ≤3 · 메우는 빈틈 · 되돌리기 | **👤 ⓪ 결정 브리프**(`decision-brief.html`) — 붙여넣기 전 진행 금지 |
| 2 | 섹션 스펙 | 스킬(AI) | `landing-spec.json` | `check-spec.mjs` 통과 |
| 2.5 | 카피 심판 | `landing-referee` | `referee.md`(이진 4문 + 인용) | 자문 — 두 문항 이상 ❌면 **한 번** 재작성, 재심판 1회 |
| 2.6 | 편집판 | `copydesk` | HTML 아티팩트 | **👤 ①-A** «고치고 승인» — 읽기 전용 금지(WORKFLOW §0.1.2) |
| 3 | 목업 | 조율판(오늘의 tuner 형식) 또는 dev 서버 실컴포넌트 스크린샷 390·1280 | 전/후 PNG 아티팩트 | **👤 ①-B** — 그림 없이 승인 요청 금지 |
| 4 | 구현 | `frontend` 스킬 + `design-reviewer`(one-way·다컴포넌트만) + `reviewer` | 브랜치·PR | reviewer PASS 트레일러 |
| 4.9 | ship-check | `ship-check.sh` | exit 0 | 실패 = PR 금지 |
| 5 | 배포·실측 | AI(§8.0) | 라이브 스크린샷 390·1280 + `measure.mjs` 라이브 | **👤 ②** 라이브 캡처로 승인 |
| 6 | 스코어카드 | 스킬 | `SCORECARD.md`에 규칙 «🔧배선대기→✅배선됨→📊측정중» | `score-rules.mjs` 통과 |
| 7 | 교훈 | 스킬 | `DEV-LESSONS.md`(2회 반복·기각) · `BASELINE.md` 전/후 | — |

**사람 게이트는 넷**(⓪ ①-A ①-B ②). 그 밖은 전부 AI가 한다(커널 «분담»).

## 4. ENERGY-KIT — 장치 카탈로그 (초기 8개)

규칙: 한 페이지 **≤3개 켠다**. 장치는 `landing-spec.json`의 `devices[]`에서만 켜지고, 각 장치는 «메우는 빈틈»을 적어야 한다(빈틈 없는 장치 = 효과 자랑). 준비도 🟢바로 / 🟡자산 필요 / 🔴결정 필요.

| 장치 | 메우는 빈틈 | 벤치 | 준비도 | 제약 |
|---|---|---|---|---|
| **하단 고정 CTA(폰)** | 9화면 페이지에서 CTA가 화면에 없는 시간 | 밀크T·storyclass | 🟢 | 히어로 폼이 뷰포트에 있을 땐 숨김 · 최종 CTA 보이면 숨김 · 44px · 라벨 = 상단바와 같은 「동화책 만들기」(색 하나) |
| **히어로 영상** | «어떻게 되나»를 글로 읽어야 함 | 밀크T·천재·Wonderbly | 🟡 | 데스크탑 = 무음 자동 루프 ≤1,200KB(편당 게이트) · 폰 = 포스터 + 탭 재생(전체 데모) · LCP 2.5s 게이트 |
| **숫자 헤드라인 2톤** | 참인 수가 작은 글씨에 숨어 있음 | 밀크T | 🟢 | **참인 수만**(6·24·10+10·4·5·15분·48) · 각주로 출처 · 효과 수치 금지 |
| STEP 색 헤더 카드 | 과정이 크림 위 번호 원이라 흐림 | 밀크T | 🟡 | «너무 주황» 반려 이력 — 틴트 50% 안에서 |
| 밀리 마스코트 레일 | 안내자 부재 | 밀크T·천재 | 🔴 | «아이에게 말 거는 시각 언어» 금지선과 판정 필요 |
| 섹션 필 라벨 | 섹션 전환이 색뿐 | 밀크T | 🟢 | 한 섹션 한 필 |
| 스크롤 리빌 모션 | 정지 화면 | (2026-08-14 제거 이력) | 🔴 | DESIGN.md §6부터 |
| 우측 고정 레일(데스크탑) | 데스크탑 CTA 재노출 | 밀크T·천재 | 🟡 | 폰 고정 CTA와 한 축 — 둘 다 켜면 장치 2개로 센다 |

첫 라운드 = 위 세 굵은 것(2-A).

## 5. 고정 / 변동 (FIXED-VARIABLE)

**절대 고정**(라운드마다 바꾸지 않는다 — 바꾸려면 ADR): 토큰(`DESIGN.md`) · 서체(Gowun Dodum + Quicksand) · h1 문구 「동화를 읽는 아이에서, 동화를 만드는 아이로.」 · CTA 색(코랄 그라데이션 1종) · 시연 4개의 존재 · 금칙(§6) · 활자 종수 잠금(폰 5·데스크탑 6+표지 예외) · 무게 게이트.

**라운드마다 변형**: 섹션 순서(단 «주장→결과물→방법→근거» 계단 유지) · 인접 두 섹션 레이아웃 **다르게**(세로 시연 / 제자리 교체 / 화면 갈림 / 2단 / 카드 그리드 중 연속 금지) · 틴트 세트(20/35/50) · 장치 ≤3 · 숫자 헤드라인의 수.

## 6. `landing-spec.json` 계약 (`check-spec.mjs`가 강제)

```jsonc
{
  "round": "2026-09-R1",
  "mode": "장치 추가",
  "sections": [
    { "id": "hero", "layout": "form-right", "tint": 0, "copy": { "h1": "…", "badges": ["아이 안전 콘텐츠", "한국어·영어", "모바일·PC"] } },
    { "id": "numbers", "layout": "number-strip", "tint": 0.5,
      "numbers": [ { "value": 6, "unit": "가지 테마", "source": "STORY_THEMES.length" }, { "value": 24, "unit": "개의 무대", "source": "uniformBackgroundCount()*6" } ] }
  ],
  "devices": [
    { "id": "sticky-cta-mobile", "gap": "9화면 중 CTA 부재 구간", "ref": "밀크T" },
    { "id": "hero-video", "gap": "«어떻게 되나»를 글로만 설명", "ref": "밀크T", "asset": "public/assets/landing/demo-loop.mp4", "kb": 1180 },
    { "id": "number-headline", "gap": "참인 수가 숨어 있음", "ref": "밀크T" }
  ]
}
```

검사(S1~): S1 `devices.length ≤ 3` · S2 장치마다 `gap` 필수 · S3 `numbers[].source`는 코드 심볼(문자열 숫자 복제 금지 — 수는 상수에서 온다) · S4 금칙 grep(효과 단언 어휘 «향상·발달·성적·똑똑», 후기 형식, «5개 언어», `APPENDIX_WORD_BANNED_PHRASES`, «세상에 하나뿐») · S5 인접 `layout` 동일 금지 · S6 h1 문구 = 고정값 · S7 `kb ≤ 1200`.

## 7. `landing-referee` 계약

입력: 렌더된 카피를 **화면 순서**로 뽑은 텍스트(스크립트가 DOM에서 추출 — 코드가 아니라 화면). 페르소나: 인스타 광고를 보고 폰으로 처음 들어온 4~8세 부모, 15초. 이진 4문, 각각 **인용 필수**(인용 없는 판정 = 무효):
1. 5초 안에 «무엇을 만드는 서비스인지» 알 수 있는가
2. «내 아이(4~8세)용»인지 알 수 있는가
3. «시작이 무료인지» 알 수 있는가
4. «지금 할 다음 행동이 무엇인지» 알 수 있는가
출력: 4행 ✅/❌ + 인용 + ❌마다 «무엇이 없어서»(해결책 제안 금지). 자문 — 두 개 이상 ❌일 때만 한 번 재작성.

## 8. 2층 검사

**층1 `ship-check.sh`**(한 명령·순서대로·첫 실패에서 멈춤): `npm run typecheck` → `npm test` → `check-spec.mjs` → `measure.mjs`(390·1280: 법1 종수 ≤ 잠금값 · 대비 AA 미달 0 · 전면 스윕) → `check_type_scale.mjs` 래칫 → 무게(첫 방문 폰: 재생되는 편 ≤1,200KB · 히어로 이미지·영상 합) → 금칙 grep(§6 S4를 `src/`에) → Lighthouse LCP ≤2.5s(폰 에뮬, `mcp__chrome-devtools__lighthouse_audit` 또는 CLI) → `docs-lint`.

**층2 `EYE-CHECKLIST.md`**(사람이 아니라 **AI가 스크린샷을 보고** 15항 ✅ 뒤 편집장 ②): 인접 섹션 레이아웃 다름 · 장치 ≤3 · 숫자에 각주 · CTA 색 1종 · 폰 배지 1줄 · h1 2줄 · 고정 CTA가 폼·최종 CTA와 안 겹침 · 영상 첫 프레임이 포스터와 같음 · 무음 표시 · 틴트 사이 물결 이음매 0 · 표지 제목 잘림 없음(판례) · 스크롤 9화면 이내 · 킥커 잉크 짝 규칙 · 시연 4개 살아 있음 · 페이지 어디에도 효과 단언 없음.
🔴 «층1 통과»를 «통과»라고 말하지 않는다(마케팅 SKILL :77).

## 9. 계측 (3-A)

**새 스테이지 12개 = 도달 7 + CTA 클릭 위치 5**(`clientFunnelStages.ts` 화이트리스트 + `track-funnel` Edge 재배포 1회): `sec_reach_statement` · `sec_reach_game` · `sec_reach_samples` · `sec_reach_appendix` · `sec_reach_process` · `sec_reach_why` · `sec_reach_faq` · `cta_click__<pos>`(pos ∈ nav·hero·mid·final·sticky — `variant`처럼 접미가 아니라 **별도 스테이지 5개**로 등록; 파서가 `__`를 하나만 읽는 사고 이력).
**도달 정의**: IntersectionObserver `threshold 0.5` + **1초 체류**(반증 실험: 첫 주 분포가 평평하면 2초). 세션 1회 dedup은 기존 `trackFunnel` 규율 그대로. 히어로는 `landing_view`가 분모라 도달 스테이지 없음.
**소비부**: `DASHBOARD.md` ①에 «섹션 도달 깔때기» 블록 + `AdminDashboard` «어디까지 읽나» 막대(도달률 = 단계/`landing_view`) · `launchCriticalGuards.test.ts`가 문서·화이트리스트·발화부 셋을 대조(기존 규율). 배포 순서: 화이트리스트 Edge 배포 → 프런트 배포(역순이면 400으로 조용히 0).

## 10. SCORECARD

마케팅 `SCORECARD.md` 9열 표를 그대로 옮긴다: 규칙 · 층(1/2) · 배선(무엇이 재나) · 상태(🔧배선대기/✅배선됨/📊측정중/⬆️승격/❌기각/🚫판정불가) · 표본 문턱(3 라운드 또는 n) · 만료(등록 +6개월) · 근거 · 반증 · ADR. `score-rules.mjs`: 미배선 0 · 만료 초과 0 · tier-1 ≤ 15 · exit 1. **기각도 성공이다** — 장치가 도달·시작률을 안 움직이면 ❌로 닫고 카탈로그 준비도를 내린다.
첫 등록 규칙(예): «폰 고정 CTA → `cta_click__sticky` ≥ 전체 CTA 클릭의 20%» · «히어로 영상(데스크탑) → `story_start_clicked/landing_view` 유지 이상 & LCP ≤2.5s» · «숫자 띠 → `sec_reach_game` 도달률 하락 없음».

## 11. 첫 라운드(2-A) 범위 — 시스템 검증 겸

`landing-make`를 처음 돌리는 라운드다. 스킬이 완성되기 전엔 §3을 **손으로 순서대로** 밟는다(마케팅 리포도 그 순서였다 — 브리프 반증 실험).
- **폰 하단 고정 CTA**: `StickyStartBar`(새 컴포넌트, `HomePage` 전용). 표시 규칙 = 히어로 폼(`#create`)이 뷰포트 밖 & 최종 CTA 섹션 밖 & 스크롤 > 1화면. 라벨·색 = TopNav CTA와 동일 상수. `cta_click__sticky` 발화. 페이월·게이트와 무관(단순 스크롤 → `#create`).
- **히어로 영상**: 데모 102s에서 **15~20s 무음 루프**(챗 → 카드 선택 → 책 펼침)를 잘라 720p h264 ≤1,200KB + webm. 데스크탑(lg↑) = 히어로 우측? **아니다** — 우측은 생성 폼(퍼널). 자리는 **샘플 표지 스택 자리(좌측 하단)** 또는 선언문 섹션 — 이건 `landing-strategist` 3안 → ⓪에서 정한다. 폰 = 포스터 1장 + 탭 → 전체 데모(별도 로드).
- **숫자 헤드라인 2톤**: «6가지 테마 · 24개의 무대 · 본문 10장 + 삽화 10장 · 낱말놀이 4장 · 약 15분» 중 3~4개를 2톤 큰 수로. 자리·문구도 3안의 몫. 수는 상수 참조(§6 S3).
- 계측(§9)은 라운드 **앞**에 심는다 — 장치 효과를 재려면 배포 전 baseline 1주가 필요하다.

## 12. 테스트 전략

- `check-spec.test.ts`: S1~S7 각각 반증 픽스처(장치 4개·gap 없음·문자열 숫자·금칙 어휘·인접 동일 layout·h1 변조·kb 1300)로 붉어짐 확인.
- `score-rules.test.ts`: 미배선·만료·상한 각 1건.
- `StickyStartBar.test.tsx`: 폼 가시 → 숨김 / 스크롤 뒤 → 표시 / 최종 CTA 가시 → 숨김 / 클릭 → `cta_click__sticky` 1회 dedup.
- `sectionReach.test.ts`: threshold·체류 1초·세션 1회.
- `launchCriticalGuards.test.ts` 확장: 새 스테이지가 화이트리스트·DASHBOARD·발화부 셋에 다 있는지.
- `landing-referee`·`landing-strategist`는 프롬프트라 테스트 대신 **첫 라운드 산출물**로 검증(인용 없는 판정 0건).

## 13. 위험 · 되돌리기

| 위험 | 대응 |
|---|---|
| 영상이 LCP를 깬다 | 데스크탑만 · `preload="none"` + 포스터 · ship-check LCP 게이트 · 폰은 탭 재생 |
| 고정 CTA가 iOS 하단 바·페이월 시트와 겹친다 | 랜딩 전용(`/`만) · `env(safe-area-inset-bottom)` · 최종 CTA 가시 시 숨김 |
| 숫자가 마케팅 숫자가 된다 | S3(상수 참조) + S4 금칙 — 효과 수치는 스펙 단계에서 막힌다 |
| 시스템만 짓고 두 번째 라운드가 안 온다 | 첫 라운드를 손으로 밟아 스킬로 굳힌다 · SCORECARD 만료 6개월이 «안 쓰는 규칙»을 드러낸다 |
| 도달 계측이 평평하다 | 체류 문턱 1→2초(§9 반증) |
| 스테이지 12개로 DASHBOARD·가드 테스트가 흔들린다 | 한 PR에 셋을 같이(문서·화이트리스트·발화부), `launchCriticalGuards`가 잠근다 |

되돌리기: 장치는 각각 컴포넌트 한 줄 · 계측은 화이트리스트에서 빼면 400으로 무해 · 스킬·에이전트·문서는 삭제.

## 14. 순서 (마일스톤 · 각 1 PR)

1. **M1 계측**(3-A) — 스테이지 8개 + Edge 배포 + DASHBOARD·admin·가드 테스트. *먼저* — baseline 1주.
2. **M2 뼈대** — `landing-make` SKILL · 두 에이전트 · `measure.mjs`·`check-spec.mjs`·`ship-check.sh`·`score-rules.mjs` · 문서 4종(ENERGY-KIT·FIXED-VARIABLE·SCORECARD·EYE-CHECKLIST).
3. **M3 첫 라운드**(2-A) — `landing-make`로 ⓪→②까지. 장치별 PR 3개(고정 CTA · 숫자 띠 · 영상).
4. **M4 스코어카드 첫 기록** — 런칭 +2주 판정, ❌/⬆️ 표기, DEV-LESSONS.

이 순서는 «가격 A/B 실험(#1483)·+1단(PR ④)»과 독립이다 — 겹치는 파일은 `HomePage.tsx`뿐이고 M3에서 머지 후 리베이스한다.
