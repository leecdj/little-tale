/**
 * en_chat_pipeline.ts — 한 테마의 영어 챗 저작을 **끝까지** 돌린다.
 *
 * ## 순서가 핵심이다 (가족 테마에서 실측으로 알아냈다)
 * 공정끼리 서로 되돌린다. 어휘를 먼저 맞추면 의미가 깨지고, 의미를 고치면 모양이 깨진다.
 * 그래서 **덜 근본적인 것이 뒤에** 온다:
 *
 *   ① 옮긴다        translate_chat        — 기계 초벌
 *   ② 사건이 같은가   audit_chat_en         — 「졸고 있어」가 `tired`가 되던 자리
 *   ③ 그 자리에 맞나  audit_chat_context    — Q10 작별인데 `say hi`, 「바로 그때!」→`Then suddenly!`
 *   ④ 밀리답게 들리나 audit_chat_voice      — 주어 없는 문장·사라진 소리말
 *   ⑤ 연결어미        audit_chat_connective — 「-니」를 When으로 직역하면 발견이 조건문이 된다
 *   ⑥ 인칭            fix_chat_person       — 밀리는 «나»다. 질문·카드는 안 건드린다(공동 제안)
 *   ⑥ 어휘            simplify_chat_en      — 초등 권장 게이트
 *   ⑦ 모양            fix_chat_shape        — 시제·주어·대소문자 (어휘가 깨뜨린 것을 마지막에 여민다)
 *   ⑧ 게이트          shape · word-level · 한글 누출
 *
 * ⑤⑥이 뒤인 이유: 뜻과 목소리가 정해진 **다음에** 다듬어야 다듬다 뜻을 잃지 않는다.
 * 🔴 그리고 **모양이 마지막**이다 — 어휘를 고치면 주어·시제가 깨지므로, 여미는 쪽이 뒤에 와야 한다.
 *
 * 사용: node scripts/en_chat_pipeline.ts <lang> <theme…>
 *       node scripts/en_chat_pipeline.ts en adventure friendship
 */
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const lang = args[0] ?? "en";
const themes = args.slice(1);
if (!themes.length) { console.error("사용: node scripts/en_chat_pipeline.ts <lang> <theme…>"); process.exit(1); }

function run(script: string, extra: string[] = [], quiet = false): string {
  const t0 = Date.now();
  try {
    const out = execFileSync("node", [`scripts/${script}`, ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    if (!quiet) process.stdout.write(out.split("\n").filter((l) => l.trim()).slice(-2).join("\n") + "\n");
    console.log(`      (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    return out;
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    const out = (err.stdout ?? "") + (err.stderr ?? "");
    if (!quiet) process.stdout.write(out.split("\n").filter((l) => l.trim()).slice(-3).join("\n") + "\n");
    return out;
  }
}

const gatePasses = (out: string) => /✅/.test(out) && !/❌/.test(out);

for (const theme of themes) {
  console.log(`\n${"═".repeat(58)}\n  ${theme}\n${"═".repeat(58)}`);

  // `--skip-translate` = 이미 옮긴 테마의 **감사만** 다시 돈다(세션이 끊겨 중간에 멈췄을 때).
  if (process.argv.includes("--skip-translate")) {
    console.log("\n  ① 옮긴다 — 건너뜀(--skip-translate)");
  } else {
  console.log("\n  ① 옮긴다");
  run("translate_chat.ts", [lang, theme]);
  //  모델이 배치를 통째로 안 돌려주는 일이 있다 — 빠진 것만 두 번 더 부른다.
  for (let i = 0; i < 2; i++) run("translate_chat.ts", [lang, theme, "--missing"], true);
  }

  console.log("\n  ② 사건이 같은가");
  run("audit_chat_en.ts", [lang, theme]);

  console.log("\n  ③ 그 자리에 맞나 (맥락·직역)");
  run("audit_chat_context.ts", [lang, theme]);

  console.log("\n  ④ 밀리답게 들리나");
  run("audit_chat_voice.ts", [lang, theme]);

  console.log("\n  ⑤ 연결어미 — 「When…」 직역을 푼다");
  run("audit_chat_connective.ts", [lang, theme]);

  console.log("\n  ⑥ 인칭 — 밀리는 «나»라고 말한다");
  run("fix_chat_person.ts", [lang]);

  console.log("\n  ⑥⑦ 모양 → 어휘 (서로 되돌리므로 붙는 데까지 반복)");
  for (let round = 1; round <= 3; round++) {
    // 🔴 **어휘를 먼저, 모양을 나중에.** 반대로 하면 simplify가 모양을 깨뜨린 채 라운드가 끝난다
    //    (adventure가 그렇게 25건을 안고 나갔다 — 2026-08-31).
    run("simplify_chat_en.ts", [lang, "--rounds=3"], true);
    run("fix_chat_shape.ts", [lang], true);
    run("gen_chat_i18n.ts", [], true);
    const shape = run("check_chat_shape.ts", [lang], true);
    const words = run("check_en_word_level.ts", ["--scope", "chat", "--lang", lang], true);
    const okShape = gatePasses(shape), okWords = gatePasses(words);
    const pct = words.match(/초등 목록 안 ([\d.]+)%/)?.[1] ?? "?";
    console.log(`      라운드 ${round} — 모양 ${okShape ? "✅" : "❌"} · 어휘 ${pct}% ${okWords ? "✅" : "❌"}`);
    if (okShape && okWords) break;
  }

  console.log("\n  ⑦ 게이트");
  run("gen_chat_i18n.ts", [], true);
  const shape = run("check_chat_shape.ts", [lang], true);
  const words = run("check_en_word_level.ts", ["--scope", "chat", "--lang", lang], true);
  console.log(`      모양   ${gatePasses(shape) ? "✅ 통과" : "❌ " + (shape.match(/어긋남 (\d+)개/)?.[1] ?? "?") + "건"}`);
  console.log(`      어휘   ${words.match(/초등 목록 안 ([\d.]+)%/)?.[1] ?? "?"}% ${gatePasses(words) ? "✅" : "❌"}`);
  console.log(`\n  ✔ ${theme} 끝 — 남은 것: 한글 누출 테스트에 이 테마를 등재하고 편집장 검수`);
}

console.log(`\n${"═".repeat(58)}`);
console.log("전 테마 끝. 다음:");
console.log("  1. chatI18nLeak.test.ts의 AUTHORED_THEMES에 새 테마 등재");
console.log("  2. npm run verify");
console.log("  3. 테마별 편집판 아티팩트로 편집장 검수");
