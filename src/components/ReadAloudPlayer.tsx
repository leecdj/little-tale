import { forwardRef, useImperativeHandle, useRef, useState, useCallback, useEffect } from "react";
import { bookShellCopy } from "@/lib/bookShellCopy";
import { toChildSafeMessage } from "@/lib/errorInWorld";
import { Play, Pause } from "lucide-react";
import type { Persona } from "@/lib/voicePersonas";
import { useToast } from "@/hooks/use-toast";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";

type Pg = { number: number; content: string };

/**
 * generate-tts 호출 → 페이지 오디오 URL. 501(미구성)이면 안내 메시지.
 *
 * [소유권 선행배선] `Authorization`에 **세션 access_token**을 싣는다(`buildEdgeHeaders`).
 * 이전에는 publishable(anon) 키를 넣었는데 그 키는 모든 방문자가 공유하므로 서버가
 * **호출자를 식별할 수 없다** — 유료 낭독에 결제·소유권 게이트를 붙이려 해도 물어볼 대상이 없다
 * (`generate-images`가 같은 이유로 이미 전환됐다).
 *
 * ⚠️ 이 변경만으로는 아무것도 막지 않는다. 서버는 아직 이 토큰을 **무시**한다 —
 * 그래서 서버 변경과 결합이 없고 단독 배포가 안전하다. 게이트는 이 배포가 충분히 퍼진 뒤에
 * 켠다(반대 순서면 열린 탭·캐시된 번들의 결제 고객 낭독이 402로 죽는다).
 * 세션이 없으면 `Authorization`을 생략하므로 무료 구간은 그대로 동작한다(절대룰 #6).
 */
async function fetchPageAudio(storyId: string, page: Pg, persona: Persona): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
    method: "POST",
    headers: await buildEdgeHeaders(),
    body: JSON.stringify({ storyId, pageNumber: page.number, persona, text: page.content }),
  });
  if (!res.ok) {
    throw new Error(res.status === 501 ? "음성이 곧 추가돼요" : `오디오 생성 실패 (${res.status})`);
  }
  const data = await res.json();
  if (typeof data?.audioUrl !== "string") throw new Error("오디오 URL 오류");
  return data.audioUrl;
}

/**
 * 부모가 이 플레이어를 **원격으로 누를 수 있는** 손잡이.
 *
 * 🔴 왜 필요한가(2026-09-03 reviewer [심각]) — 「크게 보기」의 떠 있는 알약에도 낭독 버튼이
 *    필요한데(그 알약이 폰의 기본 상태가 됐다), 거기에 이 컴포넌트를 **하나 더** 마운트하면
 *    `<audio>`와 `playing` state가 인스턴스마다 따로라 **두 목소리가 겹칠 수 있다.**
 *    실제 경로: 하단 바에서 재생 시작 → 크게 보기 전환(하단 바는 CSS `hidden`일 뿐 계속 재생)
 *    → 알약 인스턴스는 자기 state 기준으로 «▶»를 보여줌 → 누르면 두 번째 오디오가 시작된다.
 *    ⇒ 인스턴스는 **언제나 하나**(하단 바)이고, 알약은 이 손잡이를 잡아 그 하나를 누른다.
 */
export type ReadAloudHandle = {
  /** 재생/일시정지 토글. 준비 중(loading)이거나 비활성이면 무시한다. */
  toggle: () => void;
};

/**
 * 읽어주기 플레이어 — 연속재생(페이지 끝나면 자동 다음) + 페르소나 전환 시 현재 페이지 새 목소리로 다시 읽기.
 * onPageChange로 부모(책장)를 해당 페이지로 넘김. 모바일 자동재생: 첫 play는 사용자 탭(toggle).
 *
 * ⚠️ **한 화면에 두 개를 마운트하지 말 것** — 위 `ReadAloudHandle` 주석의 사유. 버튼이 두 곳에
 *    필요하면 인스턴스를 하나 두고 나머지는 ref로 원격 조작한다.
 */
type ReadAloudProps = {
  storyId: string;
  pages: Pg[];
  persona: Persona;
  onPageChange?: (pageNumber: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  fullWidth?: boolean;
  /** [2026-10-09] 글자 없이 ▶ 아이콘만(폰 샘플북 — 「속마음 질문」 버튼에 줄 자리를 내준다). 이름은 aria-label이 진다. */
  iconOnly?: boolean;
  playLabel?: string;
  pauseLabel?: string;
  loadingLabel?: string;
  /** 그 책의 언어 — 위 라벨을 안 넘겼을 때의 기본값이 이걸 따른다. */
  language?: string;
  /**
   * **지금 이 화면에서는 낭독이 할 일이 없다** — 눌리지 않게 한다(부록 리프 · 감사 2026-08-14).
   *
   * 숨기지 않고 **비활성**인 이유: 이 버튼은 하단 고정 툴바의 hero라 자리가 사라지면
   * 여섯 칸 배치가 통째로 흔들린다(`PreviewStory` 하단 바 주석 — 390px에서 이미 꽉 찼다).
   * ⚠️ 재생 **중**에 켜지는 경우를 위해 아래 effect가 진행 중인 낭독도 멈춘다 —
   *    비활성만 걸면 이미 흐르던 낭독이 계속 쪽을 끌고 간다(실측으로 확인한 경로).
   */
  disabled?: boolean;
};

export const ReadAloudPlayer = forwardRef<ReadAloudHandle, ReadAloudProps>(function ReadAloudPlayer({
  storyId,
  pages,
  persona,
  onPageChange,
  onPlayingChange,
  variant = "outline",
  size = "lg",
  className,
  fullWidth = true,
  iconOnly = false,
  /* 기본 라벨은 **언어에서 받는다** — 호출부(미리보기)가 대개 명시적으로 넘기지만,
     안 넘긴 자리가 한국어로 굳으면 영어 책에서 그 버튼만 한글이 된다. */
  playLabel,
  pauseLabel,
  loadingLabel,
  language,
  disabled = false,
}, ref) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const idxRef = useRef(0);
  const playingRef = useRef(false);
  const personaRef = useRef(persona);
  const seqRef = useRef(0);
  useEffect(() => { idxRef.current = idx; }, [idx]);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { personaRef.current = persona; }, [persona]);
  useEffect(() => { onPlayingChange?.(playing); }, [playing, onPlayingChange]);

  /**
   * 🔴 **첫 쪽만 미리 굽는다** — 「읽어줘」를 누르는 그 순간의 침묵을 없앤다 (편집장 ⑥, 2026-10-07).
   *
   * 편집장: 「동화책 읽어주기도 느린 거 같다.」 실측(2026-10-07 라이브):
   *
   *     1쪽 처음   **3,640ms**  cached=false   ← 누르고 3.6초 기다린다
   *     1쪽 두 번째   583ms     cached=true
   *
   * 책은 챗과 달리 **쪽마다 콜드**다 — 10-05 결정(ADR-0062)으로 아이 이름이 본문에 서면서
   * 문장이 책마다 달라졌고, 그래서 전역 캐시를 못 쓴다. 느릴 수밖에 없는 구조다.
   *
   * ## 왜 **첫 쪽만** 인가 (비용)
   *
   * 연속재생 중에는 **이미 다음 쪽을 미리 굽는다**(`playAt` 끝). 그래서 비어 있던 자리는
   * 「누르기 전」 하나뿐이다. 전 쪽을 미리 구우면 **낭독을 안 쓰는 집에서도** 책 한 권치
   * 합성비가 나간다 — 첫 쪽만 데우면 그 위험이 1/10 이고, 눌렀을 때의 체감은 **0초**가 된다.
   *
   * ⚠️ **한 번만** 한다(`warmedRef`). 페르소나를 바꾸면 목소리가 달라 캐시도 달라지지만,
   *    그때는 아이가 이미 듣고 있는 중이라 연속재생의 선굽기가 받는다 — 여기서 또 굽지 않는다.
   * ⚠️ 실패는 **조용히** 무시한다. 미리 굽기는 보너스고, 실패해도 누르면 종전대로 동작한다.
   */
  const warmedRef = useRef(false);
  useEffect(() => {
    if (warmedRef.current) return;
    const first = pages[0];
    if (!storyId || !first?.content?.trim()) return;
    warmedRef.current = true;
    void fetchPageAudio(storyId, first, personaRef.current).catch(() => { /* 보너스다 */ });
  }, [storyId, pages]);

  const playAt = useCallback(async (i: number) => {
    const page = pages[i];
    if (!page) { setPlaying(false); return; }
    const seq = ++seqRef.current;
    setIdx(i);
    onPageChange?.(page.number);
    try {
      setLoading(true);
      const url = await fetchPageAudio(storyId, page, personaRef.current);
      if (seq !== seqRef.current) return;
      const el = audioRef.current;
      setLoading(false);
      if (!el) return;
      el.src = url;
      el.onended = () => {
        if (seq !== seqRef.current) return;
        const next = idxRef.current + 1;
        if (next < pages.length) void playAt(next);
        else setPlaying(false);
      };
      await el.play();
      setPlaying(true);
      const nextI = i + 1;
      if (nextI < pages.length) {
        void fetchPageAudio(storyId, pages[nextI], personaRef.current).catch(() => {});
      }
    } catch (e) {
      if (seq !== seqRef.current) return;
      setLoading(false);
      setPlaying(false);
      // [W2-5] 원문 노출 금지 — iOS는 재생 거부 시 NotAllowedError를 던지는데
      //   그 영문이 그대로 아이 화면에 떴다. 매퍼가 폴백으로 흡수한다.
      toast({ variant: "warning", title: "잠깐만요", description: toChildSafeMessage(e, "다시 시도해 주세요") });
    }
  }, [storyId, pages, onPageChange, toast]);

  useEffect(() => {
    personaRef.current = persona;
    if (playingRef.current) {
      const el = audioRef.current;
      if (el) el.pause();
      void playAt(idxRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona]);

  /**
   * [S20 · 감사 P2 "오디오 누수"] 언마운트 정리 — 없으면 페이지를 떠난 뒤에도 낭독이
   * 계속되는 **유령 낭독**이 가능하다(react가 <audio>를 DOM에서 떼도 재생 중 요소는
   * 살아 있고, 진행 중 fetch의 늦은 play()도 막을 게 없었다).
   * seq 증가 = 진행 중인 비동기 연속(playAt의 fetch→play)을 stale로 만드는 기존 장치의 재사용.
   */
  useEffect(() => {
    return () => {
      seqRef.current++;
      const el = audioRef.current;
      if (el) {
        try { el.pause(); } catch { /* 이미 정리됨 */ }
        el.src = "";
      }
    };
  }, []);

  /**
   * 비활성이 켜지는 순간 **진행 중인 낭독도 멈춘다.**
   *
   * 비활성만 걸면 부록에 들어오기 전에 눌러 둔 낭독이 그대로 흐르면서 `onPageChange`로
   * 쪽을 계속 끌고 간다 — 실측(2026-08-14): 재생 중에 레일의 「낱말놀이 4번째」를 눌렀더니
   * 그 이동이 다음 쪽으로 덮어써졌다. 정지는 `toggle`의 멈춤 경로와 같은 문법을 쓴다
   * (seq 증가 = 진행 중 비동기 연속을 stale로 만든다).
   */
  useEffect(() => {
    if (!disabled || !playingRef.current) return;
    const el = audioRef.current;
    if (el) { try { el.pause(); } catch { /* 이미 정리됨 */ } }
    seqRef.current++;
    setPlaying(false);
  }, [disabled]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (playingRef.current && el) {
      el.pause();
      seqRef.current++;
      setPlaying(false);
      return;
    }
    void playAt(idxRef.current);
  }, [playAt]);

  /** 알약이 이 하나를 원격으로 누른다 — 인스턴스를 늘리지 않기 위한 유일한 경로(`ReadAloudHandle` 주석). */
  useImperativeHandle(ref, () => ({
    toggle: () => {
      // 준비 중·비활성이면 내부 버튼과 **같은 규칙**으로 무시한다(원격 경로가 게이트를 우회하면 안 된다)
      if (loading || disabled) return;
      toggle();
    },
  }), [loading, disabled, toggle]);

  const shell = bookShellCopy(language);
  const label = loading
    ? (loadingLabel ?? shell.gettingReady)
    : playing
      ? (pauseLabel ?? shell.pausePlayer)
      : (playLabel ?? shell.listen);

  return (
    <>
      <audio ref={audioRef} preload="none" />
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={toggle}
        disabled={loading || disabled}
        aria-label={iconOnly ? label : undefined}
        className={cn(
          iconOnly ? "w-[52px] shrink-0 px-0" : fullWidth ? "w-full" : "flex-1 min-w-0",
          "font-sans font-extrabold touch-target-lg",
          className,
        )}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {!iconOnly && label}
      </Button>
    </>
  );
});
