/**
 * repairMergeContract.test.ts — "계약을 고친 repair가 프록시 때문에 버려지지 않는다".
 *
 * ## 배경 (2026-07-30 스토리 파이프라인 감사 F8)
 * `mergeByScore`는 "더 나쁘게 출고하지 않는다"는 불변식을 지키는 마지막 관문인데,
 * 비교하는 점수가 **프록시만** 담고 있었다:
 *   qualityScore = quote·의성어·감각어·hook·추상감정 (존재≠품질)
 * 그래서 **계약** 위반(어미 통일·아이 답변 복붙)을 고친 repair라도, 그 과정에서 의성어가
 * 하나 줄면 점수가 내려가 **원본(복붙된 페이지)이 그대로 출고**됐다.
 *
 * 이 파일은 그 점수 조립 규칙을 순수 함수로 재현해 못박는다. `mergeByScore` 자체는
 * "점수 높은 쪽 채택"만 하므로, 실제 계약은 **점수를 어떻게 만드느냐**에 있다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeByScore } from "./pageRepair.ts";

/** generate-story-pages의 merge 점수 조립과 동일한 규칙(가중치 포함). */
const V2_MERGE_PENALTY = 25;
const CONTRACT_MERGE_PENALTY = 30;
const score = (quality: number, v2Issues: number, contractIssues: number) =>
  quality - V2_MERGE_PENALTY * v2Issues - CONTRACT_MERGE_PENALTY * contractIssues;

test("🔴 계약 위반을 고쳤으면 프록시가 조금 낮아도 채택된다 (F8 회귀)", () => {
  // 원본: 프록시는 좋지만 복붙 1건(계약 위반). 수리본: 복붙 해소, 프록시 8점 낮음.
  const originals = [{ pageNumber: 7, storyText: "원본(복붙)", score: score(80, 0, 1) }]; // 50
  const repaired = [{ pageNumber: 7, storyText: "수리본(복붙 해소)", score: score(72, 0, 0) }]; // 72
  const { pages, replaced } = mergeByScore(originals, repaired);
  assert.deepEqual(replaced, [7], "계약 fix가 프록시 감소에 상쇄돼 버려졌다");
  assert.equal(pages[0].storyText, "수리본(복붙 해소)");
});

test("계약이 동일하면 프록시가 높은 쪽 — 기존 동작 유지", () => {
  const originals = [{ pageNumber: 3, storyText: "원본", score: score(70, 0, 0) }];
  const repaired = [{ pageNumber: 3, storyText: "수리본", score: score(65, 0, 0) }];
  const { replaced } = mergeByScore(originals, repaired);
  assert.deepEqual(replaced, [], "더 나쁜 수리본을 채택하면 안 된다");
});

test("🔴 repair가 계약을 새로 깨뜨렸으면 프록시가 올라도 거부된다", () => {
  // 프록시 +15인데 어미 통일을 깨뜨린 경우 — 출고하면 안 된다.
  const originals = [{ pageNumber: 5, storyText: "원본", score: score(60, 0, 0) }]; // 60
  const repaired = [{ pageNumber: 5, storyText: "수리본(어미 깨짐)", score: score(75, 0, 1) }]; // 45
  const { replaced, pages } = mergeByScore(originals, repaired);
  assert.deepEqual(replaced, [], "계약을 깨뜨린 수리본이 채택됐다");
  assert.equal(pages[0].storyText, "원본");
});

test("계약 가중치가 V2보다 크다 — 약속은 품질 힌트보다 무겁다", () => {
  assert.ok(
    CONTRACT_MERGE_PENALTY > V2_MERGE_PENALTY,
    "계약(복붙 금지·어미 통일) 가중치가 프록시성 V2 이슈보다 작거나 같으면 상쇄가 다시 일어난다",
  );
});

test("계약 2건 위반은 1건보다 무겁다 — 선형 누적", () => {
  assert.ok(score(90, 0, 2) < score(90, 0, 1));
});

test("mergeByScore는 동점이면 원본 유지 — 근거 없는 교체 금지", () => {
  const originals = [{ pageNumber: 1, storyText: "원본", score: 50 }];
  const repaired = [{ pageNumber: 1, storyText: "수리본", score: 50 }];
  assert.deepEqual(mergeByScore(originals, repaired).replaced, []);
});

// ── 소스 가드: 위 상수·규칙이 실제 구현과 어긋나면 이 테스트가 거짓 안심이 된다 ──

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const impl = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../../generate-story-pages/index.ts"),
  "utf8",
);

test("🔒 구현이 같은 가중치를 쓴다 — 테스트 상수가 혼자 떠 있으면 무의미하다", () => {
  const m = impl.match(/const CONTRACT_MERGE_PENALTY = (\d+)/);
  assert.ok(m, "구현에 CONTRACT_MERGE_PENALTY가 없다 — F8 수정이 되돌려졌나?");
  assert.equal(Number(m![1]), CONTRACT_MERGE_PENALTY, "테스트와 구현의 가중치가 다르다");

  const v2 = impl.match(/const V2_MERGE_PENALTY = (\d+)/);
  assert.ok(v2, "V2_MERGE_PENALTY가 없다");
  assert.equal(Number(v2![1]), V2_MERGE_PENALTY, "테스트와 구현의 V2 가중치가 다르다");
});

test("🔒 계약 페널티가 원본·수리본 **양쪽** 점수에 적용된다 — 한쪽만 빼면 편향된다", () => {
  const hits = [...impl.matchAll(/CONTRACT_MERGE_PENALTY \* \((?:orig|rep)Contract\.get/g)];
  assert.equal(
    hits.length,
    2,
    `양쪽 적용이 아니다(${hits.length}곳) — 한쪽에만 걸면 그 방향으로 항상 기운다`,
  );
});

test("🔒 어미 통일은 전체 배치 기준으로 잰다 — 부분집합에 돌리면 답이 달라진다", () => {
  // repaired 쪽도 normPages(전체)를 기반으로 대상 페이지만 교체해 계산해야 한다.
  assert.match(
    impl,
    /repContract = contractIssuesByPage\(\s*normPages\.map/,
    "수리본 계약 점수를 전체 배치가 아닌 부분집합으로 재고 있다",
  );
});
