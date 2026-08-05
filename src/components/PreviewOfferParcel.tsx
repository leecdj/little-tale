import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { GameGlyph } from "@/components/GameGlyph";

/**
 * PreviewOfferParcel — 미리보기 오퍼의 "반딧불 봉투" (편집장 결정 1-E · 3-A · 4-B, 2026-08-04)
 *
 * ## 왜 말풍선이 아닌가
 * 이 카드는 AI 말풍선과 **같은 크롬**(아바타·이름표·꼬리)으로 떴다. 아이 눈에는 질문 하나가 더
 * 온 것과 구별되지 않아, 무료→유료 퍼널의 첫 후크가 "이야기가 멈추고 뭘 시키는 자리"로 읽혔다.
 * 그래서 챗의 문법을 통째로 버린다 — 아바타 없음, 꼬리 없음, 좌측 정렬 없음, 중앙 오브젝트.
 *
 * ## 두 단계가 하나의 사물이다 (결정 1-C · 3-B, 2026-08-05)
 *  - `generating` 편지가 **날아와 앉고**, 봉인이 숨쉬며(아직 안 열렸다), 봉투가 점점 밝아진다.
 *                 밝기가 곧 진행률(3-A) — 빛의 세기는 `--parcel-lit`(0~1)로 CSS가 보간한다.
 *  - `done`       봉투가 부풀며 금빛으로 사라지고, 같은 자리에서 그림이 올라온다.
 *
 * ## 왜 `choice`가 사라졌나 (결정 1-C, 2026-08-05)
 * "눌러서 열어봐"(1-E)와 "나중에 볼래"(4-B)는 **아이가 탭해야만 그림을 본다**는 뜻이었다.
 * 그림은 어차피 Q3 답 직후부터 구워지고 있고(표지로 쓰인다) 탭이 아끼는 원가는 0인데,
 * 탭하지 않은 아이는 이 제품이 파는 것을 **한 번도 못 보고** 결제 화면까지 간다.
 * 그래서 봉투는 부르지 않아도 온다 — 탭 의식 대신 **도착 연출**이 그 사건을 맡는다.
 *
 * ⚠️ 빛만으로 진행률을 말하지 않는다 — `generating`은 `role="progressbar"`와 텍스트 라벨을
 *    함께 들고 있다. 저시력·스크린리더 사용자에게 "얼마나 됐는지"가 색으로만 남으면 안 된다.
 */

export type PreviewOfferPhase = "generating" | "done";

export interface PreviewOfferParcelProps {
  /** 개인화된 도착 문구(Q4 조력자 반영). done에서는 빈 문자열로 비워진다. */
  text: string;
  phase: PreviewOfferPhase;
  previewProgress?: number;
  previewProgressLabel?: string;
  previewImageUrl?: string;
  previewStoryText?: string;
  /** done 카드의 "계속 이야기하기" — 아이가 그림을 다 보고 직접 다음 질문으로 (자동 진행 X) */
  onContinue?: () => void;
}

/** 반딧불 3마리 — 개수가 늘면 "가끔 하나 떠오름"이 "입자 효과"가 된다(과자극 경계, S10과 같은 규율). */
const MOTES = [
  { left: "8%", bottom: "6%", delay: "0s" },
  { left: "72%", bottom: "0%", delay: "1.7s" },
  { left: "44%", bottom: "18%", delay: "3.4s" },
];

/** 마법 별 2개 — 봉투 대각 바깥. 3개 이상이면 반딧불과 합쳐 "입자 효과"가 된다(위와 같은 규율). */
const STARS = [
  { className: "-left-3 -top-2 h-4 w-4", delay: "0.2s" },
  { className: "-right-2 top-[58%] h-3 w-3", delay: "1.1s" },
];

/** 봉투가 열리는 연출의 길이 — CSS `ww-parcel-open`과 한 쌍이다(둘 중 하나만 바꾸면 어긋난다). */
const OPEN_MS = 520;

/**
 * 편지 본체 — 도착·대기가 같은 사물을 공유하고 빛의 세기만 다르다.
 *
 * [2026-08-05] 형태를 **소포에서 편지로** 바꿨다. 십자 리본 상자는 "선물"이라 편지가 날아오는
 * 연출과 어긋났고, 무엇보다 아이가 "뭘 받았다"까지만 읽고 "이야기가 왔다"를 못 읽었다.
 * 삼각 플랩 + 밀랍 봉인 = 4세도 아는 편지의 원형이다.
 * 입체감은 Claymorphism 규율(아동 앱 정석 — 두툼한 라운딩·이중 그림자·부드러운 안쪽 음영)을
 * 우리 토큰으로만 구현한다. 새 hex 0개(DESIGN.md §1 토큰 우선).
 */
const Parcel = ({ lit, breathing }: { lit: number; breathing: boolean }) => (
  <span className="relative block w-full">
    {/* 반딧불은 봉투 바깥까지 떠오른다 — reduced-motion에선 컨테이너째 숨긴다(StageBackdrop 선례) */}
    <span aria-hidden className="pointer-events-none absolute -inset-6 motion-reduce:hidden">
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="ww-parcel-mote absolute block h-1.5 w-1.5 rounded-full"
          style={{ left: m.left, bottom: m.bottom, animationDelay: m.delay }}
        />
      ))}
    </span>
    {/* 마법 별 — 이모지 금지(DESIGN.md §9)라 글리프로. 반딧불이 "떠오름"이면 별은 "반짝임"이다. */}
    <span aria-hidden className="pointer-events-none absolute -inset-4">
      {STARS.map((s, i) => (
        <span
          key={i}
          className={`animate-twinkle absolute block ${s.className}`}
          style={{ animationDelay: s.delay }}
        >
          {/* `sparkle` 글리프는 그라데이션이 sky→lilac(차가운 계열)이라 종이+금 편지에서 혼자
              튄다(2026-08-05 하네스 실측). `star`는 peach→primary라 같은 온도다 — 모양이 아니라
              **색 때문에** 이 글리프를 고른다. */}
          <GameGlyph name="star" className="h-full w-full" />
        </span>
      ))}
    </span>
    {/* 🔴 코랄(primary) 계열을 면에 쓰지 않는다 — 아이 말풍선이 그 색이라 봉투가 "아이가 한 말"과
        한 덩어리로 읽힌다(2026-08-04 하네스 실측). 종이+금은 책장 완성본과 같은 언어라
        "이건 네 책이 될 것"이 색만으로 전달된다. 봉인만 코랄(밀랍)로 두어 열릴 지점을 찍는다. */}
    <span
      className="ww-parcel relative block aspect-[1/0.68] w-full overflow-hidden rounded-2xl bg-gradient-to-b from-paper via-peach/15 to-gold/55"
      style={{ "--parcel-lit": String(lit) } as CSSProperties}
    >
      {/* 안쪽 음영 — 클레이 입체의 핵심. 위는 빛, 아래는 그늘이라 종이가 두툼해 보인다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_5px_10px_-8px_hsl(0_0%_100%/0.95),inset_0_-14px_20px_-16px_hsl(var(--foreground)/0.55)]"
      />
      {/* 삼각 플랩 — 편지의 정체를 만드는 한 요소. 아래 모서리에 얇은 금선이 접힘을 만든다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[64%] bg-gradient-to-b from-gold/65 to-gold/25 [clip-path:polygon(0_0,100%_0,50%_100%)]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[64%] bg-gradient-to-b from-transparent to-paper/70 [clip-path:polygon(0_0,100%_0,50%_100%,50%_92%,0_6%)]"
      />
      {/* 밀랍 봉인 — 플랩 꼭짓점에 앉는다. 여기서 열린다는 표시. */}
      <span
        className={`absolute left-1/2 top-[64%] block aspect-square w-[19%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-peach to-primary shadow-[0_0_14px_3px_hsl(var(--gold)/0.75),inset_0_-3px_5px_-2px_hsl(var(--foreground)/0.35)] ${
          breathing ? "ww-parcel-seal" : ""
        }`}
      />
      {/* 유광 종이 — 대각 하이라이트 1회분(정적). 움직이면 로딩 스피너로 읽힌다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/45 via-transparent to-transparent"
      />
    </span>
  </span>
);

export const PreviewOfferParcel = ({
  text,
  phase,
  previewProgress = 0,
  previewProgressLabel,
  previewImageUrl,
  previewStoryText,
  onContinue,
}: PreviewOfferParcelProps) => {
  /**
   * 열리는 연출은 **기다림을 본 아이에게만** 보여준다. 복원(새로고침·책장 이어하기)으로 이미
   * done인 카드가 다시 마운트될 때 봉투가 한 번 더 터지면, 아이는 오지도 않은 편지가 열리는 걸
   * 본다. `sawGenerating`은 그 구분을 들고 있는 유일한 상태다.
   */
  const sawGenerating = useRef(phase === "generating");
  if (phase === "generating") sawGenerating.current = true;
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    if (phase !== "done" || !sawGenerating.current) return;
    setOpening(true);
    const id = window.setTimeout(() => setOpening(false), OPEN_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  return (
    <div className="animate-fade-in flex flex-col items-center gap-3 py-1">
      {text ? (
        <p className="max-w-[26rem] break-keep text-center text-[15px] font-semibold leading-relaxed text-foreground sm:text-base">
          {text}
        </p>
      ) : null}

      {phase === "generating" && (
        <>
          <div
            className="ww-parcel-arrive w-[62%] max-w-[15rem]"
            role="progressbar"
            aria-valuenow={Math.round(previewProgress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="그림 만드는 중"
          >
            {/* 빛의 세기가 곧 진행률(3-A). 바닥값 0.2 — 0에서 시작하면 "꺼진 것"으로 보인다.
                봉인은 대기 내내 숨쉰다(3-B) — 봉인된 채로 도착했으므로 "아직"이 사실이다. */}
            <Parcel lit={0.2 + 0.8 * Math.min(1, Math.max(0, previewProgress / 100))} breathing />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            {previewProgressLabel ?? "점점 밝아지고 있어…"}
          </p>
        </>
      )}

      {phase === "done" && previewImageUrl && (
        <div className="flex w-full max-w-[24rem] flex-col gap-3">
          {/* [감사 P0-1] 그림 공개 = 이 제품이 파는 것의 첫 등장. 팝인 + 빛 스윕 1회로 "짜잔".
              스윕은 1회만(무한 반복은 그림 읽기를 방해한다), reduced-motion에선 숨긴다. */}
          <div className="relative">
            <figure className="animate-pop relative w-full overflow-hidden rounded-2xl">
              <img
                src={previewImageUrl}
                alt="이야기 미리보기 삽화"
                className="block aspect-square w-full rounded-2xl border border-gold/50 object-cover shadow-lg"
                decoding="async"
              />
              <span
                aria-hidden
                className="animate-reveal-sweep pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent motion-reduce:hidden"
              />
            </figure>
            {/* 봉투 → 그림. 같은 자리에서 봉투가 부풀며 사라져 "편지가 그림이 됐다"로 읽힌다.
                absolute라 레이아웃을 밀지 않는다(그림 높이는 이미 확정돼 있다). */}
            {opening && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 flex items-center justify-center motion-reduce:hidden"
              >
                <span className="ww-parcel-open block w-[62%] max-w-[15rem]">
                  <Parcel lit={1} breathing={false} />
                </span>
              </span>
            )}
          </div>
          {previewStoryText ? (
            /* [2026-08-05] 티저 산문이 챗 배경 위에 그냥 얹혀 있어 그림에 밀렸다. 종이 위에
               올려 **읽는 자리**로 만든다 — 봉투와 같은 종이+금 언어라 편지에서 꺼낸 쪽지로 읽힌다.
               색은 토큰만(paper·gold) — DESIGN.md 하드코딩 금지. */
            <p className="rounded-xl border border-gold/35 bg-paper px-4 py-3 text-center text-base leading-relaxed text-foreground shadow-[0_2px_10px_-6px_hsl(28_40%_30%/0.55)] break-keep">
              {previewStoryText}
            </p>
          ) : null}
          {onContinue && (
            <Button type="button" className="rounded-xl font-semibold" onClick={onContinue}>
              계속 이야기하기
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
