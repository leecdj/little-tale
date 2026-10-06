/**
 * HeroTalkCard — 첫 화면의 **속마음 질문 한 장**(정지).
 *
 * ## 왜 첫 화면인가 (편집장 확정 2026-10-06)
 * 릴스가 매일 증명하는 것은 「아이 속마음」이고 랜딩 큰 글씨는 「동화를 만드는 아이로」다.
 * 둘을 잇는 것이 이 카드이고, 종전엔 **Step 3까지 스크롤해야** 만났다.
 *
 * 🔴 문구는 **샘플북 저작 문항**이다 — `src/lib/talk/landingTalkDemo.ts`가 풀어 준다.
 *    여기에 문장을 적지 않는다(저작이 바뀌는 날 이쪽만 낡는다). 못 풀면 **안 그린다.**
 * 🔴 「밀리」 이름을 넣지 않는다(편집장 2026-10-06 — 아직 알려지지 않은 이름이다).
 *    들어가는 이름은 그 샘플북 주인공 이름뿐이고, 그것도 저작에서 온다.
 * ⚠️ 움직이지 않는다. 첫 화면에는 이미 `animate-fade-in` 둘이 돌고 있고(h1 두 줄), 셋째가
 *    붙으면 시선이 어디로 가야 하는지가 흐려진다.
 */
import { MessageCircleHeart } from "lucide-react";
import { LANDING_TALK_CARD } from "@/lib/talk/landingTalkDemo";
import { TALK_LABEL } from "@/lib/backMatterCopy";

export const HeroTalkCard = () => {
  if (!LANDING_TALK_CARD) return null;
  const { scene, question } = LANDING_TALK_CARD;

  return (
    <figure className="mt-6 w-full max-w-md rounded-2xl border border-border bg-card p-4 shadow-sm sm:mt-7">
      <figcaption className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-primary-ink">
        <MessageCircleHeart className="h-4 w-4 shrink-0" aria-hidden />
        {/* 이름은 `backMatterCopy.TALK_LABEL` 하나뿐이다(제품에 이름은 하나 — 그 파일 R13). */}
        <span>책 마지막 장 · {TALK_LABEL}</span>
      </figcaption>
      {/* 장면이 먼저, 질문이 다음 — 질문만 떼어 놓으면 «왜 이걸 묻는지»가 없다. */}
      <p className="text-sm leading-relaxed text-muted-foreground break-keep">{scene}</p>
      <p className="mt-2 text-base font-semibold leading-relaxed text-foreground break-keep">
        {question}
      </p>
    </figure>
  );
};
