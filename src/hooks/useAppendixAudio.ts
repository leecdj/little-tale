import { useCallback, useEffect, useRef } from "react";
import { appendixStoryTtsBody, appendixTtsBody } from "@/lib/appendix/appendixAudio";
import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";
import { claimBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";
import { setAppendixVoicePlaying } from "@/lib/appendix/appendixBus";

/**
 * 부록 낱말·뜻풀이 재생.
 *
 * 기존 `useQuestionAudio`와 같은 규율을 따른다 — 회로차단기(연속 실패·429 계정을 더 두드리지
 * 않는다) · 축복 오디오 대여(iOS 재생 거부 방지) · **실패는 조용히**(글자가 화면에 이미 있다).
 *
 * 낱말·뜻풀이는 씨딩돼 있어 `q9/{hash}.mp3` 전역 캐시에서 즉시 온다(유저당 0원).
 * 씨딩 안 된 텍스트가 와도 그때 합성되므로 **기능이 죽지는 않는다**(첫 1회 지연뿐).
 */
/** 책 문장 재생에 필요한 스토리 스코프 — 없으면 `scoped` 재생 요청이 조용히 무시된다. */
export interface AppendixTtsScope {
  storyId?: string | null;
  childName?: string | null;
}

export function useAppendixAudio(enabled = true, scope?: AppendixTtsScope) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  /** 이 인스턴스가 지금 BGM 더킹 몫을 쥐고 있는가 — 중복 증가·누락 감소를 막는다. */
  const heldRef = useRef(false);

  const releaseVoice = useCallback(() => {
    if (!heldRef.current) return;
    heldRef.current = false;
    setAppendixVoicePlaying(false);
  }, []);

  // 언마운트(페이지 이탈·회전 remount)에도 반드시 내려놓는다.
  useEffect(() => releaseVoice, [releaseVoice]);

  const play = useCallback(
    /**
     * `warmOnly` = **서버 캐시만 데우고 재생하지 않는다**(미리 굽기 — 아래 `prewarm`).
     * 같은 함수를 타야 바디(전역/스코프)가 갈라지지 않는다 — 데운 자리와 조회하는 자리가
     * 어긋나면 미리 굽기가 통째로 헛일이 된다(챗이 2026-07-11에 겪은 사고).
     */
    async (text: string, opts: { auto?: boolean; scoped?: boolean; warmOnly?: boolean } = {}) => {
      if (!enabled || !text.trim()) return;
      // 자동재생은 오디오 잠금이 풀린 뒤에만 — 모바일은 사용자 제스처가 있어야 소리가 난다.
      if (opts.auto && !opts.warmOnly && !isAudioUnlocked()) return;
      /*
       * ⚠️ 스코프 재생(책 문장)은 storyId 없이는 **아예 하지 않는다** — 전역 바디로 물러서면
       *    이름 문장이 q9/ 전역 캐시에 앉는다(P0-4). 호출부(ListenAndFind)는 이 경우 문장
       *    단서 자체를 포기하고 낱말로 물러서므로, 여기 도달하는 일 자체가 방어선 둘째 줄이다.
       */
      if (opts.scoped && !scope?.storyId) return;
      const attempt = acquireTtsAttempt();
      if (!attempt.allowed) return;
      /**
       * 🔴 **미리 굽기는 세대를 올리지 않는다** (검수 적발 2026-10-07).
       *
       * 올리면 **아이가 방금 누른 진짜 재생이 조용히 버려진다**: 탭이 seq=N 을 쥐고 응답을
       * 기다리는 사이, 미리 굽기 루프의 다음 항목이 N+1 로 올려 버리면 탭의 응답이 도착했을 때
       * `seq !== seqRef.current` 로 걸려 **소리가 안 난다.** 고치려던 증상(「안 눌린 줄 알고
       * 또 누른다」)을 **더 나쁜 형태**(아예 안 남)로 되살리는 자리였다.
       *
       * 미리 굽기는 「지금 재생분인가」와 무관하다 — 서버 캐시만 데우고 끝난다.
       */
      const seq = opts.warmOnly ? seqRef.current : ++seqRef.current;

      let res: Response;
      try {
        res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          // 낱말·뜻풀이 = 전역 캐시 바디(childName 금지 — appendixAudio.ts 주석).
          // 책 문장(scoped) = 스토리 스코프 바디(childName 필수 — 같은 파일 주석).
          body: JSON.stringify(
            opts.scoped && scope?.storyId
              ? appendixStoryTtsBody(text, scope.storyId, scope.childName)
              : appendixTtsBody(text),
          ),
        });
      } catch {
        recordTtsFailure(0, Date.now(), attempt.token);
        return;
      }

      try {
        if (!res.ok) {
          recordTtsFailure(res.status, Date.now(), attempt.token);
          return;
        }
        recordTtsSuccess(attempt.token);
        const data = await res.json();
        // 늦게 도착한 응답은 버린다 — 아이가 이미 다음 카드를 눌렀을 수 있다.
        if (typeof data?.audioUrl !== "string") return;
        /* 🔴 미리 굽기는 **여기서 끝난다** — 서버 캐시가 데워진 것이 목적이고, 소리는 안 낸다.
           (seq 비교보다 **앞**이다: 미리 굽기는 「지금 재생분인가」와 무관하다.) */
        if (opts.warmOnly) return;
        // 늦게 도착한 응답은 버린다 — 아이가 이미 다음 카드를 눌렀을 수 있다.
        if (seq !== seqRef.current) return;
        let el = audioRef.current;
        if (!el) {
          el = claimBlessedAudio();
          audioRef.current = el;
        }
        /*
          ⚠️ 종료 핸들러는 **자기 재생분(seq)일 때만** 몫을 내린다.
             `el.src = …`는 미디어 로드 알고리즘을 돌려 이전 재생의 `pause`를 **비동기로**
             fire한다. 그 늦은 이벤트가 방금 시작한 재생의 몫을 내리면 BGM이 말하는 도중에
             올라온다 — 더킹을 안 하느니만 못한 상태다.
        */
        const releaseIfCurrent = () => { if (seq === seqRef.current) releaseVoice(); };
        // 이 인스턴스가 이미 말하고 있었다면 그 몫을 먼저 내린다 — 안 그러면 카운터가 샌다.
        releaseVoice();
        el.src = data.audioUrl;
        setAppendixVoicePlaying(true);
        heldRef.current = true;
        // 끝·중단·오류 어느 쪽으로 나가도 반드시 내려온다(BGM이 영영 눌려 있으면 그게 더 큰 결함).
        el.onended = releaseIfCurrent;
        el.onpause = releaseIfCurrent;
        el.onerror = releaseIfCurrent;
        await el.play();
      } catch {
        /* graceful: 낱말은 화면에 글자로 있다 */
        releaseVoice();
      }
    },
    // ⚠️ deps는 **값**으로 — scope 객체는 호출부가 렌더마다 새로 만들 수 있다(ListenAndFind의
    //    `questions` deps 사고와 같은 종류). 값이 같으면 play도 같아야 자동재생 effect가 안 돈다.
    [enabled, releaseVoice, scope?.storyId, scope?.childName],
  );

  /**
   * 🔴 **미리 굽기** — 아이가 누르기 **전에** 서버 캐시를 데운다 (편집장 ⑤, 2026-10-07).
   *
   * 편집장: 「부록 2장 버튼 클릭하면 너무 오래 걸린다, **여러 번 눌려야 된다** … 단어·쪽수
   * 읽기도 반응이 너무 느리다.」 원인은 지연이 아니라 **구조**였다 —
   *
   *     챗   : `prewarmTurnAudio` 로 다음 턴을 미리 굽는다  → 탭하면 즉시 울린다
   *     부록 : 미리 굽는 코드가 **0곳**. 탭해야 서버를 다녀온다 → 탭하고 1~4초 침묵
   *
   * 침묵이 길면 아이는 **안 눌린 줄 알고 또 누른다.** 그게 「여러 번 눌려야 된다」의 정체다.
   *
   * ## 설계
   *
   * - **같은 코드를 탄다** — `play` 에 `warmOnly` 를 넘긴다. 두 벌로 베끼면 바디(전역/스코프)가
   *   갈라져 **데운 자리와 조회하는 자리가 어긋난다**(챗이 2026-07-11에 겪은 그 사고).
   * - **순차**로 부른다 — 동시 다발 합성은 제공사 이상행동 감지를 부르고(2026-07-11 403),
   *   지갑도 이미지와 공유다. 한 장에 데울 것은 실측상 4~6건뿐이라 순차로 충분하다.
   * - **회로차단기를 그대로 지킨다** — 막힌 세션에서 미리 굽기가 더 두드리면 차단만 깊어진다.
   * - 실패는 **조용히** 무시한다. 미리 굽기는 보너스고, 실패해도 탭하면 종전대로 동작한다.
   *
   * ⚠️ **이미 데운 것은 다시 안 굽는다**(`warmedRef`) — 한 장을 오가면 같은 낱말을 반복해서
   *    요청하게 되고, 그건 디스크 IO 를 공짜로 태운다(2026-10-07 IO 예산 경고의 교훈).
   */
  const warmedRef = useRef(new Set<string>());
  const prewarm = useCallback(
    async (texts: readonly (string | null | undefined)[], opts: { scoped?: boolean } = {}) => {
      if (!enabled) return;
      for (const raw of texts) {
        const text = (raw ?? "").trim();
        if (!text) continue;
        const key = `${opts.scoped ? "s" : "g"}:${text}`;
        if (warmedRef.current.has(key)) continue;
        warmedRef.current.add(key);
        await play(text, { ...opts, warmOnly: true });
      }
    },
    [enabled, play],
  );

  return { play, prewarm };
}
