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
    async (text: string, opts: { auto?: boolean; scoped?: boolean } = {}) => {
      if (!enabled || !text.trim()) return;
      // 자동재생은 오디오 잠금이 풀린 뒤에만 — 모바일은 사용자 제스처가 있어야 소리가 난다.
      if (opts.auto && !isAudioUnlocked()) return;
      /*
       * ⚠️ 스코프 재생(책 문장)은 storyId 없이는 **아예 하지 않는다** — 전역 바디로 물러서면
       *    이름 문장이 q9/ 전역 캐시에 앉는다(P0-4). 호출부(ListenAndFind)는 이 경우 문장
       *    단서 자체를 포기하고 낱말로 물러서므로, 여기 도달하는 일 자체가 방어선 둘째 줄이다.
       */
      if (opts.scoped && !scope?.storyId) return;
      const attempt = acquireTtsAttempt();
      if (!attempt.allowed) return;
      const seq = ++seqRef.current;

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
        if (seq !== seqRef.current || typeof data?.audioUrl !== "string") return;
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

  return { play };
}
