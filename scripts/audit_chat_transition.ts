/**
 * audit_chat_transition.ts — 챗 «이음말» 전수 스캐너 (결정론 후보 추출만, 판정 X).
 *
 * 한 턴의 밀리 말풍선은 [결과 버블 → 사건 버블 → 질문]이다.
 * 편집장 지적: 결과 버블이 완결형으로 끝났는데 사건 버블이 표지 없이 새 사건을 열면 갑작스럽다.
 *   예) "야호~! 하고 외치니 숲이 인사하는 것 같아!" → "팔랑~ 지도 조각이 나뭇가지에 걸려 있어!"
 * = companion-copy-review P14 ②(직전이 완결형이면 전환어 부착) 미적용 지점.
 *
 * 축A: 사건 버블 머리에 표지 없음 + 직전이 클리프행어 아님  → 연결음 후보
 * 축B: 사건 버블 한 개 안에 사건 둘(내부 전환 표지)          → 버블 분할 후보
 */
import { writeFileSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const NAME = { childName: "민아", heroName: "토토" };

/** 사건 버블 머리에 설 수 있는 표지 — 주의환기(어?·앗) + 전환(그런데·그때) 둘 다. */
const HEAD_MARKS = [
  "어?", "어!", "어,", "어라", "엇", "앗", "아!", "아,", "와!", "와,", "우와", "오!", "오,",
  "그런데", "근데", "그때", "바로 그때", "그러자", "그러곤", "그러고는", "그러다", "그리고",
  "하지만", "그래도", "이윽고", "드디어", "마침내", "어느새", "그래서", "이제", "다시",
  "저기", "저쪽", "쉿", "잠깐", "헉", "이런", "어머", "짜잔", "그런데 그때",
  // P14③ 자체 표지 — 전환어가 이미 문장 안에 서 있는 것들(중복 부착 금지)
  "여전히", "갑자기", "오히려", "아직", "대신", "알았다", "그래도", "이번엔", "이번에는", "잠시 후", "곧",
];
/** 직전 줄이 이미 다음을 당기고 있는가(= 전환어 금지, P14 ①). */
const CLIFF_TAIL = /(?:는데|은데|ㄴ데|지만|순간|그런데|하니|보니|앗|큰일이야|어쩌지|어떡하지|어쩌나)\s*[~∼…!?.·]*\s*$/;

/** 한 버블 안에서 «다른 사건»으로 넘어가는 표지 — 문장 머리가 아닌 «안»에 있을 때. */
const INNER_SWITCH = /(?:그런데|근데|하지만|그리고|저기선|저기서는|저쪽에선|저쪽에서는|한편|그러다)/;

const mark = (s: string) => HEAD_MARKS.find((m) => s.trimStart().startsWith(m));
const sentences = (s: string) => s.split(/(?<=[.!?…])\s+/).filter(Boolean);

type Row = {
  theme: string; seed: number; q: number;
  prev: string; cur: string; picked: string | null;
  headMark?: string; cliff: boolean; inner?: string; nSent: number;
  axisA: boolean; axisB: boolean;
};
const rows = new Map<string, Row>();

for (const theme of THEMES) {
  for (const seed of SEEDS) {
    let frontier: Array<{ answers: QaPair[]; picked: string | null }> = [{ answers: [], picked: null }];
    for (let q = 1; q <= 10; q++) {
      const next: typeof frontier = [];
      const seen = new Set<string>();
      for (const node of frontier) {
        const state = deriveGameStateV2(node.answers, theme, seed);
        const key = `${JSON.stringify(state)}|${node.picked ?? ""}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const t = renderAuthoredTurn({ q, theme, seed, ...NAME, state, language: "ko" } as never);
        const say = t.say.map((s: string) => s.trim()).filter(Boolean);
        if (q !== 1 && say.length >= 2) {
          for (let i = 1; i < say.length; i++) {
            const prev = say[i - 1], cur = say[i];
            const sig = `${theme}|${prev}|${cur}`;
            if (rows.has(sig)) continue;
            const headMark = mark(cur);
            const cliff = CLIFF_TAIL.test(prev);
            const body = cur.slice((headMark ?? "").length);
            const inner = INNER_SWITCH.exec(body)?.[0];
            const nSent = sentences(cur).length;
            rows.set(sig, {
              theme, seed, q, prev, cur, picked: node.picked,
              headMark, cliff, inner, nSent,
              axisA: !headMark && !cliff,
              axisB: !!inner && nSent >= 2,
            });
          }
        }
        for (const c of t.choices) next.push({ answers: [...node.answers, { question: t.questionBubble, answer: c.value, optionId: c.id }], picked: c.display });
      }
      frontier = next;
      if (frontier.length > 4096) throw new Error(`frontier 폭주 ${frontier.length}`);
    }
  }
}

const list = [...rows.values()];
console.log(`쌍(결과→사건) ${list.length}개 · 축A(표지 없음) ${list.filter((r) => r.axisA).length} · 축B(두 사건) ${list.filter((r) => r.axisB).length} · 둘 다 ${list.filter((r) => r.axisA && r.axisB).length}`);
writeFileSync(process.argv[2] ?? "chat_transition.json", JSON.stringify(list, null, 1));
