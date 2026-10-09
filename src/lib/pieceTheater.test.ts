import { test } from "node:test";
import assert from "node:assert/strict";
import {
  theaterPiecesFromMessages,
  selectTheaterPieces,
  theaterArtUrls,
  THEATER_MAX_PIECES,
  THEATER_CAPTION,
  type TheaterPiece,
  type TheaterSourceMessage,
} from "./pieceTheater.ts";

// ── 추출 (옛 summaryRecallCards 규칙 승계) ──────────────────────────────

const MSGS: TheaterSourceMessage[] = [
  { isAI: true, text: "우리 어떻게 출발할까?" },
  { isAI: false, text: "🐰 귀를 쫑긋 세우고 출발하기", hintCard: { id: "nature.play.0" } },
  { isAI: false, text: "지호" }, // 타이핑 답변 — 카드 아님
  { isAI: false, text: "🍀 행운의 네잎클로버를 찾기", hintCard: { id: "nature.goal.0" } },
  { isAI: false, text: "블록", hintCard: { id: "nature.x" }, block: "preview-offer" }, // block 제외
];

test("[추출] 사용자+hintCard 메시지만, 선두 이모지 strip, 순서 유지", () => {
  assert.deepEqual(theaterPiecesFromMessages(MSGS), [
    { id: "nature.play.0", label: "귀를 쫑긋 세우고 출발하기" },
    { id: "nature.goal.0", label: "행운의 네잎클로버를 찾기" },
  ]);
});

test("[추출] 라벨이 비면 제외 — 빈 카드는 무대에 못 오른다", () => {
  assert.deepEqual(
    theaterPiecesFromMessages([{ isAI: false, text: "✨", hintCard: { id: "a.b" } }]),
    [],
  );
});

// ── 선별 (편집장 확정 2026-08-02: 마지막 5장 = Q6~Q10 구간의 선택) ──────

const P = (id: string): TheaterPiece => ({ id, label: id });
/** nature 시드0 실제 여정의 10개 카드 id (실측 페이로드와 동일) */
const JOURNEY = [
  P("nature.play.0"),
  P("nature.explore.0.a"),
  P("nature.goal.0"),
  P("nature.helper.0"),
  P("nature.ep0.obstacle.a"),
  P("nature.ep0.mid0.a"),
  P("nature.cs4.s0"),
  P("nature.celebrate.0"),
  P("nature.ep0.rest0.a"),
  P("nature.ep0.bye0.a"),
];

test("[선별] 10장 → 마지막 5장 (Q6~Q10 선택), 여정 순서 유지", () => {
  assert.deepEqual(
    selectTheaterPieces(JOURNEY).map((p) => p.id),
    ["nature.ep0.mid0.a", "nature.cs4.s0", "nature.celebrate.0", "nature.ep0.rest0.a", "nature.ep0.bye0.a"],
  );
});

test("[선별] 5장 미만이면 있는 만큼만 — 0장이면 빈 배열(호출부가 기존 로더 폴백)", () => {
  assert.deepEqual(
    selectTheaterPieces([P("a.play.0"), P("a.goal.0")]).map((p) => p.id),
    ["a.play.0", "a.goal.0"],
  );
  assert.deepEqual(selectTheaterPieces([]), []);
  assert.equal(selectTheaterPieces(JOURNEY).length, THEATER_MAX_PIECES);
});

test("[선별] 초기 구현의 뼈대 선별로 회귀하지 않는다 — 앞쪽(play·goal) 카드가 끼면 실패", () => {
  const ids = selectTheaterPieces(JOURNEY).map((p) => p.id);
  assert.ok(!ids.includes("nature.play.0") && !ids.includes("nature.goal.0"),
    `앞 구간 카드가 선별됐다(뼈대 선별 회귀): ${ids.join(",")}`);
});

// ── 문구 (편집장 확정 원문 — 임의 수정 방지) ─────────────────────────────

test("[문구] 확정 원문 그대로 — 말줄임표 없이", () => {
  assert.equal(THEATER_CAPTION, "조각들이 그림을 그리고 있어");
});

// ── 사전 디코드 목록 (편집장 지시 2026-08-06 — 무대가 뜨기 전에 카드 아트를 데워 둔다) ──

test("[사전로드] 아트 키 있는 조각만 카드 webp 경로로 — 글리프 폴백 조각은 기다릴 파일이 없다", () => {
  const urls = theaterArtUrls([
    { id: "nature.ep0.mid0.a", label: "" },
    { id: undefined, label: "글리프 폴백" },
    { id: "nature.cs4.s0", label: "" },
  ]);
  assert.deepEqual(urls, [
    "/assets/choice-cards/nature.ep0.mid0.a.webp",
    "/assets/choice-cards/nature.cs4.s0.webp",
  ]);
});

test("[사전로드] 상한은 무대와 동일(THEATER_MAX_PIECES) — 무대에 안 오를 조각을 미리 받지 않는다", () => {
  const seven: TheaterPiece[] = Array.from({ length: 7 }, (_, i) => ({ id: `t.${i}`, label: "" }));
  assert.equal(theaterArtUrls(seven).length, THEATER_MAX_PIECES);
  assert.deepEqual(theaterArtUrls([]), []);
});

test("[1분 모드] 저작 답 → 조각 — 카드 id 있는 답만, 마지막 5장", async () => {
  const { theaterMessagesFromAnswers } = await import("./pieceTheater.ts");
  const answers = [
    ...Array.from({ length: 8 }, (_, i) => ({ answer: `답${i + 1}`, optionId: `magic.x.${i + 1}` })),
    { answer: "타이핑 답" },
  ];
  const pieces = selectTheaterPieces(theaterPiecesFromMessages(theaterMessagesFromAnswers(answers)));
  assert.deepEqual(pieces.map((p) => p.id), ["magic.x.4", "magic.x.5", "magic.x.6", "magic.x.7", "magic.x.8"]);
  assert.equal(theaterMessagesFromAnswers(undefined).length, 0);
});
