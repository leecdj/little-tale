/**
 * demand_gate.ts — **push하기 전에 "이건 부모가 원한다고 확인됐나"를 기계가 묻는다.**
 *
 * ## 왜 있나 (2026-10-13 · 편집장 «무작위로 개발하지 말고 마케팅 테스트부터»)
 *
 * `review_gate.ts`가 푼 문제와 **같은 종류**다. 그 파일의 진단을 그대로 빌린다 —
 * 규칙은 이미 있었는데(커널 작업원칙 4 「제품 우선순위 ②수요검증 시그널」) 트리거가
 * **사람 판단**에 걸려 있었다. 「이건 당연히 필요하지」는 세션이 길어지면 반드시 선다.
 *
 * 그래서 문서를 더 쓰지 않는다. `review_gate`·`branch_guard`가 택한 길을 그대로 간다:
 * **행동을 요구하지 말고, 산출물을 요구하고 없으면 막는다.**
 *
 * ## review_gate와 다른 점 하나 — 자기신고가 아니다
 *
 * `review_gate`는 트레일러(자기신고)만 본다. reviewer 판정은 리포 밖에 있어서 그럴 수밖에 없다.
 * 수요 판정은 **리포 안의 원장**(`docs/DEMAND-TESTS.md`)에 있으므로 이 게이트는 **그 파일을 읽는다.**
 * 트레일러는 탈출구(`Demand-skip:`)에만 쓴다. 즉 「원장에 PASS를 적는 행위」가 있어야 통과하고,
 * 그 행위는 git 기록에 남아 나중에 누가 무엇을 근거로 판정했는지 되짚을 수 있다.
 *
 * ## 무엇을 막나
 *
 * **아직 수요가 확인되지 않은 기능 폴더**를 건드리는 push. 폴더는 미리 못박는다 —
 * 그래야 기계가 가른다(그리고 새 기능을 그 안에만 만들게 된다).
 *
 * ## 무엇을 안 막나
 *
 * 그 폴더 밖의 모든 것 — 문서·계측·수요 테스트 자체(가짜문)·스파이크(`spike/`).
 * 수요 테스트를 심는 코드가 막히면 이 게이트는 자기 목적을 막는 셈이 된다.
 * **가드는 사고가 실제로 나는 자리에만 둔다**(`branch_guard`의 교훈).
 *
 * ## 정직한 한계
 *
 * 원장에 PASS를 그냥 적을 수 있다. 하지만 막으려는 실패는 거짓말이 아니라 **망각**이고,
 * 망각에는 속도방지턱이 먹는다. 그리고 「PASS를 적는 커밋」이 diff로 남는 것 자체가
 * 나중에 판정을 되짚는 재료다.
 *
 * `Demand-skip:`은 **push 범위 안 어느 커밋에 있어도** 그 push 전체를 통과시킨다
 * (`review_gate`의 트레일러와 같은 설계 — 커밋을 쪼개 올리는 정상 작업을 막지 않으려고
 * push 단위로 본다). 즉 한 커밋의 스파이크 사유가 같은 push의 다른 커밋까지 덮는다.
 * 이걸 좁히려면 커밋 단위 판정이 필요한데, 그러면 매 커밋 트레일러를 요구하게 되어
 * 같은 이유로 `--no-verify`를 부른다. 그래서 받아들이고 적어 둔다.
 */

/** 수요 게이트 규칙 — 기능 폴더와 그것이 기대는 가설. */
export interface DemandRule {
  /** 이 정규식에 걸리면 수요 증거가 필요하다. */
  pattern: RegExp;
  /** 원장(`docs/DEMAND-TESTS.md`)의 가설 번호. */
  hypo: string;
  /** 사람에게 보여줄 이유 — 무엇이 아직 미확인인가. */
  why: string;
}

/**
 * 이 목록은 **편집장이 판정했지만 수요가 아직 미확인인 기능**이다(2026-10-13 판정:
 * 기둥 A 진행 · 기둥 C 진행 · 부모 한 장 진행 · 기둥 B 빼기).
 *
 * ⚠️ 폴더가 아직 없다 — 일부러 그렇다. 이 게이트가 **그 폴더를 만드는 순간**부터 작동해야
 *    「만들고 나서 수요를 묻는」 순서 역전을 막는다. 새 기능은 여기 적힌 자리에만 만든다.
 * ⚠️ **프런트와 Edge 양쪽을 덮는다**(2026-10-13 reviewer [경고] — 초판은 `src/`만 봤다).
 *    녹음 업로드·요약 생성은 Edge로 갈 가능성이 큰데, 그쪽이 게이트 밖이면 같은 기능을
 *    백엔드로 지어 우회할 수 있다. 함수 이름 접두(`voice-`·`parent-`)로 자리를 못박는다.
 * ⚠️ 가설이 PASS로 닫히면 그 규칙 줄을 지운다 — 게이트는 미확인인 것만 들고 있어야
 *    목록이 짧게 유지되고, 짧아야 사람이 읽는다.
 */
export const DEMAND_RULES: DemandRule[] = [
  {
    // 피봇(ADR-0070) — 리포트 **자동 생성·자동 납품** 코드만 막는다. 랜딩·문항·결제 상품은 측정 도구라 밖.
    pattern: /^src\/(?:components|lib|hooks)\/report\/|^supabase\/functions\/report-/,
    hypo: "P1",
    why: "우리 아이 기질 리포트 자동화 — 부모가 혼자 돈을 내는지 미확인(스모크+손 납품 결제 ≥3% 전). 자동화는 돈이 들어온 뒤(결정 2-A)",
  },
  {
    pattern: /^src\/(?:components|lib|hooks)\/voice\/|^supabase\/functions\/voice-/,
    hypo: "A1",
    why: "아이 목소리 녹음 — 부모가 원하는지 미확인(가짜문 테스트 전). 벤치마크 넷이 그 자리에 기술을 넣었다는 사실은 우리 수요의 증거가 아니다",
  },
  {
    pattern: /^src\/lib\/level\/|^supabase\/functions\/_shared\/level\//,
    hypo: "C1",
    why: "레벨 표시 — 「우리 애 수준에 맞나」가 실제 이탈 이유인지 미확인(문구 A/B 전)",
  },
  {
    pattern: /^src\/components\/parent\/|^supabase\/functions\/parent-/,
    hypo: "D1",
    why: "부모 한 장 요약 — 진도의 증거가 결제를 만드는지 미확인(가치 목록·가짜문 전)",
  },
];

export interface DemandVerdict {
  required: boolean;
  /** 걸린 경로와 가설 — 사람에게 그대로 보여준다. */
  hits: Array<{ path: string; hypo: string; why: string }>;
}

/** 바뀐 경로들이 수요 증거를 요구하는가. */
export function needsDemandProof(changedPaths: string[]): DemandVerdict {
  const hits: Array<{ path: string; hypo: string; why: string }> = [];
  const seen = new Set<string>();
  for (const p of changedPaths) {
    // 자동 백업은 소스가 아니다 — 확장자가 같아 모든 도구가 코드로 오해한다(DEV-LESSONS L5).
    if (p.includes("/_versions/")) continue;
    for (const rule of DEMAND_RULES) {
      if (!rule.pattern.test(p)) continue;
      const key = `${p}::${rule.hypo}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ path: p, hypo: rule.hypo, why: rule.why });
      break; // 한 경로는 한 가설만 — 목록이 길어지면 안 읽는다
    }
  }
  return { required: hits.length > 0, hits };
}

/** 원장에 적힌 한 가설의 상태. `PASS`만 구현을 연다. */
export type LedgerState = "PASS" | "FAIL" | "보류" | "미정";

const LEDGER_STATES: readonly LedgerState[] = ["PASS", "FAIL", "보류", "미정"];

/**
 * 원장(`docs/DEMAND-TESTS.md`)에서 가설별 판정을 읽는다.
 *
 * 형식은 **사람이 쓰기 좋은 쪽**을 먼저 둔다 — `### A1 · 제목` 아래 `- 판정: PASS`.
 * 기계는 그 두 줄만 본다. 나머지(통과선·테스트·결과)는 사람이 읽는 몫이라 파싱하지 않는다.
 *
 * 🔴 **블록 경계를 지킨다** — `### ` 다음 가설 제목이 나오면 이전 블록은 끝이다.
 *    경계를 안 보면 A1 블록 아래 적힌 다른 가설의 판정을 A1의 것으로 읽는다.
 */
export function parseLedger(markdown: string): Map<string, LedgerState> {
  const out = new Map<string, LedgerState>();
  let current: string | null = null;
  let inFence = false;
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    // 코드펜스 안쪽은 **예시**다 — 안내문에 적힌 `- 판정: PASS`가 실제 판정으로 읽히면
    // 문서가 자기 자신을 통과시킨다(2026-10-13 reviewer [경고]).
    if (/^(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    // 🔴 **어떤 깊이의 헤딩에서도 블록을 닫는다.** `###`만 보면 마지막 가설 블록이
    //    그 아래 `## 닫힌 가설` 절까지 삼켜, 거기 적힌 판정이 엉뚱한 가설에 귀속된다.
    const head = /^(#{1,6})\s+(.*)$/.exec(line);
    if (head) {
      const hypo = /^([A-Z]\d+)\b/.exec(head[2].replace(/[*_`]/g, "").trim());
      current = head[1].length === 3 && hypo ? hypo[1] : null;
      continue;
    }
    if (!current) continue;
    /**
     * 🔴 **강조 표시를 견딘다** (2026-10-13 reviewer [심각] — 초판이 여기서 죽었다).
     * 원장은 사람이 읽는 문서라 라벨에 볼드가 붙는다(`- **판정**: 미정`). 초판 파서는
     * `- 판정:`만 받아 **실제 원장을 한 줄도 못 읽었다** — PASS를 적어도 게이트가 열리지
     * 않고, 그러면 사람이 `--no-verify`를 습관화한다(이 게이트가 막으려던 바로 그 결과).
     * 형식을 문서 쪽에서 통일하는 대신 **파서를 견디게** 만든다 — 같은 드리프트가
     * 반년 뒤에 또 생길 것이고, 그때 조용히 죽는 쪽이 더 비싸다.
     */
    const verdict = /^[-*]\s*[*_`]*\s*판정\s*[*_`]*\s*:\s*[*_`]*\s*(\S+?)[*_`]*$/.exec(line);
    if (verdict && !out.has(current)) {
      const v = verdict[1] as LedgerState;
      out.set(current, LEDGER_STATES.includes(v) ? v : "미정");
    }
  }
  return out;
}

export type DemandTrailerKind = "skipped" | null;

export interface DemandTrailerVerdict {
  kind: DemandTrailerKind;
  detail: string;
}

/**
 * 커밋 메시지들에서 탈출구 트레일러를 찾는다.
 *
 * ⚠️ `Demand-skip:`만 있다 — `Demand: A1 PASS` 같은 **자기신고 통과는 두지 않는다.**
 *    통과의 근거는 원장이어야 하고, 트레일러로 통과할 수 있으면 원장을 안 고치게 된다.
 *    (그게 정확히 이 게이트가 막으려는 순서 역전이다.)
 */
export function findDemandTrailer(commitMessages: string[]): DemandTrailerVerdict {
  const joined = commitMessages.join("\n");
  const skipped = joined.match(/^\s*Demand-skip:\s*(.+)$/mi);
  if (skipped) return { kind: "skipped", detail: skipped[1].trim() };
  return { kind: null, detail: "" };
}

/** 아직 PASS가 아닌 가설들 — 이게 비어 있으면 통과다. */
export function unprovenHypos(
  verdict: DemandVerdict,
  ledger: Map<string, LedgerState>,
): Array<{ hypo: string; state: LedgerState; why: string }> {
  const out: Array<{ hypo: string; state: LedgerState; why: string }> = [];
  const seen = new Set<string>();
  for (const hit of verdict.hits) {
    if (seen.has(hit.hypo)) continue;
    seen.add(hit.hypo);
    const state = ledger.get(hit.hypo) ?? "미정";
    if (state !== "PASS") out.push({ hypo: hit.hypo, state, why: hit.why });
  }
  return out;
}

/** 훅이 사람에게 출력할 안내문. 막을 때는 **따라 할 수 있는 절차**를 같이 낸다. */
export function blockMessage(
  verdict: DemandVerdict,
  unproven: Array<{ hypo: string; state: LedgerState; why: string }>,
): string {
  const byHypo = new Map<string, string[]>();
  for (const hit of verdict.hits) {
    if (!unproven.some((u) => u.hypo === hit.hypo)) continue;
    const list = byHypo.get(hit.hypo) ?? [];
    if (list.length < 3) list.push(hit.path);
    byHypo.set(hit.hypo, list);
  }
  const blocks = unproven.map((u) => {
    const paths = (byHypo.get(u.hypo) ?? []).map((p) => `      · ${p}`).join("\n");
    return `    [${u.hypo}] 원장 판정 = ${u.state}\n      ${u.why}\n${paths}`;
  });
  return [
    "⛔ push를 멈춘다 — 수요가 확인되지 않은 기능을 짓고 있다.",
    "",
    ...blocks,
    "",
    "  고침 — 둘 중 하나:",
    "",
    "  ① 먼저 재고, 그 결과를 원장에 적는다:",
    "       docs/DEMAND-TESTS.md 의 그 가설 블록에서",
    "         - 결과: (숫자를 적는다)",
    "         - 판정: PASS        ← 편집장이 통과선 대비로 정한다",
    "     통과선은 이미 그 블록에 적혀 있다. 숫자가 그걸 넘지 않으면 PASS가 아니다.",
    "",
    "  ② 이 변경이 그 기능이 아니면(스파이크·계측·문구) **이유를 기록에 남기고** 통과한다:",
    "       Demand-skip: 타당성 스파이크 — 제품 경로에 안 들어간다",
    "",
    "  ⚠️ `--no-verify`로 넘기지 말 것. 그건 이유가 안 남아서, 10/23에 「이건 왜 지었나」를",
    "     아무도 답할 수 없게 된다. ②가 그 자리를 대신한다.",
  ].join("\n");
}
