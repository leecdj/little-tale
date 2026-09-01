/**
 * turnPrewarm — **다음 턴** 음성을 미리 굽기 위한 후보 계산 (순수).
 *
 * ## 왜 서버가 계산하나
 * 저작 팔레트는 서버에만 있다(프런트 번들에 넣으면 6테마×4시드×10문항이 통째로 딸려온다).
 * 그래서 «아이가 이 선택지를 고르면 다음 턴이 무엇인가»는 서버만 안다. 이번 턴 응답에
 * 후보를 실어 보내면, 클라가 **이번 턴이 재생되는 동안** 미리 구워 둘 수 있다.
 *
 * ## 왜 이름 종속 턴만
 * 이름이 없는 턴은 씨딩 코퍼스(전역 `t{n}/`)에 이미 있어 캐시 히트다 — 미리 구울 게 없다.
 * 이름이 든 턴만 스토리 스코프라 **매 세션 콜드**이고, 그게 유일한 지연 원인이다.
 * 어느 문항이 이름 종속인지 **하드코딩하지 않는다** — 같은 턴을 다른 이름으로 두 번
 * 렌더해 비교한다. 저작이 바뀌어 이름 쓰임이 달라져도 이 코드는 따라간다.
 *
 * ## 규모 (2026-08-28 전수 실측 — ADR-0043 적용 후)
 * 이름 종속 문항은 **Q1(인사) 하나뿐**이라 «직전 턴»이 존재하지 않는다.
 * 즉 **세션당 미리 굽는 것은 0건**이고, 나머지 턴은 전역 씨딩 캐시가 전부 덮는다.
 * 이 모듈은 그래도 살려 둔다 — 판정이 하드코딩이 아니라 프로브 렌더 비교라,
 * 저작이 이름 쓰임을 되살리면 자동으로 다시 후보를 낸다(회귀 안전망).
 * ⚠️ 옛 수치(Q1·Q3·Q8 · 5건)는 ADR-0041 시점 상태다 — ADR-0043이 그 뒤의 사실.
 */

/** 비교용 더미 이름 — 실제 이름과 겹치지 않게 흔치 않은 음절을 쓴다(받침 유무 두 쌍). */
const PROBE_A = { childName: "체가", heroName: "체나" };
const PROBE_B = { childName: "첵강", heroName: "첵낭" };

export interface PrewarmDeps<S> {
  /** 답변 목록 → 게임 상태 */
  deriveState: (answers: readonly unknown[]) => S;
  /** 턴 렌더 — say 버블들과 질문 버블을 돌려준다 */
  render: (args: { state: S; childName: string; heroName: string }) => {
    say: string[];
    questionBubble: string;
  };
}

/**
 * 다음 턴이 이름에 종속되는가 (순수).
 * 같은 상태를 **다른 두 이름 쌍**으로 렌더해 결과가 다르면 종속이다.
 */
export function isNameDependentTurn<S>(deps: PrewarmDeps<S>, state: S): boolean {
  const a = deps.render({ state, ...PROBE_A });
  const b = deps.render({ state, ...PROBE_B });
  return [...a.say, a.questionBubble].join("\n") !== [...b.say, b.questionBubble].join("\n");
}

/**
 * 이번 턴의 선택지마다 «그걸 고르면 나올 다음 턴»의 버블들 (순수).
 *
 * 이름 종속이 아니면 **빈 배열**을 돌려준다 — 씨딩 캐시가 이미 덮는 구간이라
 * 미리 구우면 합성비만 쓰고 얻는 게 없다.
 * 같은 버블 묶음이 여러 선택지에서 나오면 하나로 합친다(Q8이 전체론 8가지지만
 * 직전 시점엔 2가지인 이유가 이 합침이다).
 */
export function nextTurnPrewarmCandidates<S>(
  deps: PrewarmDeps<S>,
  opts: {
    childName: string;
    heroName: string;
    /** 이번 턴의 선택지들 → 각각이 만드는 «다음 답변 목록» */
    nextAnswerSets: readonly (readonly unknown[])[];
  },
): string[][] {
  const out: string[][] = [];
  const seen = new Set<string>();
  for (const answers of opts.nextAnswerSets) {
    const state = deps.deriveState(answers);
    if (!isNameDependentTurn(deps, state)) continue; // 씨딩 캐시가 덮는다
    const t = deps.render({ state, childName: opts.childName, heroName: opts.heroName });
    const bubbles = [...t.say, t.questionBubble].map((b) => b.trim()).filter(Boolean);
    const key = bubbles.join("\n");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(bubbles);
  }
  return out;
}
