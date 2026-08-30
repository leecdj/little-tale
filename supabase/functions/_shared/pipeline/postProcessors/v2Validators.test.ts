import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkCausality, checkUtilization, checkOverRepetition, checkThematicDrift,
  checkEndingDiversity, checkPageRole, validatePagesV2, v2IssueCountByPage, type V2Page,
} from "./v2Validators.ts";
import { anchorsFor } from "../storyStructure.ts";

const P = (n: number, t: string, role?: string): V2Page => ({ pageNumber: n, storyText: t, pageRole: role as never });

test("checkCausality: 나열이면 fail, 인과 충분하면 pass", () => {
  const nation = [P(1, "별이가 갔어요."), P(2, "별이가 놀았어요."), P(3, "별이가 잤어요.")];
  const r = checkCausality(nation);
  assert.ok(r && r.check === "causality");
  const causal = [P(1, "비가 왔어요. 그래서 우산을 폈어요."), P(2, "우산이 없어서 뛰었어요."), P(3, "덕분에 안 늦었어요.")];
  assert.equal(checkCausality(causal), null); // 인과 2/3, 그래서 1/3(미과반)
});

test("checkCausality: '봄바람에' 같은 기상어는 인과로 오인 안 함(는 바람에만)", () => {
  const weather = [P(1, "봄바람에 꽃이 피었어요."), P(2, "신바람에 춤췄어요.")];
  assert.ok(checkCausality(weather)); // 둘 다 인과 아님 → fail
  const real = [P(1, "늦잠을 자는 바람에 지각했어요."), P(2, "때문에 뛰었어요.")];
  assert.equal(checkCausality(real), null); // "는 바람에" + "때문에" = 인과, 그래서 미과반
});

test("checkCausality: '그래서' 과반복(Goodhart) 잡음", () => {
  const stuffed = [1, 2, 3, 4, 5].map((n) => P(n, "그래서 별이가 갔어요.")); // 5/5 그래서
  const r = checkCausality(stuffed);
  assert.ok(r && r.check === "causalityMonotone");
  // 다양한 연결어면 통과: 그래서 1 + 때문에 1 + 덕분에 1 → 인과 충분 + 그래서 미과반
  const varied = [P(1, "비가 와서 젖었어요. 그래서 뛰었어요."), P(2, "우산 덕분에 안 젖었어요."), P(3, "늦어서 서둘렀기 때문에 힘들었어요.")];
  assert.equal(checkCausality(varied), null);
});

test("checkUtilization: 아이 요소 대부분 빠지면 fail", () => {
  const pages = [P(1, "별이가 강아지와 놀아요.")];
  assert.equal(checkUtilization(pages, ["강아지"]), null); // 100%
  const r = checkUtilization(pages, ["강아지", "풍선", "무지개", "기차"]); // 1/4
  assert.ok(r && r.message.includes("풍선"));
});

test("checkOverRepetition: 한 요소 4p+ 반복 잡음", () => {
  const pages = [1, 2, 3, 4].map((n) => P(n, "엄마가 따뜻하게 안아줬어요."));
  const r = checkOverRepetition(pages, ["따뜻하게 안아"]);
  assert.ok(r && r.check === "overRepetition");
  assert.equal(checkOverRepetition([P(1, "안아줬어요")], ["따뜻하게 안아"]), null);
});

test("checkThematicDrift: family에 판타지어 fail, magic은 통과", () => {
  const pages = [P(1, "별이가 마법 지팡이를 들었어요.")];
  const r = checkThematicDrift(pages, "family");
  assert.ok(r && r.pages.includes(1));
  assert.equal(checkThematicDrift(pages, "magic"), null); // light/full 정책
});

test("checkThematicDrift: 아이가 고른 판타지(요정/마법)는 드리프트 제외", () => {
  const pages = [P(1, "요정이 마법의 꽃을 주었어요.")];
  assert.ok(checkThematicDrift(pages, "family")); // childElements 없으면 flag
  assert.equal(checkThematicDrift(pages, "family", ["요정", "마법의 꽃"]), null); // 아이가 고름 → 통과
  // 아이가 안 고른 판타지는 여전히 flag
  assert.ok(checkThematicDrift([P(1, "인어가 나타났어요.")], "family", ["요정"]));
});

test("v2IssueCountByPage: 페이지 귀속 이슈만 집계(전역 이슈 제외)", () => {
  const pages = [P(1, "별이가 갔어요. 놀았어요. 잤어요.")]; // 인과X + 종결 3연속
  const counts = v2IssueCountByPage(pages, { childElements: ["풍선"], theme: "family", level: "sprout" });
  assert.ok((counts.get(1) ?? 0) >= 2); // causality + endingDiversity가 p1 귀속
  // utilization(풍선 빠짐)은 pages:[] 전역이라 집계 안 됨
});

test("checkEndingDiversity: 3연속 동일 종결 fail", () => {
  const bad = [P(1, "갔어요. 놀았어요. 잤어요.")]; // ~어요 3연속
  assert.ok(checkEndingDiversity(bad));
  const good = [P(1, "갔어요. 재밌었지. 그랬대요.")];
  assert.equal(checkEndingDiversity(good), null);
});

test("checkPageRole(strong): climax 위치 이탈/누락 잡음", () => {
  assert.ok(checkPageRole([P(1, "x")], "strong")); // climax 없음
  const climax = anchorsFor().climax;
  assert.equal(checkPageRole([P(climax, "x", "climax")], "strong"), null); // 그 장수의 절정은 정상
  assert.ok(checkPageRole([P(climax - 6, "x", "climax")], "strong")); // 이탈
});

test("validatePagesV2: 새싹=pageRole 제외, 튼튼=포함", () => {
  const pages = [P(1, "별이가 갔어요. 놀았어요. 잤어요.")];
  const sprout = validatePagesV2(pages, { childElements: [], theme: "family", level: "sprout" });
  assert.ok(!sprout.some((i) => i.check === "pageRole"));
  const strong = validatePagesV2(pages, { childElements: [], theme: "family", level: "strong" });
  assert.ok(strong.some((i) => i.check === "pageRole"));
});
