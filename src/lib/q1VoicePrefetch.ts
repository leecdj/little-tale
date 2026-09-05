import type { Character } from "@/lib/bookTypes";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";
import { isChatTurnTtsEnabled } from "@/lib/chatTurnFlag";
import { requestTurnAudio } from "@/lib/turnAudioCache";
import { ensureTtsSessionId as ensureNs } from "@/lib/ttsSessionId";

/**
 * q1VoicePrefetch — "이야기 시작" 클릭 순간 Q1 턴의 버블 오디오를 미리 데운다.
 *
 * 원리: Sprout companion 턴은 결정론(LLM 0콜)이라 (테마, 시드, 레벨, 이름)이 정해지면
 * Q1 텍스트가 확정된다. 여기서 미리 story-questions → generate-tts를 돌려두면
 * StoryStudio가 뜰 때쯤 글로벌 캐시(questionCacheKey 버전 경로)가 데워져 첫 버블이 즉시 재생된다.
 *
 * ⚠️ 결정성 계약: 이 요청의 payload는 StoryStudio generateFirstQuestion의 Q1 요청과 반드시
 * 같아야 한다 — 한 글자만 갈려도 해시가 어긋나 워밍이 통째로 무효가 된다 (2026-07-11 리뷰 지적).
 * (인사에 `{이름}`이 있던 시절엔 childName이 그 축이었다. ADR-0048로 토큰이 0개가 됐지만,
 *  테마·시드·언어는 여전히 텍스트를 가른다 — 계약 자체는 그대로다.)
 *
 * 안전성: 이것은 "재생 예약"이 아니라 "캐시 데우기" — 실제 재생은 항상 화면에
 * 도착한 버블 텍스트의 해시로 조회하므로, 테마를 바꿔 다시 시작해도 잘못된
 * 오디오가 나올 수 없다 (먼저 데운 것은 그 테마를 고를 다음 유저의 캐시 자산).
 * 실패는 전부 조용히 무시 — 프리페치는 보너스, 본 흐름은 스스로 합성한다.
 */
/** 프리페치와 StoryStudio가 **같은 TTS 캐시 네임스페이스**를 쓰도록 넘기는 세션 키. */
// 네임스페이스 규칙은 `ttsSessionId.ts` 한 곳이다 — 순서 의존을 없앤 이유는 그 파일 주석 참조.
export { TTS_SESSION_ID_KEY, ensureTtsSessionId } from "@/lib/ttsSessionId";

/**
 * [감사 PRD-P0-001] 진행 중 배치가 있으면 새 배치를 시작하지 않는다.
 *
 * 왜 필수인가: 이 함수는 매 호출마다 새 bucketId를 만들어 `sessionStorage`를 **덮어쓴다**(:아래).
 * 4~8세는 반응이 없으면 시작 버튼을 연타하므로, 가드가 없으면 3탭 = story-questions 3콜 +
 * TTS 3배치가 되고 **마지막 bucketId만 살아남아 앞선 배치의 음성 파일이 전부 고아가 된다** —
 * 이 파일 주석이 "회수 불가능한 고아 오디오"라고 이름 붙여 막아둔 바로 그 사고다.
 * (실측 2026-08-01: 3연타 → `story-questions` 3건 동시 발사)
 *
 * 모듈 변수인 이유: 프리페치는 라우트 전환을 넘어 살아야 하고(홈→스튜디오), 페이지 전체
 * 로드로 소멸하는 것이 오히려 맞다 — 새 문서 = 새 이야기 시작.
 */
let prefetchInFlight = false;

/**
 * 🔴 [은퇴 2026-09-05] 여기 있던 `prefetchQ1GreetingVoice`(인사 «접두부» 선굽기)를 걷었다.
 *
 * 그 함수의 전제는 «인사 접두부에 이름이 들어 전역 씨딩이 불가하다»(ADR-0046)였다.
 * ADR-0048이 화자를 밀리로 고정하며 **인사에 토큰이 0개**가 된 순간 그 전제가 사라졌다 —
 * `nameHeadCount`가 늘 0 → 서버가 `turnSplit`을 안 싣고 → 함수 본문의
 * `if (split <= 0 …) return;`에 걸려 **한 장도 굽지 않았다.** 그런데 아이가 이름 두 개를
 * 넣을 때마다 `story-questions` POST는 그대로 나갔다(라이브 응답으로 확인: `turnSplit` 없음).
 * 굽지 않는 선굽기를 위한 왕복이었다.
 *
 * 되살릴 조건은 하나 — **인사에 변수가 다시 들어올 때.** 그때는 ADR-0046을 먼저 읽고
 * 선굽기·씨더(`seed_turn_tts.ts`)·런타임(`turnSplit`) 셋을 함께 되살려야 한다. 한 곳만
 * 되살리면 씨딩분과 조회 키가 갈려 캐시가 통째로 빗나간다.
 * 그 불변식(=Q1 인사에 이름이 없다)은 `chatTurnTtsWiring.test.ts` ⑨가 전 테마·전 시드로 지킨다.
 */

export function prefetchQ1Voice(args: {
  character: Character | null;
  theme: string;
  level: string;
  variationSeed: number;
  /** [영어 챗] step3에서 고른 언어. **결정성 계약** — StoryStudio Q1 요청과 같아야 캐시가 맞는다.
   *  안 실으면 영어 세션은 한국어 Q1을 데우고 실제 재생은 영어라 캐시가 100% 빗나간다. */
  language?: string;
}): void {
  const { character, theme, level, variationSeed, language } = args;
  // Sprout + companion ON만 결정론 — 아니면 story-questions가 LLM 경로로 빠져 gpt-4o 콜만 낭비
  // (읽어주기 토글은 세션 상태로 전환돼 여기선 판단 불가 — Sprout 새 세션은 항상 ON이라 무조건 데움)
  if (level !== "sprout" || !isCompanionChatEnabled()) return;
  // [PRD-P0-001] 연타 가드 — bucketId를 만들기 **전에** 막아야 sessionStorage 덮어쓰기가 안 일어난다.
  if (prefetchInFlight) return;
  const base = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return;

  // [레이트리밋 계정 축 2026-08-14] publishable 키는 **JWT가 아니다**(점 분절 1개) —
  // 서버 `actorFromAuthHeader`가 null을 반환해 IP 축으로 폴백하고, CGNAT(한국 모바일) 뒤에서
  // 무고한 사용자가 남의 사용량으로 막힌다(`llm-chat` 10분 창 60콜 vs 챗 1세션 15~25콜).
  // 세션 JWT를 실어 계정 축(`usr:`)으로 보낸다. 세션이 없는 워밍업 시점엔 Authorization이
  // 생략되는데, 대상 함수가 전부 `verify_jwt = false`라 게이트웨이가 그대로 통과시킨다
  // (2026-08-14 프로덕션 curl 실측: 5함수 모두 헤더 유무와 무관하게 동일 응답).
  // ⚠️ 선언은 아래 async IIFE 안이다 — `prefetchQ1Voice`는 호출부가 기다리지 않는
  //    sync 함수라 시그니처를 Promise로 바꾸지 않는다.
  // rate-limit 버킷 겸 **TTS 캐시 네임스페이스**: 세션 고유 (공유 버킷 금지 — 2026-07-11 anon 인시던트 교훈)
  //
  // [보안 8단계 P0-4] 이 값을 sessionStorage로 넘겨 StoryStudio의 ttsSessionIdRef가 **같은 값**을 쓰게 한다.
  // 이유: 이름이 든 문장은 이제 `{storyId}/q-{hash}.mp3`로 스코프되므로, 프리페치가 쓴 경로와
  // 실 재생이 조회하는 경로가 다르면 **캐시 워밍이 통째로 무효**가 된다(합성 2배 + 즉시재생 소실 +
  // 회수 불가능한 고아 오디오). 예전엔 질문 키가 전역 q9/라 두 값이 달라도 우연히 수렴했다.
  // 인자 없이 부른다 = «있는 값 그대로» — 이 세션이 이미 쓰고 있는 네임스페이스를 이어받는다.
  const bucketId = ensureNs();

  prefetchInFlight = true;
  void (async () => {
    const headers = await buildEdgeHeaders();
    try {
      const res = await fetch(`${base}/functions/v1/story-questions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          previousAnswers: [],
          currentQuestionNumber: 1,
          totalQuestions: 10,
          character: character ?? { name: "주인공" },
          storyTheme: theme,
          storyLevel: level,
          childName: character?.authorName ?? undefined, // StoryStudio Q1 요청과 동일해야 함 (결정성 계약)
          language: language || "ko",                     // 같은 이유 — 언어가 다르면 텍스트가 다르다
          variationSeed,
        }),
      });
      if (!res.ok) return;
      const d = (await res.json()) as { sayBubbles?: unknown; turnSplit?: unknown };
      const bubbles = Array.isArray(d?.sayBubbles)
        ? d.sayBubbles.filter((b): b is string => typeof b === "string" && b.trim().length > 0)
        : [];
      /**
       * [ADR-0041 선굽기] Q1 턴 원테이크 캐시 데우기.
       *
       * 🔴 **플래그 게이트 필수** (2026-08-27 검수 적발). 게이트 없이 두었더니 플래그가
       *    꺼진 프로덕션에서도 매 「이야기 시작」마다 Gemini 콜드 합성 1회를 태웠다 —
       *    `bucketId`가 세션마다 새 UUID라 서버는 100% 캐시 미스이고(7.3초),
       *    정작 그 오디오를 읽는 `runTurn`은 플래그 ON일 때만 돈다. **아무도 안 듣는 소리에
       *    돈을 쓰고 있었다.** 지갑은 이미지 생성과 공유라 그 낭비가 곧 그림 429다.
       *
       * 🔴 **그리고 여기서 `await`하면 안 된다** — 아래 버블별 워밍(지금 살아 있는 경로)이
       *    최대 7.3초 밀린다. 플래그가 켜지면 버블별 워밍은 죽은 경로이므로, 둘 다 하지 않고
       *    **하나만** 한다.
       *
       * Q1은 세션에서 유일하게 «시작 시점에 확정되는» 콜드 턴이라 여기가 유일한 자리다
       * (Q3·Q8은 직전 턴 재생 중에 StoryStudio가 굽는다).
       * `requestTurnAudio`를 거치는 이유: 재생이 `isTurnAudioInFlight`로 이 굽기를 인지해야
       * 대기 상한 8000ms 분기를 탄다. raw fetch로는 그 신호가 안 보인다(같은 검수 지적).
       */
      if (isChatTurnTtsEnabled()) {
        /**
         * [Q1 무음] 재생이 요청할 **구간 그대로** 굽는다. 통짜로 구우면 재생이 조회하는 키와
         * 어긋나 워밍이 통째로 무효가 된다(서버가 내려준 turnSplit이 유일한 경계 — runTurn 주석).
         * ⚠️ ADR-0048 이후 `turnSplit`은 늘 0이라 실제로는 구간이 하나뿐이다. 분기를 남겨 두는
         *    이유는 인사에 변수가 다시 들어올 때를 위해서다 — 그때 여기와 씨더가 함께 살아난다.
         */
        const split = typeof d?.turnSplit === "number" ? d.turnSplit : 0;
        const segments = split > 0 && split < bubbles.length
          ? [bubbles.slice(0, split), bubbles.slice(split)]
          : [bubbles];
        for (const seg of segments) {
          if (seg.length) await requestTurnAudio(bucketId, seg, { childName: character?.authorName ?? undefined });
        }
        return; // 턴 모드에선 버블별 워밍이 죽은 경로다 — 두 번 굽지 않는다
      }

      // 순차 합성 — burst 완화 정책(PR #117)과 동일하게 한 번에 1건만.
      // prevText/nextText는 useBubbleSequencer의 본 재생과 동일해야 캐시 해시가 일치한다 (결정성 계약).
      for (let i = 0; i < bubbles.length; i++) {
        await fetch(`${base}/functions/v1/generate-tts`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            storyId: bucketId,
            // [보안 8단계 P0-4] 이름 든 문장은 전역 q9/ 대신 이 bucketId 스코프로 간다.
            childName: character?.authorName ?? undefined,
            kind: "question",
            persona: "child",
            text: bubbles[i],
            prevText: bubbles[i - 1],
            nextText: bubbles[i + 1],
          }),
        }).catch(() => { /* ignore */ });
      }
    } catch { /* 프리페치 실패 무해 — 본 흐름이 스스로 합성 */ }
    finally {
      // 배치가 끝나면 푼다 — 막는 대상은 "연타 버스트"지 "다시 시작" 자체가 아니다.
      // (테마를 바꿔 다시 시작한 경우 앞 배치가 데운 캐시는 버려지지만, 재생은 항상
      //  화면 버블 텍스트의 해시로 조회하므로 잘못된 오디오가 나올 수는 없다 — 위 주석 참조.)
      prefetchInFlight = false;
    }
  })();
}

/** 테스트 전용 — 모듈 변수 가드를 초기 상태로 되돌린다. */
export function __resetQ1PrefetchGuardForTest(): void {
  prefetchInFlight = false;
}
