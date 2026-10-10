import { test } from "node:test";
import assert from "node:assert/strict";
import { saveChildPhoto, readChildPhoto, clearChildPhoto, CHILD_PHOTO_KEY } from "./childPhotoStore.ts";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };

test("저장 → 읽기 → 지우기", () => {
  const s = mem();
  saveChildPhoto("data:image/jpeg;base64,AAA", s);
  assert.equal(readChildPhoto(s), "data:image/jpeg;base64,AAA");
  clearChildPhoto(s);
  assert.equal(readChildPhoto(s), null);
});
test("사진 없이 끝내면 예전 사진을 지운다(다른 책에 섞이지 않게)", () => {
  const s = mem();
  saveChildPhoto("data:image/jpeg;base64,AAA", s);
  saveChildPhoto(undefined, s);
  assert.equal(s.m.has(CHILD_PHOTO_KEY), false);
});
test("이미지 dataURL이 아니면 사진으로 보지 않는다", () => {
  const s = mem();
  s.setItem(CHILD_PHOTO_KEY, "https://evil.example/x.png");
  assert.equal(readChildPhoto(s), null);
});
