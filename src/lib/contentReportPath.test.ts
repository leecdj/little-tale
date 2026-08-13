import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { supportMailtoUrl, SUPPORT_EMAIL } from "./support.ts";

// ── 이 파일이 잠그는 것 (TRU-P0-001 · CS-P0-006 · CS-P0-008) ────────────────
// 생성 이미지를 기계가 검사하는 계층이 0이다(편집장 결정 D3-A: 지금은 도입하지 않는다).
// 그래서 **사람이 알려주는 것이 마지막 방어선**이고, 그 길이 그림을 보는 화면에서
// 1클릭이어야 한다. 종전엔 푸터까지 스크롤해 이메일을 눈으로 찾아야 했다(3클릭 초과).

function decodedBody(url: string): string {
  const m = /body=([^&]*)/.exec(url);
  return decodeURIComponent(m?.[1] ?? "");
}

function decodedSubject(url: string): string {
  const m = /subject=([^&]*)/.exec(url);
  return decodeURIComponent(m?.[1] ?? "");
}

test("신고 메일은 전용 제목을 쓴다 (받은편지함에서 결제 문의와 섞이지 않게)", () => {
  const url = supportMailtoUrl({ topic: "content" });
  assert.ok(url.startsWith(`mailto:${SUPPORT_EMAIL}?`));
  assert.equal(decodedSubject(url), "[리틀테일] 동화책 내용 신고");
});

test("신고 본문에 책 번호·장 번호가 프리필된다 (우리가 그 페이지를 찾을 수 있어야 한다)", () => {
  const url = supportMailtoUrl({
    topic: "content",
    storyId: "11111111-2222-3333-4444-555555555555",
    storyTitle: "구름 위의 모험",
    pageNumber: 7,
  });
  const body = decodedBody(url);
  assert.ok(body.includes("11111111-2222-3333-4444-555555555555"), "책 번호가 있어야 한다");
  assert.ok(body.includes("구름 위의 모험"), "책 제목이 있어야 한다");
  assert.ok(body.includes("7장"), "장 번호가 있어야 한다");
});

test("🔴 신고 본문에 아이 이름을 넣지 않는다 (메일은 제3자를 거쳐 스레드로 보존된다)", () => {
  const url = supportMailtoUrl({
    topic: "content",
    storyId: "abc",
    storyTitle: "보리의 하루",
    pageNumber: 3,
  });
  const body = decodedBody(url);
  // 신고 처리에 필요한 것은 책 번호뿐이다. 이름·이메일을 요구하는 줄이 있으면 안 된다.
  assert.equal(body.includes("가입 이메일"), false, "신고에 계정 이메일을 요구하지 않는다");
  assert.equal(body.includes("아이 이름"), false, "아이 이름을 묻지 않는다");
});

test("신고 본문의 자유 서술은 한 줄뿐이다 (자유 입력 표면을 신고로 뚫지 않는다)", () => {
  // 구조화 슬롯(책 번호·책 제목·장 번호)은 값을 채우는 칸이지 서술 칸이 아니다.
  // 값이 비면 그 줄도 ':'로 끝나므로 슬롯 이름으로 걸러낸 뒤 센다.
  const STRUCTURED = ["책 번호", "책 제목", "몇 번째 장인가요"];
  const body = decodedBody(supportMailtoUrl({ topic: "content" }));
  const proseLines = body
    .split("\n")
    .filter((l) => l.trim().startsWith("·"))
    .filter((l) => !STRUCTURED.some((slot) => l.includes(slot)));
  assert.equal(proseLines.length, 1, `자유 서술 유도 줄이 1개여야 한다: ${proseLines.join(" | ")}`);
  assert.ok(proseLines[0].includes("무엇이 이상했나요"));
});

test("기존 topic의 본문은 바뀌지 않는다 (환불·결제 경로 회귀 방지)", () => {
  for (const topic of ["general", "refund", "payment"] as const) {
    const body = decodedBody(supportMailtoUrl({ topic, accountEmail: "a@b.c", storyTitle: "책" }));
    assert.ok(body.includes("가입 이메일: a@b.c"), `${topic}: 가입 이메일 줄이 유지돼야 한다`);
    assert.ok(body.includes("책 제목: 책"), `${topic}: 책 제목 줄이 유지돼야 한다`);
  }
});

// ── 진입점 배치 (소스 대조) ─────────────────────────────────────────────────
// "링크가 존재하는가"가 아니라 "**그림을 보는 화면에** 있는가"가 이 P0의 요건이다.

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

test("진입점: 그림을 보는 화면 2곳에 신고 링크가 있다", () => {
  for (const [file, rel] of [
    ["PreviewStory", "../pages/PreviewStory.tsx"],
    ["SharedStory", "../pages/SharedStory.tsx"],
  ] as const) {
    const src = read(rel);
    assert.ok(src.includes('topic: "content"'), `${file}: 신고 topic 링크가 없다`);
    assert.ok(
      src.includes("이 책에 이상한 부분이 있나요?"),
      `${file}: 부모 어휘 문구여야 한다(아이 화면에 "신고" 버튼 금지)`,
    );
  }
});

test("진입점: 무료 미리보기에서도 신고 링크가 렌더된다", () => {
  const src = read("../pages/PreviewStory.tsx");
  // 결제 여부를 조건에 넣으면 무료 구간의 아이가 본 그림은 신고할 길이 없어진다.
  const block = src.slice(src.indexOf("[TRU-P0-001 · CS-P0-006]"));
  const guard = block.slice(0, block.indexOf("supportMailtoUrl"));
  assert.equal(
    /hasPaidDigital/.test(guard),
    false,
    "신고 링크가 결제 여부로 가려지면 안 된다",
  );
  assert.ok(guard.includes("storyPages.length > 0"), "책이 있을 때만 보이면 된다");
});

test("진입점: 책장에 결제 문의와 나란히 신고 링크가 있다", () => {
  const src = read("../pages/MyLibrary.tsx");
  assert.ok(src.includes('topic: "content"'), "책장에 신고 링크가 없다");
  assert.ok(src.includes("이상한 내용 알리기"));
});

test("CS-P0-008: 랜딩 FAQ의 '알려주세요'가 링크다 (평문이면 지킬 수 없는 약속이다)", () => {
  const src = read("../pages/HomePage.tsx");
  const idx = src.indexOf("이상한 부분을 보시면 알려주세요");
  assert.ok(idx > 0, "FAQ 문구를 찾지 못했다");
  // 그 문구를 감싸는 앵커가 바로 앞에 있어야 한다.
  const before = src.slice(Math.max(0, idx - 400), idx);
  assert.ok(before.includes('supportMailtoUrl({ topic: "content" })'), "mailto 앵커로 감싸야 한다");
});
