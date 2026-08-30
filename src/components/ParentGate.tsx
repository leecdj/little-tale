/**
 * 부모 게이트 — 결제창 앞의 어른 확인.
 *
 * 🔴 왜 필요한가 — `docs/REFUND-OPS.md:24`: "부모 동의 없는 아이의 결제 = 민법 5조
 *    미성년자 계약 취소. **다투면 진다.** 아동 앱 심사에서 가장 아픈 사고 유형."
 *    Q3 페이월은 아이가 몰입한 한가운데에 뜨므로 이 장치가 없으면 그 사고가 구조적으로 난다.
 *
 * 🔴 받아올림을 강제하는 이유 — 27+15는 8세도 어렵지만 20+30은 푼다.
 *    일의 자리 합이 10 이상이어야 자릿수 덧셈으로 안 풀린다.
 */
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export type ParentGateProblem = { a: number; b: number; answer: number };

export function makeParentGateProblem(): ParentGateProblem {
  // 일의 자리 합이 10 이상이 되도록 뽑는다(받아올림 보장).
  const aOnes = 3 + Math.floor(Math.random() * 6);        // 3..8
  const bOnes = (10 - aOnes) + Math.floor(Math.random() * 3); // 합 10..12
  const a = (1 + Math.floor(Math.random() * 8)) * 10 + aOnes;
  const b = (1 + Math.floor(Math.random() * 8)) * 10 + bOnes;
  return { a, b, answer: a + b };
}

export const ParentGate = ({
  onPass,
  problem,
}: {
  onPass: () => void;
  problem?: ParentGateProblem;
}) => {
  const p = useMemo(() => problem ?? makeParentGateProblem(), [problem]);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (Number(value) === p.answer) { onPass(); return; }
    setWrong(true);
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-sm text-ink break-keep text-center">
        보호자 확인이 필요해요. 아래 계산의 답을 적어 주세요.
      </p>
      <p className="text-2xl font-semibold tabular-nums">{p.a} + {p.b} =</p>
      <label className="sr-only" htmlFor="parent-gate-answer">답</label>
      <input
        id="parent-gate-answer"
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
        className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
      >
        확인
      </button>
    </div>
  );
};
