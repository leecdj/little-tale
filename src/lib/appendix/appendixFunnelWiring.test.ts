import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * 🔴 **부록 계측 배선 게이트**(감사 ANL-P0-003 · 2026-08-06).
 *
 * 계측은 **네 곳이 한 쌍**이라 하나만 어긋나도 조용히 죽는다:
 *   ① 클라 타입(`ClientFunnelStage`) ② 서버 화이트리스트(`clientFunnelStages.ts`)
 *   ③ 실제 발사 지점 ④ 읽는 곳(`DASHBOARD.md` 쿼리)
 *
 * ②가 빠지면 서버가 400 "unknown stage"로 거부하는데 `trackFunnel`이 실패를 삼켜서
 * **"계측이 있는 줄 알고 0건"이 쌓인다** — 2026-08-01에 실제로 그랬다.
 * ④가 빠지면 숫자는 쌓이는데 아무도 안 본다(producer만 있고 consumer 0 = orphan).
 *
 * 그래서 넷을 한 테스트가 같이 잡는다. 부록 계측을 지우려면 이 파일이 먼저 붉어진다.
 */

const read = (p: string) => readFileSync(p, "utf8");
const clientStages = read("src/lib/funnelClient.ts");
const serverStages = read("supabase/functions/_shared/clientFunnelStages.ts");
const bus = read("src/lib/appendix/appendixBus.ts");
const preview = read("src/pages/PreviewStory.tsx");
const dashboard = read("docs/DASHBOARD.md");

const STAGES = ["appendix_opened", "appendix_slot_cleared", "appendix_finished"] as const;

/**
 * 🔴 **계기판 짝은 네 단계 전부다**(최종 전수 검수 Important ④ · 2026-10-01).
 *
 * 위 `STAGES`는 「부록 3단」 테스트의 대상이라 그대로 둔다(이름이 정직해야 한다). 계기판
 * 쿼리(④번째 짝)는 `talk_opened`까지 **넷**이 대상이다 — 아래 루프가 셋만 돌던 동안
 * `docs/DASHBOARD.md`에서 속마음질문도달 칸을 지워도 이 스위트가 **초록**이었다. 즉 뒤장을
 * 반 가른 개편의 유일한 분자가 orphan이 되는 길이 열려 있었다(이 파일 머리 주석의 ④ 그대로).
 *
 * ⚠️ 넷은 각각 **다른 짝 집합**을 요구한다: `talk_opened`는 ①클라 ②서버 ③발사 ④계기판을
 *    전부 갖췄지만(아래 두 테스트 + 이 루프), `appendix_slot_cleared`·`appendix_finished`는
 *    플래그 ON에서 **분모가 2슬롯으로 바뀔 뿐** 사라지지 않는다. 그래서 ④는 합집합이다.
 */
const DASHBOARD_STAGES = [...STAGES, "talk_opened"] as const;

test("부록 3단이 클라·서버 양쪽 목록에 있다 — 한쪽만 고치면 전부 400으로 거부된다", () => {
  for (const stage of STAGES) {
    assert.ok(clientStages.includes(`'${stage}'`), `클라 ClientFunnelStage에 ${stage}가 없다`);
    assert.ok(
      serverStages.includes(`"${stage}"`),
      `서버 화이트리스트에 ${stage}가 없다 — trackFunnel이 400을 삼켜 "계측이 있는 줄 알고 0건"이 쌓인다`,
    );
  }
});

/**
 * 발사 지점이 **왜 거기여야 하는가**까지 잠근다.
 *
 * - `opened`는 **읽고 있는 쪽**으로 판정한다. 부록에 들어오는 길이 셋이라(페이지 넘김 ·
 *   읽기 위치 바 · 무대 레일) 손잡이마다 심으면 하나 빠뜨리는 순간 분모가 조용히 작아진다.
 * - `slot_cleared`/`finished`는 **버스의 완주 기록 한 곳**에서 쏜다. 네 장이 전부 그 함수로
 *   모이므로, 활동마다 흩뿌리면 새 활동을 만들 때 빠뜨린다.
 */
test("발사 지점이 손잡이가 아니라 진실의 자리다", () => {
  assert.ok(
    preview.includes('trackFunnel("appendix_opened")'),
    "PreviewStory가 appendix_opened를 쏘지 않는다 — 부록 퍼널의 분모가 사라진다",
  );
  assert.match(
    preview,
    /readStoryPage >= appendixEntryPage\(STORYBOOK_PAGE_COUNT\)/,
    "도달 판정이 **읽는 쪽** 기준이 아니다 — 손잡이별로 심으면 진입 경로 하나가 빠진다",
  );
  assert.ok(
    bus.includes('trackFunnel("appendix_slot_cleared")'),
    "markSlotSolved가 slot_cleared를 안 쏜다",
  );
  assert.ok(
    bus.includes('trackFunnel("appendix_finished")'),
    "마지막 장 완주를 안 쏜다 — 완주는 뺄셈으로 대체할 수 없다(game_cleared 신설 때와 같은 이유)",
  );
});

/**
 * 장수를 숫자로 박으면 4→5장에서(또는 「낱말놀이 2 → 토론 2」가 접은 2장에서) `finished`가
 * 영영 안 찍힌다. 비교는 **분모 인자**(`slotCount`)를 읽어야 하고, 그 기본값은 여전히
 * 상수(`APPENDIX_SLOTS.length`)에서 와야 한다 — 인자 없는 호출부(OFF 경로)가 안 바뀐다.
 */
test("완주 판정이 장수 상수를 읽는다 — 숫자를 박지 않는다", () => {
  assert.match(
    bus,
    /markSlotSolved\(slot: number, slotCount: number = APPENDIX_SLOTS\.length\)/,
    "markSlotSolved의 기본 장수가 상수(APPENDIX_SLOTS.length)를 읽지 않는다",
  );
  assert.match(
    bus,
    /state\.solvedSlots\.length >= slotCount/,
    "완주 판정에 장수가 하드코딩됐다 — 장수가 바뀌면 finished가 조용히 안 찍힌다",
  );
});

/**
 * 🔴 **토론 도달**(「토론 2 → 낱말놀이 2」 · §13.1)도 같은 네 쌍을 지킨다.
 *
 * ①클라 ②서버 ③발사 지점을 여기서 잡고, ④계기판 쿼리는 문서 태스크가 붙인다 —
 * 그때까지는 «분자는 쌓이는데 읽는 곳이 없는» 상태라는 것을 알고 있어야 한다.
 */
test("토론 도달 단계가 클라·서버 양쪽에 있다 — 한쪽만 고치면 400으로 조용히 거부된다", () => {
  assert.ok(clientStages.includes("'talk_opened'"), "클라 ClientFunnelStage에 talk_opened가 없다");
  assert.ok(
    serverStages.includes('"talk_opened"'),
    "서버 화이트리스트에 talk_opened가 없다 — trackFunnel이 400을 삼켜 «계측이 있는 줄 알고 0건»이 쌓인다",
  );
});

test("토론 도달도 손잡이가 아니라 읽는 쪽으로 판정한다", () => {
  assert.ok(
    preview.includes('trackFunnel("talk_opened")'),
    "PreviewStory가 talk_opened를 쏘지 않는다 — 뒤장을 반 가른 개편의 유일한 분자가 사라진다",
  );
  /*
    🔴 **문턱이 뒤장 진입 쪽 그 자체다**(스펙 §13.1 — 속마음 질문이 뒤장 첫 장). 종전엔
       `+ appendixSlotCount`(낱말놀이 2장을 지나야 토론)였고, 순서가 뒤집히며 그 덧셈이 사라졌다.
    ⚠️ 그래도 **식**이어야 한다 — 쪽 번호를 리터럴로 박으면(`>= 11`) 본문 장수가 바뀌는 날
       조용히 틀린 쪽에서 찍힌다. 그래서 `appendixEntryPage(STORYBOOK_PAGE_COUNT)` 호출이
       `talk_opened` **그 줄에** 있는지를 잰다.
  */
  assert.match(
    preview,
    /readStoryPage >= appendixEntryPage\(STORYBOOK_PAGE_COUNT\)\) trackFunnel\("talk_opened"\)/,
    "토론 첫 쪽 판정이 뒤장 진입 식이 아니다 — 쪽 번호를 숫자로 박으면 본문 장수가 바뀌는 날 틀린 쪽에서 찍힌다",
  );
  assert.ok(
    !preview.includes("+ appendixSlotCount) trackFunnel"),
    "낱말놀이 장수를 아직 더하고 있다 — §13.1에서 토론은 뒤장 **첫 장**이라 지나갈 앞칸이 없다",
  );
});

/** 숫자가 쌓이는데 읽는 곳이 없으면 그건 계측이 아니다(orphan). */
test("계기판에 읽는 쿼리가 있다 — 네 단계 전부(토론 도달 포함)", () => {
  for (const stage of DASHBOARD_STAGES) {
    assert.ok(
      dashboard.includes(stage),
      `DASHBOARD.md에 ${stage} 쿼리가 없다 — 숫자는 쌓이는데 아무도 안 본다`,
    );
  }
});

/**
 * 🔴 **루프가 정말 넷을 돈다**는 것 자체를 잠근다 — 위 테스트는 목록이 셋으로 줄어도 초록이다
 *    (그게 이 결함의 모양이었다). 목록의 길이와 내용을 단언하면 누가 `talk_opened`를 빼는 순간
 *    이름이 아니라 **숫자**가 붉어진다.
 */
test("계기판 대상 목록에 토론 도달이 들어 있다 — 목록을 줄이면 이 줄이 먼저 붉어진다", () => {
  assert.equal(DASHBOARD_STAGES.length, 4, "계기판 대상이 넷이 아니다");
  assert.ok(DASHBOARD_STAGES.includes("talk_opened"), "talk_opened가 계기판 대상에서 빠졌다 — 고아가 될 길이 열린다");
});
