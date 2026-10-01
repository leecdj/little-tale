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
/**
 * 🔴 **띠는 고정이 아니라 「최대 230 · 최소 140」 한 쌍이다**(fix round 1 — 고정 230px이
 * 짧은 리프에서 종이 넘침을 90px 키웠다). 테스트도 그 쌍을 잰다: 폰 변형엔 `basis-[230px]`와
 * `min-h-[140px]`가 함께 있고 **`shrink-0`이 없다**(있으면 양보가 불가능해져 회귀다).
 */
test("Task 14·fix1 — 폰 그림 띠는 «230까지, 140에서 멈춤»으로 양보 가능, roomy는 종전 140px 고정", () => {
  const narrow = JSON.stringify(buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 371 })[0].props); // 실제 세로 폰
  expect(narrow, "띠가 230px로 서지 않는다").toContain("[flex:0_999_230px]");
  expect(narrow, "바닥(140px)이 없으면 좁은 리프에서 그림이 사라질 수 있다").toContain("min-h-[140px]");
  expect(narrow, "띠에 shrink-0이 남아 있으면 좁은 리프에서 한 px도 못 양보한다").not.toContain("shrink-0");
  const roomy = JSON.stringify(buildTalkLeaves({ ...base, mobileSpread: true, pageSide: 576 })[0].props); // 이론상 경계(실사용 없음)
  expect(roomy).toContain("h-[140px] shrink-0");
});

/* 띠의 짝(폰 종이가 `flex:1 1 auto`여야 부족분이 생긴다)은 그 클래스가 사는 곳에서 잠근다 —
   `TalkPage.test.tsx`("폰 종이는 flex:1 1 auto"). 여기 `props`에는 자식 **엘리먼트**만 있고
   그 안에서 계산되는 className은 없어서(실측) 이 파일에서는 못 잰다. */
