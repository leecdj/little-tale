import { test, expect } from "vitest";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { talkKindLabel } from "@/lib/talk/talkTypes";

const pages = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, imageUrl: `/img/${i + 1}.webp` }));
/** §11 — 뒤 4장이 전부 토론이라 `backOffset: 0` · `backTotal: 4`(낱말놀이 0장)가 라이브 값이다. */
const base = { book: MAGIC_TALK[0], heroName: "토리", pageSide: 576, pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 0, backTotal: 4 };

test("데스크탑 = 문항당 2리프(왼 삽화·오른 토론) → 8, 폰 = 문항당 1리프 → 4", () => {
  expect(buildTalkLeaves({ ...base, mobileSpread: false })).toHaveLength(8);
  expect(buildTalkLeaves({ ...base, mobileSpread: true })).toHaveLength(4);
});
test("리프 배열에 falsy 없음(react-pageflip cloneElement(null) 크래시 방지)", () => {
  for (const leaf of buildTalkLeaves({ ...base, mobileSpread: false })) expect(leaf).toBeTruthy();
});
test("왼쪽 삽화는 scene.page의 그림 — 1·3·7·10쪽", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: false });
  for (const [i, page] of [1, 3, 7, 10].entries()) {
    expect(JSON.stringify(leaves[i * 2].props)).toContain(`/img/${page}.webp`);
  }
});
test("R8 — 아이패드 세로(361px)는 roomy:false, 데스크탑(576px)은 roomy:true로 TalkPage에 전달된다", () => {
  const narrowLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 361 });
  const roomyLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 576 });
  // 홀수 인덱스 리프 = TalkLeaf(오른쪽) → children은 단일 TalkPage 엘리먼트
  for (const i of [1, 3, 5, 7]) {
    expect(narrowLeaves[i].props.children.props.roomy).toBe(false);
    expect(roomyLeaves[i].props.children.props.roomy).toBe(true);
  }
});
test("폰 그림 띠 — 그 항목의 그림 + kind 라벨(talkKindLabel 공용) · position/backTotal", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: true });
  for (const [i, page] of [1, 3, 7, 10].entries()) {
    const band = JSON.stringify(leaves[i].props);
    expect(band).toContain(`/img/${page}.webp`);
    expect(band).toContain(`${talkKindLabel(MAGIC_TALK[0].items[i].kind)} · ${i + 1}/4`);
  }
});
test("Task 14 — 시트로 비운 자리를 그림이 받는다: roomy:false(폰 실사용)면 그림 띠 230px, roomy:true면 종전 140px", () => {
  const narrow = buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 371 }); // 실제 세로 폰
  expect(JSON.stringify(narrow[0].props)).toContain("h-[230px]");
  const roomy = buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 576 }); // 이론상 경계(실사용 없음)
  expect(JSON.stringify(roomy[0].props)).toContain("h-[140px]");
});
