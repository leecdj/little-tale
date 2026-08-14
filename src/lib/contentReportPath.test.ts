import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { supportMailtoUrl, SUPPORT_EMAIL } from "./support.ts";

// ── 이 파일이 잠그는 것 (CS-P0-008) ─────────────────────────────────────────
// 생성 이미지를 기계가 검사하는 계층이 0이다(편집장 결정 D3-A: 지금은 도입하지 않는다).
// 그래서 사람이 알려주는 길이 **닿는 곳에** 있어야 하고, 그 메일이 우리가 실제로
// 처리할 수 있는 모양(책 번호·장 번호 프리필, 아이 이름 0)이어야 한다.
//
// 🔴 [2026-08-15 편집장 결정] **읽기 화면(PreviewStory·SharedStory)의 링크는 걷었다.**
//    종전 TRU-P0-001 · CS-P0-006은 "그림을 보는 화면에서 1클릭"을 요건으로 걸었지만,
//    책 아래 아무 것에도 안 붙은 밑줄 한 줄이 화면을 미완성으로 보이게 했고
//    편집장이 "필요 없다"로 판정했다. 남은 진입점은 아래 두 테스트가 잠근다:
//    **내 책장**(결제 문의와 나란히) · **랜딩 FAQ**. 되살릴 거면 떠 있는 줄이 아니라
//    완성 카드 **안**이다.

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
// 읽기 화면에서 걷어낸 뒤 남은 두 곳이 **실제로 배선돼 있는지**를 잠근다
// (producer만 있고 consumer 0이면 신고 경로가 통째로 사라진다).

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

test("🔴 읽기 화면에는 떠 있는 신고 링크가 없다 (되돌림 방지 — 편집장 2026-08-15)", () => {
  for (const [file, rel] of [
    ["PreviewStory", "../pages/PreviewStory.tsx"],
    ["SharedStory", "../pages/SharedStory.tsx"],
  ] as const) {
    const src = read(rel);
    // 주석에는 경위가 남아 있어야 하므로 문구 등장 자체는 허용한다 — **렌더되는 앵커**만 막는다.
    const rendered = src.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.equal(
      rendered.includes("이 책에 이상한 부분이 있나요?"),
      false,
      `${file}: 읽기 화면 아래 떠 있는 신고 링크가 되살아났다`,
    );
  }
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
