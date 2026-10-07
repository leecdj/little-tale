/**
 * HiddenMilli.tsx — 삽화 위에 숨은 밀리와, 아이에게 거는 한마디.
 *
 * ## 무엇을 하나
 * 규칙(`@/lib/hiddenMilli`)이 준 자리에 밀리를 얹고, 쪽 아래에 「숨겨진 밀리를 찾아라! 보이면 눌러줘」를
 * 띄운다. 아이가 밀리를 누르면 「앗 잡혔다!」가 되고, 그 사실은 부모가 아니라 **책이 기억한다**
 * (상태는 호출부가 들고 있다 — 쪽을 넘겼다 와도 찾은 밀리는 찾은 채다).
 *
 * ## 왜 그림을 얹나(생성하지 않고)
 * `hiddenMilli.ts` 머리말 참조 — 「찾아보세요」라고 써 놓고 없는 쪽이 나오는 것이 최악이라,
 * 확률(생성)이 아니라 결정(합성)을 골랐다(편집장 D3-a).
 *
 * ## 화면에서 조심한 것
 * - **움직임은 두 몸이 따로 쓴다** — 섞으면 둘 다 틀린다.
 *     밀리(스프라이트): **찾기 전에는 안 움직인다.** 숨쉬기·반짝임을 달면 그게 곧 정답
 *       표시다. 미는 것은 찾은 **다음** 한 번뿐(`milli-found` + 금빛 세 알, 둘 다 1회).
 *     안내 문구(쪽 아래 캡션): 반대로 **찾기 전에만 숨 쉰다**(`milli-hint-glow`).
 *       그건 정답 표시가 아니라 **부름**이고, 밝은 삽화 위에서 「찾아라!」가 묻히지 않게
 *       하는 장치다. 잡은 뒤의 「앗 잡혔다!」는 부름이 아니므로 맥동을 끈다
 *       (편집장 2026-10-07 「tap하면 계속 반짝반짝 … 복잡해 보여」 — 그때 한 쪽에서
 *        움직이는 것이 넷이었다).
 *   🔴 이 둘을 한 조건으로 합치지 말 것. 스프라이트에 `!found`를 걸면 정답이 새고,
 *      캡션에 `found`를 걸면 편집장이 지적한 그 상태로 되돌아간다.
 * - **터치 타깃**이 스프라이트보다 크다. 밀리는 그림의 8~10%라 폰에서 ~35px인데, 그건
 *   4~8세 손가락에 작다. 보이는 크기는 그대로 두고 **누를 수 있는 범위만** 넓힌다.
 * - `alt`/`aria-label`은 한국어 리터럴이다 — a11y 문구는 `bookShellCopy` 밖이 규약이다
 *   (그 파일 머리말).
 */
import { cn } from "@/lib/utils";
import { BrandFace } from "@/components/ui/BrandFace";
import { sfxMilliCaught } from "@/lib/uxSfx";
import { bookShellCopy } from "@/lib/bookShellCopy";
import { MILLI_POSE_DIR, type MilliSpot } from "@/lib/hiddenMilli";

/**
 * 그 쪽의 자세 그림. **얼굴 한 장이 아니라 전신 열두 자세**다(편집장 2026-09-17
 * 「얼굴 동동 뜬 거 말고 다양한 밀리 몸」). 어느 자세인지는 규칙이 정한다(`hiddenMilli.ts`).
 * 파일은 `scripts/gen_milli_poses.ts`가 힌트 카드에서 떠낸다 — 손으로 바꾸지 말 것.
 */
export const milliPoseSrc = (pose: string) => `${MILLI_POSE_DIR}/${pose}.png`;

/**
 * 누를 수 있는 범위의 최소 지름(px). 보이는 밀리는 더 작아도 된다 —
 * 아이 손가락이 닿아야 하는 것은 이쪽이다.
 */
const MIN_TAP_PX = 44;

/** 잡은 순간 흩어지는 금빛 세 알 — 방향·시차만 다르고 나머지는 CSS가 한다. */
const SPARKS = [
  { dx: "-26px", dy: "-30px", delay: "0ms" },
  { dx: "24px", dy: "-24px", delay: "70ms" },
  { dx: "2px", dy: "-38px", delay: "140ms" },
] as const;

export function HiddenMilli({
  spot,
  found,
  onFound,
  language,
  className,
}: {
  spot: MilliSpot;
  found: boolean;
  onFound: () => void;
  /** 그 책의 언어(ADR-0052) — 말 거는 문구가 이걸 따른다. */
  language?: string;
  className?: string;
}) {
  const shell = bookShellCopy(language);

  return (
    <div className={cn("absolute inset-0 pointer-events-none z-20", className)}>
      <button
        type="button"
        onClick={found ? undefined : () => { sfxMilliCaught(); onFound(); }}
        aria-label={found ? "밀리를 찾았어요" : "숨은 밀리"}
        aria-pressed={found}
        className={cn(
          "absolute pointer-events-auto grid place-items-center",
          "-translate-x-1/2 -translate-y-1/2 rounded-full",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          found ? "cursor-default" : "cursor-pointer",
        )}
        style={{
          left: `${spot.xPct}%`,
          top: `${spot.yPct}%`,
          width: `${spot.sizePct}%`,
          height: `${spot.sizePct}%`,
        }}
      >
        {/* 🔴 **transform을 세 겹으로 나눠 놨다.** 한 요소에 몰면 서로 덮어쓴다 —
            버튼이 가운데 맞춤(-50%), 이 span이 기울기, img가 「찾았다」 팝.
            하나로 합치면 팝이 도는 순간 기울기가 0으로 튄다. */}
        <span
          aria-hidden
          className="block w-full h-full"
          style={{ transform: `rotate(${spot.rotateDeg}deg)` }}
        >
          <img
            src={milliPoseSrc(spot.pose)}
            alt=""
            draggable={false}
            className={cn(
              "w-full h-full object-contain select-none",
              /* 찾기 전: 장면에 앉은 듯한 그림자만(움직이지 않는다 — 움직이면 그게 정답 표시다).
                 찾은 뒤: 한 번 튀고 금빛이 번진다. 끝 크기는 원래대로 — 이유는 index.css. */
              found
                ? "drop-shadow-[0_0_10px_rgba(255,214,102,0.95)] animate-milli-found motion-reduce:animate-none"
                : "drop-shadow-[0_2px_5px_rgba(0,0,0,0.35)]",
            )}
          />
        </span>

        {/* 🔴 **손가락이 닿는 범위만 넓힌다.** 밀리는 그림의 8~10%라 폰에서 ~30px인데 그건
            4~8세 손에 작다(접근성 기준 44px). 보이는 크기를 키우면 난이도가 달라지므로,
            버튼 밖으로 삐져나오는 투명 판을 하나 둔다 — 클릭은 부모(button)로 올라간다.
            (버튼에 overflow가 없어야 이게 성립한다 — 위 className에 overflow-hidden 금지.) */}
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: `max(100%, ${MIN_TAP_PX}px)`, height: `max(100%, ${MIN_TAP_PX}px)` }}
        />
      </button>

      {/* 잡은 순간 금빛 세 알이 흩어진다 — 소리(⑩ 까꿍)와 같은 사건의 **같은 화자**다.
          🔴 말풍선은 **일부러 안 넣었다**: 쪽 아래 문구가 이미 「앗 잡혔다!」라고 말한다.
             둘을 같이 두면 한 순간에 두 글자가 같은 말을 한다(4~8세에겐 소음이다). */}
      {found &&
        SPARKS.map((sp, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute block h-[7px] w-[7px] rounded-full bg-gold animate-milli-spark motion-reduce:hidden"
            style={{
              left: `${spot.xPct}%`,
              top: `${spot.yPct}%`,
              ["--dx" as string]: sp.dx,
              ["--dy" as string]: sp.dy,
              animationDelay: sp.delay,
            }}
          />
        ))}

      {/* 🔴 **상자를 두지 않는다**(편집장 2026-09-17 「문구가 너무 진해서 동화책 이미지를 죽인다」).
          흰 알약 + 테두리 + 그림자는 삽화 위에 **UI가 앉은** 모양이었다. 그림책이 캡션을 얹는
          방식대로 글자만 두고 그림자로 읽힘을 만든다 — 밝은 낙엽 위에서도 읽힌다(폰 실측).
          되돌리려면 이 span에 배경·테두리를 다시 준다.

          🔴 **찾은 뒤에도 흰 글자다.** 한때 금색으로 바꿨다가 실측에서 되돌렸다 —
             밝은 낙엽·풀밭 위에서 금색이 배경에 묻혀 「앗 잡혔다!」가 안 읽혔다.
             상태는 색이 아니라 **문구·빛·반짝·소리** 넷이 이미 말한다(색만으로 정보를
             나르지 않는다 — 접근성 관례이기도 하다). */}
      {/* 🔴 **더 크게·빛나게·로고를 왼쪽에**(편집장 2026-10-07 — 「동화책에서 「밀리를 찾아라」가
          잘 안 보인다 … 배지 형식 말고 **글자가 애니메이션으로 빛나게 더 크게**, 밀리 로고는 왼쪽에」).

          바뀐 것 셋:
            글자   11px → `text-sm`(14px). Tailwind 스케일로 올린다 — 임의값 활자 게이트
                   (`check_type_scale.mjs`)가 임의 px 를 세므로, 키우면서 기준선을 밀지 않는다.
            빛     검은 그림자만 있던 것에 **금빛 숨**을 더한다(`animate-milli-hint-glow`).
                   상자를 되살리지 않는 이유는 위 주석 그대로다 — 상자는 2026-09-17에 지웠고
                   그 판정(「문구가 진해서 동화책 이미지를 죽인다」)은 지금도 유효하다.
            로고   왼쪽에 `BrandFace` — 아이가 챗에서 만난 그 얼굴이라, 「누구를 찾는가」를
                   글자보다 먼저 말한다. `animate={false}`(기본): 얼굴이 흔들리면 **그게 정답
                   표시**가 되어 찾기가 시시해진다(이 파일이 밀리 그림에 이미 지키는 규율).

          ⚠️ 자리는 그대로 하단 가운데다(「위치는 동일하되」). `truncate` 도 유지한다 —
             좁은 리프에서 두 줄이 되면 삽화를 덮는다. */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 pb-2.5 px-3">
        <BrandFace size={22} className="shadow-[0_1px_3px_rgba(0,0,0,.45)]" />
        <span
          className={cn(
            "max-w-full truncate text-sm font-bold break-keep text-white",
            /* 🔴 **숨은 뒤에만 숨 쉰다**(편집장 2026-10-07 — 「잘 읽히는데 tap하면 계속
               반짝반짝 효과가 들어가서 복잡해 보여」).
               이 빛은 **부르는 말**이다 — 「찾아라!」를 밝은 삽화 위에서 읽히게 하려고 2026-10-07
               오전에 넣었다. 잡은 뒤의 문구는 「앗 잡혔다!」, 즉 **부름이 아니라 결과**다.
               그런데 `milli-hint-glow`는 `infinite`(index.css)라 잡은 뒤에도 영영 돌았고,
               같은 순간에 ①튀는 밀리 ②금빛 드롭섀도 ③금빛 세 알 ④이 글자 맥동이 겹쳐
               한 쪽에 움직이는 것이 넷이 됐다. 넷 중 셋은 1회로 끝나고 이것만 안 끝난다.
               ⚠️ 끄는 것은 **애니메이션뿐**이다 — 아래 정지 금빛 그림자는 그대로 남으므로
                  「앗 잡혔다!」도 밝은 눈·낙엽 위에서 똑같이 읽힌다(그 계약은 아래 주석). */
            !found && "animate-milli-hint-glow motion-reduce:animate-none",
            /* reduced-motion 에서도 읽혀야 하므로 정지 상태의 금빛을 여기 둔다
               (애니메이션이 꺼지면 이 값이 그대로 남는다). */
            "[text-shadow:1px_1px_0_rgba(0,0,0,.6),-1px_1px_0_rgba(0,0,0,.6),1px_-1px_0_rgba(0,0,0,.6),-1px_-1px_0_rgba(0,0,0,.6),0_2px_4px_rgba(0,0,0,.45),0_0_10px_rgba(255,214,102,.55)]",
          )}
        >
          {found ? shell.foundMilli : shell.findMilli}
        </span>
      </div>
    </div>
  );
}
