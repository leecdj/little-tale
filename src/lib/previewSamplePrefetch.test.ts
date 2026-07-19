import { test } from "node:test";
import assert from "node:assert/strict";
import { previewSampleKey, canReusePreviewSample, type PreviewQa } from "./previewSamplePrefetch.ts";

const qa = (a1: string, a2: string, a3: string): PreviewQa => [
  { question: "Q1", answer: a1 },
  { question: "Q2", answer: a2 },
  { question: "Q3", answer: a3 },
];

test("같은 앞 3답이면 지문이 같다 → 재사용(중복 생성 방지, 비용 0)", () => {
  const base = qa("점프", "살금", "별켜기");
  const same = [...qa("점프", "살금", "별켜기"), { question: "Q4", answer: "무관" }];
  assert.equal(previewSampleKey(base), previewSampleKey(same));
  assert.equal(canReusePreviewSample(previewSampleKey(base), same), true);
});

test("앞 3답 중 하나라도 다르면 재사용하지 않는다 → 새로 생성", () => {
  const cached = previewSampleKey(qa("점프", "살금", "별켜기"));
  assert.equal(canReusePreviewSample(cached, qa("점프", "살금", "요정웃기기")), false);
  assert.equal(canReusePreviewSample(cached, qa("지팡이", "살금", "별켜기")), false);
});

test("아직 착수 전(null)이면 재사용할 게 없다", () => {
  assert.equal(canReusePreviewSample(null, qa("a", "b", "c")), false);
});

test("4번째 이후 답변은 지문에 영향 없다 — 미리보기는 Q1~Q3만 압축하므로", () => {
  const three = qa("a", "b", "c");
  const withExtra = [...three, { question: "Q4", answer: "x" }, { question: "Q5", answer: "y" }];
  assert.equal(previewSampleKey(three), previewSampleKey(withExtra));
});

test("질문 텍스트가 바뀌어도 지문에 반영된다(다른 문맥=다른 장면)", () => {
  const a = previewSampleKey([{ question: "Q1a", answer: "같음" }, { question: "Q2", answer: "b" }, { question: "Q3", answer: "c" }]);
  const b = previewSampleKey([{ question: "Q1b", answer: "같음" }, { question: "Q2", answer: "b" }, { question: "Q3", answer: "c" }]);
  assert.notEqual(a, b);
});
