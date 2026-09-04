/**
 * SampleCoverArt — 랜딩에 걸리는 «표지 한 장». 그림 + 제목 + 작가명.
 *
 * 🔴 **책 안의 표지(`CoverPage`)와 같은 조판이어야 한다** — 랜딩에서 본 표지와 팝업을 열었을 때의
 *    표지가 다르면 「누른 것과 열린 것이 같은 책」이라는 이 기능의 전제가 깨진다. 그래서 스크림
 *    (하단 38%)·흰 굵은 제목·바이라인(`coverByline`)을 그대로 가져왔다.
 *    ⚠️ `CoverPage`의 그 부분을 고치면 여기도 같이 본다.
 *
 * 다른 것은 둘뿐이다:
 *   ① 활자 크기 — 랜딩 표지는 112~264px이라 책 지면(576px)의 종을 쓰면 제목이 세 줄이 된다.
 *      px로 못 박으면 칸마다 다시 재야 하므로 **칸 폭에 비례**시킨다(`cqw`).
 *      ⚠️ Tailwind 3.4에는 컨테이너 쿼리 플러그인이 없다 — `@container` 클래스가 생성되지 않으므로
 *         `container-type`을 **인라인 style로** 건다(플러그인을 새로 들이지 않기 위해서다).
 *         이게 없으면 `cqw`가 컨테이너를 못 찾아 **뷰포트 기준으로 떨어져 글자가 거대해진다.**
 *   ② 등장 모션 없음 — `animate-write-in`은 **뷰어 전용**이다(DESIGN.md §6: 「챗·랜딩에 쓰지 말 것」).
 *      랜딩에서 이름이 쓰여지는 연출을 하면 «지금 만들어지는 중»으로 읽힌다.
 */
import { coverByline } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";
import type { SampleBook } from "@/lib/sampleBooks";

interface Props {
  book: SampleBook;
  /** 표지 칸의 크기 유틸(폭·높이). 호출부가 정한다 — 히어로와 섹션이 크기만 다르다. */
  sizeClassName: string;
  className?: string;
}

export function SampleCoverArt({ book, sizeClassName, className }: Props) {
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
          책마다 복불복이 된다(`CoverPage`의 같은 자리 주석에 대비 실측이 있다). */}
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/70 via-black/35 to-transparent"
        aria-hidden
      />
      <span className="absolute inset-x-0 bottom-0 px-[6cqw] pb-[6cqw] text-center">
        {/* 두 줄에서 자른다 — 세 줄이 되면 그림이 안 보이고 «글자 카드»가 된다. */}
        <span className="block line-clamp-2 text-[9.5cqw] font-bold leading-tight text-white break-keep drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
          {book.title}
        </span>
        <span className="mt-[2cqw] block text-[6cqw] leading-tight text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
          {coverByline(book.authorName, book.language)}
        </span>
      </span>
    </span>
  );
}
