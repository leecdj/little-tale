import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { bookI18n } from "./companionPaletteI18n.ts";

/**
 * 저작본 ↔ 생성물 대조 — **아이가 읽는 문장은 생성물에서 나온다.**
 *
 * 🔴 왜 (병행 세션의 실사고 2026-09-01): 저작 JSON을 고치고 생성 스크립트를 안 돌린 채 머지해서
 * `chat-i18n/en.json`은 고쳐졌는데 Edge가 읽는 `companionChatI18n.ts`는 옛 문구 그대로였다.
 * **565건이 갈린 채 main에 들어갔고** `npm run verify` 6,141건이 전부 통과했다 —
 * 아무도 그 둘을 대조하지 않았기 때문이다. 배포했으면 화면은 하나도 안 바뀐 채 「고쳤다」가 됐다.
 *
 * 책 산문은 이미 대조가 있었는데(`companionBookProse.test.ts` ②) **팔레트는 뚫려 있었다.**
 * 스냅샷 검사(`check_en_snapshot.ts`)는 「번역이 지금 한국어와 맞나」를 보지
 * 「생성물이 저작과 맞나」는 안 본다 — 다른 축이다.
 *
 * 재생성: `node scripts/gen_palette_i18n.ts`
 */
const DIR = "docs/content/palette-i18n";
const LANGS = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(".json", ""));

test("저작한 언어가 하나라도 있다 — 목록이 비면 이 테스트가 아무것도 안 지킨다", () => {
  assert.ok(LANGS.length > 0, `${DIR}에 저작 파일이 없다`);
});

for (const lang of LANGS) {
  test(`${lang}: 저작본의 모든 조각이 소비 함수에서 **글자 그대로** 나온다`, () => {
    const authored = JSON.parse(readFileSync(`${DIR}/${lang}.json`, "utf8")) as
      Record<string, { bookFrag?: string; label?: string; helpeeName?: string }>;
    const ids = Object.keys(authored);
    assert.ok(ids.length > 100, `${lang} 저작본이 너무 작다: ${ids.length}개`);
    const drift: string[] = [];
    for (const id of ids) {
      const got = bookI18n(id, lang);
      for (const k of ["bookFrag", "label", "helpeeName"] as const) {
        const want = authored[id][k];
        if (want === undefined) continue;
        if (got?.[k] !== want) drift.push(`${id}.${k}\n      저작 「${want}」\n      생성 「${got?.[k] ?? "(없음)"}」`);
      }
    }
    assert.deepEqual(drift, [],
      `저작본과 생성물이 갈렸다 ${drift.length}건 — \`node scripts/gen_palette_i18n.ts\` 를 안 돌렸다.\n` +
      `  이걸 놓치면 파일은 고쳐졌는데 **화면은 안 바뀐다.**\n  ${drift.slice(0, 3).join("\n  ")}`);
  });

  test(`${lang}: 생성물에 저작본이 모르는 id가 없다 — 지운 조각이 살아 있으면 안 된다`, () => {
    const authored = JSON.parse(readFileSync(`${DIR}/${lang}.json`, "utf8")) as Record<string, unknown>;
    const src = readFileSync("supabase/functions/_shared/prompts/companionPaletteI18n.ts", "utf8");
    const block = src.slice(src.indexOf(`"${lang}": {`));
    const generated = [...block.slice(0, block.indexOf("\n  },")).matchAll(/^\s{4}"([^"]+)":/gm)].map((m) => m[1]);
    const ghosts = generated.filter((id) => !(id in authored));
    assert.deepEqual(ghosts, [], `저작본에서 지웠는데 생성물에 남은 id — 재생성할 것`);
  });
}
