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

/**
 * 리빌 문구 **호출부**가 표를 부르는지 — `gameOfferWiring`·`companionWrapUp`과 같은 패턴.
 *
 * 검수 경고 2026-09-01: 지금은 정확하지만 **되돌려도 잡을 자가 없다.**
 * 이 스프린이 실제로 겪은 사고가 정확히 그것이다 — 화면에 뜨는 글자가 상수로 굳어 있었고,
 * 나는 도달 불가능한 폴백만 번역해 놓고 「다 잡았다」고 보고할 뻔했다.
 */
test("[틀 문구] 리빌 문구 호출부가 표를 부른다 — 하드코딩으로 되돌리면 잡는다", () => {
  const studio = readFileSync("src/pages/StoryStudio.tsx", "utf8");
  // 🔴 상수가 아니라 함수여야 한다 — 상수는 언어를 못 따른다.
  assert.match(studio, /const revealWaitLabel = \(language\?: string\) =>/, "리빌 대기 문구가 함수가 아니다");
  assert.doesNotMatch(studio, /const REVEAL_WAIT_LABEL\s*=/, "상수가 되살아났다 — 언어를 못 따른다");
  // 세 자리 전부 서버 판정 언어를 쓴다(`storyLanguage`면 플래그 OFF에서 갈린다).
  // ⚠️ `letterArrived`는 **dev 하네스에만** 있다(`?_popup=reveal-offer`). 프로덕션 경로가 아니다 —
  //    가드를 쓰다 이걸 «프로덕션 3자리»로 잘못 알고 있었다는 걸 테스트가 반증했다. 사실을 적는다.
  assert.match(studio, /revealProgressLabel: shell\.letterArrived/, "dev 하네스 편지 문구가 표를 안 쓴다");
  assert.match(studio, /revealProgressLabel: chatShellCopy\(chatLanguageRef\.current\)\.revealDone/, "완료 문구가 하드코딩이다");
  const waits = studio.match(/revealProgressLabel: revealWaitLabel\(chatLanguageRef\.current\)/g) ?? [];
  // ⚠️ **두 자리**다 — 최초 patch와 interval tick. 하나만 고치면 크롤 도중 한국어로 돌아간다.
  assert.equal(waits.length, 2, `리빌 대기 문구 배선이 ${waits.length}자리 (2여야 한다 — 최초 + 크롤 tick)`);
});
