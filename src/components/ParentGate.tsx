/**
 * 부모 게이트 — 결제창 앞의 어른 확인.
 *
 * 🔴 왜 필요한가 — `docs/REFUND-OPS.md:24`: "부모 동의 없는 아이의 결제 = 민법 5조
 *    미성년자 계약 취소. **다투면 진다.** 아동 앱 심사에서 가장 아픈 사고 유형."
 *    Q3 페이월은 아이가 몰입한 한가운데에 뜨므로 이 장치가 없으면 그 사고가 구조적으로 난다.
 *
 * 🔴 [ADR-0056 · 2026-09-16] **덧셈이 아니라 곱셈구구를 묻는다.** 바꾼 축은 난이도가 아니라
 *    **인출 방식**이다 — 어른에게 구구단은 «계산»이 아니라 **즉답 인출**이고, 아이에게는
 *    받아올림 덧셈보다 **한 학기 늦은**(초2-2 vs 초2-1) 내용이다. 그래서 어른은 더 쉽고
 *    아이는 더 어렵다. 두 축이 같이 좋아지는 유일한 방향이었다.
 *
 *    ⚠️ **덧셈으로 되돌리지 말 것, 특히 «한 숫자를 0으로»는 절대 안 된다**(`43 + 30`).
 *       받아올림이 사라져 아이가 자릿수별로 푼다 — ADR-0053 D6이 「20+30은 푼다」로 막았던
 *       바로 그 상태다. 그리고 «한 숫자가 0으로 끝난다»와 «받아올림이 있다»는 **동시에
 *       성립할 수 없다**(일의 자리 합이 10 이상이려면 어느 쪽도 0으로 못 끝난다).
 *       되돌릴 일이 생기면 ADR-0056 «대안 ①»(합 100 미만 덧셈)으로 간다.
 *
 * 🔴 탭 영역 44px 이상 — `TermsConsent.tsx:49-51`(2026-08-13 mobile-flow 감사)가 기록한
 *    사고: 필수 관문 하나가 실효 탭 영역 301×16px로 배포돼 폰에서 두 퍼널을 막았다.
 *    "확인" 버튼도 같은 모양의 것(부모가 폰으로 누르는 필수 관문)이라 py-2+text-sm(≈36px)로는
 *    Apple HIG 44pt / Material 48dp에 못 미친다. 그 처방과 동일하게 글자 크기(text-sm)는
 *    그대로 두고 min-h로 탭 높이만 44px 이상으로 키운다(폰트를 키우면 작은 화면에서
 *    페이월 본문이 밀려난다).
 */
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

export type ParentGateProblem = { a: number; b: number; answer: number };

/**
 * 곱셈구구 **6~9단 × 6~9** (16문항 · 곱 36~81).
 *
 * 🔴 1·2·5단을 뺀 이유: 패턴이 뻔해 **구구단을 배우기 전에도 세어서 풀 수 있다**.
 *    6~9단이 구구단에서 마지막에 자동화되는 구간이고, 어른에게는 그 차이가 없다(전부 즉답).
 *    범위를 더 넓히면(1~9단) 아이 차단력만 떨어지고 어른 편의는 안 오른다.
 */
export function makeParentGateProblem(): ParentGateProblem {
  const a = 6 + Math.floor(Math.random() * 4); // 6..9
  const b = 6 + Math.floor(Math.random() * 4); // 6..9
  return { a, b, answer: a * b };
}

export const ParentGate = ({
  onPass,
  problem,
}: {
  onPass: () => void;
  problem?: ParentGateProblem;
}) => {
  /**
   * 🔴 [브루트포스 차단 2026-09-16 · 검수 지적] **오답이면 문제를 새로 뽑는다.**
   *
   * 종전엔 `useMemo`로 마운트당 한 문제를 고정했다. 그런데 재시도 제한이 없어서, 아이가
   * 답만 바꿔 가며 계속 넣으면 **언젠가 맞는다** — 그게 이 게이트의 진짜 구멍이었다.
   * 곱셈구구 6~9단은 문항이 16개지만 **서로 다른 곱은 10개뿐**(36·42·48·49·54·56·63·64·72·81)이라
   * 그 구멍이 더 크게 벌어졌다(구 덧셈은 합 범위가 30~172였다). 검수가 계산해 잡았다.
   *
   * 처방은 «시도 횟수 제한»이 아니라 **«문제 재추첨»**이다 — 횟수 제한은 부모가 오타 한 번에
   * 갇히고(막힌 부모는 결제를 못 한다), 재추첨은 **부모에게 무해하면서**(다시 한 문제 풀면 된다)
   * 순차 대입을 **구조적으로 무의미**하게 만든다. 이게 연산 종류보다 중요한 방어다.
   *
   * ⚠️ `problem`이 주입되면(테스트·검수 하네스) 고정한다 — 결정론이 그 자리의 계약이다.
   */
  const [p, setP] = useState<ParentGateProblem>(() => problem ?? makeParentGateProblem());
  useEffect(() => {
    if (problem) setP(problem);
  }, [problem]);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  // 🔴 하드코딩 id 금지 — 이 컴포넌트가 한 화면에 두 번 마운트되면(테스트에서 실제로
  //    재현됨) 고정 id가 충돌해 <label for>가 엉뚱한 input을 가리킨다. useId()로 인스턴스마다
  //    유일한 id를 발급한다.
  const inputId = useId();

  const submit = () => {
    if (Number(value) === p.answer) { onPass(); return; }
    setWrong(true);
    setValue("");
    // 🔴 오답 = 새 문제. 주입된 문제(하네스)는 그대로 둔다 — 그 자리의 계약은 결정론이다.
    if (!problem) setP(makeParentGateProblem());
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-sm text-ink break-keep text-center">
        보호자 확인이 필요해요. 아래 곱셈의 답을 적어 주세요.
      </p>
      <p className="text-2xl font-semibold tabular-nums">{p.a} × {p.b} =</p>
      <label className="sr-only" htmlFor={inputId}>답</label>
      <input
        id={inputId}
        inputMode="numeric"
        value={value}
        onChange={(e) => { setValue(e.target.value); setWrong(false); }}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        className={cn(
          "w-28 rounded-lg border px-3 py-2 text-center text-lg tabular-nums",
          wrong ? "border-destructive" : "border-border",
        )}
      />
      {wrong && <p className="text-xs text-destructive">답이 맞지 않아요.</p>}
      <button
        type="button"
        onClick={submit}
        className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground"
      >
        확인
      </button>
    </div>
  );
};
