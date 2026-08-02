import { test } from "node:test";
import assert from "node:assert/strict";
import {
  theaterPiecesFromMessages,
  selectTheaterPieces,
  THEATER_MAX_PIECES,
  type TheaterPiece,
  type TheaterSourceMessage,
} from "./pieceTheater.ts";

// ── 추출 (옛 summaryRecallCards 규칙 승계) ──────────────────────────────

const MSGS: TheaterSourceMessage[] = [
  { isAI: true, text: "우리 어떻게 출발할까?" },
  { isAI: false, text: "🐰 귀를 쫑긋 세우고 출발하기", hintCard: { id: "nature.play.0" } },
  { isAI: false, text: "지호", }, // 타이핑 답변 — 카드 아님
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

// ── 선별 (뼈대 우선 5장, 편집장 확정) ──────────────────────────────────

const P = (id: string | undefined, label = id ?? "글리프"): TheaterPiece => ({ id, label });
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

test("[선별] 10장 → 뼈대 5장 (시작·목표·조력자·위기·마무리), 여정 순서 유지", () => {
  assert.deepEqual(
    selectTheaterPieces(JOURNEY).map((p) => p.id),
    ["nature.play.0", "nature.goal.0", "nature.helper.0", "nature.ep0.obstacle.a", "nature.celebrate.0"],
  );
});

test("[선별] celebrate가 없으면 bye가 마무리 슬롯을 받는다", () => {
  const noCelebrate = JOURNEY.filter((p) => p.id !== "nature.celebrate.0");
  const ids = selectTheaterPieces(noCelebrate).map((p) => p.id);
  assert.ok(ids.includes("nature.ep0.bye0.a"), `bye가 선별되지 않았다: ${ids.join(",")}`);
  assert.equal(ids.length, THEATER_MAX_PIECES);
});

test("[선별] 뼈대가 모자라면 여정 순서로 채운다 — 상한 5장 고정", () => {
  const noSkeleton = [P("a.mid.0"), P("a.mid.1"), P("a.mid.2"), P("a.mid.3"), P("a.mid.4"), P("a.mid.5")];
  assert.deepEqual(
    selectTheaterPieces(noSkeleton).map((p) => p.id),
    ["a.mid.0", "a.mid.1", "a.mid.2", "a.mid.3", "a.mid.4"],
  );
});

test("[선별] 5장 미만이면 있는 만큼만 — 0장이면 빈 배열(호출부가 기존 로더 폴백)", () => {
  assert.equal(selectTheaterPieces([P("a.play.0"), P("a.goal.0")]).length, 2);
  assert.deepEqual(selectTheaterPieces([]), []);
});

test("[선별] 채움은 아트 있는 조각(id 보유) 우선 — 극장은 시각 연출이다", () => {
  const mixed = [P(undefined, "타이핑같은카드"), P("a.mid.0"), P("a.mid.1"), P("a.mid.2"), P("a.mid.3"), P("a.mid.4")];
  const ids = selectTheaterPieces(mixed).map((p) => p.id);
  assert.ok(!ids.includes(undefined), `id 없는 조각이 아트 있는 조각을 밀어냈다: ${ids.join(",")}`);
});
