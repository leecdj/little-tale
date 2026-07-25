/**
 * [실기기 검증] 놀이 인덱스 — /play
 *
 * ## 왜 만들었나
 * 게임 검수(2026-07-25~26) 내내 **검증 못한 것**이 셋 남았다:
 * ① 아이 실플레이 판정 없음 ② iOS Safari 실기기 미검증 ③ 24슬롯 중 일부만 육안 확인.
 * 셋의 해답이 같다 — **폰으로 직접 들어와 진짜 게임을 하는 것.** dev 서버는 이미 LAN에
 * 떠 있으므로 부족한 건 "폰에서 24슬롯을 골라 들어갈 입구"뿐이었다.
 *
 * `/game-demo?slot=`은 URL을 손으로 쳐야 해서 폰에서 24번 반복이 불가능하다. 이 페이지가
 * 그 입구다 — 큰 카드 24장, 탭하면 그 슬롯의 진짜 게임.
 *
 * ## DEV 게이트를 두지 않는 이유
 * `/game-demo`와 같다 — **아이와 실기기(프리뷰 배포)에서 열어봐야 답이 나온다.**
 * 어디서도 링크되지 않는 URL이다.
 *
 * ## 기기 진단을 왜 첫 줄에 두나
 * 새 포털(GameStage 빛의 파문)이 `mask-image`에 의존한다. 마스크가 안 먹는 브라우저에서는
 * **덮개가 안 열려 화면이 멈춘 것처럼 보일 위험**이 있다. 그 사실을 게임에 들어가기 전에
 * 알아야 "이 기기가 이상한 건지, 게임이 깨진 건지"를 구분할 수 있다.
 *
 * ## 방문 기록
 * 어느 슬롯을 이미 봤는지 `localStorage`에 남긴다 — 24개를 한 자리에서 다 돌기 어렵기 때문에
 * "몇 개 남았나"가 보여야 실기기 감사가 끝난다. 초기화 버튼도 둔다.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GAME_SLOTS, type GameId } from "@/lib/gameSlots";

/** 방문 기록 키 — 검수용 로컬 상태라 서버에 안 올린다 */
const SEEN_KEY = "littletale.play.seen.v1";

/** 게임별 한 줄 조작 설명 — 폰에서 "뭘 하는 게임인지" 먼저 알고 들어가게 */
const OP: Record<GameId, string> = {
  sparkle: "톡 — 통통 튀는 반짝이 터뜨리기",
  dodge: "폴짝 / 숙이기 — 장애물 넘기",
  lure: "놓기 — 먹이를 놓아 친구 부르기",
  rhythm: "박자 탭 — 빛이 앉는 순간 톡",
  echo: "톡 — 어둠에 빛 퍼뜨려 길 잇기",
  catch: "톡 — 떠오르는 물건 잡기",
  leaf: "쓸기 — 낙엽 쓸어 모으기",
  slide: "아래로 쓸기 — 미끄럼길 밝히기",
};

type Diag = {
  viewport: string;
  dpr: number;
  mask: boolean;
  safeBottom: string;
  touch: boolean;
  ua: string;
};

function readDiag(): Diag {
  const probe = document.createElement("div");
  probe.style.paddingBottom = "env(safe-area-inset-bottom, 0px)";
  document.body.appendChild(probe);
  const safeBottom = getComputedStyle(probe).paddingBottom || "0px";
  probe.remove();
  return {
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    dpr: window.devicePixelRatio,
    // 포털(빛의 파문)이 이것에 의존한다 — 안 되면 덮개가 안 열릴 수 있다
    mask:
      CSS.supports("mask-image", "radial-gradient(circle, transparent 10%, black 12%)") ||
      CSS.supports("-webkit-mask-image", "radial-gradient(circle, transparent 10%, black 12%)"),
    safeBottom,
    touch: "ontouchstart" in window || navigator.maxTouchPoints > 0,
    ua: /iPhone|iPad/.test(navigator.userAgent)
      ? `iOS · ${/Version\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? "?"}`
      : /Android/.test(navigator.userAgent)
        ? "Android"
        : "데스크톱",
  };
}

const PlayIndex = () => {
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [diag, setDiag] = useState<Diag | null>(null);

  useEffect(() => {
    setDiag(readDiag());
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      if (raw) setSeen(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* 기록은 가산점 — 실패해도 페이지는 쓸 수 있다 */
    }
  }, []);

  const mark = useCallback((key: string) => {
    setSeen((prev) => {
      const next = new Set(prev).add(key);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
      } catch {
        /* 무시 */
      }
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setSeen(new Set());
    try {
      localStorage.removeItem(SEEN_KEY);
    } catch {
      /* 무시 */
    }
  }, []);

  /** 엔진별로 묶어 보여준다 — "이 엔진은 다 봤나"가 실기기 감사의 단위다 */
  const byEngine = useMemo(() => {
    const groups = new Map<GameId, string[]>();
    for (const key of Object.keys(GAME_SLOTS)) {
      const g = GAME_SLOTS[key].game;
      groups.set(g, [...(groups.get(g) ?? []), key]);
    }
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  }, []);

  const total = Object.keys(GAME_SLOTS).length;

  return (
    <div className="min-h-dvh bg-[hsl(var(--background))] px-4 pb-16 pt-6 font-sans text-[hsl(var(--foreground))] antialiased">
      <div className="mx-auto max-w-2xl">
        <header className="mb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-[hsl(var(--muted-foreground))]">
            실기기 검증 · 어디서도 링크되지 않는 페이지
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">놀이 인덱스</h1>
          <p className="mt-2 break-keep text-[15px] leading-relaxed text-[hsl(var(--muted-foreground))]">
            슬롯을 누르면 그 이야기의 <b>진짜 게임</b>이 그대로 열립니다. 아이에게 보여 주고,
            돌아와서 다음 슬롯을 누르세요.
          </p>
        </header>

        {/* ── 기기 진단 — 게임에 들어가기 전에 알아야 하는 것 ── */}
        {diag && (
          <section
            className="mb-6 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm"
            aria-label="기기 진단"
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              <Row k="기기" v={diag.ua} />
              <Row k="화면" v={`${diag.viewport} @${diag.dpr}x`} />
              <Row k="터치" v={diag.touch ? "있음" : "없음"} />
              <Row k="하단 여백" v={diag.safeBottom} />
            </div>
            <p
              className={`mt-3 rounded-xl px-3 py-2 text-[13px] font-bold ${
                diag.mask
                  ? "bg-[hsl(var(--secondary)/0.25)] text-[hsl(155_45%_28%)]"
                  : "bg-[hsl(var(--destructive)/0.15)] text-[hsl(var(--destructive))]"
              }`}
            >
              {diag.mask
                ? "포털 마스크 지원 ✓ — 빛의 파문이 정상 동작합니다"
                : "⚠️ 포털 마스크 미지원 — 카드 탭 뒤 화면이 안 열릴 수 있습니다. 이 경우 게임 자체가 아니라 이 기기의 브라우저 문제입니다."}
            </p>
          </section>
        )}

        {/* ── 진행 ── */}
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-bold">
            본 슬롯 <span className="tabular-nums text-[hsl(var(--primary))]">{seen.size}</span> / {total}
          </p>
          {seen.size > 0 && (
            <button
              type="button"
              onClick={reset}
              className="rounded-full border border-[hsl(var(--border))] px-3 py-1.5 text-xs font-bold text-[hsl(var(--muted-foreground))]"
            >
              기록 지우기
            </button>
          )}
        </div>

        {/* ── 엔진별 슬롯 ── */}
        {byEngine.map(([engine, keys]) => (
          <section key={engine} className="mb-6">
            <h2 className="mb-2 flex items-baseline gap-2 text-[15px] font-bold">
              {engine}
              <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
                {keys.filter((k) => seen.has(`${k}|0`) || seen.has(`${k}|1`)).length}/{keys.length}
              </span>
            </h2>
            <p className="mb-3 text-[13px] text-[hsl(var(--muted-foreground))]">{OP[engine]}</p>

            <ul className="grid gap-2">
              {keys.map((key) => (
                <li
                  key={key}
                  className="flex items-center gap-2 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-2 shadow-sm"
                >
                  <span className="flex-1 pl-2 text-[15px] font-bold">{key}</span>
                  {/* 카드 A/B를 둘 다 열 수 있어야 한다 — 3슬롯은 카드가 게임 그림을 가른다 */}
                  {([0, 1] as const).map((card) => {
                    const mine = seen.has(`${key}|${card}`);
                    return (
                      <Link
                        key={card}
                        to={`/game-demo?slot=${key}&card=${card}`}
                        onClick={() => mark(`${key}|${card}`)}
                        // 아동/성인 겸용 실기기 타깃 — 물리 ≥2cm(≈76px)
                        className={`grid h-[52px] min-w-[64px] place-items-center rounded-xl text-[15px] font-bold transition-colors ${
                          mine
                            ? "bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))]"
                            : "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"
                        }`}
                      >
                        {card === 0 ? "A" : "B"}
                        {mine && <span className="sr-only"> (이미 봄)</span>}
                      </Link>
                    );
                  })}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <footer className="mt-8 border-t border-[hsl(var(--border))] pt-4 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">
          <p className="break-keep">
            <b>아이와 볼 때 봐 주실 것</b> — ① 설명 없이 스스로 만지나 ② 실수했을 때 좌절인가 웃음인가
            ③ 클리어 뒤 <b>「한 번 더」를 누르나</b> ④ 건너뛰기를 누르나, 누른다면 언제.
          </p>
          <p className="mt-2 break-keep">
            ③이 이번에 새로 넣은 것의 유일한 진짜 검증입니다. 나머지는 코드로 확인했지만 이건 아이만 답할 수 있습니다.
          </p>
        </footer>
      </div>
    </div>
  );
};

const Row = ({ k, v }: { k: string; v: string | number }) => (
  <div className="flex items-baseline gap-2">
    <span className="text-[hsl(var(--muted-foreground))]">{k}</span>
    <span className="font-bold tabular-nums">{v}</span>
  </div>
);

export default PlayIndex;
