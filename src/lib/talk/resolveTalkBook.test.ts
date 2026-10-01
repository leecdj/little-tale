import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTalkBook } from "./resolveTalkBook.ts";
import type { TalkBook } from "./talkTypes.ts";

const item = (q: string) => ({
  n: 1 as const, kind: "wish" as const, scene: { page: 1 },
  say: [[{ q }]], ask: [["너도 좋겠어?"], ["뭘 하고 싶어?"]] as const,
  help: { learn: "x", why: "y" },
  follow: [{ when: "바로 대답하면", say: "a" }, { when: "모른다고 하면", say: "b" }, { when: "다른 얘기를 하면", say: "그 얘기도 좋아. c" }] as const,
});
/** 인용문이 없는 채움 문항 — 판정은 `{q}`만 보므로(이 모듈의 계약) 이 둘은 결과에 영향이 없다.
 *  §11로 `items`가 **4-튜플**이라 네 칸을 채워야 타입이 선다. */
const plain = (n: 2 | 4, kind: "other" | "together", page: number) => ({
  ...item("“안 쓰이는 말”"), n, kind, scene: { page }, say: [["나도 그럴 때가 있어."]],
});
const A: TalkBook = {
  theme: "magic", background: "마법 숲", branch: "A",
  items: [
    item("“내 손, 마법 손!”"),
    plain(2, "other", 3),
    { ...item("“반짝반짝, 켜져라!”"), n: 3, kind: "self", scene: { page: 7 } },
    plain(4, "together", 10),
  ],
};
const B: TalkBook = { ...A, branch: "B", items: [item("“비눗방울 타고!”"), A.items[1], A.items[2], A.items[3]] };

test("산문에 인용문이 전부 있는 후보를 고른다 — 분기 역판정", () => {
  const pages = [{ number: 1, content: "토리는 “내 손, 마법 손!” 하고 외쳤어요." }, { number: 7, content: "“반짝반짝, 켜져라!”" }];
  assert.equal(resolveTalkBook({ theme: "magic", background: "마법 숲", pages }, [A, B])?.branch, "A");
});
test("둘 다 안 맞으면 null — 끼우지 않는다(그림·말 어긋남 방지)", () => {
  const pages = [{ number: 1, content: "전혀 다른 책" }];
  assert.equal(resolveTalkBook({ theme: "magic", background: "마법 숲", pages }, [A, B]), null);
});
test("테마·배경이 다르면 후보가 아니다", () => {
  const pages = [{ number: 1, content: "“내 손, 마법 손!” “반짝반짝, 켜져라!”" }];
  assert.equal(resolveTalkBook({ theme: "family", background: "마법 숲", pages }, [A, B]), null);
});
