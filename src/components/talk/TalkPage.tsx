import { useState } from "react";
import { ChevronDown, CornerDownRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { useAppendixAudio, type AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { TALK_LABEL } from "@/lib/backMatterCopy";
import { fillHero, lineToText } from "@/lib/talk/fillHero";
import type { TalkItem, TalkLine, TalkTreatment } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { ParentHelpSheet } from "./ParentHelpSheet";

export interface TalkPageProps {
  item: TalkItem;
  heroName: string;
  /** 뒤 4장 중 몇 번째인가(낱말놀이 2 뒤라 3·4) — 별 트레일 */
  position: number;
  total: number;
  /** desk 변형 안에서도 두 크기가 있다 — 데스크톱(576px)=true, 아이패드 세로(~361px)=false. */
  roomy: boolean;
  /** 아주 좁은 리프(아이패드 세로 등)에서 두 말풍선 글자 크기를 한 단 낮춘다. */
  narrow: boolean;
  tts: AppendixTtsScope;
  variant: "desk" | "phone";
  /**
   * 분리안(§13.2) — 기본 `current`가 라이브 ON 모양이다. 이 축이 바꾸는 것은 **바탕과 머리글**
   * 둘뿐이고, 말풍선·터치 타깃·시트·읽어줄게·`motion-reduce`는 세 안이 공유한다.
   */
  treatment?: TalkTreatment;
  className?: string;
}

/**
 * 한 줄 = 한 호흡(책 본문 조판과 같은 규칙). {q}는 “ ” + 대사 색으로 독립한다.
 *
 * 🔴 **export한다**(Task 10 — 랜딩 시연). `AppendixDemo.tsx`의 토론(ON) 활동 칸이 이 함수로
 *    `MAGIC_TALK[0].items`의 say/ask를 그대로 그린다 — 문구를 복제하지 않고, {q} 따옴표·대사색
 *    규칙도 **재사용**한다(포크 금지, 과업 지시). 시연은 TalkPage 전체가 아니라 **축소판**을
 *    쓴다(이 파일의 실제 상호작용 버튼 셋 — 도움말 토글·칩·읽어줄게 — 은 `aria-hidden` 시연
 *    층 안에 두면 WCAG 4.1.2 위반이라, 그 버튼들은 가져오지 않는다).
 */
export function Lines({ lines, heroName, className }: { lines: readonly TalkLine[]; heroName: string; className?: string }) {
  return (
    <>
      {lines.map((ln, i) => (
        <span key={i} className={cn("block", i > 0 && "mt-[0.2em]", className)}>
          {ln.map((p, j) =>
            typeof p === "string"
              ? <span key={j}>{fillHero(p, heroName)}</span>
              : <span key={j} className="font-semibold text-book-dialogue">{fillHero(p.q, heroName)}</span>,
          )}
        </span>
      ))}
    </>
  );
}

/**
 * 토론 오른쪽 종이 — 밀리가 ①말해 주고 ②묻는다. 움직이는 것은 도움말 펼침 한 덩어리뿐(`animate-pop` 1회).
 * 🔴 질문 말풍선은 어떤 상태 변화에도 다시 그리지 않는다 — 상태는 도움말·칩에만 있다.
 * 🔴 읽어줄게는 ①+②를 **스코프 재생**한다 — ①에 주인공 이름이 실려 전역 q9/에 못 앉는다(P0-4).
 *
 * 🔴 **도움말은 `roomy`로 갈린다**(Task 14 — 편집장 결정 2026-10-01 「결정1=B·결정2=A」, 컨트롤러 R15).
 * roomy(≥480px, 데스크탑·노트북)는 종전 그대로 종이 안 인라인(`talk-help-body`, 아래 블록 — **건드리지
 * 않는다**, 576·1180 넘침 0 계약이 이 정확한 렌더에 걸려 있다). 그 미만(폰·아이패드 세로, variant 무관)은
 * `ParentHelpSheet` 바텀시트로 뜬다. `open`·`picked`는 **여기 TalkPage가 그대로 들고 있다** — 어느
 * 표현(인라인/시트)을 쓰든 같은 state라 질문 말풍선(`talk-ask`)은 그 상태 변화에 전혀 영향받지 않는다.
 */
export function TalkPage({ item, heroName, position, total, roomy, narrow, tts, variant, treatment = "current", className }: TalkPageProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { play } = useAppendixAudio(true, tts);
  const phone = variant === "phone";
  const readText = [...item.say, ...item.ask].map((ln) => lineToText(ln, heroName)).join(" ");

  return (
    <div
      data-testid="talk-page"
      className={cn(
        "flex min-h-0 flex-col overflow-x-hidden overflow-y-auto font-sans",
        phone
          /* 🔴 `flex-1`(basis 0%)이 아니라 **`flex:1 1 auto`**다(fix round 1). basis 0%면 종이의
               «내용 높이»가 flex 계산에 안 들어가서 리프가 짧아도 컨테이너에 부족분이 **생기지
               않고**, 그래서 그림 띠가 양보할 기회가 없다(실측: 띠를 shrink 가능하게만 바꿨을 때
               짧은 창 390 넘침이 131px 그대로였다). basis auto면 부족분이 생기고 → 띠가
               `shrink:999`로 먼저 140px까지 양보하고 → 그래도 모자라면 이 종이가 줄며 내부
               스크롤이 된다(잘림이 아니라 스크롤이 남는 것이 중요하다). grow 1은 그대로라
               넉넉한 리프에서 종이가 남은 자리를 다 덮는다(틈 없음).

               🔴 **분리안(§13.2)은 이 «올라오는 종이 카드»를 쓰지 않는다** — `-mt-[26px]` +
                  위쪽 그림자 + 둥근 윗변이 바로 「그림 위로 종이가 올라온다」는 책의 말이다.
                  A는 종이를 아예 걷어 대화가 **무대 바탕 위에** 바로 앉고(리프가 그라데이션),
                  B는 그림까지 **한 카드 안**에 들어가므로 카드 안에서 겹칠 것이 없다.
                  셋 다 `[flex:1_1_auto]`는 그대로다 — 띠 양보 계약(위 단락)은 안과 무관하다. */
          ? cn(
              "[flex:1_1_auto] gap-1 px-4 pb-1",
              treatment === "current" && "relative z-[1] -mt-[26px] rounded-t-[18px] bg-paper pt-2.5 shadow-[0_-8px_20px_rgba(0,0,0,0.08)]",
              treatment === "ground" && "pt-3",
              treatment === "card" && "pt-2.5",
            )
          : roomy
            /* 부모 영역 밀도 조정(controller 2026-10-01 fix round 1) — R10이 읽어줄게·토글·칩을
               44px로 올리며 쓴 ~30px를 여기서 되찾는다. 576·1180(roomy=true) 전용 — 아이 쪽
               말풍선 자체 패딩·글자는 그대로, 여백만 줄인다. */
            /* 🔴 안 B만 상·하를 **4px로 조인다**(`pt-1 pb-1`). 카드 들여쓰기(`TALK_CARD_INSET`)와
               카드 테두리가 이미 바깥 여백을 주고 있어서, 그 위에 12px을 또 두면 같은 여백을 두 번
               내는 셈이고 그 24px이 그대로 **펼침 여유**에서 빠진다. 가장 빡빡한 치수(노트북 1180 ·
               리프 557)의 여유가 7px뿐이라 거기서 11px 넘쳤다 → 들여쓰기 8px + 이 4px 조합으로
               **1180·576 둘 다 0**이 된다(실측 2026-10-02). 좌·우는 건드리지 않는다 — 줄바꿈 지점이
               달라지면 「같은 글을 다른 안에서 본다」는 비교 조건이 깨진다. */
            ? cn("h-full gap-1.5 px-8", treatment === "card" ? "pt-1 pb-1" : "pt-3 pb-3")
            /* narrow-desk(≈340-479px, 아이패드 세로)도 fix round 2에서 같은 폭으로 조인다 —
               root 수준 패딩·gap까지는 허용 범위지만, 이 칸이 접힘 상태에서도 넘치는 진짜
               원인은 아래(fix round 2 보고)라 이 한 줄만으로는 0에 못 미친다. */
            : cn("h-full gap-1.5 px-5", treatment === "card" ? "pt-1 pb-1" : "pt-3 pb-3"),
        className,
      )}
    >
      {/* 🔴 두 쪽 **같은 이름**이다(스펙 §12 — 종류별 배지 「우리 책 / 속마음 / 함께」는 UI에서
          은퇴했다). 이름은 `TALK_LABEL` 하나에서만 온다 — 진행 바 칸·소비자 문구와 같은 글자.

          안 A(§13.2 「절 이름 머리글 노출」)에서는 그 이름이 **코너 라벨에서 머리글로 승격**한다 —
          자리를 왼쪽 맨 앞으로 옮기고 헤어라인을 깔아 「여기서부터 다른 절」이라고 말한다.
          별 트레일은 오른쪽으로 비켜 앉는다(읽는 순서: 이름 → 진행). **크기는 그대로 `text-xs`**다 —
          지시가 「조용한 머리글」이고, 키울 세로가 애초에 없다(아래 주석의 1180 실측). */}
      {!phone && (treatment === "ground" ? (
        /* 🔴 **글자를 키우지 않는다 — 자리와 선만으로 머리글이 된다.** 처음엔 14px로 올렸는데
           노트북 1180(리프 557)에서 문항 2 펼침이 **8px 넘쳤다**(실측 2026-10-02). 그 치수의
           여유는 애초에 7px뿐이라(현재안 실측) 머리글이 쓸 수 있는 세로는 **한 자릿수**다.
           그래서 크기는 코너 라벨과 **같은 `text-xs`**로 두고, 승격은 ①왼쪽 맨 앞이라는 자리
           ②굵기·자간 ③아래 헤어라인으로만 한다. `pb-0.5`(2px)도 그 예산에서 나온 값이다. */
        /* `items-center`다 — `items-baseline`로 뒀더니 별 트레일이 글자 베이스라인에 맞춰 내려앉으며
           줄 상자가 **4px 높아졌다**(16 → 20px 실측). 1180의 여유가 7px뿐이라 그 4px이 비싸다. */
        <div className="flex items-center justify-between border-b border-border/70 pb-0.5">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground">{TALK_LABEL}</span>
          <ProgressStars total={total} current={position} />
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <ProgressStars total={total} current={position} />
          <span className="text-xs font-semibold text-muted-foreground">{TALK_LABEL}</span>
        </div>
      ))}
      <div className="flex items-start gap-2.5">
        <BrandFace size={phone ? 36 : 48} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="pl-1 text-xs font-semibold text-muted-foreground">밀리</span>
          <div
            data-testid="talk-say"
            className={cn(
              "rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep text-foreground/90",
              phone
                ? cn("px-2.5 py-1.5 leading-[1.38]", narrow ? "text-[12.5px]" : "text-[13.5px]")
                : cn("px-4 py-3 leading-relaxed", narrow ? "text-sm" : "text-base"),
            )}
          >
            <Lines lines={item.say} heroName={heroName} />
          </div>
          <div
            data-testid="talk-ask"
            className={cn(
              "rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep font-medium",
              phone
                ? cn("px-2.5 py-1.5 leading-[1.45]", narrow ? "text-[14px]" : "text-[15px]")
                : cn("px-4 py-3 leading-relaxed", narrow ? "text-[17px]" : "text-[19px]"),
            )}
          >
            <Lines lines={item.ask} heroName={heroName} />
          </div>
          {/* `size="sm"`의 기본 `h-9`(36px) 위에 `min-h-[44px]`를 더 얹는다 — 겹친 선언처럼 보이지만
              우선순위가 있다: `min-height`가 `height`를 이긴다(CSS가 자유 치수를 고를 수 있을 때
              min이 하한을 쳐 올린다). 그래서 실제 알약은 44px — 터치 타깃 하한(R10). `h-9`만 지우면
              `size="sm"`의 다른 패딩·폰트 스케일까지 같이 빠지므로 `min-h`만 덧대 44px를 명시한다. */}
          <Button type="button" variant="default" size="sm" className={cn("self-start rounded-full font-extrabold min-h-[44px]", phone ? "px-3 text-[13px]" : "px-3.5")} onClick={() => void play(readText, { scoped: true })}>
            <Play aria-hidden /> 읽어줄게
          </Button>
        </div>
      </div>

      {/* 토글↔패널 간격 — desk는 gap-1로 좁힌다(부모 영역, R10 44px의 대가를 여기서 되찾는다).
          phone은 그대로(이미 371 접힘 0 계약을 만족 — 안 건드린다).

          🔴 **안 A에서는 이 부모 영역이 «면»을 받는다**(`bg-card/75`) — 장식이 아니라 **대비 때문**이다.
          A의 바탕은 아래로 갈수록 어두워지는 무대 그라데이션이고, 바닥(`--stage-bottom`)
          위에서 `text-muted-foreground`는 **3.15:1**로 AA(4.5)를 못 넘는다(계산 실측 2026-10-02 —
          토글 라벨·도움말 두 행 라벨 셋이 해당). 잉크를 올리면 「조용한 영역」이라는 위계가 깨지므로
          면을 깔아 원래 잉크를 지킨다 — `--book-caption`을 쪼갰을 때와 같은 «면 색과 글자 색 분리»
          패턴이다. 면 위 대비 **5.11:1**. 헤어라인은 면이 경계를 말하므로 걷는다.
          부수 효과로 「대화 위 · 부모 패널 아래」라는 앱 화면의 꼴이 분명해진다(A의 주장과 같은 방향). */}
      <div className={cn(
        "mt-auto flex flex-col",
        /* `py-0.5`(2+2) — 종전 `border-t`(1) + `pt-1`(4) = 5px와 **거의 같은 세로**다. 면을 깔면서
           높이까지 늘리면 1180의 7px 예산을 그것만으로 다 쓴다(위 머리글 주석과 같은 실측). */
        treatment === "ground" ? "rounded-xl bg-card/75 px-2 py-0.5" : "border-t border-border/60 pt-1",
        phone ? "gap-1.5" : "gap-1",
      )}>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup={roomy ? undefined : "dialog"}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-1 text-left text-sm font-semibold text-muted-foreground"
        >
          <span>부모님을 위한 도움말</span>
          <ChevronDown aria-hidden className={cn("h-[18px] w-[18px] transition-transform duration-200", open && "rotate-180")} />
        </button>
        {open && roomy && (
          /* 도움말 블록 내부 간격도 같은 이유로 desk만 좁힌다(gap-2 → gap-1) — phone은 원래 값 유지.
             🔴 이 블록은 roomy(≥480)에서만 산다 — 건드리지 않는다(위 주석). */
          <div data-testid="talk-help-body" className={cn("flex flex-col", phone ? "gap-2" : "gap-1")}>
            <div className="animate-pop motion-reduce:animate-none flex flex-col px-1">
              {([["알 수 있는 것", item.help.learn], ["묻는 이유", item.help.why]] as const).map(([lbl, text], i) => (
                <div key={lbl} className={cn("grid grid-cols-[5.4em_1fr] items-start gap-x-3.5", phone ? "py-[5px]" : "py-[3px]", i > 0 && "border-t border-border/70")}>
                  <span className="pt-[3px] text-xs font-semibold tracking-wide text-muted-foreground">{lbl}</span>
                  <p className={cn("m-0 break-keep leading-normal text-foreground", phone ? "text-[13px]" : "text-[13.5px]")}>{text}</p>
                </div>
              ))}
            </div>
            <div className={cn("animate-pop motion-reduce:animate-none flex flex-wrap [animation-delay:60ms]", phone ? "gap-1.5" : "gap-1")}>
              {item.follow.map((f, i) => (
                <button key={f.when} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)}
                  className={cn("min-h-[44px] rounded-full border border-border/60 bg-card font-semibold text-foreground transition-transform active:scale-[0.96]", phone ? "px-2.5 text-[13px]" : "px-3.5 text-sm", picked === i && "ring-2 ring-primary")}>
                  {f.when}
                </button>
              ))}
            </div>
            {picked !== null && (
              <div data-testid="talk-follow" aria-live="polite" className={cn("flex items-start gap-2 px-1 break-keep text-foreground", phone ? "text-sm" : "text-base")}>
                <CornerDownRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{fillHero(item.follow[picked].say, heroName)}</span>
              </div>
            )}
          </div>
        )}
      </div>
      {!roomy && (
        <ParentHelpSheet
          open={open}
          onClose={() => setOpen(false)}
          learn={item.help.learn}
          why={item.help.why}
          follow={item.follow}
          picked={picked}
          onPick={setPicked}
          heroName={heroName}
        />
      )}
    </div>
  );
}
