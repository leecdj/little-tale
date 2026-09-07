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
  BUBBLE_SPLIT,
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
  resultOf,
  framesRestQuestionRef,
  renderAuthoredTurn,
} from "./workbook_palette_bridge.ts";

export type SlotKind = "bubble1" | "bubble2" | "question" | "cardA" | "cardAResult" | "cardB" | "cardBResult";

/**
 * 워크북 열 정의 — **gen(쓰기)과 apply(읽기)의 단일 소스**.
 * 예전엔 두 파일에 열 번호를 따로 적어둬서, 열이 늘면 apply가 엉뚱한 칸을 읽을 수 있었다.
 */
export const WORKBOOK_COLUMNS: Array<{ header: string; key: string; width: number }> = [
  { header: "행키", key: "key", width: 20 },
  { header: "시드", key: "seed", width: 6 },
  { header: "목표", key: "branch", width: 6 },
  { header: "동료", key: "helper", width: 6 },
  { header: "Q", key: "q", width: 4 },
  { header: "역할", key: "role", width: 18 },
  { header: "버블1", key: "bubble1", width: 42 },
  { header: "📖 버블1 (책 원문)", key: "bubble1_book", width: 42 },
  { header: "버블2", key: "bubble2", width: 42 },
  { header: "📖 버블2 (책 원문)", key: "bubble2_book", width: 42 },
  { header: "질문", key: "question", width: 34 },
  { header: "카드A", key: "cardA", width: 24 },
  { header: "→ 카드A 고르면 다음 말", key: "cardAResult", width: 38 },
  { header: "카드B", key: "cardB", width: 24 },
  { header: "→ 카드B 고르면 다음 말", key: "cardBResult", width: 38 },
  { header: "메모", key: "note", width: 40 },
];

/** 편집 가능한 슬롯(= 셀 잠금 해제 대상). */
export const EDITABLE_SLOTS: SlotKind[] = ["bubble1", "bubble2", "question", "cardA", "cardAResult", "cardB", "cardBResult"];

/** 슬롯 → 엑셀 열 번호(1-based). */
export const COL_OF: Record<string, number> = Object.fromEntries(
  WORKBOOK_COLUMNS.map((c, i) => [c.key, i + 1]),
);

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
  key: string;          // `${theme}.s${seed}${A|B}${a|b}.q${n}` — 시드·목표분기·동료분기
  theme: string;
  seed: number;
  branch: "A" | "B";    // Q3 목표 선택
  /** Q4 동료 선택. Q7 위기 카드가 **고른 동료의 방법 2개**로 좁혀지므로(solutionsForHelper)
   *  이 축이 없으면 동료b를 골랐을 때 나오는 카드·결과가 워크북에 아예 안 나온다(96건 누락). */
  helper: "a" | "b";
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

/** 카드 결과 칸을 카드 자신의 result가 아닌 다른 필드로 덮어쓸 때 쓴다(Q3·Q5). */
type ResOverride = { raw: string; ref?: string; note?: string };

/** 한 턴의 5칸. renderAuthoredTurn switch와 1:1 대응 (거울 구현 — 가드 테스트가 동기 검증). */
function cellsForTurn(theme: string, seed: number, q: number, bi: 0 | 1, state: State): Cell[] {
  const p = paletteV2For(theme);
  const ep = episodeFor(theme, seed);
  const tp = theme; // ref 접두
  const cells: Cell[] = [];

  const push = (slot: SlotKind, raw: string, ref: string | undefined, note?: string) =>
    cells.push({ slot, raw, ...grade(ref, note) });

  /**
   * 카드 2장 + **각 카드를 골랐을 때 다음 턴에 나오는 문장**(option.result).
   * result를 카드 옆에 두는 이유: 워크북은 매 턴 카드A만 따라가는 시뮬레이션이라,
   * 카드B의 result는 어느 행의 버블1로도 나타나지 않아 전체의 67%(483건)가 편집 화면에서
   * 통째로 빠져 있었다(2026-07-20 사용자 지적 → 실측). 카드 옆이면 분기와 무관하게 100% 노출된다.
   */
  /**
   * ⚠️ Q3·Q5는 다음 버블이 카드 자신의 `result`가 **아니다**.
   *   Q4 첫 버블 = goalResults, Q6 첫 버블 = obstaclePlay.echoes (companionTemplates.ts:151·201).
   *   카드의 result는 그 두 턴에선 챗에 안 나오고 책에서도 폴백일 뿐이라, 결과 칸이 option.result를
   *   보이면 "다음 말"이 거짓이 된다(2026-07-20 사용자 발견, 6테마 328칸). → 해당 턴은 resOv로 실제 필드를 준다.
   */
  const cardCells = (a: object | undefined, b: object | undefined, resA?: ResOverride, resB?: ResOverride) => {
    const one = (o: object | undefined, card: SlotKind, res: SlotKind, ov?: ResOverride) => {
      push(card, (o as { display?: string })?.display ?? "", refOf(o, "display"));
      if (ov) { push(res, ov.raw, ov.ref, ov.note); return; }
      const authored = (o as { result?: string } | undefined)?.result;
      // 미저작이면 팔레트에 고칠 대상이 없다 → 읽기전용으로, 다만 실제 나올 문장(기계 변환)을 보여준다.
      const shown = authored ?? (o ? resultOf(o as { value: string; result?: string }) : "");
      push(res, shown, authored ? refOf(o!, "result") : undefined,
        authored ? undefined : "저작 없음 — 선택 문구에서 기계 변환(-기→-니까)된 문장");
    };
    one(a, "cardA", "cardAResult", resA);
    one(b, "cardB", "cardBResult", resB);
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
      // 결과 칸 = 이 목표를 고르면 Q4 첫 버블로 나올 값(goalResults). 카드 A=분기0 · B=분기1.
      const goalResOv = (ci: 0 | 1): ResOverride => {
        const r2 = pick(
          [{ v: ep.goalResultsChat?.[ci], ref: refOf(ep, `goalResultsChat[${ci}]`) },
           { v: ep.goalResults?.[ci], ref: refOf(ep, `goalResults[${ci}]`) }], "",
        );
        return { raw: r2.raw, ref: r2.ref, note: "이 선택 → Q4 첫 버블(goalResults). 카드 자신 result는 챗 미노출이라 숨김." };
      };
      cardCells(A, B, goalResOv(0), goalResOv(1));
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
        if (op.echoes) {
          // 결과 칸 = Q6 첫 버블(echoes[분기][카드]). 카드 result는 이 턴에선 챗에 안 나온다.
          const echoOv = (ci: 0 | 1): ResOverride => ({
            raw: op.echoes![bi][ci],
            ref: refOf(op, `echoes[${bi}][${ci}]`),
            note: "이 선택 → Q6 첫 버블(echoes). 카드 자신 result는 챗 미노출이라 숨김.",
          });
          cardCells(op.options[0], op.options[1], echoOv(0), echoOv(1));
        } else {
          cardCells(op.options[0], op.options[1]); // echoes 없으면 Q6가 option.result 사용 → 그대로
        }
        break;
      }
      crisisTurn(0);
      break;
    }
    case 7: {
      if (ep?.obstaclePlay) {
        // gi = 렌더러와 동일 규칙(companionTemplates.ts:174) — 하드코딩 0이면 목표B 경로에서 어긋난다.
        const gi7 = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
        const set = p.challengeSets[ep.crisisSingle?.[bi] ?? 0] ?? challengeSetV2For(theme, gi7, 1);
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

/**
 * 테마 전 경로(4시드 × 목표A/B × 동료a/b) × Q1~10 = **160행**.
 * 동료 축을 넣은 이유: Q7 카드가 Q4에서 고른 동료의 방법으로 좁혀져, 동료a만 따라가면
 * 동료b 경로의 카드·결과가 편집 화면에 아예 안 나온다. 중복되는 Q1~Q6은 자동연결(수식)로
 * 묶이므로 **행은 늘어도 편집할 칸은 거의 안 는다**.
 */
export function buildRows(theme: string): Row[] {
  const rows: Row[] = [];
  for (let seed = 0; seed < 4; seed++) {
    const roles = episodeFor(theme, seed)?.obstaclePlay ? ROLE_V2 : ROLE_V1;
    for (const goalPick of [0, 1] as const) for (const helperPick of [0, 1] as const) {
      const branch = goalPick === 0 ? "A" : "B";
      const helper = helperPick === 0 ? "a" : "b";
      const state: State = {};
      for (let q = 1; q <= 10; q++) {
        const bi = epGoalIdx(theme, seed, state.goalId);
        const cells = cellsForTurn(theme, seed, q, bi, state);
        // ro(조립문·기계 폴백) 셀은 원문 필드가 없으므로 **렌더 결과**를 그대로 보여준다.
        // 편집 셀(edit/editBook)의 raw는 팔레트 원문 그대로 — 가드 테스트가 sub(raw)==렌더를 검증.
        backfillRendered(cells, { q, theme, seed, state });
        rows.push({ key: `${theme}.s${seed}${branch}${helper}.q${q}`, theme, seed, branch, helper, q, role: roles[q - 1], cells });
        // 다음 턴 상태 — Q3=목표 분기, Q4=동료 분기, 나머지는 카드A.
        const chosen = chosenOptionId(cells, q === 3 ? goalPick : q === 4 ? helperPick : 0);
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
  /**
   * [Q1 무음 2026-08-29] 챗은 Q1 인사를 «접두부 | 장소» **두 버블**로 내보낸다(음성 take 경계).
   * 그러나 워크북의 **편집 단위는 여전히 통짜 `greetingsChat` 한 문장**이다 — 팔레트 데이터를
   * 안 쪼갠 이유와 같다(슬롯 ref가 그 모양이다). 그래서 여기서 다시 붙여 맵과 1:1로 맞춘다.
   * 안 붙이면 «맵이 가리킨 원문 == 렌더러 출력» 대조가 드리프트로 잡힌다.
   * bubble3 슬롯을 새로 만들지 않는 이유: 전 턴·전 시트·EDITABLE_SLOTS가 통째로 따라온다.
   */
  /**
   * [버블 분할 2026-09-05] Q2 낌새도 같은 사정이다 — 렌더러가 `⏎`에서 **두 버블**로 가르지만
   * 편집 단위는 여전히 `senseChat` 한 필드다. 위와 같은 이유로 «가른 자리표를 도로 끼워» 붙인다.
   * 편집자는 셀 안의 `⏎`를 보고 «여기서 버블이 갈린다»를 알 수 있고, 지우면 한 버블로 돌아간다.
   */
  const say = input.q === 1 && t.say.length >= 3 ? [`${t.say[0]} ${t.say[1]}`, ...t.say.slice(2)]
    : input.q === 2 && t.say.length >= 3 ? [t.say[0], t.say.slice(1).join(BUBBLE_SPLIT)]
    : t.say;
  return {
    bubble1: say[0],
    bubble2: say[1],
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
    // 카드 결과 칸은 **이 턴**의 렌더 출력이 아니다(다음 턴 버블1로 나타난다) — 이미 채워둔 값을 지키자.
    if (c.slot === "cardAResult" || c.slot === "cardBResult") continue;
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

/**
 * 각 ref의 **대표칸**(첫 등장 편집칸) — gen(수식 대상)과 apply(추종칸 변조 감지)의 단일 소스.
 * 예전엔 gen만 내부에서 계산해, apply가 "자동연결 칸을 직접 고쳤다"를 알 방법이 없었다.
 */
export function masterPositions(theme: string): Map<string, { rowKey: string; slot: SlotKind; rowIndex: number }> {
  const m = new Map<string, { rowKey: string; slot: SlotKind; rowIndex: number }>();
  buildRows(theme).forEach((r, i) => {
    for (const c of r.cells) {
      if (!c.ref || c.grade === "ro" || m.has(c.ref)) continue;
      m.set(c.ref, { rowKey: r.key, slot: c.slot, rowIndex: i });
    }
  });
  return m;
}
