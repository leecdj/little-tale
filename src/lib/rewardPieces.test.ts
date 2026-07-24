import { test } from "node:test";
import assert from "node:assert/strict";
import { pieceColor, pieceGlow, piecesForQuestion, TOTAL_PIECES } from "./rewardPieces.ts";

test("TOTAL_PIECES = 5 (5번째=Q10 gold, 책 탄생 트리거)", () => {
  assert.equal(TOTAL_PIECES, 5);
});

test("pieceColor: 장면별 토큰 색 + 클램프", () => {
  assert.equal(pieceColor(0), "hsl(var(--sky))");
  assert.equal(pieceColor(1), "hsl(var(--mint))");
  assert.equal(pieceColor(2), "hsl(var(--peach))");
  assert.equal(pieceColor(3), "hsl(var(--primary))");
  assert.equal(pieceColor(4), "hsl(var(--gold))"); // 5번째 = 금빛 피날레
  assert.equal(pieceColor(9), "hsl(var(--gold))"); // 상한 클램프
  assert.equal(pieceColor(-1), "hsl(var(--sky))"); // 하한 클램프
});

test("pieceGlow: 반투명 발광색", () => {
  assert.equal(pieceGlow(0), "hsl(var(--sky) / 0.8)");
  assert.equal(pieceGlow(4), "hsl(var(--gold) / 0.8)");
});

test("piecesForQuestion: 이어하기 복원 시 채운 조각 수 = floor((Q-1)/2) 클램프", () => {
  assert.equal(piecesForQuestion(1), 0);
  assert.equal(piecesForQuestion(3), 1); // Q2 답함
  assert.equal(piecesForQuestion(5), 2);
  assert.equal(piecesForQuestion(10), 4); // Q2/4/6/8 답함(5번째는 Q10 피날레)
  assert.equal(piecesForQuestion(0), 0); // 하한
  assert.equal(piecesForQuestion(99), 5); // 상한 클램프
});
