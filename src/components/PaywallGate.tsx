import { TermsClickNotice } from "@/components/TermsConsent";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DIGITAL_PRICE_LABEL, FREE_BOOK_CTA, FREE_BOOK_LOCKED_CTA, FREE_BOOK_NEXT_PRICE_NOTE } from "@/lib/checkoutProduct";
import { PERSONA_UI } from "@/lib/voicePersonas";
import { isBookTalkEnabled } from "@/lib/bookTalkFlag";
import { TALK_SLOTS } from "@/lib/storyConstants";
import { lockedPageNumbers, PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";

/**
 * 결제 직전 증거 스트립 — 아이가 **이미 받은** 삽화를 컬러로 보여주고 옆에 남은 장수를 붙인다.
 *
 * 이전 구현(~2026-07-26)은 CSS 그라데이션으로 만든 가짜 페이지 16장을 블러 처리해 깔았다.
 * 돈 내기 직전에 "네 책"이라며 내용 없는 사각형을 보여주는 셈이라, 가까이 보면 비어 있는 게 드러났다.
 * 잠긴 페이지의 삽화는 결제 전엔 생성되지 않으므로(무료 구간만 생성) 보여줄 진짜 원본이 없다 —
 * 그래서 **없는 것을 그리는 대신 있는 것을 보여준다**: 받은 그림은 선명하게, 남은 몫은 숫자로.
 *
 * 그림이 아직 하나도 없으면(생성 중) 스트립을 그리지 않는다. 가짜로 채우지 않는다.
 * 결말 노출 0 원칙은 그대로 — 잠긴 페이지의 산문·삽화는 여전히 렌더하지 않는다.
 *
 * ## 왜 URL이 아니라 쪽번호를 받나 (2026-08-04)
 * 예전 prop은 `freeShotUrls: string[]`이었고, 그래서 타일이 **자기가 몇 쪽인지 몰랐다.**
 * 목록은 "그림이 도착한 쪽"만 걸러 담기 때문에 **배열 인덱스 ≠ 쪽번호**인데, alt 텍스트가
 * `i + 1`쪽이라고 단언했다 — 2쪽이 아직 없고 3쪽이 먼저 도착하면 3쪽 그림에 "2쪽"이라 읽혔다
 * (무료 3·4쪽은 도달 기반이라 순서가 뒤집힐 수 있다, `previewLazyImages.ts`).
 * key도 URL이라 같은 쪽을 재시도해 URL이 바뀌면 타일이 통째로 remount됐다(등장 모션 재생).
 * 쪽번호가 이 타일의 진짜 정체다 — 둘 다 그걸로 고친다.
 */
export const LockedPagesTeaser = ({
  freePages,
  totalPages,
  freeShots = [],
  compact,
}: {
  freePages: number;
  totalPages: number;
  /** 무료 구간에서 **실제로 생성 완료된** 삽화만(쪽번호 동반). 미완성은 호출부가 걸러 넘긴다. */
  freeShots?: readonly { page: number; url: string }[];
  compact?: boolean;
}) => {
  const lockedCount = lockedPageNumbers(freePages, totalPages).length;
  const shots = freeShots.filter((s) => !!s?.url).slice(0, 4);
  if (lockedCount === 0 || shots.length === 0) return null;
  return (
    <div className="w-full">
      <div
        className={cn("grid", compact ? "gap-1" : "gap-1.5")}
        /* 칼럼 수가 그림 장수에 따라 변한다 — Tailwind 동적 클래스(grid-cols-${n})는
           빌드 시 생성되지 않아 무음 실패하므로 인라인 style로 지정한다. */
        style={{ gridTemplateColumns: `repeat(${shots.length + 1}, minmax(0, 1fr))` }}
      >
        {/* [감사 P0-1] 아이 여정 내내 보상 모션이 화려하다가, 정작 부모가 지갑을 여는 화면에서
            모션이 0이었다(전환 레버가 모션 사각지대). 이미 받은 그림이 하나씩 놓이는 stagger로
            "여기까지 네가 만든 것"을 시간 축으로 보여준다 — 기존 pop 재사용, 1회 재생. */}
        {shots.map(({ page, url }, i) => (
          <div
            /* key = 쪽번호. URL이면 같은 쪽을 재시도할 때마다 타일이 remount돼 등장 모션이
               혼자 다시 튄다. 순서(i)여도 안 되는 건 아니지만, 쪽번호가 이 타일의 정체다. */
            key={page}
            className="aspect-[3/4] rounded-md overflow-hidden border border-black/[0.06] bg-card shadow-sm animate-pop"
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <img
              src={url}
              /* `i + 1`이 아니다 — 목록은 도착한 쪽만 담아서 인덱스와 쪽번호가 어긋난다. */
              alt={`이미 받은 ${page}쪽 그림`}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
        <div
          className="aspect-[3/4] rounded-md border border-dashed border-primary/60 bg-primary/[0.07] flex flex-col items-center justify-center gap-0.5 text-primary animate-pop"
          style={{ animationDelay: `${shots.length * 90}ms` }}
        >
          <Lock className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden />
          <span className={cn("font-extrabold leading-none", compact ? "text-[13px]" : "text-sm")}>
            +{lockedCount}
          </span>
        </div>
      </div>
      {/* [2026-08-13 편집장 결정] 스트립 아래 캡션을 **없앴다.**
          그 자리에 있던 "《제목》 여기까지 그렸어요 · 한 권으로 만들어 드릴게요"는
          위 안내 카드로 올라갔다 — 둘이 같이 있으니 제목도 "한 권"도 두 번 나왔다.
          이 컴포넌트는 이제 **그림과 배지만** 맡는다(수량 = 배지, 문구 = 안내 카드). */}
    </div>
  );
};

/**
 * 결제 게이트 패널 — **D안**(2026-10-09 편집장 «B와 C를 섞자, C의 부모에게 가치들이 좋다»).
 *
 * 위 = **다음 이야기 궁금증**(B): 받은 그림을 흐린 배경 위에 책 제목(대개 질문형 — «꼭대기 별은 다시 켜질까?»)과
 *      «여기까지 N장 · 결말까지 M장»을 얹는다.
 * 아래 = **부모가 받는 것**(C): 오늘 밤 읽어주기 · 다 읽고 속마음 묻기 · 내 책장에 보관 — 그리고 가격·CTA.
 *
 * 🔴 **흐린 배경은 «다음 장면»의 그림이 아니다.** 잠긴 쪽은 결제 전엔 그림도 글도 만들지 않는다(원가 0 —
 *    `generate-images` 유료 게이트 · ADR-0019). 그래서 이미 받은 마지막 무료 그림을 분위기로만 쓰고, 칩은
 *    «다음 이야기»라고만 한다(«4쪽»이라 적으면 그 그림이 4쪽인 척하게 된다).
 * 🔴 **속마음 질문 «문장»은 보여주지 않는다.** 48권 중 어느 권인지는 본문 전체로만 가려지는데(`resolveTalkBook`),
 *    결제 전엔 본문이 무료 장수뿐이다 — 지어낸 예시를 «이 책의 질문»처럼 보이면 거짓 표시다.
 * 🔴 «평생·영구 보관»으로 쓰지 않는다 — `checkoutProduct.ts` E1(통제 못 하는 약속).
 * 🔴 [MON-P0-001] 화자는 부모다 — 캐릭터 초상·말풍선 금지(아래 옛 주석의 근거 그대로).
 * CTA 문구는 결제 시트 타이틀과 같은 `PAYWALL_CTA_ACTION`(«전체 동화책 받기») — 테스트가 잠근다.
 */
export const PaywallCtaPanel = ({
  authorName,
  storyTitle,
  freePages,
  totalPages,
  onPayClick,
  onSaveFree,
  compact,
  freeShots,
  freeFace = 'none',
}: {
  /** «○○에게 마음을 물어봐요»에만 쓴다 — 말풍선 호칭으로 되살리지 말 것(MON-P0-001) */
  authorName?: string;
  storyTitle?: string;
  freePages: number;
  totalPages: number;
  onPayClick?: () => void;
  /**
   * [2026-10-11 편집장 «결제 없이 책장에 저장»] 로그인 안 한 부모의 초안 책 — 창을 닫으면 사라진다. 있으면 그 사실을 한 줄로
   * 말하고 «카카오로 책장에 저장(무료)»을 준다(로그인만 하고 결제는 안 한다 · 무료 장까지 책장에 남는다).
   */
  onSaveFree?: () => void;
  freeShots?: readonly { page: number; url: string }[];
  compact?: boolean;
  /**
   * 🔴 [2026-10-16] 큰 버튼이 **무엇을 약속하나**. 세 얼굴이다 — 부모마다 참인 말이 다르다.
   *  · `'none'`  결제를 말한다. 로그인했는데 **이미 무료를 썼거나**, 자격을 **모를 때**(조회 실패).
   *              🔴 못 지킬 약속을 안 한다 — 누르면 402 로 되돌려야 하는 자리를 만들지 않는다.
   *  · `'login'` 비로그인. **낙관적 약속**이다(자격 축이 계정이라 로그인 전엔 서버가 못 답한다).
   *              제품이 이미 같은 결정을 했다 — 시트의 카카오 버튼이 그렇게 동작한다(ADR-0068).
   *              받을 수 없는 계정이면 로그인 뒤 402 로 결제 화면으로 되돌아간다.
   *  · `'free'`  로그인 + 서버가 **명시로** 자격을 인정. 「카카오로 로그인하고」를 뺀다.
   * ⚠️ 판정은 여기서 하지 않는다 — `PreviewStory` 가 한 번 계산해 넘긴다(패널이 두 번 그려지므로
   *    여기서 훅을 부르면 자격 조회가 두 번 나간다).
   */
  freeFace?: 'none' | 'login' | 'free';
}) => {
  const lockedCount = lockedPageNumbers(freePages, totalPages).length;
  const shots = (freeShots ?? []).filter((s) => !!s?.url);
  /* 배경 = 이미 받은 그림 중 가장 뒤 쪽(다음 이야기에 가장 가까운 분위기). 없으면 단색 카드. */
  const backdrop = shots.length > 0 ? [...shots].sort((a, b) => b.page - a.page)[0].url : null;
  const who = authorName?.trim() || "아이";
  /* [2026-10-10 편집장 «사주 리포트처럼 — 앞을 보여 주고 뒤가 궁금하게, 부모의 욕구를 잡아라»]
     ① 이미 시작된 책(진행 막대 — 부여된 진행 효과) ② 아이 이름이 붙은 **잠긴 제목**(정보 공백) ③ 부모가 가장 알고 싶은 한 줄
     «오늘 밤 ○○는 뭐라고 대답할까요?». 🔴 잠긴 제목은 사실만 — 남은 장 수·결말·속마음 질문 장 수. 질문 «문장»은 여전히 안 보인다
     (흐린 막대는 글자가 아니다 — 위 머리 주석의 거짓 표시 금지 그대로). 기능(읽어주기·책장)은 CTA 아래 한 줄로 내렸다. */
  const talkOn = isBookTalkEnabled();
  const lastCh = who.charCodeAt(who.length - 1);
  const whoTopic = lastCh >= 0xac00 && lastCh <= 0xd7a3 && (lastCh - 0xac00) % 28 !== 0 ? `${who}은` : `${who}는`;
  const locks: { key: string; title: string; sub?: string; blurred?: boolean }[] = [
    { key: "rest", title: `${freePages + 1}~${totalPages}장 · ${who}의 이야기 끝까지`, sub: `위기와 결말 · 그림 ${lockedCount}장` },
    ...(talkOn ? [{ key: "talk", title: `대화 카드 ${TALK_SLOTS}장 · 다 읽고 ${who}에게 물어봐요`, blurred: true }] : []),
  ];
  return (
    <div className={cn("flex flex-col w-full", compact ? "gap-3" : "gap-4")}>
      <div className={cn("relative w-full overflow-hidden rounded-2xl bg-card border border-border", compact ? "min-h-[150px]" : "min-h-[180px]")}>
        {backdrop && (
          <img
            src={backdrop}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover scale-110 blur-xl brightness-[.55]"
          />
        )}
        <div className={cn("relative flex h-full flex-col justify-end gap-2", compact ? "p-4 min-h-[150px]" : "p-5 min-h-[180px]")}>
          <span className="self-start rounded-full bg-primary px-2.5 py-0.5 text-[13px] font-extrabold text-primary-foreground">
            다음 이야기
          </span>
          {storyTitle && (
            <strong className={cn("font-extrabold leading-snug text-white break-keep", compact ? "text-lg" : "text-xl")}>
              {storyTitle}
            </strong>
          )}
          {lockedCount > 0 && (
            <span className={cn("text-white/85 break-keep", compact ? "text-sm" : "text-sm")}>
              여기까지 {freePages}장을 그렸어요 · 결말까지 {lockedCount}장이 남았어요
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="block h-full rounded-full bg-[linear-gradient(90deg,hsl(262_70%_68%),hsl(var(--primary)))]" style={{ width: `${Math.round((freePages / totalPages) * 100)}%` }} />
        </div>
        <span className="text-sm text-muted-foreground">{who}의 책 {totalPages}장 중 {freePages}장 완성</span>
      </div>

      <ul className="w-full">
        {locks.map(({ key, title, sub, blurred }) => (
          <li key={key} className={cn("flex items-start gap-3 border-b border-dashed border-border/80 last:border-b-0", compact ? "py-2" : "py-2.5")}>
            <Lock aria-hidden className="mt-0.5 h-[17px] w-[17px] shrink-0 text-primary" />
            <div className="flex min-w-0 flex-col gap-1 text-left">
              <span className={cn("font-bold text-foreground break-keep", compact ? "text-sm" : "text-[15px]")}>{title}</span>
              {sub && <span className="text-sm text-muted-foreground break-keep">{sub}</span>}
              {blurred && (
                <span aria-hidden className="flex flex-col gap-1 pt-0.5">
                  <span className="h-2.5 w-44 max-w-full rounded-full bg-foreground/15 blur-[2px]" />
                  <span className="h-2.5 w-32 max-w-full rounded-full bg-foreground/15 blur-[2px]" />
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {talkOn && (
        <p className={cn("text-center font-bold text-foreground break-keep", compact ? "text-[15px]" : "text-base")}>
          오늘 밤 {whoTopic} 뭐라고 대답할까요?
        </p>
      )}

      {/* CTA 광택 — 전환 버튼 하나에만(옛 주석: animate-sheen 대신 밴드 방식, reduced-motion에서 숨김). */}
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="hero"
          className={cn(
            "relative overflow-hidden w-full rounded-full touch-target-lg font-extrabold",
            compact ? "h-11 text-sm" : "h-12",
          )}
          onClick={onPayClick}
        >
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
            <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
          </span>
          {/* [2026-10-11 브랜드 패널 3차] 버튼에 아이 이름 — «이미 내 아이 책»을 버튼에서 한 번 더. 결제 시트 타이틀과 같은 낱말(PAYWALL_CTA_ACTION)은 그대로 둔다. */}
          {/* 🔴 [2026-10-16 편집장 · Aside 로그아웃 실화면] 무료 자격이 있으면 **큰 버튼이 무료를
              말한다.** 종전엔 여기가 「○○의 전체 동화책 받기 · ₩9,900」 하나뿐이라, 첫 권 무료
              약속을 보려면 **그 ₩9,900 버튼을 눌러 결제 시트까지 들어가야** 했다.
              ⚠️ 라벨만 바꾸고 **하는 일은 그대로**다(`onPayClick`). 잠긴 화면에서 바로 카카오로
                 보내면 **약관 고지·어른 확인을 건너뛴다** — 라벨 한 줄이 아니라 법정 고지 경로를
                 옮기는 일이라 따로 판정받는다.
              🔴 [1차 검수 정정] 초판 주석은 「`onPayClick` = 시트 열기」라고 **단정**했는데 틀렸다 —
                 비로그인에서 `openPayModal` 은 **두 갈래**다(`PreviewStory.tsx:2552·2557`):
                   · 초안 책(quickDraft)     → 시트가 `loginFirst` 로 뜬다(시트 카카오 버튼과 일관)
                   · `/preview/:id` 저장된 책 → **`/login?returnTo=…`** 로 간다(일반 로그인 화면)
                 둘 다 약관 고지는 지켜진다(`Login.tsx` 에도 `TermsClickNotice` 가 있다). 다만 뒤쪽은
                 무료 문구가 없는 화면에 떨어지므로, 실착지는 사람이 확인한다(`PLAYTEST-QUEUE`). */}
          {freeFace === 'none'
            ? <>{authorName?.trim() ? `${who}의 ` : ""}{PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}</>
            : freeFace === 'login' ? FREE_BOOK_LOCKED_CTA : FREE_BOOK_CTA}
        </Button>
        <span className="text-[13px] font-semibold text-muted-foreground break-keep">
          {/* 🔴 무료 얼굴에서는 **가격을 여기로 내린다**(편집장 «가격은 작게 아래로»). 「한 번 결제」도
              쓸 수 없다 — 이 책에는 결제가 없다. 다음 책의 값으로만 말한다. */}
          {freeFace === 'none'
            ? <>한 번 결제 · 읽어주기(목소리 {PERSONA_UI.length}종) · 내 책장 보관 · 할머니·할아버지께도 보내기</>
            : <>{FREE_BOOK_NEXT_PRICE_NOTE(DIGITAL_PRICE_LABEL)} · 읽어주기(목소리 {PERSONA_UI.length}종) · 내 책장 보관</>}
        </span>
      </div>
      {onSaveFree && (
        <div className="flex flex-col items-center gap-1.5 border-t border-dashed border-border/80 pt-3 text-center">
          <p className="text-[13px] text-muted-foreground break-keep">로그인하지 않으면 창을 닫을 때 이 책이 사라져요</p>
          <button
            type="button"
            onClick={onSaveFree}
            className="min-h-11 rounded-full px-4 text-sm font-bold text-foreground underline underline-offset-4 decoration-primary/60 hover:decoration-primary"
          >
            카카오로 책장에 저장 (무료)
          </button>
          <TermsClickNotice action="누르면" />
        </div>
      )}
    </div>
  );
};
