/**
 * useHiddenMilli.ts — 「숨은 밀리」를 **두 화면이 같은 방식으로** 쓰게 하는 한 겹.
 *
 * 소비처가 둘이다: 미리보기(`PreviewStory`)와 공유 뷰어(`SharedStory`). 둘 다 같은 조판
 * (`BookPages`)을 쓰므로, 자리 계산과 「찾았다」 기억도 한 곳에 둔다 — 갈리면 아이가 자기
 * 책을 공유 링크로 열었을 때 밀리가 **다른 쪽에** 있게 된다.
 *
 * ## 「찾았다」는 어디 사나
 * 이 세션의 React 상태다. 새로고침하면 다시 숨는다 — 그게 맞다고 본다: 이건 수집품이 아니라
 * **다시 읽을 때 또 하는 놀이**다(숨바꼭질을 한 번 하고 끝내지 않는다). 쪽을 넘겼다 돌아오는
 * 동안은 유지된다(상태가 쪽이 아니라 책에 붙어 있기 때문).
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { hidingSpot, type MilliSpot } from "@/lib/hiddenMilli";

export type HiddenMilliBook = {
  /** 그 쪽의 자리 — 숨지 않는 쪽이면 `null`. */
  spotFor: (page: number) => MilliSpot | null;
  isFound: (page: number) => boolean;
  markFound: (page: number) => void;
  /** 이 책에서 찾은 수 / 숨은 수 — 지금은 안 쓰지만 계측·부록이 물어볼 자리다. */
  foundCount: number;
};

/**
 * @param bookKey 이 책을 가리키는 **안정된** 문자열(스토리 id 등). 없으면 밀리는 안 숨는다 —
 *   씨앗이 없으면 자리가 매번 달라져 「같은 책은 언제나 같다」는 약속이 깨지기 때문이다.
 *   (`Math.random` 폴백을 일부러 안 둔다. 조용히 약속을 깨는 것보다 안 나오는 편이 낫다.)
 */
export function useHiddenMilli(bookKey: string | undefined | null, pageCount: number): HiddenMilliBook {
  const [found, setFound] = useState<ReadonlySet<number>>(() => new Set<number>());

  /**
   * 🔴 **처음 생긴 씨앗으로 굳힌다.**
   *
   * 호출부의 씨앗은 한 번에 안 온다 — 책을 읽는 도중에 DB id가 생기거나 제목이 늦게 채워진다.
   * 그때마다 다시 계산하면 **아이가 읽는 중에 밀리가 이사한다**(3쪽에서 찾은 밀리가 5쪽을
   * 보고 돌아오면 다른 구석에 있다). 씨앗이 바뀌어도 이 책의 밀리는 그대로 둔다.
   */
  const frozenKey = useRef<string | null>(null);
  if (frozenKey.current === null && bookKey) frozenKey.current = bookKey;
  const seed = frozenKey.current;

  const spots = useMemo(() => {
    const m = new Map<number, MilliSpot>();
    if (!seed || !Number.isInteger(pageCount) || pageCount < 1) return m;
    for (let p = 1; p <= pageCount; p++) {
      const s = hidingSpot(seed, p, pageCount);
      if (s) m.set(p, s);
    }
    return m;
  }, [seed, pageCount]);

  const spotFor = useCallback((page: number) => spots.get(page) ?? null, [spots]);
  const isFound = useCallback((page: number) => found.has(page), [found]);
  const markFound = useCallback((page: number) => {
    setFound((prev) => {
      if (prev.has(page)) return prev;            // 같은 밀리를 두 번 눌러도 리렌더를 안 만든다
      const next = new Set(prev);
      next.add(page);
      return next;
    });
  }, []);

  return { spotFor, isFound, markFound, foundCount: found.size };
}
