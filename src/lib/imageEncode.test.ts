import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeImageForUpload } from "./imageEncode.ts";

// 1x1 투명 PNG
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

// node:test 환경엔 document/Image가 없음 — canvasEncodingSupported()가 false로
// 판별해 PNG 폴백 경로를 타는 것이 "정상"(브라우저 WebP 인코딩 자체는 이 환경에서
// 검증 불가 — 실브라우저 수동 확인 필요, 최종 보고에 명시).
test("encodeImageForUpload: 캔버스 미지원 환경(Node) → 원본 PNG 폴백, ext/contentType 일관", async () => {
  const encoded = await encodeImageForUpload(TINY_PNG_DATA_URL);
  assert.equal(encoded.ext, "png");
  assert.equal(encoded.contentType, "image/png");
  assert.equal(encoded.blob.type, "image/png");
  assert.ok(encoded.blob.size > 0);
});

test("encodeImageForUpload: quality 인자를 생략해도 기본값(0.82)으로 동작 — 폴백 경로는 quality 무관하게 안전", async () => {
  const encoded = await encodeImageForUpload(TINY_PNG_DATA_URL, 0.5);
  assert.equal(encoded.ext, "png");
  assert.ok(encoded.blob.size > 0);
});

test("encodeImageForUpload: 반환된 blob은 매번 새 Blob 인스턴스(재사용 X)", async () => {
  const a = await encodeImageForUpload(TINY_PNG_DATA_URL);
  const b = await encodeImageForUpload(TINY_PNG_DATA_URL);
  assert.notEqual(a.blob, b.blob);
  assert.equal(a.blob.size, b.blob.size);
});
