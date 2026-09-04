/**
 * SampleCoverArt — 랜딩에 걸리는 «표지 한 장». 그림 + 제목 + 작가명.
 *
 * 🔴 **책 안의 표지(`CoverPage`)와 같은 얼굴이어야 한다** — 랜딩에서 본 표지와 팝업을 열었을 때의
 *    표지가 다르면 「누른 것과 열린 것이 같은 책」이라는 이 기능의 전제가 깨진다. 그래서 스크림
 *    (하단 38%)·흰 굵은 제목을 그대로 가져왔다.
 *    ⚠️ `CoverPage`의 그 부분을 고치면 여기도 같이 본다.
 *
 * 다른 것은 셋이다:
 *   ① 활자 크기 — 랜딩 표지는 112~264px이라 책 지면(576px)의 종을 쓰면 제목이 세 줄이 된다.
 *      px로 못 박으면 칸마다 다시 재야 하므로 **칸 폭에 비례**시킨다(`cqw`).
 *      ⚠️ Tailwind 3.4에는 컨테이너 쿼리 플러그인이 없다 — `@container` 클래스가 생성되지 않으므로
 *         `container-type`을 **인라인 style로** 건다(플러그인을 새로 들이지 않기 위해서다).
 *         이게 없으면 `cqw`가 컨테이너를 못 찾아 **뷰포트 기준으로 떨어져 글자가 거대해진다.**
 *   ② **제목 한 줄 + 작은 작가명** [편집장 2026-09-04]. 종전은 두 줄까지 접히는 제목 + 같은
 *      크기대의 바이라인이라 글자가 그림을 절반 덮었다. 지금은 제목이 한 줄이고 작가명은
 *      그 절반 크기다 — 「작가명 없애자」에서 「작게 유지하자」로 판정이 한 번 바뀌었고,
 *      바뀐 뒤 값이 이것이다.
 *
 *      🔴 **「한 줄」과 「읽을 수 있는 크기」는 작은 칸에서 양립하지 않는다.**
 *         칸 폭에 비례시키므로(`6.2cqw`) 264px 칸에서는 16.1px이지만 **112px 칸에서는 6.7px**이다
 *         (브라우저 실측). 6.7px은 읽는 글자가 아니고, 랜딩 활자 종수는 잠금값이라
 *         (charter/BASELINE) 그런 종을 새로 만들 수도 없다.
 *         남는 길은 둘뿐이었다 — **두 줄로 접거나**(편집장이 방금 기각), **작은 칸에서는 제목을 끄거나**.
 *         후자를 골랐다: 작은 칸은 그림만 보여 준다(이 변경 전 랜딩이 그랬으므로 회귀가 아니다).
 *         제목은 **누르면 팝업의 표지·헤더**에서 온전히 읽힌다.
 *      ⚠️ 되돌리려면 «칸을 키우는» 쪽이 먼저다 — 글자만 키우면 긴 제목(영어 28자)이 잘린다.
 *   ③ 등장 모션 없음 — `animate-write-in`은 **뷰어 전용**이다(DESIGN.md §6: 「챗·랜딩에 쓰지 말 것」).
 *      랜딩에서 이름이 쓰여지는 연출을 하면 «지금 만들어지는 중»으로 읽힌다.
 */
import { coverByline } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";
import type { SampleBook } from "@/lib/sampleBooks";

interface Props {
  book: SampleBook;
  /** 표지 칸의 크기 유틸(폭·높이). 호출부가 정한다 — 히어로와 섹션이 크기만 다르다. */
  sizeClassName: string;
  /**
   * 제목 줄의 표시 클래스. **칸이 작으면 제목을 끈다** — 아래 「한 줄 vs 읽을 수 있는 크기」 참조.
   * 칸 크기를 아는 것은 호출부이므로 판단도 호출부가 한다(`"hidden lg:block"` 같은 반응형 가능).
   */
  titleClassName?: string;
  className?: string;
}

export function SampleCoverArt({ book, sizeClassName, titleClassName = "block", className }: Props) {
  return (
    <span
      style={{ containerType: "inline-size" }}
      className={cn(
        "relative block overflow-hidden rounded-xl border-2 border-card shadow-lg",
        sizeClassName,
        className,
      )}
    >
      <img
        src={book.coverThumbUrl}
        alt={`「${book.title}」 표지`}
        width={264}
        height={264}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
      {/* 스크림 — 삽화는 책마다 새로 생성되므로 배경색을 설계 시점에 알 수 없다. 없으면 가독이
          책마다 복불복이 된다(`CoverPage`의 같은 자리 주석에 대비 실측이 있다).
          🔴 제목이 바닥에서 올라오면서(아래) 스크림도 **같이 올라온다** — 제목이 스크림 위쪽
             가장자리에 걸치면 글자 절반만 보호받아 대비가 반쪽이 된다. */}
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-black/70 via-black/40 to-transparent"
        aria-hidden
      />
      {/* 🔴 **제목은 바닥에 붙이지 않는다** [편집장 2026-09-04 「제목처럼 보이려면 좀 더 위에」].
          종전엔 `bottom-0`이라 그림의 맨 아래 가장자리에 얹혀 **캡션**으로 읽혔다. 표지의 제목은
          아래에 그림이 남아 있어야 «판면 위에 놓인 제목»이 된다.
          위치를 px이 아니라 칸 폭 비례(`cqw`)로 잡는 이유는 활자와 같다 — 104~236px 칸이
          같은 얼굴이어야 하고, px으로 박으면 작은 칸에서 제목이 그림 밖으로 밀린다.
          값은 15 → **11cqw**로 한 번 내렸다(편집장 「조금만 더 밑에, 아주 조금」) — 236px 칸에서
          35px → 26px. 더 내리면 다시 바닥에 붙어 캡션으로 읽히므로 이 언저리가 하한이다. */}
      <span className="absolute inset-x-0 bottom-[11cqw] px-[4cqw] text-center">
        {/*
          🔴 **한 줄이다** [편집장 2026-09-04 「제목 폰트 줄여서 한 줄로 보이게」].
             종전은 두 줄까지 허용(`line-clamp-2`)이라 긴 제목이 그림을 절반 덮었다.
             크기는 칸 폭에 비례(`cqw`)하고, 값은 **가장 긴 제목이 안 접히는 지점**으로 잡았다
             — 세 권 중 「Where Did the Stone Roll To?」(28자)가 그 자를 쥔다. 브라우저 실측.
          ⚠️ `truncate`(말줄임)를 쓰지 않는다 — 제목이 잘리면 «무슨 책인지»가 사라져
             이 표지에 글자를 얹은 이유가 없어진다. 한 줄에 **다 들어가는** 크기를 쓴다.
          ⚠️ 작가명은 뺐다(같은 판정). 팝업 안의 표지(`CoverPage`)에는 그대로 있다 —
             랜딩은 «무슨 책인가»만 말하고, 누가 썼는지는 책을 연 사람에게 말한다.
        */}
        <span
          className={cn(
            "whitespace-nowrap text-[6.2cqw] font-bold leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]",
            titleClassName,
          )}
        >
          {book.title}
        </span>
        {/* 작가명 — **작게** [편집장 2026-09-04, 「없애자」에서 되돌린 판정].
            제목의 약 4분의 3 크기(6.2 → 4.6cqw = 14.4px 옆의 10.7px)라 위계는 분명하되
            **읽히기는 한다**. 한 번 3.6cqw로 넣었다가 8.4px이 나와 올렸다 — 「작게」는
            «읽지 말라»가 아니다. 제목과 같은 가시성 규칙을 탄다(작은 칸에서는 둘 다 꺼진다).
            🔴 블록이 **바닥 기준**(`bottom-[15cqw]`)이라, 이 줄이 붙으면 제목이 그만큼 위로
               올라간다. 「제목처럼 보이려면 좀 더 위에」라는 판정과 방향이 같다. */}
        <span
          className={cn(
            "mt-[1.5cqw] whitespace-nowrap text-[4.6cqw] leading-tight text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]",
            titleClassName,
          )}
        >
          {coverByline(book.authorName, book.language)}
        </span>
      </span>
    </span>
  );
}
