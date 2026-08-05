import { test } from "node:test";
import assert from "node:assert/strict";
import { pieceColor, pieceGlow, piecesForQuestion, TOTAL_PIECES, FINALE_TOKEN } from "./rewardPieces.ts";

test("TOTAL_PIECES = 5 (5번째 = Q10 피날레, 책 탄생 트리거)", () => {
  assert.equal(TOTAL_PIECES, 5);
});

test("pieceColor: 무지개 순 토큰 색 + 클램프 (편집장 확정 2026-08-05)", () => {
  assert.equal(pieceColor(0), "hsl(var(--primary))"); // 빨
  assert.equal(pieceColor(1), "hsl(var(--peach))");   // 주
  assert.equal(pieceColor(2), "hsl(var(--gold))");    // 노
  assert.equal(pieceColor(3), "hsl(var(--mint))");    // 초
  assert.equal(pieceColor(4), "hsl(var(--sky))");     // 파 = 5번째 피날레
  assert.equal(pieceColor(9), "hsl(var(--sky))");     // 상한 클램프
  assert.equal(pieceColor(-1), "hsl(var(--primary))"); // 하한 클램프
});

/**
 * 🔴 이 테스트가 이 파일의 이유다 — 종전엔 `FINALE_TOKEN`이 `"--gold"`로 박혀 있어서
 *    배열 순서를 바꾸는 순간 "피날레 = 마지막 조각"이 **조용히** 어긋났다(2026-08-05 실제 발생).
 *    순서를 또 바꾸더라도 여기서 붉어진다.
 */
test("피날레 색 = 마지막 조각 색 — 배열 순서를 바꿔도 어긋나지 않는다", () => {
  assert.equal(pieceColor(TOTAL_PIECES - 1), `hsl(var(${FINALE_TOKEN}))`);
});

test("무지개 다섯이 서로 다른 토큰이다 — 같은 색이 두 번 나오면 '다섯'이 안 보인다", () => {
  const used = Array.from({ length: TOTAL_PIECES }, (_, i) => pieceColor(i));
  assert.equal(new Set(used).size, TOTAL_PIECES);
});

test("pieceGlow: 반투명 발광색", () => {
  assert.equal(pieceGlow(0), "hsl(var(--primary) / 0.8)");
  assert.equal(pieceGlow(4), "hsl(var(--sky) / 0.8)");
});

test("piecesForQuestion: 이어하기 복원 시 채운 조각 수 = floor((Q-1)/2) 클램프", () => {
  assert.equal(piecesForQuestion(1), 0);
  assert.equal(piecesForQuestion(3), 1); // Q2 답함
  assert.equal(piecesForQuestion(5), 2);
  assert.equal(piecesForQuestion(10), 4); // Q2/4/6/8 답함(5번째는 Q10 피날레)
  assert.equal(piecesForQuestion(0), 0); // 하한
  assert.equal(piecesForQuestion(99), 5); // 상한 클램프
});
