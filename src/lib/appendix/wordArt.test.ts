import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { wordArtSrc, journeyArtSrc } from "./wordArt.ts";
import { readFileSync } from "node:fs";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import { allWordEntries } from "./wordDictionary.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyConstants.ts";
import { EN_DISTINCTIVE } from "./wordDictionaryEn.ts";
import {
  bookBodyProseFor, introProseFor, playProseFor,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.ts";
import {
  bookBodyProseFor as bookBodyProseEn, introProseFor as introProseEn, playProseFor as playProseEn,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.en.ts";

const PUBLIC = resolve(import.meta.dirname, "../../../public");
const fileFor = (src: string) => resolve(PUBLIC, src.replace(/^\//, ""));

/**
 * 그림 저작이 끝난 테마. 6테마 전량(2026-08-04) — friendship 파일럿 뒤 나머지 5테마 104장.
 * 새 테마가 생기면 그림을 구운 뒤 여기 한 줄을 추가한다.
 */
const ART_DONE_THEMES: Record<string, string[]> = {
  nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
};

/**
 * 그 테마에서 선택기가 **실제로** 뽑는 낱말 전부.
 *
 * 🔴 **런타임이 부르는 방식 그대로 부른다**(2026-09-01 검수 지적으로 고침).
 *
 * 종전엔 `(분기 b의 풀, 키 …/b)`만 돌렸다. 그런데 런타임은 분기를 몰라서
 * **키는 늘 `…/0`이면서 풀은 그 책 본문으로 걸러진다**(`PreviewStory`가 `branch: 0` + `prose`).
 * `pick()`이 해시라 키가 같아도 풀이 다르면 다른 다섯이 나오므로, 그 조합에서만 뽑히는 낱말이
 * 생긴다 — 실측 **20개였고 전부 그림이 없었다.** 게이트는 초록이었다. 자가 달랐기 때문이다.
 *
 * 그래서 세 경로를 전부 센다:
 *   ① 본문 없이 분기 0·1 — 로딩 중 폴백과 `DesignPreview`(여기는 분기를 넘긴다)
 *   ② 라이브 장수의 그 분기 책 본문 — 지금 아이가 받는 경로
 *   ③ 10장 후보 본문 — 컷오버를 눌렀을 때의 경로
 * 그리고 영어 사전이 있는 배경은 영어로도 한 번 더 돈다(그림을 id로 공유한다).
 */
/**
 * 🔴 **언어마다 그 언어의 산문을 읽는다**(2026-09-01 검수 지적으로 고침).
 * 처음엔 `language: "en"`으로 부르면서 **한국어 산문**을 넘겼다 — 영어 낱말이 한국어 글에
 * 있을 리 없으니 필터가 즉시 폴백해, 영어의 진짜 prose 경로가 **한 번도 실행되지 않았다.**
 * 초록이었지만 영어는 검사 밖이었다. 이 파일에서 두 번째로 같은 종류의 결함이다.
 */
const PROSE_DIR = "docs/content/book-prose-candidates";
const liveBook = (theme: string, bg: string, seed: number, branch: 0 | 1, lang: string) => {
  const [intro, play, body] = lang === "en"
    ? [introProseEn(theme, bg, branch), playProseEn(theme, bg, branch), bookBodyProseEn(theme, seed, branch)]
    : [introProseFor(theme, bg, branch), playProseFor(theme, bg, branch), bookBodyProseFor(theme, seed, branch)];
  const s = [intro, play, ...(body ?? [])].filter(Boolean).join(" ");
  return s.length ? s : null;
};
const candidateBook = (theme: string, seed: number, branch: 0 | 1, count: number, lang: string): string | null => {
  try {
    const dir = lang === "en" ? `${PROSE_DIR}/en` : PROSE_DIR;
    const f = `${dir}/${theme}-s${seed}${branch === 0 ? "A" : "B"}-${count}p.json`;
    return (JSON.parse(readFileSync(f, "utf8")).pages as string[]).join(" ");
  } catch { return null; }
};

function reachable(theme: string, bgs: string[]) {
  const m = new Map<string, ReturnType<typeof allWordEntries>[number]>();
  const take = (set: ReturnType<typeof selectAppendixWords>) => {
    if (set) for (const w of set.all) m.set(w.id, w);
  };
  bgs.forEach((bg, seed) => {
    const langs = EN_DISTINCTIVE[`${theme}/${bg}`] ? ["ko", "en"] : ["ko"];
    for (const language of langs) {
      for (const branch of [0, 1] as const) {
        take(selectAppendixWords({ theme, background: bg, branch, language }));            // ①
        const live = liveBook(theme, bg, seed, branch, language);                          // ②
        if (live) take(selectAppendixWords({ theme, background: bg, branch: 0, language, prose: live }));
        const p10 = candidateBook(theme, seed, branch, 10, language);                      // ③
        if (p10) take(selectAppendixWords({ theme, background: bg, branch: 0, language, prose: p10 }));
      }
    }
  });
  return [...m.values()];
}

test("경로 규칙 — id가 곧 파일명이다", () => {
  assert.equal(wordArtSrc("d-play-songmaeum"), "/assets/appendix/d-play-songmaeum.webp");
  assert.equal(journeyArtSrc(3), "/assets/appendix/journey-3.webp");
});

test("여정 삽화 번호는 1~5로 물린다 — 슬롯이 늘어도 404가 안 난다", () => {
  assert.equal(journeyArtSrc(0), "/assets/appendix/journey-1.webp");
  assert.equal(journeyArtSrc(9), "/assets/appendix/journey-5.webp");
});

test("여정 삽화 5장이 실제로 있다", () => {
  const missing = [1, 2, 3, 4, 5].filter((n) => !existsSync(fileFor(journeyArtSrc(n))));
  assert.deepEqual(missing, [], "없는 여정 삽화");
});

/**
 * 🔴 **이 게이트가 "138장만 굽는다"는 결정을 지킨다.**
 *
 * 선택기가 뽑지 않는 낱말은 굽지 않기로 했다(결정 2-A, 2026-08-04). 그 절약이 성립하려면
 * **뽑히는 것에는 반드시 그림이 있어야** 한다. 선택기 키가 바뀌어 도달 범위가 넓어지는 순간
 * 여기가 붉어진다 — 그때 다시 실측할 필요 없이 목록이 그대로 나온다.
 */
test("저작이 끝난 테마는 도달 가능한 낱말 전부에 그림이 있다", () => {
  for (const [theme, bgs] of Object.entries(ART_DONE_THEMES)) {
    const missing = reachable(theme, bgs)
      .filter((w) => !existsSync(fileFor(wordArtSrc(w.id))))
      .map((w) => `${w.id}(${w.word})`);
    assert.deepEqual(missing, [], `${theme}: 그림 없는 도달 낱말`);
  }
});

/**
 * 🔴 절약의 반대쪽 — **굽지 않기로 한 것을 굽지 않았는지**도 지킨다.
 * 6테마가 다 저작된 지금, 도달 불가 낱말이 0이 되면 "138장만"이라는 결정 자체가 사라진 것이다.
 * 실측(2026-08-04): 사전 250 · 도달 138 · 도달 불가 112.
 *
 * [분기 사전 2026-08-04] 138 → **137**. 목표에 매달린 표제어(네잎클로버=A · 둥지=B · 고슴도치=A)에
 *   분기 꼬리표를 달자 그 분기의 풀 크기가 10 → 9로 줄었고, 선택기가 풀 크기로 보폭을 정하므로
 *   **뽑히는 낱말이 통째로 바뀌었다**. 새로 도달한 둘(아슬아슬·풀숲)은 그림을 구웠고,
 *   도달 불가로 내려간 셋은 그림이 남아 있다(지워도 되지만 되돌릴 때를 위해 둔다).
 *   ⚠️ 사전 풀을 건드리면 그림 규모가 따라 움직인다 — 이 래칫이 그걸 잡으라고 있다.
 *
 * [교차목표 정리 2026-08-05 · ADR-0038] 137 → **140**. 책에서 안 고른 목표의 인물·물건을 걷어내면서
 *   그 표제어 21개에 분기 꼬리표를 달았고, 줄어든 분기 풀을 9개까지 채우려고 표제어 13개를 새로
 *   저작했다(사전 250 → 263). 사전을 건드릴 때마다 보폭이 바뀌어 도달 범위가 움직였고,
 *   **세 라운드에 걸쳐 그림 22장을 새로 구웠다**(gen_appendix_art.ts 하단 세 블록).
 *   래칫이 세 번 다 잡았다 — 이 게이트가 없었으면 부록에 그림 없는 낱말이 조용히 실렸다.
 *   ⚠️ 곁가지 계약 둘도 같이 움직인다: 분기마다 고유어 **9개 이상**(wordDictionary.test.ts)과
 *      경로마다 3음절+ **3개 이상**(U9). 표제어를 뺄 땐 그 둘도 같이 본다.
 * [모험 산문 정합 재정렬 2026-08-28] 140 → **142**. 모험 v3 재저작·편집장 검수 종결본에 맞춰
 *   4배경 풀을 재정렬했다(신규 26·삭제 9·분기 태그 재배치 — wordDictionary.ts 블록 주석).
 *   새로 도달한 16낱말은 gen_appendix_art.ts 4라운드 블록으로 구웠다. 래칫이 네 번째로 잡았다.
 * [우정·가족 산문 정합 재정렬 2026-08-28] 142 → **144**. 우정(검수 종결본)·가족(단계 신설 전에 지나간
 *   테마) 8배경 풀을 산문 실재로 다시 짰다(신규 60여·삭제 35·분기 태그). 새로 도달한 41낱말을
 *   5라운드 블록으로 구웠다. 래칫이 다섯 번째로 잡았다.
 * [부록 A′ 이관 2026-09-01] 144 → **228**. 두 가지가 겹쳐 늘었다.
 *   ⑴ 「범용어」 칸을 없애고 다섯 개 전부를 그 책의 낱말로 바꿨다(편집장 회신) — 한 책이 배경 풀에서
 *      3개가 아니라 **5개**를 뽑는다. 여기까지가 67장(6라운드).
 *   ⑵ 🔴 **그리고 이 함수가 런타임과 다른 자를 쓰고 있었다**(검수 지적). 위 `reachable` 주석 참조 —
 *      런타임의 «키는 0, 풀은 본문으로 거른 것» 조합을 한 번도 안 세고 있었다. 자를 맞추자
 *      **20개가 더 드러났고 전부 그림이 없었다**(7라운드). 게이트는 그동안 초록이었다.
 *   ⑶ 그리고 **영어는 검사되고 있지 않았다**(재검수 지적). `language: "en"`으로 부르면서 한국어
 *      산문을 넘겨 필터가 즉시 폴백했다 — 같은 파일에서 「자가 다르다」가 두 번 났다.
 *      언어별 소스로 고치니 **228 → 238**, 한 장(`a-hill-hwolhwol` 훨훨)이 더 드러났다(8라운드).
 *   ⚠️ 이 수를 손으로 낮춰 통과시키지 말 것 — 낮추는 순간 그림 없는 낱말이 조용히 부록에 실린다.
 */
test("음성 대조 — 사전 전체를 요구하지는 않는다(도달 불가 낱말은 굽지 않는다)", () => {
  const all = allWordEntries();
  const reached = new Set(Object.entries(ART_DONE_THEMES).flatMap(([t, b]) => reachable(t, b).map((w) => w.id)));
  const notReached = all.filter((w) => !reached.has(w.id));
  /**
   * ⚠️ **장수마다 값이 다르다**(10장 컷오버 2026-09-01). 라이브 산문이 짧아지면 그 책에 실재하는
   * 낱말이 줄고, `prose` 필터가 고르는 다섯도 달라진다 — 238(15장) → 236(10장). 줄었다고
   * 그림을 지우지 않는다(15장 벌은 롤백 경로다). 두 값을 다 적어 어느 쪽에서든 «변했다»를 잡는다.
   */
  /* 🔴 [2026-09-02 · 이 수를 한 번 올렸다가 되돌린 기록 — 다음 사람이 같은 유혹에 빠지지 않도록]
     마법 반짝 연못의 표제어를 「시들시들」→「꾸벅꾸벅」으로 옮기고 산문을 «시듦»→«잠듦»으로
     되돌렸다. 그러자 이 수가 236 → 237이 됐다. 교체는 −1·+1이라 순증 0이어야 하는데 +1이었다.
     나는 그 이유를 못 짚은 채 **237로 올려 통과시켰다.** 안전 근거로 「그림 커버리지가 초록」을
     들었지만 그건 **왜 변했는지를 설명하지 못한다.**
     검수가 실행으로 답을 찾았다 — **영어 산문 테이블을 재생성하지 않았다**
     (`gen_book_prose.ts`는 한국어만, 영어는 `--lang en`이 따로다). 그래서 영어 책은 여전히
     「wilted / droopy」였고, 그 stale한 문자열이 도달 집합을 하나 늘리고 있었다.
     `--lang en`을 돌리자 **236으로 돌아왔다** — 교체는 정말로 순증 0이었다.
     ⚠️ 그러므로 이 수가 낯설게 나오면 **수가 틀린 것이 아니라 내가 무언가를 안 돌린 것이다.**
     올리는 것도 낮추는 것만큼 위험하다 — 올리는 순간 «왜»가 영영 안 물어진다. */
  /* 🔴 [2026-09-04 · 10장 값을 236 → 238로 올린 기록 — 위 경고대로 «왜»를 먼저 답한다]
     이음말 감사 반영으로 한국어 24줄 머리에 「그때·그러자·그리고·그러고는」이 붙었다.
     `pick()`이 해시라 **산문이 바뀌면 거르고 남은 풀에서 다른 낱말이 뽑힌다.**
     실측 대조(전/후 도달 집합 diff): 새로 도달 2 · 사라진 것 **0**.
       · `a-hill-binjari`(빈자리) — 그림이 없어 커버리지 게이트가 붉었다. 레시피를 저작해 구웠다.
       · `a-hill-jogakdeul`(조각들) — 이미 그림이 있었다.
     한국어·영어 산문 테이블을 **둘 다** 재생성한 뒤 잰 값이다(`--lang en` 포함 —
     안 돌리면 stale한 영어가 도달 집합을 부풀린다, 2026-09-02 기록 참조).
     ⚠️ 커버리지 게이트가 초록인 것이 이 수의 안전 근거다 — 수만 올리고 그림을 안 채우면
        그림 없는 낱말이 조용히 부록에 실린다. */
  /* 🔴 [2026-09-05 · ADR-0054 — 238 → 244로 올린 기록. 위 경고대로 «왜»를 먼저 답한다]
     영어 「범용어」 칸을 없애고(ADR-0054) 그 열 낱말을 **그 책 산문에 실제로 나오는 배경 풀**
     23곳에 63건으로 꽂았다. 그리고 **그림 없는 id 10개를 영어 풀에서 통째로 뺐다.**
     풀 크기가 바뀌면 `pick()`의 보폭이 바뀌므로 **뽑히는 다섯이 통째로 달라진다** —
     이 래칫이 잡으라고 있는 바로 그 움직임이다.
     실측 대조(전/후 도달 집합 diff): **새로 도달 24 · 사라진 것 13**.
     그 뒤 Phase 2(재매핑 8건 + 운 가족 5 신설)로 보폭이 한 번 더 움직여 **244 → 243**이 됐다.
     줄어든 방향이므로 그림 없는 낱말이 새로 도달할 위험은 없다(커버리지 게이트가 근거).
       · 새로 도달한 24개는 **전부 그림이 이미 있다**(굽지 않았다 — 0장).
       · 사라진 13개의 그림은 남긴다(되돌릴 때를 위해. 선례와 같은 처리).
     ⚠️ 안전 근거는 이 수가 아니라 **커버리지 게이트가 초록인 것**이다
        (「전 책이 뽑는 낱말에 그림 파일이 실재한다」 — 이 커밋에서 통과 확인).
        수만 올리고 그림을 안 채우면 그림 없는 낱말이 조용히 부록에 실린다. */
  /* 🔴 [2026-09-22 · nature s0A 외부 재저작 파일럿 반영 — 243 → 244. 위 경고대로 «왜»를 먼저 답한다]
     자연 시냇가 s0A 한 권의 한국어·영어 산문을 재저작했다(외부 세션 1단 창작 + 내부 2단 계약 수선).
     `pick()`이 해시라 산문이 바뀌면 같은 풀에서 다른 다섯이 뽑힌다 — 표제어 13종은 전부
     산문에 살렸으므로(wordDictionary 게이트 초록) 풀 자체는 그대로고, 보폭만 움직였다.
     한국어·영어 산문 테이블을 **둘 다** 재생성한 뒤 잰 값이다(`--lang en` 포함).
     실측 대조(전/후 도달 집합 diff): 새로 도달 **1** · 사라진 것 **0**.
       · `n-stream-clover`(four-leaf clover, 영어 경로) — **그림이 이미 있다**(굽지 않았다 — 0장).
     ⚠️ 안전 근거는 이 수가 아니라 **커버리지 게이트가 초록인 것**이다. */
  /* 🔴 [2026-10-02 · 마법 8권 자유 재저작 — 244 → 243. 위 경고대로 «왜»를 먼저 답한다]
     마법 8권의 한국어·영어 산문을 재저작했다. `pick()`이 해시라 **산문이 바뀌면 같은 풀에서
     뽑히는 다섯이 달라진다** — 표제어는 전부 본문에 살아 있고(게이트 초록) 풀도 그대로이며,
     움직인 것은 보폭뿐이다. 한국어·영어 테이블을 **둘 다** 재생성한 뒤 잰 값이다(`--lang en` 포함).
     실측 대조(전/후 도달 id 집합 diff): **새로 도달 0 · 이탈 1**.
       · 이탈 = `m-pond-hangaunde`(middle) — 영어 경로에서만 뽑히던 낱말이고, 그 그림은 남긴다
         (되돌릴 때를 위해 — 선례와 같은 처리).
       · `m-pond-jeomanchi`·`m-pond-kkubeok`은 **이탈이 아니라 언어 교차**다(영어로 뽑히던 것이
         한국어로 뽑힌다) — 도달 집합에는 그대로 있다.
     ⚠️ 줄어든 방향이므로 그림 없는 낱말이 새로 도달할 위험은 없다. 안전 근거는 이 수가 아니라
        **커버리지 게이트가 초록인 것**이다(이 커밋에서 통과 확인). */
  /* 🔴 [2026-10-04 · 자연 7권 + 가족 8권 자유 재저작 — 243 → 238. 위 경고대로 «왜»를 먼저 답한다]
     두 테마의 한국어·영어 산문을 재저작했다. `pick()`이 해시라 산문이 바뀌면 같은 풀에서 뽑히는
     다섯이 달라진다 — 표제어는 전부 본문에 살아 있고(게이트 초록) 풀도 그대로이며, 보폭만 움직였다.
     한국어·영어 테이블을 **둘 다** 재생성한 뒤 잰 값이다(`--lang en` 포함).
     실측 대조(전/후 도달 id 집합 diff): **신규 도달 1 · 이탈 7**(순 −6).
       · 신규 = `n-hill-ungdeongi`(웅덩이) — **그림이 이미 있다**(굽지 않았다 — 0장).
       · 이탈 7(f-bed-byeolbit·f-bed-ibul·f-kitchen-noreut·f-kitchen-obeun·f-sofa-gominhyeong·
         f-sofa-salgeum·f-yard-deodeumi)의 그림은 **남긴다**(되돌릴 때를 위해 — 선례와 같은 처리).
       · 그 밖의 diff 줄은 이탈이 아니라 **언어 교차**다(영어로 뽑히던 것이 한국어로 뽑힘).
     ⚠️ 신규 도달이 있으므로 이 수의 안전 근거는 **커버리지 게이트가 초록인 것**이다
        (그림 2장 실재를 파일로 확인 + 이 커밋에서 게이트 통과). */
  /* 🔴 [2026-10-05 · 모험 8권 자유 재저작 — 237 → 235. 위 경고대로 «왜»를 먼저 답한다]
     모험 8권의 한국어·영어 산문을 재저작했다(편집장 전권 채택). `pick()`이 해시라 산문이
     바뀌면 같은 풀에서 뽑히는 다섯이 달라진다 — 표제어는 전부 본문에 살아 있고(게이트 초록)
     풀도 그대로이며, 움직인 것은 보폭뿐이다.
     한국어·영어 테이블을 **둘 다** 재생성한 뒤 잰 값이다(`--lang en` 포함 — 안 돌리면
     stale한 영어가 도달 집합을 부풀린다, 2026-09-02 기록).
     실측 대조(전/후 도달 id 집합 diff · origin/main 산문으로 되돌려 「전」을 직접 측정):
       **신규 도달 0 · 이탈 2** — `a-hill-hwolhwol`(훨훨) · `a-hill-yeonjul`(연줄).
       🔴 **두 낱말은 산문에서 사라진 것이 아니다** — s2B 본문에 전·후 똑같이 각 1건 있다(grep 실측).
       즉 내가 지운 것이 아니라 **뽑히는 다섯에서 빠진 것**이다. 그림은 **남긴다**(되돌릴 때를
       위해 — 선례와 같은 처리).
     ⚠️ 신규 도달이 0이므로 그림 없는 낱말이 새로 부록에 실릴 위험은 없다. 그래도 안전 근거는
        이 수가 아니라 **커버리지 게이트가 초록인 것**이다(이 커밋에서 통과 확인). */
  /* 🔴 [2026-10-05 · 우정 8권 자유 재저작 — **235 그대로**. 왜 안 바뀌는지를 답해 둔다]
     우정 8권의 한국어·영어 산문을 재저작했다(편집장 전권 채택). 실측 대조
     (**모험이 머지된 main과 합친 상태에서** 두 생성기를 돌린 뒤 양쪽을 쟀다):
       **전 235 · 후 235** — 이탈 1(`d-picnic-dosirak` 도시락) · 신규 1(`d-picnic-dudungsil` 두둥실).
       `pick()`이 해시라 뽑히는 다섯이 바뀌었지만 **들고 나간 수가 같아 순증 0**이다.
       신규 도달이 1 있으므로 안전 근거는 **커버리지 게이트 초록**이다(이 커밋에서 통과 확인).

     🔴 **이 수를 한 번 235로 잘못 내렸다가 되돌린 기록 — 재는 방법이 틀렸다.**
     `reachable()`은 **생성 테이블**(`companionBookProse(.en)`=라이브)과 **후보 JSON** 양쪽을 읽는다.
     나는 「전」을 재려고 후보 JSON만 origin/main으로 되돌리고 **테이블은 새 산문 그대로** 둔 채
     쟀다. 그 어긋난 상태가 235·238 같은 수를 뱉었고, 나는 그 차이를 「해시 보폭」으로 설명해
     버렸다. **두 상태를 각각 테이블까지 재생성한 뒤** 재니 237 → 237이었다.
     ⚠️ 그러므로 전/후를 잴 때는 **상태마다 `gen_book_prose.ts`와 `--lang en`을 둘 다 돌린 뒤**
     잰다. 그러지 않으면 「한국어는 새것, 라이브는 반쪽」인 유령 상태를 재게 된다.
     ⚠️ 또 하나: **영어 승격 전에 재면 안 된다.** 영어 산문도 도달 집합에 들어가므로,
     한국어만 올린 상태의 수는 아무 것도 뜻하지 않는다.

     📌 모험(#1536)이 먼저 머지되어 237 → 235를 냈고(이탈 2 신규 0), 우정은 그 위에서 순증 0이다.
     🔴 **합산을 짐작하지 않은 것이 맞았다.** 나는 한때 이 수를 「우정이 237→235」로 적었는데
     그건 모험이 안 들어온 브랜치에서 잰 값이었다 — 검수가 「합친 상태의 참값은 235」라고
     지적했고 실제로 그랬다. **브랜치에서 잰 수는 머지된 세상의 수가 아니다.** */
  /* 🔴 [2026-10-09 · 마법 8권 «판정판 복원» — 235 → 236. 위 경고대로 «왜»를 먼저 답한다]
     10-02 라이브 마법본은 편집장이 9/26 판정판에서 본 원고가 아니었다(1차본이 9/28 스크래치 정리로 소실돼
     다시 쓴 원고가 올라갔다). 판정판 원고로 되돌리며 한국어·영어 산문 테이블을 **둘 다** 재생성한 뒤 쟀다.
     실측 대조(main ↔ 이 브랜치, 도달 집합 diff): **새로 도달 2 · 이탈 1**.
       · 새로 도달 `m-pond-hangaunde`(한가운데) — 10-02 교체 때 «이탈»로 빠졌던 낱말이 돌아왔다(그림 있음)
       · 새로 도달 `m-pond-mulgyeol`(물결) — 그림 있음
       · 이탈 `m-pond-kkubeok`(꾸벅꾸벅) — 그림은 남긴다(선례와 같은 처리)
     그림 없는 도달 낱말 0(커버리지 게이트 초록) — 새로 구울 그림 0장. */
  const REACH_BY_COUNT: Record<number, number> = { 15: 243, 10: 236 };
  assert.equal(reached.size, REACH_BY_COUNT[STORYBOOK_PAGE_COUNT],
    "도달 낱말 수가 바뀌었다 — 그림 규모를 다시 재야 한다");
  assert.ok(notReached.length > 0, "도달 불가 낱말이 0이면 이 절약 자체가 성립하지 않는다");
});
