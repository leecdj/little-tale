/**
 * companionSheet.ts — 테마 대본 시트(markdown) 빌더. [완전저작 spec 2026-07-07 §⑧]
 * 코드(팔레트)가 단일 진실 — 시트는 생성물. 편집 흐름:
 *   사용자가 docs/content/companion-script-{theme}.md 를 고침 → AI가 팔레트에 반영 →
 *   `node scripts/gen_companion_sheet.ts {theme}` 재생성 → 가드 테스트(파일==빌더 출력)가 미동기 편집을 fail로 잡음.
 */
import {
  paletteV2For,
  episodeFor,
  qFragOf,
  resultOf,
  poolFor,
  explorePairFor,
  greetingFor,
  transitionFor,
  climaxLineFor,
  farewellLineFor,
  type AuthoredOption,
  type PoolKind,
} from "./companionPalette.ts";
import { renderAuthoredTurn } from "./companionTemplates.ts";

const esc = (s: string) => s.replace(/\|/g, "\\|");

function optionRows(pool: AuthoredOption[]): string {
  return pool
    .map((o) => `| \`${o.id}\` | ${esc(o.label)} | ${esc(qFragOf(o))} | ${esc(o.display)} | ${esc(o.value)} | ${esc(o.result ?? `(폴백) ${resultOf(o)}`)} |`)
    .join("\n");
}

function poolSection(theme: string, title: string, kind: PoolKind): string {
  return `### ${title}\n\n| id | label | qFrag(질문 조각) | display(카드) | value(책 재료) | result(결과문) |\n|---|---|---|---|---|---|\n${optionRows(poolFor(theme, kind))}\n`;
}

/** 팔레트에서 테마 대본 시트 마크다운 생성 — 결정론(같은 팔레트 = 같은 시트). */
/**
 * 에피소드 선택지의 **결과문 전수** — 턴 시트가 A경로만 렌더해서 생기는 사각을 메운다.
 *
 * [왜 필요한가 2026-08-03 실측]
 * 턴 시트는 시드×A경로만 걷는다. 카드 문구(display)는 두 장 다 찍히지만 **result는 고른 쪽만**
 * 다음 턴 버블로 나타난다 → B선택지 결과문이 시트 어디에도 없었다. 테마당 12문장(전체의 5%)이
 * 편집장 눈에 한 번도 안 보였고, family `잘 안보여` 오타가 그 사각에서 나왔다.
 * 여기서 A/B를 나란히 찍어 "아이가 볼 수 있는 문장 = 시트에 있는 문장"을 성립시킨다.
 */
function episodeResultRows(ep: ReturnType<typeof episodeFor>): string[] {
  const L: string[] = [];
  const row = (slot: string, o: { display: string; result?: string }) =>
    `| ${esc(slot)} | ${esc(o.display)} | ${esc(o.result ?? "(폴백)")} |`;
  const rows: string[] = [];

  if (ep.obstaclePlay) {
    const op = ep.obstaclePlay;
    L.push(`- 걸림돌(Q5 버블): ${op.bubbleChat ?? op.bubble}`);
    L.push(`- 걸림돌 질문(Q5): ${op.question}`);
    op.options?.forEach((o, k) => rows.push(row(`Q5 걸림돌 ${k === 0 ? "A" : "B"}`, o)));
    op.echoes?.forEach((pair, bi) =>
      pair.forEach((e, k) => rows.push(`| ${esc(`Q6 첫버블 (분기${bi}·${k === 0 ? "A" : "B"} 선택)`)} | — | ${esc(e)} |`)));
  }
  ep.mids?.forEach((m, bi) => {
    L.push(`- 전진 질문(Q6, 분기${bi}): ${m.question}`);
    m.options?.forEach((o, k) => rows.push(row(`Q6 전진 분기${bi}·${k === 0 ? "A" : "B"}`, o)));
  });
  ep.closing?.rest?.forEach((r, bi) => {
    L.push(`- 여운 질문(Q9, 분기${bi}): ${r.question}`);
    r.options?.forEach((o, k) => rows.push(row(`Q9 여운 분기${bi}·${k === 0 ? "A" : "B"}`, o)));
  });
  if (ep.situationChatByExplore?.length) {
    ep.situationChatByExplore.forEach((s, k) =>
      rows.push(`| ${esc(`Q3 상황 (접근${k === 0 ? "A" : "B"} 뒤)`)} | — | ${esc(s)} |`));
  }

  if (!rows.length) return L;
  L.push("");
  L.push("| 슬롯 | display(카드) | result / 버블 (A·B 전수) |");
  L.push("|---|---|---|");
  L.push(...rows);
  L.push("");
  return L;
}

export function buildCompanionSheet(theme: string): string {
  const p = paletteV2For(theme);
  const L: string[] = [];

  L.push(`# companion 대본 시트 — ${theme}`);
  L.push("");
  L.push("> ⚠️ 이 파일은 팔레트 코드에서 **생성**됩니다. 직접 편집 후에는 반드시 AI에게 \"반영해줘\"라고 요청하세요 —");
  L.push("> AI가 팔레트에 반영하고 `node scripts/gen_companion_sheet.ts " + theme + "`로 재생성합니다 (가드 테스트가 미동기 편집을 잡습니다).");
  L.push("");
  L.push("## 편집 규칙 (이것만 지키면 됩니다 — 어겨도 AI가 잡아서 대안 제시)");
  L.push("");
  L.push("- `display`(카드): 이모지 1개 + **18자 이내**, 질문에 그대로 대답되는 완결구");
  L.push("- `qFrag`(질문 조각): **\"-ㄹ까\"로 끝남** (질문 버블에 끼워짐)");
  L.push("- `value`: **\"-기\"로 끝나는 행동구** — 동화책 본문 재료");
  L.push("- `result`(결과문): 아이가 이 카드를 고른 **다음 턴 첫 버블**. ≤2문장, 인과 신호어(\"~하니까\"·\"그러자\") + 반전/감정. 🔴 `{이름}` 토큰 금지 — **호명은 Q1 인사뿐**(ADR-0043). 아이를 가리킬 땐 2인칭(\"네\"·\"너\")");
  L.push("- `result` 동사는 **위기의 익숙한 반대말**(날아감→멈춤·잡음, 꺼짐→켜짐)로, 낯선 물리 이미지 0개 — 몸동사(잡다·멈추다·건너다)로 착지 (보이스 바이블 §H)");
  L.push("- `crisisQuestion`: 물음표 종결 (감탄사 앞세우기 OK)");
  L.push("- 금지: 무서운 표현, \"선택/골라\" 같은 시스템 단어, \"안도감\" 같은 추상어");
  L.push("- **조사(을/를·이/가)·코드 반영·문법 검증은 신경 쓰지 마세요** — 전부 AI 몫");
  L.push("- 검수 체크리스트: `docs/content/voice-bible.md` 맨 아래 13개 항목");
  L.push("");

  // ── 턴 시트: 시드 0-3 × A경로 전부 렌더 — [편집장 판정 #3] 특정 조합만 보고 판정하는 함정 방지 ──
  // [골든템플릿 v2 2026-07-13] 시드마다 템플릿이 다르다 — 라벨이 틀리면 검수자가 비트의 '역할'을 오인한다.
  //   (실제 사고: v2 Q5는 '걸림돌·놀이'인데 시트가 "위기 1"로 표기 → 놀이 비트가 위기인 줄 알고 검수를 통과했다.)
  const ROLE_V1 = ["인사(초대)", "탐색(발견)", "목표 선택", "조력자", "위기 1", "전진", "위기 2(유머)", "절정 축하", "여운", "작별"];
  const ROLE_V2 = ["초대", "사건의 씨앗", "목표 선택★분기", "동료★체호프의 총", "걸림돌(놀이)", "전진+복선", "큰 위기★동료 활약", "절정(목표 달성)", "보상+회수", "작별+훅"];
  for (let sd = 0; sd < 4; sd++) {
    const ROLE = episodeFor(theme, sd)?.obstaclePlay ? ROLE_V2 : ROLE_V1;
    for (const goalPick of [0, 1] as const) {
      const label = goalPick === 0 ? "A" : "B";
      L.push(`## 턴 시트 — 시드 ${sd} · ${label}경로 (Q3에서 ${label}, 나머지 A카드)`);
      L.push("");
      if (sd === 0 && goalPick === 0) L.push("아이=민준 · 주인공=별이. 8경로 = 이 테마의 전체 검수 면적 (카드 국소 변형은 팔레트 표).");
      const answers: { question: string; answer: string; optionId?: string }[] = [];
      for (let q = 1; q <= 10; q++) {
        const last = answers[answers.length - 1];
        const goal = answers.find((a) => a.optionId?.includes(".goal."));
        const t = renderAuthoredTurn({
          q, theme, seed: sd, childName: "민준", heroName: "별이",
          state: { goalId: goal?.optionId, lastChoice: last?.answer, lastOptionId: last?.optionId },
        });
        L.push(`### [시드${sd}${label}] Q${q} — ${ROLE[q - 1]}`);
        L.push("");
        t.say.forEach((b, i) => L.push(`- 버블${i + 1}: ${b}`));
        L.push(`- **질문**: ${t.questionBubble}`);
        L.push(`- 카드: \`${t.choices[0].display}\` / \`${t.choices[1].display}\``);
        L.push("");
        const c = t.choices[q === 3 ? goalPick : 0];
        answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
      }
    }
  }

  // ── 팔레트 시트 (편집의 본체) ──
  L.push("## 팔레트 시트 — 편집의 본체 (모든 문장의 원본)");
  L.push("");
  L.push("### 인사 (greetings — 시드별 Q1 버블1)");
  L.push("");
  for (let i = 0; i < p.backgrounds.length; i++) {
    L.push(`- 시드${i} (${p.backgrounds[i]}): ${greetingFor(theme, i)}`);
  }
  L.push("");
  L.push(poolSection(theme, "Q1 놀이 행동 (playActions)", "play"));
  if (p.episodes?.length) {
    L.push("### 시드 에피소드 (이야기의 뼈대 — A/B는 Q3 목표 선택 분기)");
    L.push("");
    for (let i = 0; i < p.episodes.length; i++) {
      const ep = p.episodes[i];
      const [gA, gB] = [p.goals[i % p.goals.length], p.goals[(i + 1) % p.goals.length]];
      L.push(`#### 시드${i} (A=${gA.label} / B=${gB.label})`);
      L.push("");
      L.push(`- 낌새(Q2 버블): ${ep.sense}`);
      L.push(`- 접근 질문(Q2): ${ep.senseQuestion}`);
      for (const a of ep.approaches) L.push(`- 접근 카드: \`${a.display}\` → 결과: ${a.result}`);
      L.push(`- 상황(Q3 버블): ${ep.situation}`);
      L.push(`- 목표 질문(Q3): ${ep.goalQuestion}`);
      L.push(`- 선택 결과(Q4 버블1): A "${ep.goalResults[0]}" / B "${ep.goalResults[1]}"`);
      L.push(`- 다가옴(Q6 버블2): A "${ep.glimpses[0]}" / B "${ep.glimpses[1]}"`);
      L.push(`- 여운(Q9 버블2): A "${ep.echoes[0]}" / B "${ep.echoes[1]}"`);
      L.push(`- 되짚기(Q10 버블): A "${ep.farewells[0]}" / B "${ep.farewells[1]}"`);
      L.push("");
      L.push(...episodeResultRows(ep));
    }
  } else {
    L.push("### Q2 발견 명사쌍 (explorePairs — 시드별)");
    L.push("");
    L.push("| id | noun(질문에 들어감) | display(카드) | value | result |");
    L.push("|---|---|---|---|---|");
    for (let i = 0; i < p.backgrounds.length; i++) {
      const { a, b } = explorePairFor(theme, i);
      for (const n of [a, b]) L.push(`| \`${n.id}\` | ${esc(n.noun)} | ${esc(n.display)} | ${esc(n.value)} | ${esc(n.result ?? `(폴백) ${resultOf(n)}`)} |`);
    }
    L.push("");
  }
  L.push("### Q3 목표 (goals)");
  L.push("");
  L.push("| id | label | qFrag | display | value | result |");
  L.push("|---|---|---|---|---|---|");
  L.push(optionRows(p.goals));
  L.push("");
  L.push("### Q4 조력자 (helpers)");
  L.push("");
  L.push("| id | label | qFrag | display | value | result |");
  L.push("|---|---|---|---|---|---|");
  L.push(optionRows(p.helpers));
  L.push("");
  L.push("### 위기 세트 (challengeSets — 위기1=goal과 같은 인덱스, 위기2=+1)");
  L.push("");
  for (let i = 0; i < p.challengeSets.length; i++) {
    const cs = p.challengeSets[i];
    L.push(`#### cs${i} — ${cs.crisis}`);
    L.push("");
    L.push(`- crisisIntro(위기 중계 버블): ${cs.crisisIntro ?? "(미저작 — 생략됨)"}`);
    L.push(`- crisisQuestion(질문 버블): ${cs.crisisQuestion}`);
    L.push("");
    L.push("| id | display(카드) | value | item(콜백 소품) | result |");
    L.push("|---|---|---|---|---|");
    for (const s of cs.solutions) {
      L.push(`| \`${s.id}\` | ${esc(s.display)} | ${esc(s.value)} | ${esc(s.item)} | ${esc(s.result ?? `(폴백) ${resultOf(s)}`)} |`);
    }
    L.push("");
  }
  L.push(poolSection(theme, "Q6 전진 행동 (advanceActions)", "advance"));
  L.push(poolSection(theme, "Q8 축하 행동 (celebrateActions)", "celebrate"));
  L.push(poolSection(theme, "Q9 여운 행동 (restActions)", "rest"));
  L.push(poolSection(theme, "Q10 작별 카드 (farewellActions — result 불필요, 마지막 턴)", "farewell"));
  L.push("### 장면 이음새 (transitions)");
  L.push("");
  L.push(`- S3(위기1 진입): ${transitionFor(theme, "S3")}`);
  L.push(`- S4(위기2 진입): ${transitionFor(theme, "S4")}`);
  L.push(`- S5(여운 진입): ${transitionFor(theme, "S5")}`);
  L.push("");
  L.push("### Q8 목표 달성 묘사 (climaxByGoal — goal 인덱스별)");
  L.push("");
  for (let i = 0; i < p.goals.length; i++) L.push(`- goal${i}(${p.goals[i].label}): ${climaxLineFor(theme, i)}`);
  L.push("");
  L.push("### Q10 모험 되짚기 (farewellByGoal — goal 인덱스별)");
  L.push("");
  for (let i = 0; i < p.goals.length; i++) L.push(`- goal${i}(${p.goals[i].label}): ${farewellLineFor(theme, i)}`);
  L.push("");

  return L.join("\n");
}
