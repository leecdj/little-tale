import { Check } from "lucide-react";
import {
  SELLABLE_CHECKOUT_PRODUCTS,
  perBookPrice,
  separatelyPrice,
  type CheckoutProductKey,
  type CheckoutProductOption,
} from "@/lib/checkoutProduct";

/**
 * 결제 시트의 **1·3·5권 선택** — 가로 3칸 보드 (편집장 확정 2026-10-06).
 *
 * ## 세로 카드에서 가로 보드로 (2차)
 *
 * 1차는 세로 카드 3장이었다. 편집장 판정: **「안 예뻐 · 좌우로 · 글이 많으면 피곤해져」**.
 * 세로 3장은 ⑴시트 높이를 150px 넘게 먹어 결제 버튼을 화면 밖으로 밀고 ⑵각 줄이
 * 「이름 · 설명 · 권당 · 따로 사면 · 금액」을 **가로로** 늘어놓아 눈이 좌우로 네 번 움직였다.
 * 가로 보드는 **세 값을 한눈에 비교**하게 만든다 — 이 화면의 일이 「고르기」라서 그게 맞다.
 *
 * ## 한 칸이 말하는 것 — 네 줄, 그 이상 없다
 *
 *   ① 몇 권인가        1권 / 3권 / 5권
 *   ② 얼마나 싼가      20% 싸게 (단품엔 없다 — 비교 대상이 자기 자신이다)
 *   ③ 얼마인가         ₩23,700  ← 가장 크다. 고르는 기준이다.
 *   ④ 따로 사면        ₩29,700  ← 작대기. 그 위에 레이블이 선다.
 *   ⑤ 권당             ₩7,900
 *
 * 1차에 있던 「지금 만드는 이야기 한 권」 설명절은 **뺐다** — 시트 제목이 이미 그 말을 한다.
 *
 * ## 금지선 셋 (전부 다크패턴 축 · ADR-0064)
 *
 * 🔴 **기본은 1권이다.** `CHECKOUT_PRODUCTS` 의 첫 항목이 기본값이고 그 순서가 화면 순서다.
 *    비싼 쪽을 미리 체크해 두면 「안 고르면 더 내는」 구조가 된다.
 * 🔴 **「할인」이라고 쓰지 않는다.** 「싸게」다 — 할인은 «원래 비싼데 깎아 준다»를 함의하고,
 *    그러면 9,900 이 부풀려진 값이라는 인상을 남긴다. 단품가는 깎이지 않는다;
 *    여러 권을 한 번에 살 때 **권당이** 싸질 뿐이다.
 * 🔴 **작대기 금액은 「단품 가격 × 권수」다** — 우리가 정한 «정가»가 아니다.
 *    ⚠️ 종전엔 옆에 「따로 사면」 레이블이 섰다(ADR-0064). 편집장이 **뺐다**(2026-10-06
 *       「그 워딩 없애고 숫자만, 진짜 하는 것처럼 깔끔하게」). 레이블의 일은 「작대기가
 *       *원래 이 값이었다*로 읽히는 것」을 막는 것이었는데, 여기선 **그 금액이 실제로
 *       단품 세 번의 합**이라 레이블 없이도 거짓이 아니다 — 1권 칸이 ₩9,900 을 바로 옆에
 *       보여주므로 부모가 29,700 = 9,900 × 3 을 그 자리에서 확인할 수 있다.
 *    🔴 그래도 **금액을 임의로 부풀리지 말 것.** `separatelyPrice` 는 단품가에서 파생된다 —
 *       거기에 상수를 박는 순간 작대기가 진짜 거짓이 되고, 그건 표시광고법 축이다.
 *
 * ## 권당 가격은 **여기에만** 있다
 *
 * ADR-0064 결정 7: 권당 가격은 결제 시트 표시 전용이다. 챗 결제 벽에는 안 쓴다 —
 * 거기는 아이가 보는 화면 옆이고, 「권당 얼마」는 비교·계산을 부르는 부모 어휘다.
 * 이 시트는 어른 확인을 통과한 뒤의 면이라 비교해도 되는 자리다.
 *
 * ⚠️ 이 컴포넌트는 **플래그를 스스로 읽지 않는다** — 호출부(`CheckoutSheet`)가 판정한다.
 *    두 곳이 플래그를 읽으면 한쪽만 꺼지는 상태가 생긴다.
 */
export const CheckoutBundleChoice = ({
  value,
  onChange,
}: {
  value: CheckoutProductKey;
  onChange: (key: CheckoutProductKey) => void;
}) => (
  <div
    role="radiogroup"
    aria-label="몇 권을 살지 고르세요"
    /* 🔴 `grid-cols-3` 고정 — 좁은 폰에서도 **접히지 않는다**. 한 칸이 줄바꿈되면
       「세 값을 한눈에」라는 이 배치의 이유가 사라지고 세로 카드로 되돌아간다.
       390px 기준 한 칸 ≈ 100px 라 아래 글자 크기가 그 폭에 맞춰져 있다. */
    className="mt-3 grid grid-cols-2 gap-1.5" /* [2026-10-10] 1권·3권 두 칸(5권은 화면에서 뺐다 — `SELLABLE_CHECKOUT_PRODUCTS`) */
  >
    {SELLABLE_CHECKOUT_PRODUCTS.map((option) => (
      <BundleTile
        key={option.key}
        option={option}
        selected={option.key === value}
        onSelect={() => onChange(option.key)}
      />
    ))}
  </div>
);

/** 싸진 비율 — 「단품가 × 권수」 대비. 0이면(단품) 비교할 것이 없다. */
function cheaperPercent(option: CheckoutProductOption): number {
  const separately = separatelyPrice(option);
  if (separately <= option.price) return 0;
  return Math.round(((separately - option.price) / separately) * 100);
}

const won = (n: number) => `₩${n.toLocaleString("ko-KR")}`;

const BundleTile = ({
  option,
  selected,
  onSelect,
}: {
  option: CheckoutProductOption;
  selected: boolean;
  onSelect: () => void;
}) => {
  const percent = cheaperPercent(option);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      /* 🔴 min-h 44 — 손가락 타깃 하한. 부모가 폰에서 누른다.
         `relative` 는 선택 체크 배지(우상단)의 기준점이다. */
      className={[
        "relative flex min-h-[44px] flex-col items-center gap-0.5 rounded-xl border px-1.5 pb-2 pt-2.5 transition-colors",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border/60 bg-background hover:bg-muted/40",
      ].join(" ")}
    >
      {/* 선택을 **색만으로** 말하지 않는다 — 체크가 함께 선다(색각 이상·흑백). */}
      {selected ? (
        <span
          aria-hidden
          className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      ) : null}

      <span className="text-[13px] font-bold text-foreground leading-tight">{option.label}</span>

      {/* 뱃지 자리는 **항상 차지한다** — 단품만 비면 세 칸의 금액 줄이 어긋나 보드가 기운다. */}
      {percent > 0 ? (
        <span className="rounded-full bg-primary/10 px-1.5 text-[9.5px] font-bold leading-[15px] text-primary whitespace-nowrap">
          {percent}% 싸게
        </span>
      ) : (
        <span aria-hidden className="h-[15px]" />
      )}

      <span className="mt-0.5 text-[15px] font-extrabold tracking-tight text-foreground whitespace-nowrap">
        {won(option.price)}
      </span>

      {/* 작대기 줄도 **항상 차지한다**(위와 같은 이유). 단품은 빈 자리로 둔다. */}
      {percent > 0 ? (
        <span className="text-[10px] leading-[13px] text-muted-foreground whitespace-nowrap">
          <s>{won(separatelyPrice(option))}</s>
        </span>
      ) : (
        <span aria-hidden className="h-[13px]" />
      )}

      {/* 🔴 단품엔 「권당」을 안 쓴다 — 한 권짜리의 권당은 **그 값 자신**이라, 같은 수가
          한 칸 안에서 두 번 선다(실측 2026-10-06: 한 화면에 ₩9,900 이 세 번 떴다).
          대신 **자리는 남긴다** — 안 남기면 단품 칸만 짧아져 보드가 기운다. */}
      {percent > 0 ? (
        <span className="mt-1 w-full border-t border-border/50 pt-1 text-[10px] leading-tight text-muted-foreground whitespace-nowrap">
          권당 {won(perBookPrice(option))}
        </span>
      ) : (
        <span aria-hidden className="mt-1 h-[1px] w-full border-t border-transparent pt-1 text-[10px] leading-tight" />
      )}
    </button>
  );
};
