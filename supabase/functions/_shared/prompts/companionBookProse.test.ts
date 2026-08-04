import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { goalPairForSeed } from "./companionPalette.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];

// (theme, seed, 분기) → 아웃라인. bi=1(B분기)은 해당 시드의 두 번째 목표를 답으로 넣어 구동
// (allAnswers:[]은 항상 bi=0만 방출하므로 B분기 산문이 게이트를 안 타던 구멍을 메움).
const outFor = (theme: string, seed: number, bi: 0 | 1) => {
  const gB = goalPairForSeed(theme, seed)[1];
  const allAnswers = bi === 0 ? [] : [{ question: "", answer: gB.label, optionId: gB.id }];
  return buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, heroName: "별이" });
};
// 존댓말 판정 대상 = 페이지의 마지막 "서술문". 두 경우엔 그 앞 서술문으로 판정한다:
//  (1) 아이 대사(따옴표 반말, 예: "…찾자!")로 끝날 때 — 대사는 반말이 정상.
//  (2) 짧은 체언 감탄(예: "이제 정말 준비 끝!")으로 끝날 때 — 시중 그림책 리듬 장치, 존댓말 서술은 그 앞에 있다.
const JOND_END = /(요|죠|답니다|습니다|입니다|랍니다)[.!?"']*$/;
const narrationEnd = (s: string): string => {
  // [15장 전환 2026-08-04] 꼬리 대사를 **끝까지** 걷어낸다. 옛 구현은 한 줄만 벗겨서,
  // 절정 페이지처럼 대사가 두 줄 연속이면(`"내가 해냈어!"` / `"해냈다!"`) 남은 대사를
  // 서술문으로 오인해 반말로 판정했다. 규칙의 뜻은 "마지막 **서술문**을 본다"이다.
  let noQuote = s.trim();
  for (;;) {
    const stripped = noQuote.replace(/\s*["'“”「『][^"'“”」』]*["'”」』][.!?]*\s*$/, "").trim();
    if (stripped === noQuote) break;
    noQuote = stripped;
  }
  const parts = (noQuote || s.trim()).split(/(?<=[.!?])\s+/);
  let i = parts.length - 1;
  if (i > 0 && !JOND_END.test(parts[i].trim()) && /!$/.test(parts[i].trim())) i -= 1;
  return parts[i] ?? "";
};

for (const theme of THEMES) {
  for (const seed of [0, 1, 2, 3]) {
    for (const bi of [0, 1] as const) {
      const br = bi === 0 ? "A" : "B";
      const out = outFor(theme, seed, bi);
      for (const row of out.outline20 as Array<{ page: number; storyText?: string }>) {
        if (!row.storyText) continue; // 미저작은 스킵(폴백 대상)
        const t = row.storyText;
        test(`[${theme} s${seed}${br} p${row.page}] 누수 0`, () => {
          assert.ok(!t.includes("{"), "미치환 토큰");
          assert.ok(!t.includes("%"), "미치환 슬롯 플레이스홀더(%HELPER%·%ITEM%)");
          assert.ok(!/\(/.test(t), "괄호 연출지시 유출");
          assert.ok(!/위기:/.test(t), "메타라벨 유출");
        });
        test(`[${theme} s${seed}${br} p${row.page}] 존댓말 종결`, () => {
          // 존댓말 종결 = 해요체(요/죠, 어요·지요·예요 포함) 또는 하십시오체 낭독형(답니다·습니다·입니다·랍니다).
          // bare "니다"는 반말 "아니다"를 오통과시키므로 실제 종결형만 열거.
          assert.ok(/(요|죠|답니다|습니다|입니다|랍니다)[.!?"']*\s*$/.test(narrationEnd(t)), `반말 종결: ${narrationEnd(t)}`);
        });
        // 편집장 검수 패턴(2026-07-10) — 재발 방지 게이트.
        test(`[${theme} s${seed}${br} p${row.page}] 따옴표 짝 (대사 깨짐 가드)`, () => {
          // [2026-07-13] bookVoiceResult가 문장 분해 후 재조립하며 solution.result의 따옴표 대사를 쪼갠 사고.
          assert.equal((t.match(/"/g) ?? []).length % 2, 0, `따옴표 홀수(대사 깨짐): ${t}`);
        });
        test(`[${theme} s${seed}${br} p${row.page}] 검수 패턴`, () => {
          assert.ok(!/코앞이었/.test(t), "즉시성 '코앞'은 현재형(코앞이에요)이어야 함");
          assert.ok(!t.includes("이제 든든"), "군더더기 '이제 든든' — '든든했어요'로");
          // 호랑이 인형(가족 소품)은 이미지 LLM 오해 방지 위해 항상 '호랑이 인형'. 단독 호랑이+조사 금지.
          assert.ok(!/호랑이(를|가|은|는|도|와|과|랑|의|야)/.test(t), "단독 '호랑이' → '호랑이 인형'");
          // 조력자 종-특정 의성어/행동 금지(2026-07-10) — 조력자는 아이가 고르는 가변종이라
          // 프로즈에 종속 행동을 박으면 helper[1] 선택 시 "파랑새가 멍멍"류 불일치. 유형 중립으로.
          // (상황인물 '짹짹'(아기 새)·'어흥'(호랑이 인형 흉내)은 조력자와 무관하므로 허용.)
          assert.ok(!/멍멍|짖으며|짖었|부엉부엉|개굴개굴|캬르릉|히히힝/.test(t), "조력자 종-특정 의성어 — 유형 중립 저작으로");
        });
      }
    }
  }
}

// 크램핑 게이트 — p1/p2에 후속 소재(목표·조력자·위기 item 명사) 유출 0. 전 시드 검사.
test("p1·p2 크램핑 없음(후속 소재 명사 미유출)", () => {
  for (const theme of THEMES) {
    for (const seed of [0, 1, 2, 3]) {
      for (const bi of [0, 1] as const) {
        const out = outFor(theme, seed, bi);
        const p1 = (out.outline20 as any[]).find((o) => o.page === 1)?.storyText ?? "";
        const p2 = (out.outline20 as any[]).find((o) => o.page === 2)?.storyText ?? "";
        // mustInclude[0]=background(p1 도입에 정당하게 등장) → slice(1)로 제외. 나머지(goal/helper/item)는 유출 금지.
        const later = (out.factPack as any).mustInclude.slice(1);
        for (const token of later) {
          assert.ok(!p1.includes(token) && !p2.includes(token), `${theme} s${seed}${bi ? "B" : "A"} p1/p2에 후속 소재 "${token}" 유출`);
        }
      }
    }
  }
});
