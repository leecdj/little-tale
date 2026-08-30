---
name: book-rewrite
description: 동화책 테마 재저작 공정(v4.1 확정판). 한 테마 8권을 "챗 카드 풀 정합 → 직접 저작 → 3렌즈 감사 → 게이트 → 편집장 아티팩트" 순서로 재저작할 때 반드시 이 스킬로. 기계(gpt) 1단 창작 금지 — 직접 저작이 기본 공정. 새 실지적이 오면 원장에 접는다.
---

# 동화책 재저작 공정 (family 파일럿에서 확정 · 2026-08-07)

**기준 문서**: `docs/content/book-authoring-standard.md`(v4) — 이 스킬은 절차, 기준은 표준이 진실.
**반려 원장**: `docs/content/editor-review-ledger.md` — **저작 전 반드시 통독**. 편집장 실지적의
누적 원장이며, 여기 있는 결함을 다시 내면 반려다.

## 왜 이 절차인가 (요약 — 전부 실측 사고)

- 기계(gpt-5.5) 1단 창작은 수치 지표는 달성해도 인과 조직·실제 한국어가 무너져 편집장 반려
  ("반짝짝" 조어·미회수 떡밥). **1단 창작 = 세션 직접 저작**.
- 책 장면이 챗 카드 풀과 다르면 **아이가 고른 카드가 꽂히는 순간 8권 전부 깨진다**
  (캄캄한 창고에서 "풍선을 잡았어"). 저작 전에 카드 풀 덤프가 필수인 이유.
- 게이트는 직접 저작에서도 회당 6~9건을 잡았다(직유·어미 3연속·조력자 신체·챗 관용구) —
  사람이 써도 기계 검증은 그대로 돈다.

## 절차 (건너뛰기 금지)

### 0. 카드 풀 덤프 — 저작의 세계 사실
```bash
# 테마의 위기·걸림돌·전진·접근·해법 카드를 전부 눈으로 확인 (경로: wt = 작업 워크트리)
npx tsx -e "
import { paletteV2For, episodeFor, goalPairForSeed, helperPairForSeed } from './supabase/functions/_shared/prompts/companionPalette.ts';
const T='<theme>';
for(let s=0;s<4;s++){
  const ep:any=episodeFor(T,s);
  console.log('seed'+s,'goals:',goalPairForSeed(T,s).map((g:any)=>g.label),'helpers:',helperPairForSeed(T,s));
  console.log(' obstacle:',ep?.obstaclePlay?.bubble); (ep?.mids??[]).forEach((m:any,i:number)=>console.log(' mid'+i,m.question,(m.options??[]).map((o:any)=>o.bookFrag??o.value)));
  for(const bi of [0,1]){const cs:any=paletteV2For(T).challengeSets[ep?.crisisSingle?.[bi]??0];
    console.log(' s'+s+(bi?'B':'A'),'crisis:',cs.crisis); cs.solutions.forEach((x:any)=>console.log('   ',x.id,x.item,'|',x.bookFrag??x.result));}
}"
```
정렬 계약(**10쪽** · 2026-08-30 ADR-0047): **p5 = 그 시드의 obstaclePlay 장면 ·
p6 = 그 분기의 mids 장면 · p7 = crisisSingle의 crisis · p8 = 리드인+%SOL1_ACT% ·
p9 = 절정(방법 비특정)**. 해법 카드에 `bookFrag`가 없거나
구판 장면을 전제하면 **책 주입용 bookFrag를 함께 저작**한다(챗 문구·카드 그림 불변).

### 1. 직접 저작 (8권 × **10쪽**) — 표준 v4 + 원장 전 항목 준수
토큰 계약: `%PLAY_ACT%`(p1) `%APPROACH_ACT%`(p2) `%OBSTACLE_ACT%`(p5) `%MID_ACT%`(p6)
`%HELPER_와%`+`%SOL1_ACT%`(p8, 리드인은 권마다 다른 협력 동작) `%CELEBRATE_ACT%`(p10)
`%HELPER_가%`(p4+) `{주인공:이가/이는/과와/을를}`. 조력자는 시드마다 회전(사람/동물) —
**신체·소지품 중립 서술**(강아지가 손뼉 못 친다). 구호·후렴은 **후보 5개 만들고 택1**
(실제 쓰는 한국어만 — '반짝짝' 사고 방지). 저작 대상 = `docs/content/book-prose-candidates/<theme>-s{0..3}{A,B}-10p.json`.
🔴 **이름은 `proseFileName(key, 10)`으로 만든다 — 인자를 빼지 말 것.** 기본값은 «라이브 계약»
(컷오버 전엔 15)이라 인자 없이 부르면 `-15p.json`이 나와 **옛 파일을 덮어쓴다.**
컷오버 전엔 `-10p`가 라이브에서 안 읽히는 것이 정상이다(두 벌 병존).

### 2. 3렌즈 감사 (병렬 서브에이전트)
`.claude/agents/book-lens-causality.md`(인과) · `book-lens-korean.md`(입말) ·
`book-lens-slots.md`(슬롯 조립)에 **실렌더 텍스트**(아래 명령)와 후보 JSON을 준다.
발견은 메인 세션이 검증·선별 후 반영(과탐지 걸러냄).
```bash
# 실렌더(아이 기본 선택 조립) 생성 — buildAuthoredBookOutputs로 8권 전문 출력
```

### 3. 게이트·검증
```bash
npx tsx scripts/check_book_prose.ts --file docs/content/book-prose-candidates/<theme>-<k>-10p.json  # 8권 전수, 차단 0까지
npx tsx scripts/check_book_prose.ts --corpus   # 책 사이 결함
npm run recompress-audit <theme>               # 🔴 재압축이면 필수 — 병합에서 «흘린 줄» 전수
node scripts/scan_safety_axes.ts               # 위험행동 4축(모방·낙하·섭취·낯선 사람) — 리포트 전용
node scripts/gen_book_prose.ts                 # 리포 산문 테이블 동기화 (잊으면 정합 테스트가 잡는다)
npm run verify
```

🔴 **재압축(15→10)이면 `recompress-audit`을 눈으로 다 읽는다.** 이 전환에서 **같은 사고가
열 번** 났다 — 두 쪽을 접으며 **결과 문장은 남기고 원인 문장만 지운 것**(「또 미끄러질
뻔했어요」는 남기고 「바닥이 미끄럽다」를 지움 / 「눈이다!」는 남기고 「낙엽을 뿌렸다」를 지움).
사람 렌즈 셋을 돌려야 겨우 잡혔고 매번 다 잡히지도 않았다. 이 명령은 옳고 그름을 판정하지
않는다 — **흘린 줄을 전부 보여 줘서 «봤는가»를 강제한다.** 흘린 줄이 뒤 쪽에서 지목당하면
그게 결함이다.

**위험행동 4축은 저작 시점에 지킨다** (2026-08-13 · 편집장 결정 3-A). 라이브 책·챗은 결정론이라
**프롬프트 금칙이 닿지 않는다** — 아이가 읽는 문장을 지키는 자리는 저작 공정뿐이다. 쓰기 전에
통과시키는 것이 스캔으로 되돌리는 것보다 싸다. 금칙 전문 = `core.ts`의 `FOUR_AXIS_RULES`(단일 원본):

| 축 | 쓰지 않는다 | 대신 쓴다 |
|---|---|---|
| 모방 | 불·성냥·칼·가위·콘센트, 혼자 물에 들어가기, 차도 | 도구 없이 손으로 하는 해결 |
| 낙하 | 지붕·난간·창틀·절벽에 오르거나 뛰어내리기 | 낮은 돌담·계단 한 칸, 날개 있는 인물만 날기 |
| 섭취 | 처음 본 열매·버섯·물약을 먹기·마시기 | 쥐거나 문지르거나 빛나게 하기 |
| 낯선 사람 | 둘만의 비밀·따라오라는 제안·「말하지 마」 | 정체가 바로 드러나는 조력자, 여럿이 보는 자리에서 돕기 |

⚠️ **그림도 같은 기준이다.** 산문이 통과해도 `companionSceneColumns.ts`의 무대·소품이 같은
행동을 그리면 아이는 그것을 본다 — 이미지 프롬프트 재저작에 같은 표를 적용한다.

### 4. 편집장 아티팩트 → 회신 반영
쪽 단위 👍👎 + 결함 칩 + 권 판정 3버튼 형식(빌더: 세션 스크래치 `build_pilot_review_html.mts`
패턴 — 실렌더 텍스트로, localStorage 키는 판마다 갱신). 회신의 실지적은 **개별 수정 + 원장 등재 +
표준 원칙에 접기**(목록 누적 금지) 순으로 처리.

### 5. 종결
브랜치 = `content/<theme>-*` 1테마 1브랜치, 커밋 전 브랜치 확인 별도 호출, push+PR 링크.
⚠️ Edge 공유 파일(companionPalette·companionBook)을 만졌으면 PR에 "배포는 부록 개편과 함께" 명시.
