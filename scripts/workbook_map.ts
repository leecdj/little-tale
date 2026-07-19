/**
 * workbook_map.ts — 챗 턴(테마×시드×경로×Q) → 팔레트 필드 경로 매핑.
 *
 * 왕복 편집(엑셀 ↔ 팔레트)의 **키 정의**. gen_workbook(쓰기)과 apply_workbook(읽기)이 같은 맵을 쓴다.
 *
 * ⚠️ 이 파일은 `renderAuthoredTurn`(companionTemplates.ts)의 분기를 **거울처럼 따라간다**.
 *    둘이 어긋나면 엉뚱한 필드를 덮어쓰므로, `workbook_map.test.ts`가 전 경로에 대해
 *    "맵이 가리킨 필드의 원문 == 렌더러가 실제 출력한 문장"을 검증한다 (드리프트 불가능).
 *
 * 용어:
 *   ref  = PALETTES_V2 루트 기준 구조 경로 (예: `adventure.episodes[0].senseChat`)
 *   slot = 한 턴의 편집 칸 (버블1·버블2·질문·카드A·카드B)
 */
import {
  PALETTES_V2,
  paletteV2For,
  episodeFor,
  poolFor,
  rotatedPairV2,
  goalPairForSeed,
  helperPairForSeed,
  epGoalIdx,
  epHelperIdx,
  solutionsForHelper,
  optionById,
  challengeSetV2For,
  crisisIntroFor,
  transitionFor,
  inviteFor,
  greetingFor,
  farewellSignalFor,
  goalIndexFromId,
  explorePairFor,
  framesRestQuestionRef,
  renderAuthoredTurn,
} from "./workbook_palette_bridge.ts";

export type SlotKind = "bubble1" | "bubble2" | "question" | "cardA" | "cardB";

/** 셀 편집 등급. */
export type CellGrade =
  | "edit"      // 🟡 챗 전용 — 고쳐도 동화책 불변
  | "editBook"  // 🟠 챗·책 공용 — 고치면 20페이지 책도 바뀐다
  | "ro";       // ⬜ 읽기전용 — 조립문/기계 폴백이라 단일 필드로 역적용 불가

export type Cell = {
  slot: SlotKind;
  /** 팔레트 구조 경로. ro면 undefined. */
  ref?: string;
  /** 팔레트 원문(토큰 미치환). ro면 렌더 결과. */
  raw: string;
  grade: CellGrade;
  /** ro 사유 또는 편집 주의사항. */
  note?: string;
};

export type Row = {
  key: string;          // `${theme}.s${seed}${A|B}.q${n}`
  theme: string;
  seed: number;
  branch: "A" | "B";
  q: number;
  role: string;
  cells: Cell[];
};

const ROLE_V1 = ["인사(초대)", "탐색(발견)", "목표 선택", "조력자", "위기 1", "전진", "위기 2(유머)", "절정 축하", "여운", "작별"];
const ROLE_V2 = ["초대", "사건의 씨앗", "목표 선택★분기", "동료★체호프의 총", "걸림돌(놀이)", "전진+복선", "큰 위기★동료 활약", "절정(목표 달성)", "보상+회수", "작별+훅"];

// ── ref 유틸 ────────────────────────────────────────────────────────────────

/** PALETTES_V2 객체 그래프를 훑어 객체 → 구조 경로 맵을 만든다 (옵션 ref 역조회용). */
function buildPathIndex(): Map<object, string> {
  const out = new Map<object, string>();
  const walk = (node: unknown, path: string) => {
    if (node === null || typeof node !== "object") return;
    if (out.has(node as object)) return;
    out.set(node as object, path);
    if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${path}[${i}]`));
    else for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
  };
  for (const [theme, p] of Object.entries(PALETTES_V2)) walk(p, theme);
  return out;
}
const PATH_INDEX = buildPathIndex();

/** 옵션 객체 + 필드 → ref. 팔레트 그래프에 없는 객체(기계 폴백)면 undefined. */
function refOf(obj: object | undefined, field: string): string | undefined {
  if (!obj) return undefined;
  const base = PATH_INDEX.get(obj);
  return base ? `${base}.${field}` : undefined;
}

/**
 * 챗 전용 필드 화이트리스트 — 여기 걸리는 것만 "고쳐도 책 불변"(🟡).
 *
 * 근거(2026-07-20 전수 실측): companionBook.ts·companionBookProse.ts가 읽는 팔레트 필드는
 *   ep: sense · situation · goalResults · glimpses · climaxes · echoes · crisisIntros ·
 *       obstaclePlay.bubble · crisisPick · summaries · titles · bookIntro · bookEnding · beatOverrides
 *   palette: backgrounds · challengeSets(.crisis/.crisisIntro/.crisisQuestion/.solutions)
 *   옵션: value · result · label · bookFrag · introFrag   (display는 **0건**)
 * 즉 ADR-0010 설계 그대로 — **원문 필드 = 책**, **`*Chat` 필드 = 챗 전용**.
 *
 * ⚠️ 화이트리스트 방식인 이유: 새 필드가 생겼을 때 기본값이 "🟠 책도 바뀜"(안전한 쪽)이어야 한다.
 *    블랙리스트였다면 미등재 필드가 조용히 🟡로 칠해져 사용자를 오도한다(초기 구현의 실제 버그).
 */
const CHAT_ONLY: RegExp[] = [
  /\.[a-zA-Z]+Chat(\[\d+\])?$/,              // senseChat · goalResultsChat[0] · greetingsChat[2] …
  /\.situationChatByExplore\[\d+\]$/,
  /\.display$/,                               // 카드 라벨 — 북 0건
  /\.(senseQuestion|goalQuestion|question)$/, // 질문 버블 (crisisQuestion은 제외 — 책이 읽는다)
  /\.midQuestions\[\d+\]$/,
  /\.frames\.[a-zA-Z]+$/,
  /\.invite\.(bubble|question)$/,
  /\.greetings\[\d+\]$/,
  /\.obstaclePlay\.echoes\[\d+\]\[\d+\]$/,   // Q6 경로별 에코 — 북은 obstaclePlay.bubble만 읽는다
];
// ⚠️ `farewellSignal`(챗 아님)은 여기 넣지 말 것 — companionBook.ts:212·235가 p20 엔딩 폴백으로
//    farewellSignalFor()를 통해 읽는다(ep.bookEnding 미저작 시드에서 실제 발동: growth s1~s3).
//    초기 구현이 이걸 🟡로 오분류했고 가드 테스트가 그 오답을 정답으로 굳혀 통과시켰다(검수에서 적발).

/** 이 ref가 동화책 조립에도 소비되는가 (미등재 필드는 안전하게 true). */
export function isBookShared(ref: string): boolean {
  return !CHAT_ONLY.some((re) => re.test(ref));
}

const grade = (ref: string | undefined, note?: string): Pick<Cell, "ref" | "grade" | "note"> =>
  ref === undefined
    ? { grade: "ro", note: note ?? "기계 폴백 — 팔레트 저작 없음" }
    : { ref, grade: isBookShared(ref) ? "editBook" : "edit", note };

/** 값 + ref를 한 번에 — `a ?? b` 폴백 체인에서 **실제로 이긴 쪽**을 가리킨다. */
function pick(
  candidates: Array<{ v: string | undefined; ref: string | undefined }>,
  fallback: string,
): { raw: string; ref: string | undefined } {
  for (const c of candidates) if (c.v !== undefined && c.v !== "") return { raw: c.v, ref: c.ref };
  return { raw: fallback, ref: undefined };
}

// ── 턴 맵 ───────────────────────────────────────────────────────────────────

type State = { goalId?: string; helperId?: string; lastOptionId?: string };

/** 한 턴의 5칸. renderAuthoredTurn switch와 1:1 대응 (거울 구현 — 가드 테스트가 동기 검증). */
function cellsForTurn(theme: string, seed: number, q: number, bi: 0 | 1, state: State): Cell[] {
  const p = paletteV2For(theme);
  const ep = episodeFor(theme, seed);
  const tp = theme; // ref 접두
  const cells: Cell[] = [];

  const push = (slot: SlotKind, raw: string, ref: string | undefined, note?: string) =>
    cells.push({ slot, raw, ...grade(ref, note) });

  const cardCells = (a: object | undefined, b: object | undefined, ra?: string, rb?: string) => {
    push("cardA", (a as { display: string })?.display ?? "", ra ?? refOf(a, "display"));
    push("cardB", (b as { display: string })?.display ?? "", rb ?? refOf(b, "display"));
  };

  // ── 버블1 (say[0]) ──
  if (q === 1) {
    const r = pick(
      [{ v: p.greetingsChat?.[seed], ref: `${tp}.greetingsChat[${seed}]` },
       { v: p.greetings?.[seed], ref: `${tp}.greetings[${seed}]` }],
      greetingFor(theme, seed),
    );
    push("bubble1", r.raw, r.ref);
  } else if (q === 4 && ep) {
    const r = pick(
      [{ v: ep.goalResultsChat?.[bi], ref: refOf(ep, `goalResultsChat[${bi}]`) },
       { v: ep.goalResults?.[bi], ref: refOf(ep, `goalResults[${bi}]`) }],
      "",
    );
    push("bubble1", r.raw, r.ref);
  } else if (q === 6 && ep?.obstaclePlay?.echoes) {
    const cardIdx = state.lastOptionId === ep.obstaclePlay.options[1].id ? 1 : 0;
    push("bubble1", ep.obstaclePlay.echoes[bi][cardIdx], refOf(ep.obstaclePlay, `echoes[${bi}][${cardIdx}]`));
  } else {
    // 직전 선택 카드의 result — 저작 없으면 기계 인과 변환(-기→-니까)이라 편집 불가.
    const opt = state.lastOptionId ? optionById(state.lastOptionId) : undefined;
    const authored = (opt as { result?: string } | undefined)?.result;
    push("bubble1", authored ?? "", authored ? refOf(opt as object, "result") : undefined,
      authored ? "직전 카드의 결과문 — 여러 경로가 공유" : "직전 선택에서 기계 변환된 문장(-기→-니까)");
  }

  // ── 버블2 (say[1]) · 질문 · 카드 ──
  switch (q) {
    case 1: {
      const inv = inviteFor(theme);
      const r = pick(
        [{ v: p.inviteChat, ref: `${tp}.inviteChat` },
         { v: p.invite?.bubble, ref: `${tp}.invite.bubble` }],
        inv.bubble,
      );
      push("bubble2", r.raw, r.ref);
      push("question", inv.question, p.invite?.question !== undefined ? `${tp}.invite.question` : undefined);
      const [A, B] = rotatedPairV2(poolFor(theme, "play"), seed);
      cardCells(A, B);
      break;
    }
    case 2: {
      if (!ep) {
        // 부분저작 테마 폴백 — 렌더러는 explorePairFor로 카드쌍을 만든다(80행×5칸 계약 유지).
        const { a, b } = explorePairFor(theme, seed);
        push("bubble2", "", undefined, "에피소드 미저작 시드");
        push("question", "", undefined, "명사쌍으로 조립되는 질문 — 팔레트 미저작");
        cardCells(a, b);
        break;
      }
      const r = pick(
        [{ v: ep.senseChat, ref: refOf(ep, "senseChat") },
         { v: ep.sense, ref: refOf(ep, "sense") }], "",
      );
      push("bubble2", r.raw, r.ref);
      push("question", ep.senseQuestion, refOf(ep, "senseQuestion"));
      cardCells(ep.approaches[0], ep.approaches[1]);
      break;
    }
    case 3: {
      const [A, B] = goalPairForSeed(theme, seed);
      if (!ep) { push("bubble2", "", undefined, "에피소드 미저작 시드"); push("question", "", undefined); cardCells(A, B); break; }
      const ei = /\.explore\.\d\.b$/.test(state.lastOptionId ?? "") ? 1 : 0;
      const r = pick(
        [{ v: ep.situationChatByExplore?.[ei], ref: refOf(ep, `situationChatByExplore[${ei}]`) },
         { v: ep.situationChat, ref: refOf(ep, "situationChat") },
         { v: ep.situation, ref: refOf(ep, "situation") }], "",
      );
      push("bubble2", r.raw, r.ref);
      push("question", ep.goalQuestion, refOf(ep, "goalQuestion"));
      cardCells(A, B);
      break;
    }
    case 4: {
      const [A, B] = helperPairForSeed(theme, seed);
      push("bubble2", `바로 그때, ${A.label}과(와) ${B.label}이(가) 다가왔어! ${p.frames?.helperTail ?? "둘 다 우리를 돕고 싶대!"}`,
        undefined, "조립문 — 고칠 부분은 「프레임」 시트의 helperTail / 카드 label");
      push("question", p.frames?.helperLead ?? "누구랑 같이 갈까?",
        p.frames?.helperLead !== undefined ? `${tp}.frames.helperLead` : undefined);
      cardCells(A, B);
      break;
    }
    case 5: {
      if (ep?.obstaclePlay) {
        const op = ep.obstaclePlay;
        const r = pick(
          [{ v: op.bubbleChat, ref: refOf(op, "bubbleChat") },
           { v: op.bubble, ref: refOf(op, "bubble") }], "",
        );
        push("bubble2", r.raw, r.ref);
        push("question", op.question, refOf(op, "question"));
        cardCells(op.options[0], op.options[1]);
        break;
      }
      crisisTurn(0);
      break;
    }
    case 7: {
      if (ep?.obstaclePlay) {
        const set = p.challengeSets[ep.crisisSingle?.[bi] ?? 0] ?? challengeSetV2For(theme, 0, 1);
        const hi = epHelperIdx(theme, seed, state.helperId);
        const [solA, solB] = solutionsForHelper(set, hi);
        const r = pick(
          [{ v: set.crisisIntroChat, ref: refOf(set, "crisisIntroChat") },
           { v: set.crisisIntro, ref: refOf(set, "crisisIntro") }],
          crisisIntroFor(set) ?? transitionFor(theme, "S4"),
        );
        push("bubble2", r.raw, r.ref);
        push("question", set.crisisQuestion, refOf(set, "crisisQuestion"));
        cardCells(solA, solB);
        break;
      }
      crisisTurn(1);
      break;
    }
    case 6: {
      if (ep) {
        const r = pick(
          [{ v: ep.glimpseChat?.[bi], ref: refOf(ep, `glimpseChat[${bi}]`) },
           { v: ep.glimpses?.[bi], ref: refOf(ep, `glimpses[${bi}]`) }], "",
        );
        push("bubble2", r.raw, r.ref);
      } else push("bubble2", "", undefined, "에피소드 미저작 시드");
      if (ep?.mids) {
        push("question", ep.mids[bi].question, refOf(ep.mids[bi], "question"));
        cardCells(ep.mids[bi].options[0], ep.mids[bi].options[1]);
      } else {
        const [A, B] = rotatedPairV2(poolFor(theme, "advance"), seed);
        push("question", ep?.midQuestions?.[bi] ?? "우리 어떻게 가 볼까?",
          ep?.midQuestions ? refOf(ep, `midQuestions[${bi}]`) : undefined,
          ep?.midQuestions ? "질문 뒤에 카드 문구가 자동으로 붙는다" : "코드 기본 문구(팔레트 미저작)");
        cardCells(A, B);
      }
      break;
    }
    case 8: {
      if (ep?.climaxes) {
        const r = pick(
          [{ v: ep.climaxChat?.[bi], ref: refOf(ep, `climaxChat[${bi}]`) },
           { v: ep.climaxes[bi], ref: refOf(ep, `climaxes[${bi}]`) }], "",
        );
        push("bubble2", r.raw, r.ref);
      } else push("bubble2", "", undefined, "climaxByGoal 폴백 — 「프레임」 시트에서 편집");
      push("question", p.frames?.celebrateLead ?? "우리가 해냈어! 이 기쁜 마음, 어떻게 하지?",
        p.frames?.celebrateLead !== undefined ? `${tp}.frames.celebrateLead` : undefined);
      const [A, B] = rotatedPairV2(poolFor(theme, "celebrate"), seed);
      cardCells(A, B);
      break;
    }
    case 9: {
      if (ep) {
        const r = pick(
          [{ v: ep.echoChat?.[bi], ref: refOf(ep, `echoChat[${bi}]`) },
           { v: ep.echoes?.[bi], ref: refOf(ep, `echoes[${bi}]`) }], "",
        );
        push("bubble2", r.raw, r.ref);
      } else push("bubble2", "", undefined, "에피소드 미저작 시드");
      if (ep?.closing) {
        push("question", ep.closing.rest[bi].question, refOf(ep.closing.rest[bi], "question"));
        cardCells(ep.closing.rest[bi].options[0], ep.closing.rest[bi].options[1]);
      } else {
        push("question", framesRestQuestionRef(theme).text, undefined, "「프레임」 시트의 restLead + restTail 조립");
        const [A, B] = rotatedPairV2(poolFor(theme, "rest"), seed);
        cardCells(A, B);
      }
      break;
    }
    default: {
      // ⚠️ 3순위 p.farewellSignal은 **일부러 ref를 주지 않는다**(→ 읽기전용).
      //    책 p20 엔딩 폴백과 같은 필드라, 편집 칸으로 열면 "챗만 고친다"는 기대와 달리 책이 바뀐다.
      //    챗만 고치고 싶으면 farewellSignalChat을 저작하는 게 정공법(ADR-0010).
      const r = pick(
        [{ v: ep?.farewellSignalChat, ref: ep ? refOf(ep, "farewellSignalChat") : undefined },
         { v: p.farewellSignalChat, ref: `${tp}.farewellSignalChat` },
         { v: p.farewellSignal, ref: undefined }],
        farewellSignalFor(theme),
      );
      push("bubble2", r.raw, r.ref);
      if (ep?.closing) {
        push("question", ep.closing.farewell[bi].question, refOf(ep.closing.farewell[bi], "question"));
        cardCells(ep.closing.farewell[bi].options[0], ep.closing.farewell[bi].options[1]);
      } else {
        push("question", p.frames?.farewellQuestion ?? "너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?",
          p.frames?.farewellQuestion !== undefined ? `${tp}.frames.farewellQuestion` : undefined);
        const pool = poolFor(theme, "farewell");
        cardCells(pool[0], pool[1]);
      }
    }
  }

  /** 옛 2위기 템플릿(obstaclePlay 없는 시드)의 Q5/Q7. */
  function crisisTurn(which: 0 | 1) {
    const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;   // 렌더러와 동일 규칙
    const set = ep
      ? p.challengeSets[ep.crisisPick[bi][which]] ?? challengeSetV2For(theme, gi, which)
      : challengeSetV2For(theme, gi, which);
    const introAuthored = ep?.crisisIntros?.[bi]?.[which];
    const r = pick(
      [{ v: introAuthored, ref: ep ? refOf(ep, `crisisIntros[${bi}][${which}]`) : undefined },
       { v: set.crisisIntro, ref: refOf(set, "crisisIntro") }],
      transitionFor(theme, which === 0 ? "S3" : "S4"),
    );
    push("bubble2", r.raw, r.ref);
    push("question", set.crisisQuestion, refOf(set, "crisisQuestion"));
    cardCells(set.solutions[0], set.solutions[1]);
  }

  return cells;
}

/** 테마 전 경로(4시드 × A/B) × Q1~10 = 80행. 선택 진행은 companionSheet.ts와 동일 규칙. */
export function buildRows(theme: string): Row[] {
  const rows: Row[] = [];
  for (let seed = 0; seed < 4; seed++) {
    const roles = episodeFor(theme, seed)?.obstaclePlay ? ROLE_V2 : ROLE_V1;
    for (const goalPick of [0, 1] as const) {
      const branch = goalPick === 0 ? "A" : "B";
      const state: State = {};
      for (let q = 1; q <= 10; q++) {
        const bi = epGoalIdx(theme, seed, state.goalId);
        const cells = cellsForTurn(theme, seed, q, bi, state);
        // ro(조립문·기계 폴백) 셀은 원문 필드가 없으므로 **렌더 결과**를 그대로 보여준다.
        // 편집 셀(edit/editBook)의 raw는 팔레트 원문 그대로 — 가드 테스트가 sub(raw)==렌더를 검증.
        backfillRendered(cells, { q, theme, seed, state });
        rows.push({ key: `${theme}.s${seed}${branch}.q${q}`, theme, seed, branch, q, role: roles[q - 1], cells });
        // 다음 턴 상태 — Q3만 분기 선택, 나머지는 카드A(companionSheet.ts와 동일 관례).
        const chosen = chosenOptionId(cells, q === 3 ? goalPick : 0);
        if (chosen) {
          state.lastOptionId = chosen;
          if (q === 3) state.goalId = chosen;
          if (q === 4) state.helperId = chosen;
        }
      }
    }
  }
  return rows;
}

/** 워크북 렌더 기준 이름 — 시트(companionSheet.ts)와 동일해야 대조가 된다. */
export const SAMPLE_NAMES = { childName: "민준", heroName: "별이" } as const;

/** 그 턴을 실제로 렌더해 슬롯별 최종 문장을 돌려준다. */
export function renderedSlots(input: { q: number; theme: string; seed: number; state: State }): Partial<Record<SlotKind, string>> {
  const t = renderAuthoredTurn({ ...input, ...SAMPLE_NAMES, state: input.state });
  return {
    bubble1: t.say[0],
    bubble2: t.say[1],
    question: t.questionBubble,
    cardA: t.choices[0].display,
    cardB: t.choices[1].display,
  };
}

/** ro 셀의 raw를 렌더 결과로 채운다(사람이 읽을 수 있게). 편집 셀은 원문 유지. */
function backfillRendered(cells: Cell[], input: { q: number; theme: string; seed: number; state: State }): void {
  const r = renderedSlots(input);
  for (const c of cells) {
    if (c.grade !== "ro") continue;
    c.raw = r[c.slot] ?? "";
    if (!c.raw && c.slot === "bubble2") c.note = "이 턴엔 버블2가 없다";
  }
}

/** 이미 계산된 셀에서 고른 카드의 optionId — ref(`<객체경로>.display`)를 역조회. */
function chosenOptionId(cells: Cell[], idx: 0 | 1): string | undefined {
  const cell = cells.find((c) => c.slot === (idx === 0 ? "cardA" : "cardB"));
  if (!cell?.ref) return undefined;
  const objPath = cell.ref.replace(/\.display$/, "");
  const obj = OBJ_BY_PATH.get(objPath) as { id?: string } | undefined;
  return obj?.id;
}

/** 구조 경로 → 객체 (PATH_INDEX의 역방향). */
const OBJ_BY_PATH: Map<string, object> = new Map(
  [...PATH_INDEX].map(([obj, path]) => [path, obj] as const),
);
