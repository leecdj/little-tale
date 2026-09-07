import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * [보너스 3 · 2026-09-05] **화면을 덮는 것들의 층위를 한 표로 잠근다.**
 *
 * ## 무엇이 잘못돼 있었나 (브라우저 실측)
 * 다이얼로그는 `z-50`(Radix `DialogOverlay`/`DialogContent`)인데, 전면 관문·힌트 스크림이
 * `z-[100]`이라 **다이얼로그 위에 그려졌다.** 그런데 Radix가 열려 있는 동안 `<body>`에
 * `pointer-events: none`을 걸기 때문에 그 스크림은 **클릭을 못 받는다** — 그려지기만 하고 죽는다.
 *
 * 실측: 시작 관문이 뜬 채로 나가기 다이얼로그를 열면, 관문의 「톡! 눌러서 시작하기」 버튼
 * 좌표에서 `document.elementFromPoint`가 **「계속 만들기」**(다이얼로그 버튼)를 돌려준다.
 * 사용자는 보이는 버튼을 누르는데 아무 일도 안 일어나고, 진짜 살아 있는 버튼은 흐릿한 블러
 * 아래 숨어 있다. 「버튼이 전혀 작동을 안 한다」의 한 종류다.
 *
 * ## 그래서 규칙 하나
 * **화면을 덮는 `fixed` 레이어는 다이얼로그 층(50)을 넘지 않는다.** 넘겨야 하는 것은
 * 토스트뿐이고(작업의 결과를 알리므로 다이얼로그 위가 맞다) 그건 `components/ui/`에 산다.
 *
 * 이 테스트는 «표를 지키는 사람»이다 — 표는 `docs/DESIGN.md`에 적혀 있다.
 */

/** 다이얼로그가 앉는 층. 이 위로 올라가는 전면 레이어는 클릭이 죽은 채로 그려진다. */
const DIALOG_LAYER = 50;

/**
 * 예외는 여기 이름으로만 산다 — 규칙을 조용히 비켜 가는 길을 남기지 않는다.
 * · `components/ui/` = 디자인 시스템 원본(토스트 뷰포트가 100을 쓴다. 알림은 다이얼로그 위가 맞다)
 * · `_versions/` = 자동 백업본, 살아 있는 코드가 아니다
 */
const EXEMPT_DIRS = ["/components/ui/", "/_versions/"];

function tsxFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) tsxFiles(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

/**
 * 한 줄에서 «클래스 문자열» 후보를 뽑는다 — 따옴표·백틱 안쪽만 본다.
 *
 * ⚠️ **의도적 스코프 제한**(검수 지적 2026-09-05): `cn("fixed …", cond && "z-70")`처럼
 *    `fixed`와 z가 **서로 다른 문자열 조각**으로 갈리면 이 스캐너는 못 잡는다.
 *    지금 트리에 그런 자리는 0건이고(전수 확인), 조각을 합쳐 보게 만들면 오탐이 늘어
 *    가드가 죽는다(`branch_guard` 교훈). 다음 회귀는 이 길로 들어올 수 있음을 적어 둔다.
 */
function classStrings(src: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  src.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/"([^"]*)"|`([^`]*)`/g)) {
      const text = m[1] ?? m[2] ?? "";
      if (text.includes("fixed")) out.push({ line: i + 1, text });
    }
  });
  return out;
}

/**
 * 접두사 없는 z 유틸리티만 센다.
 * `focus:z-[100]`(App.tsx 스킵 링크)는 **평소엔 화면에 없다** — 키보드 포커스에서만 잠깐
 * 뜨는 4px짜리 링크라 무엇도 덮지 않는다. 접두사가 붙은 z는 조건부라 이 규칙의 대상이 아니다.
 */
function bareZ(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/(^|[\s])z-(?:\[(\d+)\]|(\d+))(?=$|[\s])/g)) {
    out.push(Number(m[2] ?? m[3]));
  }
  return out;
}

test("🔴 화면을 덮는 fixed 레이어는 다이얼로그 층(z-50)을 넘지 않는다", () => {
  const offenders: string[] = [];
  for (const file of tsxFiles("src")) {
    if (EXEMPT_DIRS.some((d) => file.includes(d))) continue;
    for (const { line, text } of classStrings(readFileSync(file, "utf8"))) {
      for (const z of bareZ(text)) {
        if (z > DIALOG_LAYER) offenders.push(`${file}:${line} → z-${z}`);
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    "다이얼로그보다 위에 그려지는 전면 레이어가 있다 — 그 레이어는 다이얼로그가 열리는 동안\n" +
      "  `body{pointer-events:none}` 때문에 **클릭이 죽은 채로 그려진다**(보이는 버튼이 안 눌린다).\n" +
      "  층위 표는 docs/DESIGN.md 「레이어 순서」. 위반:\n  " + offenders.join("\n  "),
  );
});

test("🔴 다이얼로그 원본이 z-50에서 안 움직였다 — 이 규칙의 기준선", () => {
  // 기준선이 조용히 바뀌면 위 테스트가 잘못된 것을 지킨다.
  const dialog = readFileSync("src/components/ui/dialog.tsx", "utf8");
  assert.match(dialog, /fixed inset-0 z-50/, "DialogOverlay가 z-50이 아니다");
  assert.match(dialog, /fixed left-\[50%\] top-\[50%\] z-50/, "DialogContent가 z-50이 아니다");
});
