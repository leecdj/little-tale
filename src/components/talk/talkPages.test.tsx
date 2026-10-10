import { test, expect } from "vitest";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { TALK_LABEL } from "@/lib/backMatterCopy";

const pages = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, imageUrl: `/img/${i + 1}.webp` }));
/** §13.1 — 속마음 질문이 뒤장 **맨 앞**이라 `backOffset: 0` · `backTotal: 4`가 라이브 값이다. */
const base = { book: MAGIC_TALK[0], heroName: "토리", pageSide: 576, pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 0, backTotal: 4 };

test("데스크탑 = 문항당 2리프(왼 삽화·오른 토론) → 4, 폰 = 문항당 1리프 → 2", () => {
  expect(buildTalkLeaves({ ...base, mobileSpread: false })).toHaveLength(4);
  expect(buildTalkLeaves({ ...base, mobileSpread: true })).toHaveLength(2);
});
test("리프 배열에 falsy 없음(react-pageflip cloneElement(null) 크래시 방지)", () => {
  for (const leaf of buildTalkLeaves({ ...base, mobileSpread: false })) expect(leaf).toBeTruthy();
});
test("왼쪽 삽화는 scene.page의 그림 — 4·10쪽(마법 숲 A · 2026-10-10 대화 카드 개편)", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: false });
  for (const [i, page] of [4, 10].entries()) {
    expect(JSON.stringify(leaves[i * 2].props)).toContain(`/img/${page}.webp`);
  }
});
test("R8 — 아이패드 세로(361px)는 roomy:false, 데스크탑(576px)은 roomy:true로 TalkPage에 전달된다", () => {
  const narrowLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 361 });
  const roomyLeaves = buildTalkLeaves({ ...base, mobileSpread: false, pageSide: 576 });
  // 홀수 인덱스 리프 = TalkLeaf(오른쪽) → children은 단일 TalkPage 엘리먼트
  for (const i of [1, 3]) {
    expect(narrowLeaves[i].props.children.props.roomy).toBe(false);
    expect(roomyLeaves[i].props.children.props.roomy).toBe(true);
  }
});
/**
 * 폰 리프 — 그림 띠는 그 항목의 그림이고, 번호는 **`TalkPage`로 흘러간다**(§13.1 통산 1·2).
 *
 * 🔴 **띠 위의 배지(「속마음 질문 · N/4」)는 §13.3으로 은퇴했다** — 이름·번호를 말하는 기호는
 *    이제 종이 **상단 왼쪽**의 `BackMatterMark` 하나뿐이다(2026-10-07 A안 전에는 하단 가운데였다)(낱말놀이와 같은 부품). 그래서 이
 *    테스트는 «배지 문자열»이 아니라 «번호가 통로를 지나는가»를 잰다 — `backOffset`을 그대로
 *    쓰는지의 자[尺]이고, 숫자를 컴포넌트에 박으면 아래 `backOffset: 2` 테스트가 붉어진다.
 */
test("폰 리프 — 그 항목의 그림 + position/total이 TalkPage로 간다(띠 배지는 은퇴)", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: true });
  for (const [i, page] of [4, 10].entries()) {
    const leaf = JSON.stringify(leaves[i].props);
    expect(leaf).toContain(`/img/${page}.webp`);
    expect(leaf, "하단 기호의 분자가 TalkPage로 안 간다").toContain(`"position":${i + 1}`);
    expect(leaf, "분모가 뒤장 4장이 아니다").toContain('"total":4');
    expect(leaf, `띠 배지가 남아 있다(§13.3 은퇴) — 같은 말을 한 리프에서 두 번 한다`)
      .not.toContain(`${TALK_LABEL} ·`);
  }
  // 은퇴한 종류별 배지가 한 글자도 남지 않았다.
  for (const retired of ["우리 책", "함께"]) {
    expect(JSON.stringify(leaves.map((l) => l.props))).not.toContain(retired);
  }
});
/**
 * 🔴 **번호는 인자에서 온다 — 상수가 아니다.** 라이브 값(0)만 재면 「0을 박은 코드」와
 * 「인자를 쓰는 코드」가 구별되지 않는다. 앞칸이 2개인 구성(§12 시절의 라이브 값)을 넣으면
 * 3·4가 나와야 한다 — 순서가 또 바뀌는 날 이 통로가 살아 있다는 증거다.
 */
test("backOffset은 그대로 흘러간다 — 앞칸 2개면 3·4로 센다", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: true, backOffset: 2 });
  for (const [i] of [1, 7].entries()) {
    expect(JSON.stringify(leaves[i].props)).toContain(`"position":${i + 3}`);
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
