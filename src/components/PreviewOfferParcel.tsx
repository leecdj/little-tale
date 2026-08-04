import type { CSSProperties } from "react";
import { Button } from "@/components/ui/button";

/**
 * PreviewOfferParcel — 미리보기 오퍼의 "반딧불 봉투" (편집장 결정 1-E · 3-A · 4-B, 2026-08-04)
 *
 * ## 왜 말풍선이 아닌가
 * 이 카드는 AI 말풍선과 **같은 크롬**(아바타·이름표·꼬리)으로 떴다. 아이 눈에는 질문 하나가 더
 * 온 것과 구별되지 않아, 무료→유료 퍼널의 첫 후크가 "이야기가 멈추고 뭘 시키는 자리"로 읽혔다.
 * 그래서 챗의 문법을 통째로 버린다 — 아바타 없음, 꼬리 없음, 좌측 정렬 없음, 중앙 오브젝트.
 *
 * ## 세 단계가 하나의 사물이다
 *  - `choice`     봉투가 도착해 은은히 빛난다. **탭이 곧 개봉**이라 "이미지 생성하기"라는
 *                 어른 말이 사라진다(1-E). 스킵은 약한 텍스트 링크로 남는다(4-B).
 *  - `generating` 진행 막대가 아니라 **봉투가 점점 밝아진다**(3-A). 빛의 세기는 `--parcel-lit`
 *                 (0~1)로 CSS에 넘기고 보간은 CSS가 한다.
 *  - `done`       봉투가 사라지고 그림이 말풍선 밖 전폭으로 열린다.
 *
 * ⚠️ 빛만으로 진행률을 말하지 않는다 — `generating`은 `role="progressbar"`와 텍스트 라벨을
 *    함께 들고 있다. 저시력·스크린리더 사용자에게 "얼마나 됐는지"가 색으로만 남으면 안 된다.
 */

export type PreviewOfferPhase = "choice" | "generating" | "done" | "skipped";

export interface PreviewOfferParcelProps {
  /** 개인화된 초대 문구(Q4 조력자 반영). done에서는 빈 문자열로 비워진다. */
  text: string;
  phase: PreviewOfferPhase;
  messageId?: string;
  previewProgress?: number;
  previewProgressLabel?: string;
  previewImageUrl?: string;
  previewStoryText?: string;
  onGenerate?: () => void;
  onSkip?: () => void;
  /** done 카드의 "계속 이야기하기" — 아이가 그림을 다 보고 직접 다음 질문으로 (자동 진행 X) */
  onContinue?: () => void;
}

/** 반딧불 3마리 — 개수가 늘면 "가끔 하나 떠오름"이 "입자 효과"가 된다(과자극 경계, S10과 같은 규율). */
const MOTES = [
  { left: "8%", bottom: "6%", delay: "0s" },
  { left: "72%", bottom: "0%", delay: "1.7s" },
  { left: "44%", bottom: "18%", delay: "3.4s" },
];

/** 봉투 본체 — choice/generating이 같은 사물을 공유하고 빛의 세기만 다르다. */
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
    {/* 🔴 코랄(primary) 계열을 쓰지 않는다 — 아이 말풍선이 그 색이라 봉투가 "아이가 한 말"과
        한 덩어리로 읽힌다(2026-08-04 하네스 실측). 종이+금은 책장 완성본과 같은 언어라
        "이건 네 책이 될 것"이 색만으로 전달된다. 봉인만 코랄(밀랍)로 두어 탭 지점을 찍는다. */}
    <span
      className="ww-parcel relative flex aspect-[1/0.72] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-paper to-gold"
      style={{ "--parcel-lit": String(lit) } as CSSProperties}
    >
      {/* 십자 리본 — 없으면 그냥 둥근 덩어리로 읽힌다(하네스 실측: "돌멩이 같다").
          두 줄이 봉인에서 만나야 "묶인 것 = 열 수 있는 것"이 된다. */}
      <span aria-hidden className="pointer-events-none absolute inset-0">
        <span className="absolute inset-y-0 left-1/2 w-[9%] -translate-x-1/2 bg-gold/45" />
        <span className="absolute inset-x-0 top-1/2 h-[13%] -translate-y-1/2 bg-gold/45" />
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-white/45 to-transparent"
      />
      <span
        className={`relative block aspect-square w-[22%] rounded-full bg-gradient-to-br from-peach to-primary shadow-[0_0_14px_3px_hsl(var(--gold)/0.75)] ${
          breathing ? "ww-parcel-seal" : ""
        }`}
      />
    </span>
  </span>
);

export const PreviewOfferParcel = ({
  text,
  phase,
  messageId,
  previewProgress = 0,
  previewProgressLabel,
  previewImageUrl,
  previewStoryText,
  onGenerate,
  onSkip,
  onContinue,
}: PreviewOfferParcelProps) => (
  <div className="animate-fade-in flex flex-col items-center gap-3 py-1">
    {text ? (
      <p className="max-w-[26rem] break-keep text-center text-[15px] font-semibold leading-relaxed text-foreground sm:text-base">
        {text}
      </p>
    ) : null}

    {phase === "choice" && messageId && (
      <>
        <button
          type="button"
          onClick={onGenerate}
          aria-label="선물 열어보기 — 지금까지의 이야기를 그림으로"
          className="touch-target w-[62%] max-w-[15rem] rounded-2xl transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100"
        >
          <Parcel lit={0.28} breathing />
        </button>
        <p className="text-sm font-medium text-muted-foreground">눌러서 열어봐</p>
        {/* [4-B] 스킵은 남기되 약한 링크로 — 그림은 어차피 이미 만들어지고 있어서(표지로 쓰인다)
            이 링크가 아끼는 원가는 0이다. 다만 "안 볼 자유"는 아이에게 남는다. */}
        <button
          type="button"
          onClick={onSkip}
          className="touch-target text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          나중에 볼래
        </button>
      </>
    )}

    {phase === "generating" && (
      <>
        <div
          className="w-[62%] max-w-[15rem]"
          role="progressbar"
          aria-valuenow={Math.round(previewProgress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="그림 만드는 중"
        >
          {/* 빛의 세기가 곧 진행률(3-A). 바닥값 0.2 — 0에서 시작하면 "꺼진 것"으로 보인다. */}
          <Parcel lit={0.2 + 0.8 * Math.min(1, Math.max(0, previewProgress / 100))} breathing={false} />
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
        {previewStoryText ? (
          <p className="break-keep text-center text-base leading-relaxed text-foreground/90">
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
