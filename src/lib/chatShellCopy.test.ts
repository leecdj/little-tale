import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chatShellCopy, waitingLine } from "./chatShellCopy.ts";

/**
 * **챗 화면의 틀 문구가 두 언어를 같이 덮는가.**
 *
 * ## 왜 있나 (2026-09-01)
 * 편집장이 「게임 진입 질문도 번역됐나?」라고 물어서 경로를 훑다가, 저작 4,022줄을 다 옮겨 놓고
 * **화면의 틀은 한국어**인 것을 발견했다 — 모든 버블 옆 화자 이름표가 「밀리」였고
 * 「친구가 기다리고 있어요」·「다섯 조각이 모여…」·「스케치하는 중…」이 그대로 떴다.
 * 게이트가 여섯 개인데 하나도 **컴포넌트에 굳은 글자**를 안 봤다.
 */
test("[틀 문구] 두 언어가 같은 자리를 덮는다 — 한쪽만 늘리면 그 문구가 한국어로 남는다", () => {
  const ko = chatShellCopy("ko");
  const en = chatShellCopy("en");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
  for (const [k, v] of Object.entries(en)) {
    assert.ok(!/[가-힣]/.test(v), `${k}: 영어 표에 한글이 남았다 — "${v}"`);
    assert.ok(v.trim().length > 0, `${k}: 비었다`);
  }
  for (const [k, v] of Object.entries(ko)) {
    assert.ok(/[가-힣]/.test(v), `${k}: 한국어 표가 한글이 아니다 — "${v}"`);
  }
});

test("[틀 문구] 모르는 언어·없음은 한국어로 떨어진다", () => {
  assert.deepEqual(chatShellCopy(undefined), chatShellCopy("ko"));
  assert.deepEqual(chatShellCopy("ja"), chatShellCopy("ko"));
  assert.notDeepEqual(chatShellCopy("en"), chatShellCopy("ko"));
});

test("[틀 문구] 이름 자리 — 조사는 호출부가 붙인다(이 파일은 언어 중립이어야 한다)", () => {
  const en = chatShellCopy("en");
  assert.equal(waitingLine(en, "Byeoli"), "Byeoli is waiting for you!");
  assert.equal(waitingLine(en, "  "), en.waitingNoName);
  assert.equal(waitingLine(en, undefined), en.waitingNoName);
  // 🔴 조사 결합 함수를 이 파일이 부르면 안 된다 — 영어 경로가 한국어 규칙을 물고 들어온다.
  // ⚠️ 주석을 걷어내고 본다 — 머리말이 `withSubjectParticle`을 **설명**하는 것까지 잡으면
  //    자기 문서를 못 쓰게 된다(첫 판이 정확히 그렇게 오탐했다).
  const src = readFileSync("src/lib/chatShellCopy.ts", "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.ok(!/withSubjectParticle|koreanJosa|josa\(/.test(src), "틀 문구 표가 조사 결합을 부른다");
});

/**
 * 컴포넌트에 **한글이 다시 굳지 않았나** — `gameCopyLeak.test.ts`의 챗 화면 판.
 * allowlist는 「아직 영어가 안 된 것」이 아니라 **「영어로 안 하기로 한 것」**이다.
 */
test("[틀 문구] 챗 화면 컴포넌트에 굳은 한글이 없다", () => {
  /** 부모가 읽는 것 · a11y — 편집장 결정으로 한국어 유지. */
  const KEEP = [
    /aria-[a-z]+=/, /alt=/, /console\.\w+\(/,
    /placeholder=/,                       // 어른이 채우는 입력칸
  ];
  const FILES = [
    "src/components/studio/StudioChatLog.tsx",
    "src/components/studio/GameOfferButtons.tsx",
    "src/components/ChatStartGate.tsx",
    "src/components/ChatSoundNotice.tsx",
    "src/components/SceneInterstitial.tsx",
    // 🔴 검수가 여기 빠진 걸 잡았다 — 리빌 문구가 이 파일 밖(StoryStudio 상수)에 살았다.
    "src/components/CharacterRevealParcel.tsx",
  ];
  const strip = (s: string) => {
    let o = "", i = 0;
    while (i < s.length) {
      if (s.startsWith("//", i)) { const j = s.indexOf("\n", i); i = j < 0 ? s.length : j; }
      else if (s.startsWith("/*", i)) { const j = s.indexOf("*/", i); i = j < 0 ? s.length : j + 2; }
      else { o += s[i]; i++; }
    }
    return o;
  };
  const leaks: string[] = [];
  for (const f of FILES) {
    const src = strip(readFileSync(f, "utf8"));
    for (const m of src.matchAll(/>\s*([^<>{}\n]*[가-힣][^<>{}]*?)\s*</g)) {
      leaks.push(`${f}: >${m[1].trim()}<`);
    }
    for (const m of src.matchAll(/"([^"\n]*[가-힣][^"\n]*)"|'([^'\n]*[가-힣][^'\n]*)'/g)) {
      const before = src.slice(Math.max(0, m.index! - 60), m.index!);
      if (KEEP.some((rx) => rx.test(before))) continue;
      leaks.push(`${f}: "${(m[1] ?? m[2]) as string}"`);
    }
  }
  assert.deepEqual(
    leaks, [],
    `챗 화면에 굳은 한글이 있다 — chatShellCopy.ts로 옮겨라:\n  ${leaks.join("\n  ")}`,
  );
});
