import { useCallback, useEffect, useRef, useState } from "react";
import { claimBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";
import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";
import { isChatTurnTtsEnabled } from "@/lib/chatTurnFlag";
import { requestTurnAudio } from "@/lib/turnAudioCache";

/** 현재 질문 텍스트를 generate-tts(kind:question, child) 로 재생. seq 토큰으로 stale 취소.
 * 문맥(prevText/nextText) 미전달 — 이 훅은 버블 시퀀서가 없는 폴백/단건 경로라 턴 문맥이 없고,
 * 서버는 문맥 없으면 preset으로 합성한다(의도된 폴백. smart 캐시와 해시가 달라 별도 항목). */
export function useQuestionAudio(
  // [보안 8단계 P0-4] childName은 서버가 **캐시 네임스페이스를 고르는 데만** 쓴다 —
  // 이름이 든 문장은 전역 q9/(공개·계산가능·삭제불가)에 넣지 않는다.
  { storyId, enabled, childName }: { storyId: string; enabled: boolean; childName?: string },
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  /**
   * [2026-08-07 오퍼 낭독 동기화] "낭독 수명이 살아 있는가" — **합성 대기까지 포함**하므로
   * isPlaying(재생 시작 후에만 true)보다 넓다. 티저 오퍼가 그림 공개를 낭독 끝에 맞출 때
   * `waitForIdle`로 이 신호를 기다린다. state가 아니라 ref인 이유: 몇 초 전 렌더의 클로저
   * (async 핸들러)에서 읽어도 현재 값이어야 한다.
   */
  const busyRef = useRef(false);
  const idleWaitersRef = useRef<Array<() => void>>([]);
  const setBusy = useCallback((b: boolean) => {
    busyRef.current = b;
    if (!b) idleWaitersRef.current.splice(0).forEach((fn) => fn());
  }, []);
  /**
   * 문장 → 합성된 mp3 URL. 이 캐시가 지연 해소의 본체다.
   *
   * 탭 경로는 원래 매번 `generate-tts` 왕복(+캐시 미스면 실합성 수 초)을 탔다. 힌트 카드
   * 라벨은 씨딩 대상도 아니었으므로(scripts/seed_tts_corpus.ts는 버블·질문만 열거) 첫 탭은
   * 사실상 항상 미스였다 — "눌렀는데 한참 뒤에 소리가 난다"의 원인.
   * 카드가 뜰 때 prefetch가 여기를 채워두면 탭은 네트워크를 0회 탄다.
   */
  const urlCacheRef = useRef(new Map<string, string>());
  /** 같은 문장의 중복 합성 방지 — 프리페치가 끝나기 전에 아이가 눌러도 요청은 하나. */
  const inFlightRef = useRef(new Map<string, Promise<string | null>>());

  const stop = useCallback(() => {
    seqRef.current++;
    audioRef.current?.pause();
    setIsPlaying(false);
    setBusy(false); // stop은 모든 수명을 끝낸다 — 대기자도 이 시점에 풀린다
  }, [setBusy]);

  /**
   * [S20 · 감사 P2 "오디오 누수"] 언마운트 정리 — 이 훅은 <audio>를 DOM이 아니라
   * `new Audio()`로 만들어 ref에 들고 있어, 컴포넌트가 사라져도 **재생이 계속된다**
   * (챗을 떠난 뒤 질문 음성이 따라오는 유령 낭독). seq 증가로 진행 중 fetch의 늦은
   * play()도 함께 무효화한다 — stop()과 같은 장치를 언마운트에 건다.
   */
  useEffect(() => {
    return () => {
      seqRef.current++;
      const el = audioRef.current;
      if (el) {
        try { el.pause(); } catch { /* 이미 정리됨 */ }
        el.src = "";
      }
      // 수명 종료 + 대기자 해방 — 안 풀면 waitForIdle이 상한까지 유령 대기한다
      busyRef.current = false;
      idleWaitersRef.current.splice(0).forEach((fn) => fn());
    };
  }, []);

  /** 문장 → mp3 URL. 캐시/진행중 요청이 있으면 재사용하고, 없을 때만 합성을 요청한다. */
  const resolveAudioUrl = useCallback((text: string): Promise<string | null> => {
    const cached = urlCacheRef.current.get(text);
    if (cached) return Promise.resolve(cached);
    const inFlight = inFlightRef.current.get(text);
    if (inFlight) return inFlight;

    /**
     * [ADR-0041] 한 줄 낭독도 **턴 경로**로 보낸다 — 버블 하나짜리 턴이 곧 한 줄이다.
     *
     * 🔴 왜: 이 훅이 읽는 것은 힌트 카드 라벨과 오퍼·피날레 폴백이다. 버블 낭독만 Leda로
     *    옮겼더니 **같은 화면에서 아이 목소리가 둘**이 됐다(버블=Leda, 카드 라벨=Typecast child).
     *    아이가 "누가 말하는 거지?"가 되는 건 이번 작업이 없애려던 바로 그 문제다.
     *
     * 새 서버 분기를 만들지 않는다 — `kind:"turn"`이 버블 1개를 이미 받는다. 캐시(t{n}/)·
     * 서킷브레이커·이중합성 방지를 전부 그대로 물려받고, 씨딩도 같은 네임스페이스에 쌓인다.
     * 플래그가 꺼져 있으면 아래 Typecast 경로가 그대로 돈다(되돌리기는 플래그 한 칸).
     */
    if (isChatTurnTtsEnabled()) {
      const turnP = requestTurnAudio(storyId, [text], { childName }).then((a) => {
        if (a?.audioUrl) urlCacheRef.current.set(text, a.audioUrl);
        return a?.audioUrl ?? null;
      });
      inFlightRef.current.set(text, turnP);
      void turnP.finally(() => { inFlightRef.current.delete(text); });
      return turnP;
    }

    // 연속 실패/429 세션 — 차단된 계정을 더 두드리지 않음. 허가 시 즉시 fetch(프로브 슬롯 점유).
    const attempt = acquireTtsAttempt();
    if (!attempt.allowed) return Promise.resolve(null);
    // fetch 예외는 회로에 기록한다(프로브면 결과 유실 방지 — 예전엔 catch가 삼켜 30s 만료에만 의존했다).
    const p = (async (): Promise<string | null> => {
      let res: Response;
      try {
        res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ storyId, kind: "question", persona: "child", text, childName }),
        });
      } catch {
        recordTtsFailure(0, Date.now(), attempt.token); // 네트워크 예외 — 텍스트가 본질이라 조용히
        return null;
      }
      if (!res.ok) { recordTtsFailure(res.status, Date.now(), attempt.token); return null; } // 조용히 무시(텍스트가 본질)
      recordTtsSuccess(attempt.token);
      const data = await res.json().catch(() => null);
      const url = typeof (data as { audioUrl?: unknown } | null)?.audioUrl === "string"
        ? (data as { audioUrl: string }).audioUrl
        : null;
      if (url) urlCacheRef.current.set(text, url);
      return url;
    })();
    inFlightRef.current.set(text, p);
    void p.finally(() => { inFlightRef.current.delete(text); });
    return p;
  }, [storyId, childName]);

  /** URL 재생 — 축복 엘리먼트 1개를 재사용하므로 src 교체가 곧 이전 낭독 중단이다. */
  const playUrl = useCallback((url: string, seq: number) => {
    if (seq !== seqRef.current) return; // stale
    let el = audioRef.current;
    if (!el) { el = claimBlessedAudio(); audioRef.current = el; } // 축복 전용 대여(캐시 소비처) — iOS 재생 거부 방지(T2)
    el.src = url;
    // 엘리먼트가 하나뿐이라 src를 갈면 이전 재생은 onended 없이 사라진다 → seq 비교 없이 내려도
    // 늦은 false가 새 재생을 덮을 수 없다. 반대로 seq로 막으면 **덕킹이 풀리지 않는다**(음악이 계속 작음).
    // busy만은 seq를 본다 — 더 새 낭독이 이미 수명을 소유했으면 지나간 종료가 그걸 끄면 안 된다.
    el.onended = () => {
      setIsPlaying(false);
      if (seq === seqRef.current) setBusy(false);
    };
    el.play().then(() => {
      if (seq === seqRef.current) { setIsPlaying(true); return; }
      try { el.pause(); } catch { /* 이미 정리됨 */ } // 그 사이 stop()/언마운트 — 늦은 재생을 되돌린다
      setIsPlaying(false);
    }).catch(() => {
      if (seq === seqRef.current) setBusy(false); // 재생 거부 = 이 수명은 끝 (텍스트는 화면에 있음)
    });
  }, [setBusy]);

  const playQuestion = useCallback(async (text: string, auto: boolean) => {
    if (!enabled || !text.trim()) return;
    if (auto && !isAudioUnlocked()) return; // 모바일 자동재생 불가 → 탭 fallback
    const seq = ++seqRef.current;
    setBusy(true); // 낭독 수명 시작(합성 포함) — 종료·실패 지점마다 해제된다
    // 프리페치가 이미 받아둔 문장이면 여기서 끝 — await 0회, 네트워크 0회.
    const cached = urlCacheRef.current.get(text);
    if (cached) { playUrl(cached, seq); return; }
    const url = await resolveAudioUrl(text);
    if (!url) {
      if (seq === seqRef.current) setBusy(false); // 합성 실패/회로 차단 = 이 수명은 끝
      return;
    }
    playUrl(url, seq);
  }, [enabled, playUrl, resolveAudioUrl, setBusy]);

  /**
   * 재생 없이 URL(+mp3 바이트)만 미리 확보 — 아이가 누르기 **전에** 지연을 다 써버린다.
   *
   * ⚠️ 순차 실행이다. 동시 다발 합성은 Typecast 이상행동 감지를 부른다(2026-07-11 403 인시던트,
   * useBubbleSequencer가 같은 이유로 "한 번에 1건" 정책을 쓴다). 호출 시점도 같은 이유로
   * **버블 낭독이 끝난 뒤**(카드 등장)여야 한다 — 버블 합성과 겹치면 그 버스트가 된다.
   */
  const prefetch = useCallback(async (texts: string[]) => {
    if (!enabled) return;
    for (const text of texts) {
      if (!text.trim() || urlCacheRef.current.has(text)) continue;
      const url = await resolveAudioUrl(text);
      if (!url) return; // 회로 차단·실패 — 남은 문장을 더 두드리지 않는다
      // URL만으로는 탭 시점에 mp3 다운로드(수백 ms)가 남는다. 바이트까지 브라우저 캐시에 올린다.
      // (실패는 무해 — URL 캐시만으로도 왕복 1회가 사라진다.)
      try { await fetch(url); } catch { /* 보너스 단계 */ }
    }
  }, [enabled, resolveAudioUrl]);

  /**
   * 진행 중 낭독(합성 대기 포함)이 끝날 때까지 대기 — 없으면 즉시 통과. `capMs`는 ended
   * 유실·합성 stall의 안전망이고 정상 경로에서는 도달하지 않는다. 티저 오퍼가 그림 공개를
   * 낭독 끝에 맞추는 자리에서 쓴다(상한 = revealLetterTiming의 단일 소스).
   */
  const waitForIdle = useCallback((capMs: number): Promise<void> => {
    if (!busyRef.current) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let timer = 0;
      const done = () => { window.clearTimeout(timer); resolve(); };
      timer = window.setTimeout(done, capMs);
      idleWaitersRef.current.push(done);
    });
  }, []);

  return { playQuestion, prefetch, stop, isPlaying, waitForIdle };
}
