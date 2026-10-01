import { test, expect } from "vitest";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";

const pages = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, imageUrl: `/img/${i + 1}.webp` }));
const base = { book: MAGIC_TALK[0], heroName: "토리", pageSide: 576, pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 2, backTotal: 4 };

test("데스크탑 = 문항당 2리프(왼 삽화·오른 토론) → 4, 폰 = 문항당 1리프 → 2", () => {
  expect(buildTalkLeaves({ ...base, mobileSpread: false })).toHaveLength(4);
  expect(buildTalkLeaves({ ...base, mobileSpread: true })).toHaveLength(2);
});
test("리프 배열에 falsy 없음(react-pageflip cloneElement(null) 크래시 방지)", () => {
  for (const leaf of buildTalkLeaves({ ...base, mobileSpread: false })) expect(leaf).toBeTruthy();
});
test("왼쪽 삽화는 scene.page의 그림 — 1쪽·7쪽", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: false });
  expect(JSON.stringify(leaves[0].props)).toContain("/img/1.webp");
  expect(JSON.stringify(leaves[2].props)).toContain("/img/7.webp");
});
