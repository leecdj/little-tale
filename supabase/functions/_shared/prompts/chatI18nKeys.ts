/**
 * chatI18nKeys.ts — 팔레트를 걸어 **번역할 문자열과 그 키**를 뽑는다.
 *
 * ## 왜 손으로 안 적나
 * 챗 표면은 4,000줄이 넘고 에피소드 구조가 테마마다 다르다(골든템플릿 v1/v2 혼재).
 * 목록을 손으로 적으면 반드시 어긋나고, 어긋나면 **조용하다** — 그 문장만 한국어로 나간다.
 * 그래서 목록을 만들지 않고 **팔레트 자체를 진실로 삼아 걸어 다닌다.**
 *
 * ## 키를 정하는 규칙 (둘)
 * ① 그 객체에 `id`가 있으면 **`<id>.<필드>`** — 카드는 전부 id를 갖고 있고, 그 id는
 *    이미 저장된 답(`optionId`)·책 조립·`bookI18n`이 쓰는 계약이라 가장 안정적이다.
 * ② 없으면 **경로 키**(`family.episodes.0.sense`) — 에피소드 버블에는 id가 없다.
 *    경로는 팔레트를 재배열하면 바뀔 수 있는데, 그때는 `chatI18nCoverage.test.ts`가
 *    «저작 JSON에 있는데 팔레트엔 없는 키»로 시끄럽게 잡는다(조용한 드리프트 방지).
 *
 * ## 무엇을 안 뽑나 (챗에 안 나오는 것)
 * 책 조각·이미지 지시·조립 소품은 챗이 읽지 않는다. 뽑으면 번역 비용만 늘고
 * 어휘 게이트가 엉뚱한 낱말로 오염된다.
 */
import { PALETTES_V2, goalPairForSeed, poolFor } from "./companionPalette.ts";

/** 챗이 읽지 않는 필드 — 책·이미지·조립 전용. */
const NOT_CHAT = new Set([
  "id",
  "bookFrag", "bookIntro", "bookEnding",   // 책 본문 (bookI18n 담당)
  "titles",                                 // 제목 추천 (bookI18n 담당)
  "art",                                    // 조력자 초상 지시
  "item",                                   // 책 조립 소품 명사
  "crisis",                                 // factPack·이미지용 (챗은 crisisIntro/Question을 쓴다)
  "helpee",                                 // 캐스트·초상 (helpeeName은 bookI18n 담당)
  "crisisPick", "crisisSingle",             // 인덱스
  /**
   * 🔴 `humanForm`은 **enum**이다(`"kin" | "peer"`) — 초상 생성이 `=== "kin"`으로 비교한다.
   *    번역하면 그 비교가 조용히 깨진다("kin" → "family member"). 문장처럼 생겼다고 문장이 아니다.
   *    (2026-08-31 어휘 게이트가 `kin`을 «어려운 낱말»로 지목해서 드러났다.)
   */
  "humanForm",
]);

export type ChatI18nEntry = {
  /** 번역 테이블의 키. */
  key: string;
  /** 지금 한국어 원문. */
  ko: string;
  /** 어디서 왔는지 — 검수표에서 «이게 어느 턴 문장인가»를 보여 준다. */
  path: string;
};

/** 문자열 하나가 챗에 나오는가 — 빈 문자열은 거른다. */
function isChatText(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

/**
 * 🔴 **키 규칙의 유일한 구현.**
 *
 * 뽑는 쪽(생성기·검수표)과 쓰는 쪽(렌더러)이 키를 **각자** 계산하면 언젠가 어긋나고,
 * 어긋나면 조용하다 — 그 문장만 한국어로 나간다. 그래서 둘 다 이 함수를 통과한다.
 * 뽑을 때는 `fn`이 원문을 그대로 돌려주고, 쓸 때는 번역문을 돌려준다. 경로 계산은 하나다.
 *
 * @param fn (key, ko, path) → 그 자리에 넣을 문자열
 */
export function mapChatStrings<T>(
  node: T,
  path: string,
  fn: (key: string, ko: string, path: string) => string,
  ownerId?: string,
): T {
  if (Array.isArray(node)) {
    // 원소가 하나도 안 바뀌었으면 **원래 배열을 그대로** 돌려준다.
    // `map`은 언제나 새 배열을 만드는데, 그러면 «안 바뀐 것»을 상위가 «바뀐 것»으로 읽는다.
    let touched = false;
    const mapped = node.map((v, i) => {
      const childPath = `${path}.${i}`;
      // 🔴 **배열 원소가 문자열인 경우를 반드시 여기서 잡는다.**
      //   재귀에 맡기면 문자열은 «객체가 아니다»로 걸러져 조용히 지나간다 —
      //   실제로 그렇게 goalResults·glimpses·echoes·backgrounds·greetings가 통째로 빠졌었다
      //   (2026-08-31, `chatI18nWiring.test.ts`가 370종으로 잡아냄).
      const got = isChatText(v) ? fn(childPath, v, childPath) : mapChatStrings(v, childPath, fn, ownerId);
      if (got !== v) touched = true;
      return got;
    });
    return (touched ? mapped : node) as unknown as T;
  }
  if (node === null || typeof node !== "object") return node;

  const obj = node as Record<string, unknown>;
  // id를 가진 객체(카드)는 여기서부터 **자기 id**를 키 앞머리로 쓴다 — 재배열에 안 흔들린다.
  const selfId = typeof obj.id === "string" ? obj.id : undefined;
  const id = selfId ?? ownerId;

  const next: Record<string, unknown> = {};
  let changed = false;
  for (const [field, v] of Object.entries(obj)) {
    if (NOT_CHAT.has(field)) { next[field] = v; continue; }
    const childPath = `${path}.${field}`;
    if (isChatText(v)) {
      const key = selfId ? `${selfId}.${field}` : childPath;
      const got = fn(key, v, childPath);
      next[field] = got;
      if (got !== v) changed = true;
    } else {
      const got = mapChatStrings(v, childPath, fn, id);
      next[field] = got;
      if (got !== v) changed = true;
    }
  }
  // 바뀐 게 없으면 **원래 객체를 그대로 돌려준다** — 한국어 경로에서 새 객체를 만들지 않는다.
  return (changed ? next : node) as T;
}

/**
 * 팔레트 전체를 걸어 번역 대상을 낸다. 순수 함수 — 같은 팔레트면 같은 목록이다.
 * 생성기(`scripts/gen_chat_i18n.ts`)와 커버리지 테스트가 **이 하나**를 함께 쓴다.
 */
export function walkChatStrings(): ChatI18nEntry[] {
  const out: ChatI18nEntry[] = [];
  const seen = new Set<string>();
  for (const [theme, palette] of Object.entries(PALETTES_V2)) {
    mapChatStrings(palette, theme, (key, ko, path) => {
      if (!seen.has(key)) { seen.add(key); out.push({ key, ko, path }); }
      return ko;                       // 뽑기만 한다 — 팔레트를 안 바꾼다
    });
  }
  return out;
}

/**
 * **질문 슬롯에 꽂히는 카드들** — `Should we ___, or ___?` 자리에 들어가는 카드.
 *
 * ## 왜 따로 세나
 * 영어에는 한국어의 `-기 → -ㄹ까` 같은 어미 변환이 없다. 그래서 이 자리에 들어가는 카드는
 * **동사원형구(`qFrag`)가 반드시 있어야** 한다 — 없으면 과거형 `value`가 그대로 꽂혀
 * «Should we tiptoed past the sofa?»가 된다(reviewer 지적 2026-08-31).
 *
 * ## 범위를 «한국어에 qFrag가 있는 카드»로 잡으면 안 된다
 * 초판 게이트가 그렇게 잡았는데, 그건 **우연히** 맞았다 — 지금 팔레트에서 두 집합이
 * 겹칠 뿐이고, 팔레트가 바뀌면 조용히 어긋난다. 그래서 렌더러가 실제로 먹이는 것과
 * **같은 출처**에서 센다.
 *
 * ⚠️ `companionTemplates.ts`에서 `qf(...)` 호출부를 늘리면 **여기도 함께 고친다.**
 *    지금은 두 곳: Q3 목표 폴백(goals) · Q6 목적지 질문(advance 풀).
 */
export function questionSlotCardIds(): Set<string> {
  const ids = new Set<string>();
  for (const theme of Object.keys(PALETTES_V2)) {
    for (let seed = 0; seed < 4; seed++) {
      for (const o of goalPairForSeed(theme, seed)) ids.add(o.id);   // Q3 목표 폴백
    }
    for (const o of poolFor(theme, "advance")) ids.add(o.id);        // Q6 목적지 질문
  }
  return ids;
}
