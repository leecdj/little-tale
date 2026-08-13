/**
 * [시안 비교] 랩 — /lab
 *
 * ## 왜 만들었나
 * 전환 연출과 대기 문구는 **정지 이미지로 판정할 수 없다.** 목업으로 시안을 그려 봤지만
 * 편집장 판정은 "실제 카드·실제 게임·실시간 환경이 같은 곳에서 돌아야 한다"였다 — 맞다.
 * 카드 그림의 실제 크기, 탭 좌표에서 시작하는 파문, 게임 음악 다운비트, 로딩 지연까지
 * 전부 붙어야 "예쁜가"가 나온다.
 *
 * 그래서 이 페이지는 **모사하지 않는다.** 진짜 `ChoiceCards`가 진짜 카드 그림을 그리고,
 * 탭하면 진짜 `GameStage`가 진짜 게임을 연다. 시안은 그 위에 얹히는 레이어 하나뿐이다
 * (`PortalVariantFx` — `current`면 아무것도 안 얹는다).
 *
 * ## DEV 게이트를 두지 않는 이유
 * `/play`·`/game-demo`와 같다 — **아이와 실기기에서 열어봐야 답이 나온다.**
 * 어디서도 링크되지 않는 URL이다.
 *
 * ## URL
 *   /lab                      → 포털 시안 (기본: 현행)
 *   /lab?v=key&game=sparkle   → 시안·게임 지정
 *   /lab?tab=fairy            → 생성 대기 문구 비교
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ChoiceOption } from "@/lib/choiceOptions";
import { ChoiceCards } from "@/components/ChoiceCards";
import { FairyWaiting } from "@/components/FairyWaiting";
import { GameStage } from "@/components/games/GameStage";
import { gameComponentFor, GAME_CLEAR_TONE } from "@/components/games/registry";
import { armGameMusicDelay } from "@/components/games/gameMusic";
import { PORTAL_MS } from "@/components/games/portalTiming";
import {
  PORTAL_VARIANTS,
  PORTAL_VARIANT_INFO,
  isPortalVariant,
  DEFAULT_PORTAL_VARIANT,
  type PortalVariant,
} from "@/components/games/portalVariants";
import { FAIRY_COPY_SETS, type FairyCopySetId } from "@/lib/fairyWaitingCopy";
import { unlockAudioOnGesture } from "@/lib/audioUnlock";
import { useSfx } from "@/hooks/useSfx";
import type { GameId } from "@/lib/gameSlots";

/** 랩에서 열어볼 게임 — 8엔진 전부. 슬롯 스킨은 검수 대상이 아니라 기본 아트로 연다. */
const GAMES: { id: GameId; label: string }[] = [
  { id: "sparkle", label: "반짝이 팡" },
  { id: "dodge", label: "피하기" },
  { id: "lure", label: "유인" },
  { id: "rhythm", label: "리듬" },
  { id: "echo", label: "메아리" },
  { id: "catch", label: "소풍 잡기" },
  { id: "leaf", label: "낙엽 모으기" },
  { id: "slide", label: "미끄럼길" },
];

/**
 * 실제 힌트 카드 두 장. 챗에서 오는 것과 **같은 컴포넌트·같은 그림 경로**다
 * (`public/assets/choice-cards/`). 오른쪽 카드가 게임으로 들어가는 카드라
 * `anticipateGame`이 켜져 있다 — 챗에서 게임 슬롯이 붙은 카드와 같은 상태.
 */
const CARDS: ChoiceOption[] = [
  { id: "adventure.advance.2", display: "앞으로 가볼래!", value: "앞으로 가볼래!" },
  { id: "adventure.celebrate.1", display: "여기서 놀다 갈래!", value: "여기서 놀다 갈래!" },
];

/** 주인공 스프라이트 자리 — 실제 배선에선 아이가 만든 캐릭터가 온다(GameDemo와 같은 대역). */
const LAB_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.2.webp";

const isGameId = (v: string | null): v is GameId => GAMES.some((g) => g.id === v);

const PortalLab = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "fairy" ? "fairy" : "portal";
  /** 기본값은 **제품 기본값과 같아야 한다** — 랩이 자기 기본을 따로 들면
   *  "랩에서 본 것 ≠ 아이가 볼 것"이 되어 비교의 전제가 무너진다(2026-08-04 실측으로 드러남). */
  const variant: PortalVariant = isPortalVariant(params.get("v")) ? (params.get("v") as PortalVariant) : DEFAULT_PORTAL_VARIANT;
  const game: GameId = isGameId(params.get("game")) ? (params.get("game") as GameId) : "sparkle";

  const sfx = useSfx();
  /** 게임에 들어가 있나 — null이면 카드 화면 */
  const [entered, setEntered] = useState<{ src: string; from?: { x: number; y: number; w: number; h: number } } | null>(null);
  /** 같은 시안을 반복해 보기 위한 재마운트 키 */
  const [runKey, setRunKey] = useState(0);
  const [copySet, setCopySet] = useState<FairyCopySetId>("current");
  const [fairyPhase, setFairyPhase] = useState<"foreground" | "background">("foreground");

  const set = useCallback(
    (k: string, v: string) => {
      const next = new URLSearchParams(params);
      next.set(k, v);
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const Game = useMemo(() => gameComponentFor(game), [game]);

  /** 탭한 카드의 화면 좌표 — 파문 원점을 챗과 똑같이 만들려면 이게 있어야 한다.
   *  onSelect는 좌표를 안 주므로 pointerdown 시점에 잡아 둔다(선택 애니메이션 전 좌표). */
  const tappedRectRef = useRef<DOMRect | null>(null);

  const handlePick = useCallback((option: ChoiceOption) => {
    unlockAudioOnGesture();
    // 챗과 같은 계약 — 포털 전주와 게임 BGM이 겹치지 않게 GameStage 마운트 **전에** 건다
    armGameMusicDelay(PORTAL_MS);
    const r = tappedRectRef.current;
    setEntered({
      src: option.id ? `/assets/choice-cards/${option.id}.webp` : "",
      from: r ? { x: r.left, y: r.top, w: r.width, h: r.height } : undefined,
    });
  }, []);

  if (entered) {
    return (
      <div className="fixed inset-0 overflow-hidden">
        <GameStage
          key={runKey}
          game={Game}
          /* 실제 배선에선 아이가 만든 캐릭터가 온다. 랩은 그 자리에 데모 스프라이트를 놓는다 —
             없으면 시안 ②(주인공이 먼저 들어간다)가 통째로 렌더되지 않아 비교가 안 된다. */
          characterSrc={LAB_CHARACTER_SRC}
          clearTone={GAME_CLEAR_TONE[game]}
          portalCard={entered}
          portalVariant={variant}
          /* 🔴 랩 플레이는 집계하지 않는다 — 완주율은 아이의 진짜 플레이만 담아야 한다 */
          countTelemetry={false}
          /* 진입 시연은 **일부러 안 켠다**(introGesture 기본값 null). 이 랩의 용도는 포털 시안
             비교인데, 포털 뒤에 1.8초 시연이 끼면 시안 간 체감 길이가 오염된다.
             시연 판정은 /play(GameDemo)에서 한다. 누락이 아니라 결정이다. */
          onContinue={() => {
            setEntered(null);
            setRunKey((k) => k + 1);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <header className="flex flex-col gap-1">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Little Tale · 시안 랩</p>
          <h1 className="text-2xl font-extrabold tracking-tight">실제 환경에서 비교하기</h1>
          <p className="text-sm text-muted-foreground">
            목업이 아닙니다 — 아래 카드는 챗과 같은 컴포넌트·같은 그림이고, 탭하면 진짜 포털과 진짜 게임이 열립니다.
          </p>
        </header>

        <nav className="flex gap-2">
          {[
            ["portal", "포털 시안"],
            ["fairy", "생성 대기 문구"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => set("tab", k)}
              aria-pressed={tab === k}
              className={`rounded-full border px-4 py-1.5 text-sm ${
                tab === k ? "border-primary bg-primary text-primary-foreground font-semibold" : "border-border text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "portal" ? (
          <>
            <section className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">시안</p>
              <div className="flex flex-wrap gap-2">
                {PORTAL_VARIANTS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => set("v", v)}
                    aria-pressed={variant === v}
                    className={`rounded-xl border px-3 py-1.5 text-sm ${
                      variant === v ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border text-muted-foreground"
                    }`}
                  >
                    {PORTAL_VARIANT_INFO[v].label}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-border/60 bg-card p-3.5">
                <p className="text-sm text-foreground">{PORTAL_VARIANT_INFO[variant].what}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">{PORTAL_VARIANT_INFO[variant].why}</p>
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">게임</p>
              <div className="flex flex-wrap gap-1.5">
                {GAMES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => set("game", g.id)}
                    aria-pressed={game === g.id}
                    className={`rounded-lg border px-2.5 py-1 text-xs ${
                      game === g.id ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border text-muted-foreground"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-card p-4">
              <p className="text-sm text-muted-foreground">
                카드를 탭하면 포털이 열립니다. 게임을 끝내거나 건너뛰면 여기로 돌아옵니다 — 시안을 바꿔 바로 다시 탭하세요.
              </p>
              {/* 실제 카드 컴포넌트. 탭한 카드의 좌표를 잡아 파문 원점을 챗과 동일하게 만든다 */}
              <div
                onPointerDownCapture={(e) => {
                  const el = (e.target as HTMLElement).closest("button");
                  tappedRectRef.current = el ? el.getBoundingClientRect() : null;
                }}
              >
                <ChoiceCards
                  options={CARDS}
                  theme="adventure"
                  anticipateGame
                  playSfx={sfx.play}
                  onSelect={handlePick}
                />
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">문구 세트</p>
              <div className="flex flex-wrap gap-2">
                {FAIRY_COPY_SETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCopySet(s.id)}
                    aria-pressed={copySet === s.id}
                    className={`rounded-xl border px-3 py-1.5 text-sm ${
                      copySet === s.id ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border text-muted-foreground"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {FAIRY_COPY_SETS.find((s) => s.id === copySet)?.note}
              </p>
            </section>

            <section className="flex gap-2">
              {(["foreground", "background"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFairyPhase(p)}
                  aria-pressed={fairyPhase === p}
                  className={`rounded-lg border px-3 py-1 text-xs ${
                    fairyPhase === p ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border text-muted-foreground"
                  }`}
                >
                  {p === "foreground" ? "첫 장면 생성 중" : "나머지 생성 중"}
                </button>
              ))}
            </section>

            {/* 진짜 컴포넌트. 아이 이름은 실제 흐름과 같은 자리에 들어간다 */}
            <section className="rounded-2xl border border-border/60 bg-card">
              <FairyWaiting childName="서연" phase={fairyPhase} copySet={copySet} />
            </section>
            <p className="text-xs text-muted-foreground">
              줄은 2.8초마다 바뀝니다. 실제 대기는 수십 초라 이 순환을 서너 바퀴 보게 됩니다 — 그 길이로 판단해 주세요.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default PortalLab;
