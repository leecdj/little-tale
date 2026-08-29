/**
 * companionBookSheet.ts — 북 산출물 시트(markdown) 빌더. [북 연동 spec 2026-07-08 §⑤]
 * 코드(팔레트+조립)가 단일 진실 — 시트는 생성물. 편집 흐름은 companionSheet.ts와 동일:
 *   사용자가 docs/content/companion-book-{theme}.md 를 고침 → AI가 팔레트(북 필드/beatOverrides)에 반영 →
 *   `node scripts/gen_companion_book_sheet.ts {theme}` 재생성 → 가드 테스트가 미동기 편집을 fail로 잡음.
 */
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { episodeFor, paletteV2For } from "./companionPalette.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

export function buildCompanionBookSheet(theme: string): string {
  const L: string[] = [];
  L.push(`# companion 북 시트 — ${theme} (완주 산출물: 요약·제목·아웃라인)`);
  L.push("");
  L.push("> ⚠️ 이 파일은 팔레트+조립 코드에서 **생성**됩니다. 직접 편집 후에는 AI에게 \"반영해줘\"라고 요청하세요 —");
  L.push("> AI가 팔레트(북 필드·beatOverrides)에 반영하고 `node scripts/gen_companion_book_sheet.ts " + theme + "`로 재생성합니다.");
  L.push("");
  L.push("## 편집 규칙");
  L.push("");
  L.push("- **책 = 주인공(캐릭터) 혼자의 모험** — 아이는 내용에 등장하지 않고 표지의 작가명으로만 (편집장 정정 2026-07-08)");
  L.push("- **요약**(팝업 본문): 4문장 — 사건 → 주인공 출발 → 위기 되짚기(위기는 시드 고정이라 허용) → 절정+그림책. 조력자·해결 방식 언급 금지 (선택마다 달라지는 내용은 책 본문 몫)");
  L.push("- **제목**: 경로당 3개 — ①질문형(물음표로 끝, **결말은 숨긴다**) ②일반형(\"~를 찾아서\"·사물 명사구) ③오브젝트·모험형(\"인물의 오브젝트\"·\"장소 모험\"). **①은 반드시 하나**. 주인공 이름은 넣지 않는다(이야기 속 인물이 온다). 6~16음절, 대시(—) 금지. 판정 원본 = titleRules.ts");
  L.push("- **아웃라인 표**: 아이에게 안 보이는 LLM 장면 지시서 — 문장이 예뻐야 하는 게 아니라 **무슨 일이 그 페이지에서 일어나는지**가 맞아야 함. 고치면 해당 페이지만 승격(beatOverrides)");
  L.push("- `(조립)` 표기가 붙은 칸은 챗 저작 문장의 재사용 — 원본을 고치면 챗에도 반영됨 (지목 시 AI가 승격/원본 중 판단해 제안)");
  L.push("- 조사·문법·코드 반영은 전부 AI 몫");
  L.push("");

  for (let sd = 0; sd < 4; sd++) {
    for (const pick of [0, 1] as const) {
      const label = pick === 0 ? "A" : "B";
      const ep = episodeFor(theme, sd);
      const allAnswers = playAnswers(theme, sd, pick);
      const book = buildAuthoredBookOutputs({ theme, variationSeed: sd, allAnswers, childName: "민준", heroName: "별이" });
      L.push(`## 경로 시드${sd} · ${label} (주인공=별이 렌더 — 아이는 책에 등장하지 않음, 표지 작가명만)`);
      L.push("");
      L.push(`### 요약 (팝업) ${ep?.summaries ? "" : "(폴백 — 미저작)"}`);
      L.push("");
      L.push(`> ${book.summary_ko}`);
      L.push("");
      L.push(`### 제목 3개 ${ep?.titles ? "" : "(폴백 — 미저작)"}`);
      L.push("");
      for (const t of book.titleSuggestions) L.push(`- ${t}`);
      L.push("");
      L.push(`### 아웃라인 ${STORYBOOK_PAGE_COUNT}p (LLM 장면 지시서 — 산문은 LLM이 씀)`);
      L.push("");
      L.push("| p | phase | beat |");
      L.push("|---|---|---|");
      for (const row of book.outline20 as Array<{ page: number; phase: string; beat: string }>) {
        const authored = row.page === 1 || row.page === STORYBOOK_PAGE_COUNT || ep?.beatOverrides?.[row.page];
        L.push(`| ${row.page} | ${row.phase} | ${authored ? "" : "(조립) "}${row.beat.replace(/\|/g, "\\|")} |`);
      }
      L.push("");
    }
  }

  L.push("## 팔레트 원본 (토큰 꼴 — 편집의 본체)");
  L.push("");
  for (let sd = 0; sd < 4; sd++) {
    const ep = episodeFor(theme, sd);
    L.push(`### 시드${sd}`);
    L.push("");
    L.push(`- summaries: A "${ep?.summaries?.[0] ?? "(미저작)"}" / B "${ep?.summaries?.[1] ?? "(미저작)"}"`);
    L.push(`- titles A: ${ep?.titles?.[0]?.join(" · ") ?? "(미저작)"}`);
    L.push(`- titles B: ${ep?.titles?.[1]?.join(" · ") ?? "(미저작)"}`);
    L.push(`- bookIntro: A "${ep?.bookIntro?.[0] ?? "(미저작)"}" / B "${ep?.bookIntro?.[1] ?? "(미저작)"}"`);
    L.push(`- bookEnding: A "${ep?.bookEnding?.[0] ?? "(미저작)"}" / B "${ep?.bookEnding?.[1] ?? "(미저작)"}"`);
    L.push("");
  }
  return L.join("\n");
}
