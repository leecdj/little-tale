import { useState } from "react";
import { ChevronDown, CornerDownRight, Play } from "lucide-react";
import { BackMatterMark } from "@/components/book/BackMatterMark";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import { useAppendixAudio, type AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { TALK_LABEL, TALK_LABEL_EN } from "@/lib/backMatterCopy";
import { fillHero, lineToText } from "@/lib/talk/fillHero";
import type { TalkItem, TalkLine } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { ParentHelpSheet } from "./ParentHelpSheet";
import { koOf, FOLLOW_WHEN_KO } from "@/content/talk/en/ko";

export interface TalkPageProps {
  item: TalkItem;
  heroName: string;
  /**
   * 그 **책의** 언어(`"en"`이면 영어 책). 부록 쪽 표식이 이미 같은 축으로 갈린다
   * (`AppendixSlotPage.tsx` — `lang === "en" ? "Word play" : "낱말놀이"`). 뷰어 언어가 아니라
   * **책의 언어**다: 한 아이가 한국어 책과 영어 책을 둘 다 가질 수 있다.
   */
  lang?: string;
  /**
   * 뒤 4장 중 몇 번째인가 — **뒤장 통산 번호**(§13.1로 속마음 질문이 맨 앞이라 1·2).
   * **상단 왼쪽** 진행 기호(`BackMatterMark`)의 분자이고, 조각색도 이 숫자가 정한다.
   */
  position: number;
  /** 뒤장 전체 장수 = 진행 기호의 분모(4). */
  total: number;
  /** desk 변형 안에서도 두 크기가 있다 — 데스크톱(576px)=true, 아이패드 세로(385px)=false. */
  roomy: boolean;
  /**
   * **아주 좁은 폰 리프**(<340px — 짧은 창 296 · 좁은 폰 280)에서 말풍선 글자를 한 단 낮춘다.
   * ⚠️ 이 깃발은 «폰 변형 안에서만» 쓴다 — desk 변형의 좁은 쪽(아이패드 세로)은 폭이 340을
   *    넘어 여기에 걸리지 않는다. 그 자리는 아래 `deskSnug`가 본다(세 단 주석 참조).
   */
  narrow: boolean;
  tts: AppendixTtsScope;
  variant: "desk" | "phone";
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
              : <span key={j} className="font-dialogue text-[1.05em] text-book-dialogue">{fillHero(p.q, heroName)}</span>,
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
/**
 * 이 장의 **틀 문구** — 저작(말풍선·도움말 본문)이 아니라 화면이 들고 있는 라벨들이다.
 *
 * 🔴 **내보내는 이유**(2026-10-07): 랜딩 시연의 토론 칸(`AppendixDemo`의 `TalkDemoBeat`)이
 *    같은 라벨을 그린다. 종전엔 거기에 「밀리」·「읽어줄게」·「부모님을 위한 도움말」이
 *    한국어 리터럴로 박혀 있었고, 영어 바퀴가 생기자 **영어 종이 한가운데 한국어 라벨**이
 *    섰다(실측 스크린샷). 시연이 `Lines`를 이 파일에서 가져다 쓰는 것과 **같은 이유**로
 *    복제 대신 재사용한다 — 틀 문구가 두 벌이면 한쪽만 바뀐다.
 * ⚠️ `mark`는 책 안 쪽 꼬리 표시다. 한국어는 `TALK_LABEL`, 영어는 `TALK_LABEL_EN`
 *    (둘 다 `backMatterCopy.ts`가 원본 — 제품에 그 이름은 언어당 하나다).
 */
export function talkPageCopy(lang: TalkPageProps["lang"]) {
  return lang === "en"
    /* [2026-10-13 편집장 «영어 책 대화 카드에 한국어 뜻 — 한국 부모가 읽는다»] 아이가 보는 말(밀리·질문)은 영어,
       부모가 읽는 자리(도움말·칩)는 한국어 — 랜딩 «부모에게 하는 말은 한국어» 규칙과 같다. */
    ? { milli: "Milli", help: "부모님을 위한 도움말", learn: "알 수 있는 것", why: "묻는 이유", mark: TALK_LABEL_EN, read: "Read to me" }
    : { milli: "밀리", help: "부모님을 위한 도움말", learn: "알 수 있는 것", why: "묻는 이유", mark: TALK_LABEL, read: "읽어줄게" };
}

export function TalkPage({ item, heroName, lang, position, total, roomy, narrow, tts, variant, className }: TalkPageProps) {
  /* 🔴 **아이가 보는 글자만 갈린다.** 부모 영역(도움말·칩)의 «내용»은 저작이 언어별로 들고
     있고(`content/talk/en/`), 여기서 갈리는 것은 **틀 문구**다 — 부록이 같은 축으로
     갈리는 선례 그대로(`AppendixSlotPage` · `ListenAndFind` · `ParentTalkCard`). */
  const T = talkPageCopy(lang);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { play } = useAppendixAudio(true, tts);
  const phone = variant === "phone";
  /**
   * 🔴 **말풍선 밀도는 «변형»이 아니라 «리프가 실제로 얼마나 넓은가»를 따른다**(fix round 3).
   *
   * 종전엔 밀도가 변형으로 먼저 갈려(`phone ? … : …`) desk면 전부 데스크탑 조판
   * (패딩 px-4 py-3 · 본문 16px · 질문 임의값 19px)을 썼다. 그런데 desk 변형에는 **두 폭**이
   * 산다 — 데스크탑·노트북 리프 576·557px과 **아이패드 세로(820×1180 → 리프 385px)**. 385px
   * 칸에 576px용 조판이 들어가 ①②가 각각 한 줄씩 더 접히고, 도움말이 **접힌 상태로도** 종이가
   * 넘쳤다(하네스 실측: 아이패드 세로 토론1 접힘 넘침 72px). 세 번 지적되고 세 번 미뤄진 자리다.
   *
   * 그래서 세 단으로 읽는다 — 이 세 줄이 밀도의 전부다:
   *   ① **폰**(`mobileSpread`)      = 종전 그대로(그 안에서 `narrow`가 <340px를 한 단 더 낮춘다).
   *   ② **desk인데 안 넉넉한 리프**  = `deskSnug`. ≈340~479px, 실기기로는 **아이패드 세로**가
   *      유일하다. 데스크탑 조판이 아니라 **조인 조판**을 쓴다(패딩 한 단·활자 한 단 낮춤 —
   *      그 «한 단»은 종전 desk 분기가 쓰지도 않을 자리에 들고 있던 바로 그 값이다).
   *   ③ **desk이고 넉넉한 리프**(576·557) = **한 글자도 안 바꾼다.** 576 펼침 0 · 1180 넘침 0은
   *      편집장이 승인하고 하네스가 잰 계약 칸이라, 아래 두 말풍선의 그 가지는 클래스 문자열까지
   *      종전과 같다.
   *
   * ⚠️ `narrow`(<340px)를 이 일에 겸임시키지 않는다 — 385px은 340을 넘어 애초에 안 걸리고,
   *    그쪽은 «아주 좁은 폰»이라는 다른 뜻을 이미 갖고 있다(위 prop 주석).
   */
  const deskSnug = !phone && !roomy;
  const readText = [...item.say, ...item.ask].map((ln) => lineToText(ln, heroName)).join(" ");
  /**
   * 🔴 **스코프가 없으면 알약을 아예 안 그린다**(최종 전수 검수 Important ① · 2026-10-01).
   *
   * 읽어줄게는 `scoped: true`로만 재생한다 — ①에 주인공 이름이 실려 전역 `q9/` 캐시에 앉으면
   * 안 되기 때문이다(보안 P0-4). 그런데 `useAppendixAudio`의 그 방어선은 `storyId`가 없을 때
   * **조용히 return**한다(`useAppendixAudio.ts:47` — 그 가드 자체는 옳다). 그래서 버튼만 그대로
   * 두면 네 살 아이가 이 지면의 **유일한 소리 어포던스**를 눌러도 아무 일이 없다 = 거짓
   * 어포던스. 같은 리포가 `showPageCorners={false}`로 이미 한 번 내린 판정이다
   * (`PreviewStory`·`SampleBookViewer` 주석 「안 넘어가는데 넘길 수 있다고 말하는 어포던스」).
   *
   * ⚠️ 라이브 경로는 언제나 참이다 — `PreviewStory`가 `sessionStorage.getItem("dbStoryId")`를,
   *    샘플북이 `sample-<id>`를 넘긴다. 거짓이 되는 자리는 **하네스·시연·스토리 ID 유실**이고,
   *    그때 보여야 할 것은 「눌러도 안 나는 버튼」이 아니라 「버튼이 없는 지면」이다.
   */
  const canRead = !!tts.storyId;
  /** 영어 책 — 질문 아래 한국어 뜻, 도움말·칩·다음 질문도 한국어(원문 영어는 다음 질문에 함께). 사전에 없으면 영어 그대로. */
  const en = lang === "en";
  const askKo = en ? item.ask.map((ln) => koOf(lineToText(ln, heroName))).filter(Boolean).join(" ") : "";
  const learnText = en ? koOf(item.help.learn) ?? item.help.learn : item.help.learn;
  const whyText = en ? koOf(item.help.why) ?? item.help.why : item.help.why;
  const whenLabel = (w: string) => (en ? FOLLOW_WHEN_KO[w] ?? w : w);
  const followKo = (say: string) => (en ? koOf(say) : null);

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
               넉넉한 리프에서 종이가 남은 자리를 다 덮는다(틈 없음). */
          ? "relative z-[1] -mt-[26px] [flex:1_1_auto] gap-1 rounded-t-[18px] bg-paper px-4 pt-2.5 pb-1 shadow-[0_-8px_20px_rgba(0,0,0,0.08)]"
          /* 🔴 **펼침에서 낱말놀이 지면과 여백이 같아야 한다**(편집장 2026-10-07 — 「오른쪽 장에서
                속마음 질문 1,2도 『낱말놀이 4 / 4』 이거랑 **같은 위치**에 있도록 하고, 따라서
                질문 부분을 좀만 내리자」).

             왜 어긋나 있었나: 두 지면은 **같은 부품**(`BackMatterMark`)을 **첫 자식**으로 두므로
             마크의 y는 이 컨테이너의 위 여백이 그대로 정한다. 그런데 값이 달랐다 —
               낱말놀이(`AppendixSlotPage`): roomy `pt-8 px-6` · 그 외 `pt-5 px-4`
               속마음 질문(종전):            roomy `pt-3 px-8` · 그 외 `pt-3 px-5`
             한 펼침을 폈을 때 왼쪽 면의 마크가 20px 위, 8px 오른쪽에 떠 있었다. §13.3이 세운
             「두 절이 한 물건으로 읽힌다」가 **자리에서** 깨져 있던 것이다.

             그래서 낱말놀이 쪽 값을 **그대로 가져온다**(새 값을 만들지 않는다 — 두 벌이면 또 갈린다).
             ⚠️ 세로는 20px **늘어난다**(pt-3 → pt-8). 종전 주석이 지키던 것은 「넘치지 않는 것」인데,
                이 컨테이너는 `overflow-y-auto`라 넘치면 잘리지 않고 스크롤이 된다. 그래도 공짜는
                아니므로 실측으로 확인했다(아래 커밋 메시지·검증표) — 576/1180에서 넘침 0.
             ⚠️ 가로는 오히려 **넓어진다**(px-8 → px-6, px-5 → px-4) — 말풍선이 쓸 폭이 늘므로
                fix round 1~3이 잡은 넘침 쪽으로는 안전한 방향이다.
             🔴 **폰 분기는 안 건드린다** — 편집장 지시가 「오른쪽 장」(= 펼침)이고, 폰은 한 리프에
                무대와 활동을 같이 담아 여백 예산이 다르다(위 phone 주석의 그 사고). */
          : roomy
            ? "h-full gap-1.5 px-6 pt-8 pb-3"
            : "h-full gap-1.5 px-4 pt-5 pb-3",
        className,
      )}
    >
      {/* 🔴 **상단 줄(별 트레일 + 코너 이름)이 통째로 은퇴했다**(스펙 §13.3 · 편집장 2026-10-02
             「아니다 그냥 분리하지 말자. 하나 시스템으로 보이게 만들자」).

          별 트레일은 낱말놀이·읽기 위치 바·여정 레일이 공유하는 **조각색 점 + 숫자** 규칙 밖에서
          네 번째 기호를 만든 것이었다(그 규칙의 근거 = 편집장 2026-08-14 · `AppendixSlotPage`의
          쪽 마크 주석 「세 곳이 같은 색·같은 숫자를 말하면 아이가 배울 기호가 하나로 준다」).
          이름과 번호는 이제 **지면 상단 왼쪽**의 `BackMatterMark` 한 줄이 같이 말한다 —
          (§13.3 당시엔 하단 가운데였고, 2026-10-07 A안으로 상단 왼쪽이 됐다) —
          낱말놀이 쪽과 같은 자리·같은 치수·같은 문법이라 두 절이 한 물건으로 읽힌다.
          덤으로 데스크 리프의 세로 한 줄(≈20px)이 펼침 여유로 돌아온다. */}
      {/* 🔴 **뒤장의 진행 기호**(§13.3) — 낱말놀이 쪽과 **같은 부품·같은 자리**다.
             자리가 **상단 왼쪽**으로 돌아왔다(편집장 2026-10-07 A안 — 「부록 데모처럼 왼쪽에 상단」).
             2026-08-14에 하단 가운데로 내렸던 것을 되돌린 것이고, 두 절이 **함께** 움직인다 —
             한쪽만 옮기면 §13.3이 세운 「하나 시스템」이 그 자리에서 깨진다.
             번호는 뒤장 통산이라 읽기 위치 바의 칸 배지와 같은 숫자·같은 조각색이다.
          ⚠️ 폰에서도 선다 — 부록 폰 리프가 그렇기 때문이고, 그 대신 그림 띠의 배지를 걷었다
             (같은 말을 한 리프에서 두 번 하지 않는다 · `talkPages.tsx`). */}
      <BackMatterMark label={T.mark} position={position} total={total} roomy={roomy} testId="talk-page-mark" hideTotal />
      <div className="flex items-start gap-2.5">
        <BrandFace size={phone ? 36 : 48} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="pl-1 text-xs font-semibold text-muted-foreground">{T.milli}</span>
          <div
            data-testid="talk-say"
            className={cn(
              "rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep text-foreground/90",
              /* 밀도 세 단 = `deskSnug` 주석. ③(roomy desk)의 문자열은 종전과 같다.
                 💡 여기 `leading-*`는 **사실 죽어 있다**(이 커밋이 만든 일이 아니라 종전부터).
                    `cn`의 tailwind-merge가 뒤에 온 활자 클래스를 행간 그룹과 충돌로 보고 앞의
                    `leading-*`를 지운다 — 그래서 실제 행간은 «활자 한 단»이 같이 정한다
                    (실측: 576은 16/24px · 385는 14/20px · 폰은 상속 1.5배). 밀도가 패딩과 활자
                    두 손잡이로 움직이는 이유다. ③의 문자열을 바이트 그대로 두려고 남겨 둔다. */
              phone
                ? cn("px-2.5 py-1.5 leading-[1.38]", narrow ? "text-[12.5px]" : "text-[13.5px]")
                : deskSnug
                  ? "px-3 py-2 leading-relaxed text-sm"
                  : "px-4 py-3 leading-relaxed text-base",
            )}
          >
            <Lines lines={item.say} heroName={heroName} />
          </div>
          <div
            data-testid="talk-ask"
            className={cn(
              "rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep font-medium",
              /* 밀도 세 단 = `deskSnug` 주석. ②가 쓰는 임의값 17px은 종전 desk 분기가 들고만
                 있던(한 번도 안 걸린) 바로 그 한 단이라, 활자 종수는 늘지 않는다. */
              phone
                ? cn("px-2.5 py-1.5 leading-[1.45]", narrow ? "text-[14px]" : "text-[15px]")
                : deskSnug
                  ? "px-3 py-2 leading-relaxed text-[17px]"
                  : "px-4 py-3 leading-relaxed text-[19px]",
            )}
          >
            <Lines lines={item.ask} heroName={heroName} />
          </div>
          {askKo && (
            <p data-testid="talk-ask-ko" className={cn("m-0 px-1 break-keep text-muted-foreground", phone ? "text-[12.5px] leading-snug" : "text-[13.5px] leading-normal")}>{askKo}</p>
          )}
          {/* `size="sm"`의 기본 `h-9`(36px) 위에 `min-h-[44px]`를 더 얹는다 — 겹친 선언처럼 보이지만
              우선순위가 있다: `min-height`가 `height`를 이긴다(CSS가 자유 치수를 고를 수 있을 때
              min이 하한을 쳐 올린다). 그래서 실제 알약은 44px — 터치 타깃 하한(R10). `h-9`만 지우면
              `size="sm"`의 다른 패딩·폰트 스케일까지 같이 빠지므로 `min-h`만 덧대 44px를 명시한다. */}
          {canRead && (
            <Button type="button" variant="default" size="sm" className={cn("self-start rounded-full font-extrabold min-h-[44px]", phone ? "px-3 text-[13px]" : "px-3.5")} onClick={() => void play(readText, { scoped: true })}>
              <Play aria-hidden /> {T.read}
            </Button>
          )}
        </div>
      </div>

      {/* 토글↔패널 간격 — desk는 gap-1로 좁힌다(부모 영역, R10 44px의 대가를 여기서 되찾는다).
          phone은 그대로(이미 371 접힘 0 계약을 만족 — 안 건드린다). */}
      <div className={cn("mt-auto flex flex-col border-t border-border/60 pt-1", phone ? "gap-1.5" : "gap-1")}>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup={roomy ? undefined : "dialog"}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-1 text-left text-sm font-semibold text-muted-foreground"
        >
          <span>{T.help}</span>
          <ChevronDown aria-hidden className={cn("h-[18px] w-[18px] transition-transform duration-200", open && "rotate-180")} />
        </button>
        {open && roomy && (
          /* 도움말 블록 내부 간격도 같은 이유로 desk만 좁힌다(gap-2 → gap-1) — phone은 원래 값 유지.
             🔴 이 블록은 roomy(≥480)에서만 산다 — 건드리지 않는다(위 주석). */
          <div data-testid="talk-help-body" className={cn("flex flex-col", phone ? "gap-2" : "gap-1")}>
            <div className="animate-pop motion-reduce:animate-none flex flex-col px-1">
              {([[T.learn, learnText], [T.why, whyText]] as const).map(([lbl, text], i) => (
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
                  {whenLabel(f.when)}
                </button>
              ))}
            </div>
            {picked !== null && (
              <div data-testid="talk-follow" aria-live="polite" className={cn("flex items-start gap-2 px-1 break-keep text-foreground", phone ? "text-sm" : "text-base")}>
                <CornerDownRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{fillHero(item.follow[picked].say, heroName)}
                  {followKo(item.follow[picked].say) && <span className="block text-[0.85em] text-muted-foreground">{followKo(item.follow[picked].say)}</span>}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      {!roomy && (
        <ParentHelpSheet
          open={open}
          onClose={() => setOpen(false)}
          learn={learnText}
          why={whyText}
          lang={lang}
          follow={item.follow}
          picked={picked}
          onPick={setPicked}
          heroName={heroName}
        />
      )}
    </div>
  );
}
