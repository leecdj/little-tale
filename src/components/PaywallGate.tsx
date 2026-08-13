import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DIGITAL_PRICE_LABEL, CHECKOUT_VALUE_LINE, CHECKOUT_VOLUME_PAREN } from "@/lib/checkoutProduct";
import { paywallParentFrame, lockedPageNumbers, PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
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
  storyTitle,
  freeShots = [],
  compact,
}: {
  freePages: number;
  totalPages: number;
  storyTitle?: string;
  /** 무료 구간에서 **실제로 생성 완료된** 삽화만(쪽번호 동반). 미완성은 호출부가 걸러 넘긴다. */
  freeShots?: readonly { page: number; url: string }[];
  compact?: boolean;
}) => {
  const lockedCount = lockedPageNumbers(freePages, totalPages).length;
  const shots = freeShots.filter((s) => !!s?.url).slice(0, 4);
  if (lockedCount === 0 || shots.length === 0) return null;
  const title = storyTitle?.trim();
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
          className="aspect-[3/4] rounded-md border border-dashed border-primary/40 bg-primary/[0.07] flex flex-col items-center justify-center gap-0.5 text-primary animate-pop"
          style={{ animationDelay: `${shots.length * 90}ms` }}
        >
          <Lock className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden />
          <span className={cn("font-extrabold leading-none", compact ? "text-[11px]" : "text-xs")}>
            +{lockedCount}
          </span>
        </div>
      </div>
      <p
        className={cn(
          "text-center text-muted-foreground break-keep",
          compact ? "text-[10px] pt-1" : "text-[11px] pt-1.5",
        )}
      >
        {/* [2026-08-13 편집장 결정] "남은 N장이 기다려요" → 제작 프레임.

            ① 프레임 — 옛 문구는 **완성된 책을 잠가둔 것**처럼 읽혔다. 그건 사실이 아니다:
               유료 구간 삽화는 결제 전에 **존재하지 않는다.** 근거는 ADR-0019(그건 본문
               *텍스트*의 서버 권위 결정이다)가 아니라 `generate-images`의 402 fail-closed
               유료 게이트 + 소유권 대조이고, 결제 후 `PreviewStory`가 잠긴 쪽에 대해
               그 함수를 부르는 경로다.
               "만들어 드릴게요"가 실제로 일어나는 일이고, 오퍼가 미터기(열람 재개)에서
               창작 완성으로 바뀐다. 이 제품의 유료재는 잠긴 페이지가 아니라 완성된 한 권이다.

            ② 길이 — 장수를 뺐다. 바로 위 자물쇠 배지가 +N으로, 아래 쪽번호가 n/전체로
               **이미 두 번 말한다.** 11px 캡션에서 세 번째 언급은 줄바꿈만 만든다
               (아이가 지은 제목이 길면 3줄로 접힌다). 배지가 수량, 이 줄이 프레임을 맡는다.

            ⚠️ "기다려요"·"끝까지 읽어주기" 계열로 되돌리지 말 것 — 둘 다 잠금/열람 프레임이다. */}
        {title ? `《${title}》 ` : ""}여기까지 그렸어요 · 한 권으로 만들어 드릴게요
      </p>
    </div>
  );
};

/**
 * 결제 게이트 패널 — 안내 카드 + 블러 티저 + CTA + 부모 프레임 subcopy.
 *
 * 🔴 [MON-P0-001] **이 패널의 화자는 부모다. 아이가 아니다.**
 * 이전 구현(~2026-07-31)은 캐릭터 초상 아바타 + 챗 말풍선 라운딩 + in-world 호칭
 * ("{이름} 작가님! 우리의 남은 여정을 함께 확인해요!")으로 되어 있었다. 아이가 10턴 동안
 * 대화한 **그 화자, 그 형태 그대로** 결제를 권하는 구조라, 아이는 가격을 못 읽어도
 * "친구가 같이 가자고 한다"는 것은 정확히 읽고 부모를 부른다 — EU AI Act Art.5(1)(b)가
 * 금지하는 pester-power이고 App Store Kids·Play Families 심사 대상이다.
 *
 * ⚠️ 되돌리지 말 것 — 특히 **문구만 바꾸고 아바타·말풍선을 남기는 절충은 무의미하다.**
 * 시각 언어가 화자를 결정한다: 말풍선에 담기는 순간 그건 캐릭터의 말이다.
 * 감정 연출은 아래 LockedPagesTeaser(받은 그림 + 남은 장수)가 계속 담당한다.
 * 근거: docs/audits/2026-07-31-monetization.md MON-P0-001
 *
 * ⚠️ 문구는 UI 레이어 전용 — 책 본문 유입 금지(src/lib/paywallCopy.ts 참조).
 */
export const PaywallCtaPanel = ({
  authorName,
  storyTitle,
  freePages,
  totalPages,
  onPayClick,
  compact,
  freeShots,
}: {
  /** 부모 프레임 subcopy("{이름}의 책")에만 쓴다 — 말풍선 호칭으로 되살리지 말 것(MON-P0-001) */
  authorName?: string;
  storyTitle?: string;
  freePages: number;
  totalPages: number;
  onPayClick?: () => void;
  freeShots?: readonly { page: number; url: string }[];
  compact?: boolean;
}) => (
  <div className={cn("flex flex-col items-center w-full", compact ? "gap-2.5" : "gap-3.5")}>
    {/* 부모에게 말하는 안내 카드. 말풍선 라운딩(rounded-[18px_18px_18px_5px])을 쓰지 않는다 —
        꼬리가 붙는 순간 "누군가 말을 거는 것"이 되고, 그 누군가는 아이 눈엔 캐릭터다. */}
    <p
      className={cn(
        "w-full bg-card border border-border shadow-sm rounded-2xl px-3.5 py-2.5",
        "text-ink break-keep leading-snug text-center",
        compact ? "text-[13px]" : "text-sm sm:text-base",
      )}
    >
      {/* [제작 프레이밍 2026-08-13 편집장 결정] — 2026-08-02 "소유 프레이밍"을 대체한다.
          옛 문구: "이미 N페이지로 완성되어 있어요. 지금은 M쪽까지만 펼쳐져 있습니다."

          왜 뒤집었나 — 옛 판단은 보유 효과(가진 것의 상실이 같은 크기 이득의 2배로 아프다)에
          걸었는데, 실렌더로 보면 그 문장이 화면의 **지배 문구**이고 부모가 읽는 것은
          "이미 다 됐는데 3쪽만 보여준다" = **미터기 오퍼**다. 이 제품이 파는 것은 잠긴
          페이지의 열람권이 아니라 **완성된 한 권**이다. 오퍼가 약해지는 값을 못 한다.
          (아래 `LockedPagesTeaser` 캡션도 같은 날 같은 이유로 제작 프레임으로 옮겼다 —
           둘이 3cm 거리에서 반대를 말하고 있었다.)

          사실 관계 — 글 N쪽은 결정론 저작이라 이 시점에 실재한다. 삽화는 유료 구간이
          **존재하지 않는다**(`generate-images` 402 fail-closed + 소유권 대조). 그래서
          "다 지었어요"(글)와 "그림만 마저 그리면"(삽화)이 각각 참이다.

          ⚠️ 남은 장수(M쪽까지만)를 되살리지 말 것 — 바로 아래 자물쇠 배지와 쪽번호가
             이미 두 번 말한다. 화자는 계속 부모다(MON-P0-001, 말풍선 라운딩 금지). */}
      {/* 제목 뒤에 "이야기는"을 붙여 은/는 조사 분기를 구조적으로 회피한다(《모험》는·《바다》은 둘 다 오문). */}
      {storyTitle ? (
        <>
          <strong className="font-bold">《{storyTitle}》</strong> 이야기는
        </>
      ) : (
        "이 이야기는"
      )}{" "}
      {totalPages}쪽까지 다 지었어요. 이제 그림만 마저 그리면 한 권이 됩니다.
    </p>
    <LockedPagesTeaser
      freePages={freePages}
      totalPages={totalPages}
      storyTitle={storyTitle}
      freeShots={freeShots}
      compact={compact}
    />
    {/* [2026-08-05 편집장 결정] 잠긴 구간 "구조 비트" 티저 한 줄(쪽수 + 분위기 라벨 나열)을
        삭제했다. 게이트가 이미 증거 스트립·수량 줄로 두 번 말해 세 번째 줄이 겹쳤고, 쪽수는
        Edge storyStructure를 손으로 베낀 미러라 15장 전환·재저작마다 어긋날 자리였다.
        되살리려면 상수(paywallCopy)부터 복원한다 — 문구 하드코딩 금지(paywallCopy.test.ts가 막는다). */}
    {/* CTA 광택 — 전환 버튼 하나에만 얹어 정지 화면에서도 "여기를 누르는 것"임을 말하게 한다.
        ⚠️ animate-sheen을 쓰지 않는다: 그건 별도 하이라이트 레이어와 짝지어 설계된 클래스라
        (background-position만 이동), hero 버튼처럼 자체 그라데이션이 있는 면에 직접 얹으면
        빛이 지나가는 게 아니라 **버튼 색이 좌우로 출렁이는** 것으로 보인다(실측: background가
        coral→peach 2색 그라데이션이라 스윕이 아니라 색 이동).
        대신 카드 게임 예고에서 검증된 밴드 방식을 쓴다 — 실제 흰 빛 띠가 훑고, 긴 쉼 뒤 반복
        (계속 흐르면 로딩 스피너로 읽힌다). reduced-motion에서는 motion-reduce:hidden으로 숨는다. */}
    <Button
      variant="hero"
      className={cn(
        "relative overflow-hidden w-full rounded-full touch-target-lg font-extrabold",
        compact ? "max-w-xs h-11 text-sm" : "h-12",
      )}
      onClick={onPayClick}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
        <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
      </span>
      {PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}
    </Button>
    {/* [F8] 가치 스택 압축형 — "그림·읽어주기" 같은 무수량 나열 대신 수량으로 말한다.
        수량 문구는 checkoutProduct 단일 소스(하드코딩 금지).
        [2026-08-05 결정 ②] 분량은 혜택 나열에서 빠져 이름 뒤 **괄호**로 붙는다 —
        "지우의 책 (본문 15장 + 낱말놀이 4장) · 목소리 …"(근거 = CHECKOUT_VOLUME_PAREN 주석). */}
    <p className={cn("font-semibold text-muted-foreground break-keep text-center", compact ? "text-[10px]" : "text-[10.5px]")}>
      {paywallParentFrame(authorName)} {CHECKOUT_VOLUME_PAREN} · {CHECKOUT_VALUE_LINE}
    </p>
    {/* [2026-08-05 편집장 결정] 보증 한 줄(PAYWALL_ASSURANCE_LINE)을 여기서 걷어냈다 —
        한 탭 뒤 결제 시트의 RefundNotice가 법적 단일 소스이고, 그 사이 간격이 3초라
        같은 약속을 두 번 말하는 값을 하지 못했다. 근거·복원 조건 = paywallCopy.ts의 묘비 주석. */}
  </div>
);
