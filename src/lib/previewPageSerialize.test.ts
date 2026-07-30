import { test } from "node:test";
import assert from "node:assert/strict";
import { serializePagesForDb } from "./previewPageSerialize.ts";

const DATA_URL = "data:image/png;base64,AAAA";
const HTTPS_URL = "https://cdn.example/story-images/u/s/page-1-abc.webp";

test("https URL은 그대로 싣는다", () => {
  const out = serializePagesForDb([{ number: 1, content: "본문", imagePrompt: "scene", imageUrl: HTTPS_URL }]);
  assert.deepEqual(out, [{ pageNumber: 1, content: "본문", imagePrompt: "scene", imageUrl: HTTPS_URL }]);
});

test("🔴 회귀 근원: data: URL은 null로 떨어진다 — 그래서 업로드 없이는 백업이 무력했다", () => {
  const out = serializePagesForDb([{ number: 1, content: "본문", imageUrl: DATA_URL }]);
  assert.equal(out[0]!.imageUrl, null);
});

test("업로드 URL이 주어지면 data:를 이긴다 (결제 전 flush 경로)", () => {
  const out = serializePagesForDb(
    [
      { number: 1, content: "1쪽", imageUrl: DATA_URL },
      { number: 2, content: "2쪽", imageUrl: DATA_URL },
      { number: 3, content: "3쪽" },
    ],
    new Map([[1, HTTPS_URL]]),
  );
  assert.equal(out[0]!.imageUrl, HTTPS_URL, "업로드된 1쪽은 URL로 실린다");
  assert.equal(out[1]!.imageUrl, null, "업로드 실패/미대상인 2쪽은 종전대로 null");
  assert.equal(out[2]!.imageUrl, null, "이미지 없는 3쪽은 null");
});

test("업로드 URL은 이미 https인 페이지도 덮어쓴다 (최신 업로드가 진실)", () => {
  const fresh = "https://cdn.example/fresh.webp";
  const out = serializePagesForDb([{ number: 1, content: "1쪽", imageUrl: HTTPS_URL }], new Map([[1, fresh]]));
  assert.equal(out[0]!.imageUrl, fresh);
});

test("imagePrompt는 self-heal용으로 보존, 없으면 null", () => {
  const out = serializePagesForDb([
    { number: 1, content: "a", imagePrompt: "scene" },
    { number: 2, content: "b" },
  ]);
  assert.equal(out[0]!.imagePrompt, "scene");
  assert.equal(out[1]!.imagePrompt, null);
});

test("빈 문자열 imageUrl은 null (빈 값으로 기존 URL을 지우지 않게)", () => {
  const out = serializePagesForDb([{ number: 1, content: "a", imageUrl: "" }]);
  assert.equal(out[0]!.imageUrl, null);
});
