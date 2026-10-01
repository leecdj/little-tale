import { test, expect } from "vitest";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { talkKindLabel } from "@/lib/talk/talkTypes";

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
test("R8 — 아이패드 세로(361px)는 roomy:false, 데스크탑(576px)은 roomy:true로 TalkPage에 전달된다", () => {
  const narrowLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 361 });
  const roomyLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 576 });
  // leaves[1]·leaves[3] = TalkLeaf(오른쪽) → children은 단일 TalkPage 엘리먼트
  expect(narrowLeaves[1].props.children.props.roomy).toBe(false);
  expect(narrowLeaves[3].props.children.props.roomy).toBe(false);
  expect(roomyLeaves[1].props.children.props.roomy).toBe(true);
  expect(roomyLeaves[3].props.children.props.roomy).toBe(true);
});
test("폰 그림 띠 — 그 항목의 그림 + kind 라벨(talkKindLabel 공용) · position/backTotal", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: true });
  const band0 = JSON.stringify(leaves[0].props);
  expect(band0).toContain("/img/1.webp");
  expect(band0).toContain(`${talkKindLabel(MAGIC_TALK[0].items[0].kind)} · 3/4`);
  const band1 = JSON.stringify(leaves[1].props);
  expect(band1).toContain("/img/7.webp");
  expect(band1).toContain(`${talkKindLabel(MAGIC_TALK[0].items[1].kind)} · 4/4`);
});
test("Task 14 — 시트로 비운 자리를 그림이 받는다: roomy:false(폰 실사용)면 그림 띠 230px, roomy:true면 종전 140px", () => {
  const narrow = buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 371 }); // 실제 세로 폰
  expect(JSON.stringify(narrow[0].props)).toContain("h-[230px]");
  const roomy = buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 576 }); // 이론상 경계(실사용 없음)
  expect(JSON.stringify(roomy[0].props)).toContain("h-[140px]");
});
