/**
 * check_book_prose.ts — 책 산문 저작 게이트.
 *
 * 왜: 편집장 저작 ↔ 검수 왕복을 사람 눈으로 5회 돌린 결과, **읽어서는 못 잡는 손실**이
 *   매 판본마다 나왔다(선택 슬롯 증발 · 부록 표제어 소실 · 어미 뭉침). 저작보다 게이트가 먼저다.
 *
 * 사용:
 *   node scripts/check_book_prose.ts nature 0 0          # 리포 저작 테이블 검사
 *   node scripts/check_book_prose.ts --file cand.json    # 후보 산문 검사
 *   node scripts/check_book_prose.ts --all               # 48경로 전수
 *
 * 후보 파일 형태: { theme, background, branch, pages: string[] }  (pages[0] = p1)
 *
 * 차단(BLOCK) = 이거 깨지면 제품이 거짓말을 하거나 테스트가 붉어진다.
 * 경고(WARN)  = 문체 드리프트 감시. 좋은 예외를 죽이지 않으려고 차단하지 않는다.
 */
import { distinctiveWordsFor, sharedWordEntries } from "../src/lib/appendix/wordDictionary.ts";
import { selectAppendixWords } from "../src/lib/appendix/selectAppendixWords.ts";
import { bookBodyProseFor, introProseFor, playProseFor } from "../supabase/functions/_shared/prompts/companionBookProse.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { bestBreak, lineWidth, NARROW_COLUMN_CHARS } from "../src/lib/bookTypeset.ts";
import { anchorsFor } from "../supabase/functions/_shared/pipeline/storyStructure.ts";
import { pageWithRole } from "../supabase/functions/_shared/pageMap10.ts";

export type Finding = { level: "BLOCK" | "WARN"; gate: string; detail: string };

/** companionBook.ts fillSlots/fillChoiceSlots가 치환하는 토큰 전부. 목록 밖은 원시 문자열로 샌다. */
export const ALLOWED_TOKENS = [
  "%PLAY_ACT%", "%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%CELEBRATE_ACT%",
  // [번역 2026-08-22] %HELPER%는 조사가 없는 언어의 산문이 쓴다(한국어 산문은 조사 토큰 둘을 쓴다).
  "%SOL1_ACT%", "%HELPER_가%", "%HELPER_와%", "%HELPER%",
] as const;

/** p2에만 오는 슬롯을 뺀 '본문이 반드시 가져야 하는' 아이 선택 슬롯(조력자 제외 — 아래 그룹으로 본다). */
const BODY_SLOTS = ALLOWED_TOKENS.filter((t) => t !== "%PLAY_ACT%" && !t.startsWith("%HELPER"));
/**
 * 조력자 토큰은 **언어마다 형태가 다르다.** 한국어 산문은 조사가 붙어 둘(`%HELPER_가%`·`%HELPER_와%`)을
 * 쓰고, 조사가 없는 언어는 `%HELPER%` 하나를 쓴다. 그래서 «둘 다 있어야 한다»를 그대로 요구하면
 * 영어 산문이 통째로 반려된다(2026-08-22 실측). 어느 쪽 문법이든 **조력자가 본문에 있는지**를 본다.
 */
const HELPER_KO = ["%HELPER_가%", "%HELPER_와%"] as const;

/** voice-bible I4 문어체 + 편집장 지적(2026-08-04) 누적. */
const ARCHAIC = ["사뿐히", "살포시", "은은하게", "고즈넉", "나부시"];

/**
 * 직유·추측 종결 — 4~8세에겐 장면을 한 겹 멀게 한다.
 *
 * 🔴 **시간 지시는 직유가 아니다.** 「지금처럼」·「이처럼」·「여느 때처럼」은 «무엇을 무엇에
 *    빗대는» 말이 아니라 «그때와 같이»를 가리키는 말이다. 이 예외가 필요해진 계기는
 *    ADR-0047 §4가 **편집장 확정 «1호»**로 못박은 마무리 문장이다 —
 *    «댕댕아, 내년에도 그다음 해에도 늘 지금처럼 함께하자!»
 *    게이트(프록시)가 편집장 결정(권위)을 막으면 틀린 것은 게이트다. 다만 넓히지 않는다 —
 *    시간 지시 셋만 빼고, 「모래처럼」 같은 진짜 직유는 그대로 막는다(테스트가 지킨다).
 */
const HEDGE_TIME = /(?:지금|이|여느 때)처럼/g;
const HEDGE = /[가-힣]+처럼\s|것 같았어요|같았답니다|듯했어요/g;

/** 곡선 따옴표를 직선으로 — 분석 전용, 원문은 불변. 신판 산문이 곡선(“ ”)과 직선을
 * 혼용하는데 게이트 정규식은 직선만 알아서 곡선 대사 전부가 서술로 오분류됐다
 * (2026-08-07 실사고 — 40/48권 "대사 없는 쪽" 오탐 + 존댓말·어미·후렴 면제 무력화). */
export const normalizeQuotes = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

/** 종결 어미 분류. 대사 줄은 별도. */
export function endingForm(line: string): string {
  const s = normalizeQuotes(line.trim());
  if (/^[""'"]/.test(s)) return "대사";
  const t = s.replace(/[.!?…""'"]+$/g, "");
  if (/답니다$/.test(t)) return "답니다";
  if (/지요$/.test(t)) return "지요";
  if (/(예요|이에요)$/.test(t)) return "예요";
  if (/네요$/.test(t)) return "네요";
  if (/(군요|는군요)$/.test(t)) return "군요";
  if (/[아어여]요$/.test(t)) return "어요";
  if (/(습니다|입니다)$/.test(t)) return "합쇼";
  return "기타";
}

/** 줄 단위로 쪼갠다 — 저작된 줄바꿈이 있으면 그것이 호흡의 단위다. */
export function linesOf(page: string): string[] {
  // 저작된 줄바꿈이 있으면 **그것만**이 호흡의 단위다. 문장부호로 더 쪼개면
  // 대사 안에서 갈라진다 — `"와! 꽃이 정말 많아."` 가 `"와!` + `꽃이 정말 많아.` 가 되고
  // 뒤 조각이 서술문으로 오인돼 존댓말 게이트에 걸린다(2026-08-04 꽃밭 저작에서 실측).
  const byBreak = page.split("\n").map((s) => s.trim()).filter(Boolean);
  if (byBreak.length > 1) return byBreak;
  return page.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean);
}

/**
 * [번역 2026-08-22] **한국어에만 성립하는 검사.** 분량은 음절 수 기준이라 영어에 그대로 대면
 * 15쪽 중 13쪽이 차단된다(실측). 어미·존댓말·부사·의성어·부록 낱말도 한국어 문법·어휘 규칙이다.
 *
 * 🔴 다른 언어의 기준은 **그 언어 그림책을 재 보고** 정한다 — 여기서 «영어는 2.2배» 같은 수를
 *    지어내면 그 게이트는 양방향으로 틀린다(대리치 게이트 교훈). 그때까지 이 검사들은 **끈다**.
 *    끄는 것은 «통과»가 아니라 «안 봤다»이므로 리포트에도 그렇게 적는다.
 */
const KO_ONLY_GATES = new Set([
  "분량(글자)", "분량(줄)", "문장 길이", "짧은 문장", "리듬 균질",
  "끝 어미 3연속", "어미 4연속", "어미 편중", "존댓말", "문어체", "직유·추측",
  "부사류", "의성어 과다", "감탄사 0", "의식 반복", "고아 명사", "소품 반복", "쪽끝 훅",
  "부록 낱말(뽑힌 5)", "3음절+", "낱말사전", "표제어 억지 결합", "대시", "접을 자리",
]);

export function checkProse(input: {
  theme: string;
  background: string;
  branch?: 0 | 1;
  pages: string[];      // p1..pN
  label?: string;
  /** 책 언어. 미지정은 'ko'. 다른 언어면 한국어 전용 검사를 끈다(위 주석). */
  language?: string;
  /**
   * 기대 장수. **미지정 = 라이브 계약(STORYBOOK_PAGE_COUNT)** — 실제 책은 전부 이 경로로 온다.
   * 명시는 «완본이 아님을 아는» 게이트 로직 테스트 픽스처 전용이다. 저작·번역·전수 검사에서
   * 이 값을 넘기면 봉인이 무의미해진다(그 순간 장수 불일치가 다시 무음이 된다).
   */
  expectedPageCount?: number;
}): Finding[] {
  const { theme, background, branch } = input;
  const pages = input.pages.map(normalizeQuotes);
  const out: Finding[] = [];
  const full = pages.join("\n");
  const lines = pages.flatMap(linesOf);
  const narration = lines.filter((l) => endingForm(l) !== "대사");

  // ── BLOCK 0. 장수 — 무음 봉인 (10장 전환 Phase 1 · ADR-0047) ──
  // 이 게이트가 없던 동안 **장수가 몇이든 통과했다**: 쪽 인덱스를 쓰는 검사(p13 회수·p15 작별·
  // 조력자 p5)는 없는 쪽을 `undefined`로 읽고 조용히 건너뛴다. 그래서 10장 후보를 넣으면
  // «차단 0건»이 뜨는데, 그건 «좋다»가 아니라 «안 봤다»였다. 장수 불일치는 이제 명시 실패다.
  const expected = input.expectedPageCount ?? STORYBOOK_PAGE_COUNT;
  if (pages.length !== expected) {
    out.push({
      level: "BLOCK", gate: "장수",
      detail: `${pages.length}장 — 계약은 ${expected}장. 쪽 번호를 쓰는 검사들이 없는 쪽을 조용히 건너뛴다`,
    });
  }

  /* ── BLOCK 1. 부록 낱말 — **차단 복구** (2026-09-01 · 부록 개편 A′ 이관과 함께) ──
   *
   * 2026-08-07에 «재저작 후 전면 개편 예정»이라며 WARN으로 내렸고, 「부록 개편 시 재결정」
   * 이라고 적어 두었다. 그 개편이 지금이다. 경고로 내려둔 13개월(실제로는 3주) 동안 아무도
   * 읽지 않았고, 라이브에서 아이가 받는 5낱말 중 24%가 그 책에 없는 상태로 굳었다.
   * 경고는 읽히지 않는다 — 저작이 부록을 깨면 여기서 멈춰야 한다.
   *
   * 낱말이 산문에서 사라졌다면 고칠 곳은 둘 중 하나다:
   *   ① 그 낱말을 산문에 되살린다(원래 그 장면이 있었다면)
   *   ② `node scripts/appendix_pool_repair.ts`로 사전을 산문에 맞춘다
   */
  const dict = distinctiveWordsFor(theme, background, branch);
  /* 부사류 경고의 **면제 목록**은 더 넓다 — 정서·태도 낱말은 어느 배경에서든 부록에 실릴 수
     있으므로, 그 배경에 아직 안 꽂혔다는 이유로 저작을 막으면 두 게이트가 서로를 잠근다. */
  const exempt = [...dict, ...sharedWordEntries()];
  const sel = selectAppendixWords({ theme, background, branch: branch ?? 0 });
  if (!sel) {
    out.push({ level: "WARN", gate: "낱말사전", detail: `${theme}/${background} 사전 없음 — 낱말 게이트 건너뜀` });
  } else {
    const missing = sel.all.filter((w) => !full.includes(w.word));
    if (missing.length) {
      out.push({
        level: "BLOCK", gate: "부록 낱말(뽑힌 5)",
        detail: `${missing.length}/5 소실 → ${missing.map((w) => w.word).join(", ")}` +
          ` — 부록이 «네 책에서 나온 낱말»이라고 말한다. 산문에 되살리거나 scripts/appendix_pool_repair.ts로 사전을 맞출 것`,
      });
    }
    const long = sel.all.filter((w) => w.syllables.length >= 3 && full.includes(w.word));
    if (long.length < 3) {
      out.push({ level: "BLOCK", gate: "3음절+", detail: `살아있는 3음절+ 낱말 ${long.length}개 — 부록 조각 게임(U9)이 3개를 요구한다` });
    }
  }

  // ── BLOCK 1-b. 따옴표 실재 — 대사 표기가 통째로 소실된 책 차단 (family-s2B 실사고 2026-08-07) ──
  // 따옴표 0 = 대사·서술 구분 불가(누가 말하는지 모른다). 정규화 후이므로 " 하나로 충분.
  if (!/["']/.test(full)) {
    out.push({ level: "BLOCK", gate: "따옴표 실재", detail: `책 전체 따옴표 0 — 대사 표기 소실(대사는 반드시 따옴표로)` });
  }

  // ── BLOCK 2. 아이 선택 슬롯 — 확장하다 흘리면 아이의 선택이 책에서 사라진다 ──
  const plainHelper = full.includes("%HELPER%");
  const lostSlots = [
    ...BODY_SLOTS.filter((t) => !full.includes(t)),
    // 조사 없는 언어(=%HELPER%를 쓰는 산문)는 그 하나면 되고, 한국어 산문은 조사 두 형태를 다 갖춰야 한다.
    ...(plainHelper ? [] : HELPER_KO.filter((t) => !full.includes(t))),
  ];
  if (lostSlots.length) {
    out.push({ level: "BLOCK", gate: "선택 슬롯", detail: `${lostSlots.join(", ")} 없음 — 아이 선택이 책에 반영되지 않는다` });
  }
  // 🔴 `%PLAY_ACT%`는 위 BLOCK에서 빠져 있다(«한 쪽에만 오는 슬롯»이라). 그래서 **아이가 Q1에서 고른
  //    놀이가 통째로 사라져도 차단 0으로 통과**한다 — 실제로 growth s0A·s0B 두 권이 그 상태로
  //    48권 안에 있었다(2026-08-30 슬롯 렌즈가 잡았다. 게이트는 한 번도 말한 적이 없다).
  //    빼는 것이 의도라면 `DROP_SLOT`에 등록되어야 하고, 그건 조립부가 아는 사실이라 여기선 못 본다 —
  //    그래서 차단이 아니라 **경고**다. 「없음」이 보이면 의도인지 사고인지 사람이 판정한다.
  if (!full.includes("%PLAY_ACT%")) {
    out.push({ level: "WARN", gate: "놀이 슬롯", detail: "%PLAY_ACT% 없음 — 아이가 고른 놀이가 책에 안 나온다(의도면 DROP_SLOT 등록 확인)" });
  }
  const strayToken = full.match(/%[A-Z0-9_가-힣]+%/g)?.filter((t) => !ALLOWED_TOKENS.includes(t as never));
  if (strayToken?.length) {
    out.push({ level: "BLOCK", gate: "미허용 토큰", detail: `${[...new Set(strayToken)].join(", ")} — 원시 문자열이 책에 샌다` });
  }

  // ── BLOCK 2-a2. 조력자 합류 = **결심 쪽** 고정 (전 48권 불변식, 2026-08-06 실측 48/48) ──
  // 그 앞은 조력자 미등장 구간: 첫 쪽들은 빌드가 %HELPER%를 치환하지 않아 원시 토큰이 책에 새고
  // (companionBookProse.test.ts 누수 게이트), 그 사이 쪽에 등장하면 크램핑(후속 소재 유출)이다.
  //
  // 🔴 쪽 번호를 박지 않는다(2026-08-30 · ADR-0047). 15장은 p5, 10장은 **p4**다 —
  //    `i < 4`·`!== 5`로 박아 두면 10장 후보에서 정상 저작이 «조기 등장»으로 차단된다.
  //    자리는 역할표가 말한다(`pageRolesFor`의 «결심»).
  const joinPage = pageWithRole(/결심/, expected) || 5;
  for (let i = 0; i < joinPage - 1 && i < pages.length; i++) {
    if (pages[i].includes("%HELPER")) {
      out.push({ level: "BLOCK", gate: "조력자 조기 등장", detail: `p${i + 1}에 %HELPER% — 조력자 합류는 p${joinPage}(결심)부터` });
    }
  }
  // 세션 임시 스크립트로 돌리던 구조 재감사의 코드화(게이트 구조화 2026-08-06). 늦은 합류·부재는
  // 새 저작에서만 나는 사고라 WARN — 계약 쪽과 다르면 사람이 본다.
  const firstHelper = pages.findIndex((p) => p.includes("%HELPER")) + 1;
  if (firstHelper !== joinPage) {
    out.push({ level: "WARN", gate: "조력자 합류", detail: firstHelper === 0 ? `조력자 미등장 — 계약은 p${joinPage} 합류` : `첫 등장 p${firstHelper} — 계약은 p${joinPage}` });
  }

  // ── WARN. 시그니처 의식 반복 (§5 반복 엔진 — 프록시라 차단하지 않는다) ──
  // 베스트(모험 s0A)의 흐름 원천 = 구호가 시도 축(p4→p8→p11)에서 점층 반복. 반복 구호가
  // 아예 없으면 시그니처 엔진이 씻겨 나갔을 신호다.
  const quoteCount = new Map<string, number>();
  for (const p of pages) {
    for (const q of p.match(/[“"][^”"]{4,25}[”"]/g) ?? []) {
      const k = q.replace(/[“”"!?.,\s]/g, "");
      if (k.length >= 5) quoteCount.set(k, (quoteCount.get(k) ?? 0) + 1);
    }
  }
  if (![...quoteCount.values()].some((c) => c >= 2)) {
    out.push({ level: "WARN", gate: "의식 반복", detail: "반복 구호 0개 — 시그니처 엔진(§5) 확인" });
  }

  // ── BLOCK 2-b. 조력자 신체·소지품 지목 금지 ──
  // %HELPER_%는 **시드마다 2종 중 아이가 고른 것**으로 치환된다(helperPairForSeed).
  // 산문이 한쪽 종의 몸("내 코는", "네 날개 덕분에")이나 소지품("%HELPER_가% 든 등불")을
  // 지목하면, 다른 쪽을 고른 아이의 책에서 곧바로 거짓이 된다
  // (실측 2026-08-04: 호랑나비에게 코, 개구리에게 날개, 강아지에게 등불 — 12권 24줄).
  // 두 후보가 **공유하지 않는 것은 쓰지 않는다**가 유일하게 안전한 규칙이다.
  const HELPER_BODY = "코|날개|발톱|부리|귀|더듬이|지느러미|등불|지팡이|주머니";
  const bodyHits = [
    ...(full.match(new RegExp(`네\\s*(${HELPER_BODY})\\s*덕분`, "g")) ?? []),
    ...(full.match(new RegExp(`내\\s*(${HELPER_BODY})(는|가|를|로)`, "g")) ?? []),
    ...full
      .split("\n")
      // 이동 방식도 몸에 묶인다 — 다람쥐는 포르르 날아오지 못하고, 파랑새는 쪼르르 내려오지 못한다.
      .filter((l) =>
        l.includes("%HELPER_") &&
        new RegExp(`${HELPER_BODY}|킁킁|냄새를 맡|포르르|쪼르르|팔랑팔랑|날아왔|날아올|헤엄`).test(l)
      )
      .map((l) => l.trim()),
  ];
  if (bodyHits.length) {
    out.push({
      level: "BLOCK",
      gate: "조력자 신체",
      detail: `${[...new Set(bodyHits)].join(" / ")} — 시드의 두 조력자가 공유하지 않는 몸·소지품`,
    });
  }

  // ── BLOCK 2-c. 이웃 쪽이 같은 말로 열리는 것 ──
  // 편집장 지적 2026-08-04(자연 s2A): p13 회수와 p14 되짚기가 둘 다 "돌아가는 길…"로 열려
  // 같은 장면을 두 번 읽는 것처럼 됐다. 장면이 바뀌었는데 첫 문장이 안 바뀌면 안 바뀐 것으로 읽힌다.
  // 슬롯을 걷어낸 뒤 첫 5자로 본다 — {주인공:이는}/{주인공:이가} 차이에 속지 않으려고.
  /**
   * [번역 2026-08-22] 관사를 떨어낸 뒤 본다. 영어 산문은 문장이 흔히 「The」로 열려서, 관사를
   * 포함해 세면 **장면이 완전히 다른 두 쪽도 같은 시작으로 잡힌다**(가족 영어판 4권에서 실측).
   * 한국어엔 관사가 없어 이 제거는 무해하다.
   */
  const opener = (p: string) =>
    (p.split("\n")[0] ?? "")
      .replace(/%[A-Z0-9_가-힣]+%|\{주인공[^}]*\}/g, "")
      .replace(/^\s*(the|a|an)\s+/i, "")
      .replace(/\s+/g, "")
      .slice(0, 5);
  // 어간까지 본다 — "돌아가려던 순간"과 "돌아가는 길"은 앞 5자가 달라도 같은 동작으로 읽힌다
  // (편집장 지적 2026-08-04, 모험 s0B). 첫 3자가 겹치면 같은 시작으로 본다.
  /**
   * [번역 2026-08-22] 글자 세 개로 비교하는 것은 **한국어에서만** 성립한다. 라틴 문자는
   * 「They」와 「Then」이 앞 세 글자가 같아서 전혀 다른 두 쪽이 같은 시작으로 잡힌다(실측).
   * 라틴 문자면 **첫 낱말**로 비교한다.
   */
  const sameOpening = (a: string, b: string): boolean => {
    const latin = /^[a-z]/i.test(a) && /^[a-z]/i.test(b);
    if (latin) {
      const w = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");
      return w(a).length >= 3 && w(a) === w(b);
    }
    return a.length >= 3 && b.length >= 3 && a.slice(0, 3) === b.slice(0, 3);
  };
  for (let i = 1; i < pages.length; i++) {
    const a = opener(pages[i - 1]), b = opener(pages[i]);
    if (sameOpening(a, b)) {
      out.push({
        level: "BLOCK", gate: "이웃 쪽 같은 시작",
        detail: `p${i}·p${i + 1} 모두 "${a.slice(0,3)}…" — 장면이 바뀌었으면 첫 문장도 바뀐다`,
      });
    }
  }

  // ── BLOCK 2-d. 표제어를 억지로 붙여 만든 비문 ──
  // 부록 표제어 20개를 **반드시** 넣어야 하니, 저작이 막히면 아무 동사에나 붙이게 된다.
  // 편집장 지적 2026-08-04: "셋 다 배부르게 웃었답니다" — 배부르게는 먹는 말이다.
  // 전수(648문장)에서 나온 확정 오류만 박는다. 일반적 어색함은 잡지 못한다 —
  // 그건 규칙이 아니라 읽어서 판정할 일이고, 프록시 게이트로 만들면 Goodhart가 된다.
  const MISFIT: Array<[RegExp, string]> = [
    [/배부르게\s*(웃|뛰|걸)/, "배부르게 = 먹는 말"],
    [/씩씩하게\s*(기다|앉|누워)/, "씩씩하게 = 나아가는 말"],
    [/뭉게뭉게\s*(흩어|사라|꺼)/, "뭉게뭉게 = 피어오르는 모양"],
    [/눈부시게\s*(매달|놓여|쌓여)/, "눈부시게 = 빛남을 꾸민다"],
    [/(잎|잎사귀|천|종이)\s*[^\n。.!?]{0,14}버둥버둥/, "버둥버둥 = 팔다리 있는 것"],
    [/짤랑짤랑[,\s][^\n]{0,8}(잎|낙엽)/, "짤랑짤랑 = 씨앗·방울 소리"],
  ];
  const misfit = MISFIT.filter(([re]) => re.test(full)).map(([re, why]) => `${full.match(re)?.[0]?.trim()} (${why})`);
  if (misfit.length) {
    out.push({ level: "BLOCK", gate: "표제어 억지 결합", detail: misfit.join(" / ") });
  }

  // ── BLOCK 3. 기존 계약 승계 ──
  if (full.includes("—")) out.push({ level: "BLOCK", gate: "대시", detail: "voice-bible K1 위반" });
  // 화이트리스트 밖 중괄호 토큰은 전부 차단 — **{주인공…}도 예외가 아니다.**
  // 옛 규칙은 `(?!주인공)`으로 주인공 토큰을 통째로 빼 줬고, 그래서 `{주인공:이가 }`처럼
  // **닫는 괄호 앞에 공백이 낀 오타**를 못 잡았다(2026-08-04 실측 2건). subNameTokens의
  // 정규식과 한 글자라도 다르면 치환이 안 되고 원시 토큰이 그대로 아이 화면에 뜬다.
  const NAME_TOKENS = new Set([
    "{주인공}", "{주인공:이가}", "{주인공:이는}", "{주인공:을를}", "{주인공:이야}", "{주인공:과와}",
    "{이름}", "{이름:호격}", "{이름:이가}", "{이름:이도}",
  ]);
  const leftBrace = (full.match(/\{[^}]*\}/g) ?? []).filter((t) => !NAME_TOKENS.has(t));
  if (leftBrace.length) {
    out.push({ level: "BLOCK", gate: "토큰 누수", detail: `${[...new Set(leftBrace)].join(", ")} — subNameTokens가 못 바꾼다` });
  }

  // 기존 검수 계약 승계(companionBookProse.test.ts) — 저작 게이트가 먼저 잡도록 옮겨 온다.
  const CONVENTION: Array<[RegExp, string]> = [
    [/코앞이었/, "즉시성은 현재형 — '코앞이에요'"],
    [/이제 든든/, "군더더기 — '든든했어요'로"],
    [/호랑이(?!\s*인형)[를가은는도와과랑의야]/, "이미지 오해 방지 — 항상 '호랑이 인형'"],
  ];
  const conv = CONVENTION.filter(([re]) => re.test(full)).map(([re, why]) => `${full.match(re)?.[0]} (${why})`);
  if (conv.length) out.push({ level: "BLOCK", gate: "검수 계약", detail: conv.join(" / ") });
  const archaic = ARCHAIC.filter((w) => full.includes(w));
  if (archaic.length) out.push({ level: "BLOCK", gate: "문어체", detail: `${archaic.join(", ")} — voice-bible I4` });
  const hedge = full.replace(HEDGE_TIME, "").match(HEDGE);
  if (hedge?.length) out.push({ level: "BLOCK", gate: "직유·추측", detail: `${[...new Set(hedge)].join(" / ")} (${hedge.length}건)` });

  // ── BLOCK 4. 존댓말 종결 — 서술문 기준(대사·체언 감탄은 면제) ──
  const banmal = narration.filter((l) => {
    const t = l.replace(/[.!?…""'"]+$/g, "");
    if (/[가-힣]$/.test(t) === false) return false;              // 의성어·체언 종결
    return /(다|어|아|지|네|야|군|까)$/.test(t) && !/(니다|답니다)$/.test(t)
      && !/[아어여]요$/.test(t) && !/지요$/.test(t) && !/(예요|이에요|네요|군요)$/.test(t)
      && t.length > 6;                                          // "뽁." 류 짧은 체언 제외
  });
  if (banmal.length) out.push({ level: "BLOCK", gate: "존댓말", detail: `${banmal.length}줄 — 예: "${banmal[0]}"` });

  // ── BLOCK 5. 페이지 끝 어미 3쪽 연속 (R11) ──
  //   편집장이 실제로 걸린 지점이 여기다("첫 3장이 다 ~답니다"). 페이지 **안**의 연속은
  //   "~어요 중심" 저작과 충돌하므로 4연속부터 경고로만 본다(아래 WARN).
  const lastForms = pages.map((p) => { const ls = linesOf(p); return endingForm(ls[ls.length - 1] ?? ""); });
  for (let i = 2; i < lastForms.length; i++) {
    if (lastForms[i] !== "대사" && lastForms[i] === lastForms[i - 1] && lastForms[i] === lastForms[i - 2]) {
      out.push({ level: "BLOCK", gate: "끝 어미 3연속", detail: `p${i - 1}~p${i + 1} 모두 ${lastForms[i]}` });
    }
  }
  // 페이지 안 같은 어미 4연속 — 경고
  for (const [i, page] of pages.entries()) {
    const ls = linesOf(page).filter((l) => endingForm(l) !== "대사");
    let run = 1;
    for (let k = 1; k < ls.length; k++) {
      const a = endingForm(ls[k]), b = endingForm(ls[k - 1]);
      if (a === b && a !== "기타") {
        run++;
        if (run >= 4) { out.push({ level: "WARN", gate: "어미 4연속", detail: `p${i + 1} — ${a} ×${run}` }); break; }
      } else run = 1;
    }
  }

  // ── WARN 1. 어미 편중 ──
  const tally = new Map<string, number>();
  for (const l of narration) tally.set(endingForm(l), (tally.get(endingForm(l)) ?? 0) + 1);
  const [topForm, topN] = [...tally].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const share = topN / Math.max(1, narration.length);
  if (share > 0.6) {
    out.push({ level: "WARN", gate: "어미 편중", detail: `${topForm} ${(share * 100).toFixed(0)}% (권장 ≤60%) — 다른 어미로 분산` });
  }

  // ── WARN 2. 문장 리듬 ──
  const avg = lines.reduce((a, l) => a + l.length, 0) / Math.max(1, lines.length);
  if (avg > 20) out.push({ level: "WARN", gate: "문장 길이", detail: `평균 ${avg.toFixed(1)}자 (권장 ≤20)` });
  const shortRatio = lines.filter((l) => l.replace(/["'\s]/g, "").length <= 10).length / Math.max(1, lines.length);
  if (shortRatio < 0.3) out.push({ level: "WARN", gate: "짧은 문장", detail: `${(shortRatio * 100).toFixed(0)}% (권장 ≥30%)` });

  // ── WARN 3. 부사류 — 단 부록 표제어는 면제(가르치기로 한 단어다) ──
  const dictWords = new Set(exempt.map((w) => w.word));
  const advs = (full.match(/[가-힣]{1,3}(하게|스레|스럽게)(?=[\s.,!?])/g) ?? []).filter((a) => !dictWords.has(a));
  if (advs.length) out.push({ level: "WARN", gate: "부사류", detail: `${[...new Set(advs)].join(", ")} — 표제어가 아니면 동작으로 바꾼다` });

  // ── WARN 4. 대사 없는 쪽 ──
  const silent = pages.map((p, i) => [i + 1, linesOf(p).some((l) => /["""]/.test(l))] as const)
    .filter(([, has]) => !has).map(([n]) => `p${n}`);
  if (silent.length) out.push({ level: "WARN", gate: "대사 없는 쪽", detail: silent.join(", ") });

  // ── WARN 4-b. 벤치마크 검교정 지표 (표준 v4 · 실물책 7권 실측 2026-08-07) ──
  // 눈금 출처 = ~/dev/wonder-words-ai-benchmark/benchmark-features-v4.json.
  // 프록시 경고(존재≠품질) — 차단하지 않는다. 판정은 L2·L3.
  const charN = full.replace(/\s/g, "").length;
  const per1k = (n: number) => (1000 * n) / Math.max(1, charN);
  // 감탄사: 서사 그림책(백설공주·강아지똥) ≈ 2/1000자, 우리 구판 0.3.
  // 🔴 여는 따옴표·여는 괄호도 선행 문자로 받는다(2026-10-05 · 실측으로 고침).
  // 우리 책의 감탄사는 거의 전부 대사 안에 있고(「“앗, 나무 그림이다!”」) 앞 글자가 「“」라,
  // `(?:^|\s)`만 보던 옛 정규식은 **48권 중 21권을 0으로 셌다** — 승인된 라이브 권까지 전부.
  // 항상 켜진 경고는 신호가 아니라 소음이고 옆의 진짜 경고를 가린다. 고친 뒤 0인 권은 3권.
  // 🔺 남은 구멍(검수 2026-10-05, BACKLOG 등재): 감탄사 「와!」와 동사 「오다」의 명령형
  //    「와!」가 동형이라 「품으로 와!」·「놀러 와!」가 감탄사로 집계된다(family-s1B·s2A 실측).
  //    지금은 그 두 책에 진짜 감탄사가 따로 있어 48권 판정이 안 바뀌지만, 「~로 와!」만 있는
  //    책이 생기면 **감탄사 0인데 통과**한다. 프록시 경고라 차단은 안 하되 자[尺]는 고쳐야 한다.
  const excl = (full.match(/(?:^|[\s“”"'‘’(])(와|앗|어|아|우와|야호|이런|어라|엇|아이고|아야|후유|쳇|흥|얏|어머|에그)[!?~,]/gm) ?? []).length;
  if (excl === 0) out.push({ level: "WARN", gate: "감탄사 0", detail: "감정을 감탄+대사로 먼저 (서사 실물책 ≈2/1000자)" });
  // 쪽끝 훅: p1~p14 마지막 줄이 질문·대사·감탄·의성어면 훅. 실물책은 문답·부름으로 쪽을 넘긴다.
  const hooks = pages.slice(0, Math.max(0, pages.length - 1)).filter((p) => {
    const ls = linesOf(p); const last = ls[ls.length - 1] ?? "";
    return /[?!]$|^["']/.test(last.trim());
  }).length;
  if (hooks < 3) out.push({ level: "WARN", gate: "쪽끝 훅", detail: `당기는 쪽맺음 ${hooks}쪽 (질문·외침·대사 끝 — 구판 0쪽, 벤치 문답 엔진 참조)` });
  // 의성어 과다: 실물 평균 2.4/1000자(서사형 2.7), 우리 구판 6.3 — 장식 도배 경고.
  const ono = (full.match(/([가-힣]{2})\s?\1/g) ?? []).length;
  if (per1k(ono) > 4) out.push({ level: "WARN", gate: "의성어 과다", detail: `${per1k(ono).toFixed(1)}/1000자 (실물 ≈2.4 — 사건 효과음만, 장식 의태어 컷)` });
  // 리듬 낙차: 실물 변동계수 0.4~0.62, 우리 구판 0.36(균질).
  const lens2 = lines.map((l) => l.replace(/\s/g, "").length).filter((n) => n > 0);
  const m2 = lens2.reduce((a, b) => a + b, 0) / Math.max(1, lens2.length);
  const cv = Math.sqrt(lens2.reduce((a, b) => a + (b - m2) ** 2, 0) / Math.max(1, lens2.length)) / Math.max(1, m2);
  if (cv < 0.36) out.push({ level: "WARN", gate: "리듬 균질", detail: `변동계수 ${cv.toFixed(2)} (실물 0.40~0.62 — 아주 짧은 줄과 긴 호흡을 섞는다)` });

  // ── WARN: 접을 자리 없는 긴 줄 (편집장 판정 2026-09-21) ──
  // 단 폭을 넘는 줄은 화면이 **우리가 고른 자리**에서 접는다(`src/lib/bookTypeset.ts`).
  // 기준은 **가장 좁은 실기기(360px 폰 = 18자)** — 데스크톱 22.4자로만 보면 폰에서만 아무 데나
  // 갈리는 줄 6건을 통째로 놓친다(실측).
  // 그러니 길다는 것 자체는 결함이 아니다 — 결함은 **접을 자리가 시원찮은 줄**이다.
  // 쉼표도, 절 경계도, 어구 경계도 없이 길면 브라우저가 낱말 사이를 아무 데나 가르게 되므로
  // 그런 줄만 사람에게 돌려준다(「둥지는 가느다란 가지 / 끝에 아슬아슬…」 실측 1건 → 문장 단축).
  // ⚠️ 여기서 재는 것은 **토큰이 박힌 저작본**이라 실제보다 길다(%HELPER_가% 10자 → 「강아지가」 4자).
  //    그래서 토큰 줄은 건너뛴다 — 화면은 조립 뒤 실제 길이로 다시 판정한다.
  for (const [i, page] of pages.entries()) {
    for (const line of linesOf(page)) {
      if (/%[A-Z0-9_가-힣]+%|\{[^}]+\}/.test(line)) continue;
      if (lineWidth(line) <= NARROW_COLUMN_CHARS) continue;
      const br = bestBreak(line, NARROW_COLUMN_CHARS);
      if (!br || br.rank >= 4) {
        out.push({ level: "WARN", gate: "접을 자리", detail: `p${i + 1} ${lineWidth(line).toFixed(1)}자 — 좁은 폰(18자)에서 쉼표·절 경계가 없어 아무 데서나 접힌다: "${line}"` });
      }
    }
  }

  // ── WARN 5. 고아 명사 — 심지도 갚지도 않는 살 (R9 보조) ──
  const STOP = new Set("주인공 그때 오늘 하루 마음 소리 얼굴 순간 모습 생각 자리 사이 위로 아래 앞 뒤 옆 안 밖 곳 것 수 때 말 눈 손 발 물 빛 길 집 밤 낮 이것 저것 여기 저기".split(" "));
  const nouns = new Map<string, number>();
  for (const p of pages) {
    const raw = p.replace(/%[A-Z0-9_가-힣]+%|\{[^}]+\}|["""][^"""]*["""]/g, " ");
    const found = new Set((raw.match(/[가-힣]{2,5}(?=[이가은는을를에의도와과로]|\s|\.|,)/g) ?? []).filter((w) => !STOP.has(w)));
    for (const n of found) nouns.set(n, (nouns.get(n) ?? 0) + 1);
  }
  const orphans = [...nouns].filter(([, c]) => c === 1).length;
  const ratio = orphans / Math.max(1, nouns.size);
  if (ratio > 0.85) {
    out.push({ level: "WARN", gate: "고아 명사", detail: `${(ratio * 100).toFixed(0)}% — 한 번 쓰고 버리는 명사가 많다(R9)` });
  }

  // ── BLOCK 6. 분량 예산 — 편집장 v2 (2026-08-06: 쪽당 4~7줄 · 공백 제외 90자, 1차 다이어트 과함 판정으로 사이값) ──
  // 실측: 시중 4~8세 그림책(사과가 쿵·달님 안녕 급) 쪽당 ~30~70자인데 우리 책은 ~106자로
  // 1.5~2배 — "너무 길고 어렵다"(편집장). 지금까지 모든 저작 장치(후렴·단서·감정 비트·
  // 필수 낱말)가 더하기만 했고 총량 상한이 없어서 부푼 것이다. 목표는 3~6줄·80자,
  // 게이트는 숨통(1줄·12자)을 두고 차단한다 — 목표 초과~상한 사이는 경고.
  for (const [i, page] of pages.entries()) {
    const n = linesOf(page).length;
    const chars = page.replace(/[\s%{}A-Z_:가-힣]*?%|\{[^}]+\}/g, "").replace(/\s/g, "").length;
    if (n > 8) out.push({ level: "BLOCK", gate: "분량(줄)", detail: `p${i + 1} ${n}줄 — 목표 4~7, 상한 8` });
    else if (n > 7) out.push({ level: "WARN", gate: "분량(줄)", detail: `p${i + 1} ${n}줄 (목표 ≤7)` });
    if (chars > 102) out.push({ level: "BLOCK", gate: "분량(글자)", detail: `p${i + 1} ${chars}자 — 목표 ≤90, 상한 102` });
    else if (chars > 90) out.push({ level: "WARN", gate: "분량(글자)", detail: `p${i + 1} ${chars}자 (목표 ≤90)` });
  }

  // ── WARN 6. 소품 명사 과반복 (구조 기준 §3-④ · 2026-08-05) ──
  // 편집장 실지적: 조약돌이 한 권에서 5쪽 등장 — 설계 안 된 반복은 후렴이 아니라 소음이다.
  // 위 nouns 집계는 **대사(따옴표)를 걷어낸 서술문**만 세므로 후렴(외침·대사)은 자동 면제된다.
  // 조사 붙은 어절("토끼가")과 어간("토끼")이 따로 잡히므로 꼬리 조사 1자를 떼어 합산하고,
  // 인물·수사·기능어(아기·둘·셋 등)는 소품이 아니라 뺀다. 기준 문서는 "3쪽+"라 했지만
  // 목표 사물(보물·연·지도)은 서사상 3~4쪽에 정당하게 걸린다 — 5쪽 이상만 경고(자문용, 차단 아님).
  const NOT_PROP = new Set("아기 토끼 둘은 셋은 하나씩 커다란 무언가 이번 그때 아침 저녁 하늘 바람 소리 빨간 노란 파란 초록 하얀 까만".split(" "));
  const JOSA_TAIL = /[이가은는을를에의도와과로]$/;
  const stems = new Map<string, number>();
  for (const [n, c] of nouns) {
    let stem = n;
    if (stem.length >= 3 && JOSA_TAIL.test(stem)) stem = stem.slice(0, -1);
    if (NOT_PROP.has(stem) || NOT_PROP.has(n) || STOP.has(stem)) continue;
    stems.set(stem, Math.max(stems.get(stem) ?? 0, c));
  }
  const crowded = [...stems].filter(([, c]) => c >= 5).map(([n, c]) => `${n}(${c}쪽)`);
  if (crowded.length) {
    out.push({ level: "WARN", gate: "소품 반복", detail: `${crowded.join(", ")} — 후렴이 아니면 반복은 소음이다` });
  }

  // 다른 언어 판에서는 한국어 전용 검사를 걷는다. 남는 것은 언어와 무관한 계약뿐이다 —
  // 토큰·슬롯·따옴표·조력자 합류·쪽 구조. 걷었다는 사실을 한 줄로 남겨 «통과»로 읽히지 않게 한다.
  if ((input.language ?? "ko") !== "ko") {
    const dropped = out.filter((f) => KO_ONLY_GATES.has(f.gate)).length;
    const kept = out.filter((f) => !KO_ONLY_GATES.has(f.gate));
    /**
     * [주인공 대명사 2026-08-31 · 편집장 지적] 주인공은 성별을 모르고(아이가 지은 인물), 다섯 살에게
     * «they»는 «여럿»이다 — 「They stacked cushions」는 별이 혼자인데 강아지까지 같이 한 것으로 들린다.
     * 규칙: 주인공은 대명사 없이 이름을 반복한다. 둘이 함께면 둘 다 이름을 부르거나 «the two of them».
     * 게이트: 줄이 They로 시작하거나, 같은 줄에 «and»로 이어진 두 주어 없이 they/them/their가 서면 차단.
     * (「{주인공} and Mom held their breath」처럼 두 이름이 같은 줄에 있으면 their가 누구인지 보인다.)
     * he/she/him/his는 어른(Mom … her)이 쓸 수 있어 경고만 — 주인공에게 붙었는지는 사람이 본다.
     */
    const heroPron: string[] = [];
    const orphanThey: string[] = [];
    const hePron: string[] = [];
    /** 이 쪽에서 «여럿»이 이미 이름으로 불렸는가 — 그 뒤의 they는 누구인지 보인다. */
    const NAMES_GROUP = /\b(and)\b|the (two|three|four) of them|둘|셋/i;
    pages.forEach((pg, i) => {
      let grouped = false;
      pg.split("\n").forEach((l) => {
        const t = l.trim();
        // (a) 주인공에게 붙은 대명사 — 편집장이 잡은 그 결함. 성별을 모르는 인물에 대명사를 쓰면 안 된다.
        const withOther = /\band\b/i.test(t) || /%HELPER/.test(t);   // 같은 줄에 다른 배우가 있으면 they가 누구인지 보인다
        if (/\{주인공\}/.test(t) && !withOther && /\b(they|them|their|theirs|themselves)\b/i.test(t)) heroPron.push(`p${i + 1} 「${t.slice(0, 46)}」`);
        // (b) 이 쪽에서 아직 아무도 «여럿»으로 불리지 않았는데 They로 문장을 연다 — 누구인지 알 길이 없다.
        else if (/^(They|Their|Them)\b/.test(t) && !grouped) orphanThey.push(`p${i + 1} 「${t.slice(0, 46)}」`);
        if (NAMES_GROUP.test(t)) grouped = true;
        if (/\b(he|she|him|his|hers)\b/.test(t)) hePron.push(`p${i + 1} 「${t.slice(0, 46)}」`);
      });
    });
    /* [조사 토큰 2026-09-01 · 렌더 전수에서 발견] `{주인공:이는}`은 **한국어에서만** 조사다.
       영어 판에 남으면 josa()가 음역 이름 뒤에 한글을 붙여 「Byeoli이는 looked at the nest quietly.」가 된다.
       실측: nature-s0B 4줄 · friendship-s0B 1줄. 엔진 쪽 방어(companionBook의 dropJosa)와 한 쌍이다 —
       엔진은 라이브를 지키고, 이 게이트는 «다음 번역이 또 넣는 것»을 막는다. */
    const josaTok: string[] = [];
    pages.forEach((pg, i) => {
      for (const m of pg.matchAll(/\{주인공:[^}]*\}/g)) josaTok.push(`p${i + 1} 「${m[0]}」`);
    });
    if (josaTok.length) kept.push({ level: "BLOCK", gate: "조사 토큰", detail: `조사는 한국어 전용 — ${input.language} 판에선 {주인공}만 쓴다: ${josaTok.slice(0, 4).join(" · ")}${josaTok.length > 4 ? ` 외 ${josaTok.length - 4}` : ""}` });
    /* [이름 두 번 2026-09-01 · 편집장 지적] 「Byeoli rolled up Byeoli's sleeves」.
       대명사를 못 쓰니(성별 미상) 소유격 자리에 이름을 또 넣은 것인데, 소리 내어 읽으면 사람이 둘이다.
       영어는 제 몸·제 옷에 소유격을 안 써도 된다 — 「rolled up **both** sleeves」. 실측 10문장·24자리. */
    const twiceInLine: string[] = [];
    /* p1 첫 문장이 전치사구로 열린다 — 「In front of the sky candy castle, …」.
       그림책 첫 줄은 주어가 먼저 서야 한다(편집장 지적). 첫 쪽 첫 줄만 본다. */
    const openPhrase: string[] = [];
    pages.forEach((pg, i) => {
      pg.split("\n").forEach((l, li) => {
        const t = l.trim();
        if (/\{주인공\}[^\n]*\{주인공\}['’]s/.test(t)) twiceInLine.push(`p${i + 1} 「${t.slice(0, 46)}」`);
        if (i === 0 && li === 0 && /^(In|On|At|Under|Over|Behind|Next to|Beside|Near|In front of)\b[^.!?]*,/.test(t)) {
          openPhrase.push(`p1 「${t.slice(0, 52)}」`);
        }
      });
    });
    /* [끝 부호 2026-09-01 · 원어민 판정] 줄이 문장부호 없이 끝나면 그림책 지면에 문장이 안 닫힌 채 나온다.
       실측: 마침표 누락 10줄 + 앞줄이 쉼표로 끝나고 다음 줄이 대문자 And/But로 여는 자리 7곳.
       (한국어 판은 어미로 닫히니 이 검사는 다른 언어 전용이다.) */
    const openEnd: string[] = [];
    pages.forEach((pg, i) => {
      const L = pg.split("\n").map((x) => x.trim());
      L.forEach((t, j) => {
        if (!t || t.length <= 10 || /%/.test(t)) return;
        if (!/[.!?…”"’']$/.test(t)) openEnd.push(`p${i + 1} 「${t.slice(0, 44)}」`);
        else if (/,$/.test(t) && /^(And|But|Then)\b/.test(L[j + 1] ?? "")) openEnd.push(`p${i + 1} 「${t.slice(0, 30)}」+「${(L[j + 1] ?? "").slice(0, 16)}」`);
      });
    });
    if (openEnd.length) kept.push({ level: "BLOCK", gate: "끝 부호", detail: `문장이 안 닫힌 줄 — ${openEnd.slice(0, 3).join(" · ")}${openEnd.length > 3 ? ` 외 ${openEnd.length - 3}` : ""}` });
    /* [형용사가 부사 자리 2026-09-01] `rode steady`·`piled up soft`·`smiled bright`.
       영어에서 이 자리는 부사다 — 그림책이라도 틀린 것은 틀린 것이다(원어민 판정). */
    const flatAdv: string[] = [];
    const FLAT = /\b(spun|smiled|rode|piled|walked|ran|jumped|played|sang|moved|sat|stood|flew|rolled)\b(?:\s+up)?\s+(strong|proud|steady|soft|quiet|quick|slow|happy|nice|neat|careful|joyful|gentle)\b(?!\w)/i;
    pages.forEach((pg, i) => pg.split("\n").forEach((l) => { const m = FLAT.exec(l.trim()); if (m) flatAdv.push(`p${i + 1} 「${m[0]}」`); }));
    if (flatAdv.length) kept.push({ level: "BLOCK", gate: "형용사가 부사 자리", detail: `-ly를 붙이거나 문장을 고친다: ${flatAdv.slice(0, 3).join(" · ")}` });
    if (twiceInLine.length) kept.push({ level: "BLOCK", gate: "이름 두 번", detail: `한 줄에 이름+소유격 — 소유격을 없앤다(both sleeves / sat up tall): ${twiceInLine.slice(0, 3).join(" · ")}` });
    if (openPhrase.length) kept.push({ level: "WARN", gate: "첫 줄 전치사구", detail: `그림책 첫 문장은 주어가 먼저 선다 — ${openPhrase.join(" · ")}` });
    if (heroPron.length) kept.push({ level: "BLOCK", gate: "주인공 대명사", detail: `주인공은 성별을 모른다 — 대명사 대신 이름을 반복한다: ${heroPron.slice(0, 4).join(" · ")}${heroPron.length > 4 ? ` 외 ${heroPron.length - 4}` : ""}` });
    if (orphanThey.length) kept.push({ level: "BLOCK", gate: "주인 없는 They", detail: `그 쪽에서 아무도 이름으로 안 불렸는데 They로 연다 — 누구인지 안 보인다: ${orphanThey.slice(0, 4).join(" · ")}${orphanThey.length > 4 ? ` 외 ${orphanThey.length - 4}` : ""}` });
    if (hePron.length) kept.push({ level: "WARN", gate: "he/she 확인", detail: `주인공에게 붙었으면 반려 — ${hePron.slice(0, 3).join(" · ")}` });
    kept.push({
      level: "WARN", gate: "검수 계약",
      detail: `${input.language} 판 — 한국어 전용 검사 ${dropped}건을 **안 봤다**(분량·어미·부사·의성어·부록 낱말). 그 언어 기준은 실측 전이다`,
    });
    return kept;
  }

  return out;
}

/**
 * 책 **사이** 검사 — 한 권만 봐서는 안 보이는 결함.
 *
 * BLOCK 2-c가 한 권 안의 이웃 쪽을 보는 동안, 32권이 죄다 "이제 갈 시간이었어요."로
 * 13장을 열고 있었다(편집장 지적 2026-08-04). 한 권씩 보면 전부 통과한다.
 *
 * 13장(회수)만 본다 — 여기는 각 책이 **제 감정을 착지시키는** 자리라 겹치면 템플릿으로 읽힌다.
 * p1·p2·p7·p14·p15는 같은 시드 안에서 **일부러** 공유하므로 대상이 아니다.
 */
export function checkCorpus(
  rawBooks: Array<{ label: string; pages: string[] }>,
  /**
   * 회수 쪽 번호. **기본값이 진실**(그 장수의 앵커) — 인자는 «회수가 없는 장수»의 분기를
   * 상수를 뒤집지 않고도 테스트가 밟게 하려고 열어 둔 자리다. 프로덕션은 안 넘긴다.
   */
  opts?: { circleBack?: number | null; pageCount?: number },
): Finding[] {
  // 전환기에는 «저작 중인 장수»가 라이브 계약과 다르다 — 명시가 없으면 라이브 계약이다.
  const expected = opts?.pageCount ?? STORYBOOK_PAGE_COUNT;
  const books = rawBooks.map((b) => ({ ...b, pages: b.pages.map(normalizeQuotes) }));
  const out: Finding[] = [];

  // ── BLOCK 0. 장수 — 무음 봉인 (10장 전환 Phase 1 · ADR-0047) ──
  // 아래 두 검사는 **쪽 번호로** 책을 집는다(회수 쪽·작별 쪽). 장수가 다른 책은 그 자리가
  // `undefined`라 `if (!first) continue`로 조용히 빠졌다 — 10장 후보 48권을 통째로 넣어도
  // «중복 0건»이 뜬다. 그건 «안 겹친다»가 아니라 «한 권도 안 봤다»다. 이제 명시 실패로 낸다.
  const sized = books.filter((b) => {
    if (b.pages.length === expected) return true;
    out.push({
      level: "BLOCK", gate: "장수",
      detail: `${b.label} — ${b.pages.length}장(계약 ${expected}장). 쪽 번호로 집는 대조에서 이 권은 빠진다`,
    });
    return false;
  });

  // ── 회수 쪽 첫 줄 — 책 간 중복 차단 ──
  // 🔴 10장 골격엔 회수 쪽이 **없다**(ADR-0047 — 옛 p13 폐지). 벌거벗은 CIRCLE_BACK_PAGE(=13)를
  //    읽으면 10장에서 `pages[12]`가 undefined라 `first`가 빈 값이 되고, 이 게이트가
  //    **한 권도 안 보고 조용히 통과**한다. 대상이 없다는 사실은 말하게 한다.
  const circleBack = opts && Object.prototype.hasOwnProperty.call(opts, "circleBack")
    ? (opts.circleBack ?? null)
    : anchorsFor(expected).circleBack;
  if (circleBack === null) {
    out.push({
      level: "WARN",
      gate: "회수 쪽 첫 줄 중복",
      detail: `${expected}장 골격엔 회수 쪽이 없다 — 이 게이트는 대상이 없어 건너뛴다(무음 통과 아님)`,
    });
  } else {
    const byOpener = new Map<string, string[]>();
    for (const b of sized) {
      const first = (b.pages[circleBack - 1] ?? "").split("\n")[0]?.trim();
      if (!first) continue;
      byOpener.set(first, [...(byOpener.get(first) ?? []), b.label]);
    }
    for (const [opener, labels] of byOpener) {
      if (labels.length > 1) {
        out.push({
          level: "BLOCK",
          gate: `${circleBack}장 첫 줄 중복`,
          detail: `"${opener}" — ${labels.join(", ")}`,
        });
      }
    }
  }

  // ── 마지막 쪽(작별) 첫 줄 — 테마 간 중복 차단 (구조 기준 §3-③·§5 · 2026-08-05) ──
  // "저녁빛이 내려앉았어요…잘 자!"가 전 테마 공용 틀이었다(편집장 지적 "마지막 페이지도 그렇고").
  // 클로징은 테마 전용 문형이므로 **다른 테마끼리** 같은 첫 줄이면 템플릿이 새는 것이다.
  // 같은 테마 안(특히 같은 시드 A/B)의 공유는 저작 재량으로 남긴다.
  const byFarewell = new Map<string, Set<string>>();
  for (const b of sized) {
    const first = (b.pages[expected - 1] ?? "").split("\n")[0]?.trim();
    if (!first) continue;
    const theme = b.label.split(/[\s.]/)[0];
    byFarewell.set(first, (byFarewell.get(first) ?? new Set()).add(theme));
  }
  for (const [opener, themes] of byFarewell) {
    if (themes.size > 1) {
      out.push({
        level: "BLOCK", gate: `${expected}장 첫 줄 테마 간 중복`,
        detail: `"${opener}" — ${[...themes].join(", ")}`,
      });
    }
  }
  return out;
}

// ── CLI ─────────────────────────────────────────────────────────────────────
function pagesFromRepo(theme: string, seed: number, branch: number): { pages: string[]; background: string } | null {
  const bg = paletteV2For(theme)?.backgrounds?.[seed];
  const body = bookBodyProseFor(theme, seed, branch);
  if (!bg || !body) return null;
  const p1 = introProseFor(theme, bg, branch) ?? "";
  const p2 = playProseFor(theme, bg, branch) ?? "";
  return { pages: [p1, p2, ...body].filter(Boolean), background: bg };
}

function report(label: string, findings: Finding[]): boolean {
  const blocks = findings.filter((f) => f.level === "BLOCK");
  const warns = findings.filter((f) => f.level === "WARN");
  const mark = blocks.length ? "❌" : warns.length ? "⚠️ " : "✅";
  console.log(`\n${mark} ${label}  —  차단 ${blocks.length} · 경고 ${warns.length}`);
  for (const f of blocks) console.log(`   ❌ [${f.gate}] ${f.detail}`);
  for (const f of warns) console.log(`   ⚠️  [${f.gate}] ${f.detail}`);
  return blocks.length === 0;
}

// CLI는 직접 실행할 때만 — 테스트가 이 모듈을 import하면 실행되면 안 된다.
const { pathToFileURL } = await import("node:url");
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  if (argv.length === 0) {
    console.log("사용: node scripts/check_book_prose.ts <theme> <seed> <branch> | --file <a.json> | --all | --corpus [dir]");
    process.exit(1);
    }

  let ok = true;
  if (argv[0] === "--file") {
    const { readFileSync } = await import("node:fs");
    // 번역판 후보 JSON은 `language` 필드를 갖고 있다(translate_book_prose가 넣는다).
    const { declaredPageCountOf } = await import("./bookProseFiles.ts");
    const c = JSON.parse(readFileSync(argv[1], "utf8")) as { theme: string; background: string; branch?: 0 | 1; pages: string[]; label?: string; language?: string; expectedPageCount?: number };
    // 🔴 한 권 검사는 **그 파일이 이름으로 밝힌 장수**를 기준으로 한다. 전환기에는 라이브 계약(15)과
    //    저작 중인 규격(10)이 다르고, 라이브 상수로 재면 10장 후보가 내용과 무관하게 «장수» BLOCK을
    //    받아 «차단 0»에 영원히 못 닿는다. 이름이 규격을 안 밝히면 라이브 계약으로 떨어진다.
    const declared = c.expectedPageCount ?? declaredPageCountOf(argv[1]);
    if (declared && declared !== STORYBOOK_PAGE_COUNT) {
      console.log(`ℹ 파일이 밝힌 규격 ${declared}장으로 검사한다 (라이브 계약은 ${STORYBOOK_PAGE_COUNT}장 — 전환 중)`);
    }
    ok = report(`${c.label ?? argv[1]}${c.language && c.language !== "ko" ? ` (${c.language})` : ""}`, checkProse({ ...c, expectedPageCount: declared }));
  } else if (argv[0] === "--corpus") {
    // 후보 디렉터리 전권을 읽어 **책 사이** 결함을 본다.
    const { readFileSync } = await import("node:fs");
    const { BOOK_PROSE_DIR, listProseFiles, proseKeyOf } = await import("./bookProseFiles.ts");
    // `--pages N` = **저작 중인 장수**. 없으면 라이브 계약 — 전환기에는 이 인자가 없으면
    // 10쪽 후보를 «한 권도 안 보고» 초록이 난다(`--file`과 같은 함정, ADR-0047).
    const pi = argv.indexOf("--pages");
    const pageCount = pi > 0 ? Number(argv[pi + 1]) : undefined;
    const dir = argv[1] && !argv[1].startsWith("--") ? argv[1] : BOOK_PROSE_DIR;
    if (pageCount) console.log(`ℹ 저작 중인 규격 ${pageCount}장으로 대조한다 (라이브 계약은 ${STORYBOOK_PAGE_COUNT}장)`);
    const books = listProseFiles(dir, pageCount).map((f) => {
      const d = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { label?: string; pages: string[] };
      return { label: d.label ?? proseKeyOf(f, pageCount), pages: d.pages };
    });
    ok = report(`전권 대조 (${books.length}권)`, checkCorpus(books, pageCount ? { pageCount } : undefined));
  } else if (argv[0] === "--all") {
    const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
    for (const t of THEMES) for (let s = 0; s < 4; s++) for (const b of [0, 1]) {
      const r = pagesFromRepo(t, s, b);
      if (!r) continue;
      ok = report(`${t} s${s}${b ? "B" : "A"}`, checkProse({ theme: t, background: r.background, branch: b as 0 | 1, pages: r.pages })) && ok;
    }
  } else {
    const [t, s, b] = [argv[0], Number(argv[1] ?? 0), Number(argv[2] ?? 0)];
    const r = pagesFromRepo(t, s, b);
    if (!r) { console.error(`저작 없음: ${t} s${s} b${b}`); process.exit(1); }
    ok = report(`${t} s${s}${b ? "B" : "A"} (현행 리포)`, checkProse({ theme: t, background: r.background, branch: b as 0 | 1, pages: r.pages }));
  }
  process.exit(ok ? 0 : 1);
}
