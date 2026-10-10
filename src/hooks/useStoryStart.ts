import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
import { prefetchQ1Voice } from '@/lib/q1VoicePrefetch';
import { seedFromSearch } from '@/lib/qaSeed';
import { savePendingStoryStart } from '@/lib/pendingStoryStart';
import { resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from '@/lib/chatEntryGate';
import { isWallLifted, readServerGateOn, rememberServerGateOn, readGateFromResponse } from '@/lib/wallLifted';
import { useAuth } from '@/hooks/useAuth';
import { clearPerStorySession } from '@/lib/newStorySession';
import type { Character } from '@/lib/bookTypes';
import { trackFunnel } from '@/lib/funnelClient';
import { isChatPaywallCopyEnabled } from '@/lib/chatPaywallFlag';
import { buildEdgeHeaders } from '@/lib/edgeHeaders';

/** UI에서 레벨 선택 제거 — 기본 sprout(4-6세). StoryStudio·API는 storyLevel || 'sprout' 폴백. */
const defaultStoryLevel = 'sprout';

/**
 * [2026-10-10 별 퀘스트] 랜딩 «시작» 로직 — `HomePage`에서 **그대로 옮겼다**(새 입구 `/quest`와 같은 길을 쓰려고).
 * 청크 미리 받기 · 첫 질문 캐시 워밍업(+ 서버 게이트 확인) · 시작(1분 = `/quick`, 15분 = 챗 · 로그인 게이트) · 세션 확정 대기.
 * 바뀐 것 하나: 주인공을 **인자로만** 받는다(종전엔 인자가 없으면 페이지 state를 읽었다) — 대기 예약에도 주인공·길을 같이 싣는다.
 */
export function useStoryStart() {
  const navigate = useNavigate();
  // [감사 C-3] route-lazy 청크(스튜디오·미리보기) 홈 idle 프리로드 — 랜딩 첫 페인트를 막지
  // 않으면서, 아이가 "만들기"를 누르는 시점엔 청크가 이미 캐시에 있게. import()는 모듈
  // 캐시로 멱등이라 중복 호출 무해. 실패는 무시 — 라우트 진입 시 Suspense가 다시 시도한다.
  useEffect(() => {
    const preload = () => {
      void import('@/pages/StoryStudio').catch(() => {});
      void import('@/pages/PreviewStory').catch(() => {});
      /* [2026-10-10 편집장 실기 «1분을 누르면 밝은 «책방으로 가요» 화면이 갑자기 뜬다»] 1분 대기 화면 청크도 미리. */
      void import('@/pages/QuickBook').catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = window.setTimeout(preload, 1500); // Safari — rIC 미지원
    return () => window.clearTimeout(t);
  }, []);

  // Sprint 3.3.1 B3 — Q1 cache warmup
  // 의도: OpenAI prompt cache에 정적 system base를 미리 올려서 첫 질문 latency 단축.
  // - 'sprout' 기준 warmup (4-6세가 대다수 사용자, Step 3에서 변경 가능)
  // - 응답 무시 (.catch). 비용: 1 호출/세션. 효과: Q1 콜드 스타트 2,370ms → ~500ms (예상).
  // - cache TTL ~5분 — 보통 사용자가 5분 내 첫 질문 도달.
  useEffect(() => {
    const base = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!base || !key) return;
    // [레이트리밋 계정 축 2026-08-14] 워밍업이라 보통 세션이 없다 — 그때는
    // `buildEdgeHeaders`가 Authorization을 생략하고, `story-questions`는
    // `verify_jwt = false`라 그대로 통과한다(curl 실측). 로그인 상태로 재방문한
    // 사용자는 이 호출부터 계정 축으로 잡혀 IP 공유 피해를 안 받는다.
    void (async () => {
    const res = await fetch(`${base}/functions/v1/story-questions`, {
      method: 'POST',
      headers: await buildEdgeHeaders(),
      body: JSON.stringify({
        previousAnswers: [],
        currentQuestionNumber: 1,
        totalQuestions: 10,
        character: { name: '주인공' },
        storyTheme: 'adventure',
        storyLevel: 'sprout',
      }),
    }).catch(() => null);
    /**
     * 🔴 [ADR-0053 §2.5] **응답을 더 이상 통째로 버리지 않는다** — 게이트 상태 하나만 받는다.
     *
     * 로그인 벽을 걷어도 되는지는 **Edge 시크릿** `CHAT_PAYWALL_Q3`가 정하는데 프런트는 그것을
     * 모른다(`VITE_CHAT_PAYWALL_Q3`는 문구 플래그라 별개다). 프런트 플래그만 보고 걷으면
     * 「프런트 ON + Edge 미설정」에서 **Q5~Q10이 무인증·무료**로 열린다.
     *
     * 이 warmup이 그것을 물어보기에 가장 좋은 자리다 — **이미 홈 진입마다 돌고**, 아이가
     * "시작하기"를 누르기 전에 끝나며, 새 왕복을 하나도 더하지 않는다.
     *
     * 실패·미도달은 **미확인**으로 남고 그러면 벽이 유지된다(fail-closed = 오늘 동작).
     * 그래서 여기서 아무것도 던지지 않고, warmup 본래 목적(프롬프트 캐시)도 그대로다.
     */
    if (res?.ok) {
      try {
        rememberServerGateOn(readGateFromResponse(await res.json()));
      } catch { /* 본문 파싱 실패 = 미확인 = 벽 유지 */ }
    }
    })();
  }, []);

  const { isLoggedIn, loading: authLoading } = useAuth();
  /**
   * 세션 해석이 끝나기 전에 시작을 누른 경우의 **예약**. 죽은 버튼으로 만들지 않고,
   * 확정되는 즉시 아래 effect가 이어서 진행한다(결제 시트의 `payModalPendingRef`와 같은 문법).
   */
  const pendingStartRef = useRef<{ finalTheme: string; finalLanguage: string; character: Character | null; mode: 'together' | 'quick'; seed?: number } | null>(null);

  /** `seed` = 배경 번호 0~3(`/quest`에서 부모가 고른 무대). 없으면 종전대로 `?seed=` 또는 무작위. */
  const handleStartStory = useCallback((finalTheme: string, finalLanguage: string, character: Character | null, mode: 'together' | 'quick' = 'together', seed?: number) => {
    // 클릭 제스처에서 오디오 언락 — SPA라 플래그가 라우트 전환을 넘어 유지 → Q1 버블부터 자동재생 허용
    unlockAudioOnGesture();
    // 이야기 1권 범위 세션 키 정리 — navigate **전에** 해야 한다.
    // StoryStudio가 `useState(() => sessionStorage.getItem('hasPaid'))`로 마운트 시 1회 읽으므로,
    // 여기서 지우지 않으면 1권 결제 후 같은 탭의 2권째가 Q4 티저를 스킵하고
    // 20장 전부 잠금해제로 열린다(2026-07-26 감사 P0-5).
    const { abandonedPreview } = clearPerStorySession(
      typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
    );
    /**
     * [페이월 위치 결정 2026-08-13] 미리보기까지 갔는데 결제 없이 **또 새 이야기를 만든다**.
     *
     * 여기가 유일한 발화 지점인 이유: `clearPerStorySession` 호출부는 둘이지만
     * `MyLibrary`의 것은 `handleContinue`(이어하기)라 **새 챗이 아니다.** 거기서도 쏘면
     * 같은 책을 이어보러 간 사람이 이탈로 잡혀, 이 지표가 답하려던 질문이 오염된다.
     */
    if (abandonedPreview) trackFunnel('new_chat_after_preview');
    // 시드를 클릭 시점에 확정해 state로 전달 — Q1 텍스트가 여기서 결정되므로 오디오 선주문 가능
    // [QA] URL ?seed=0..3이면 고정(시드별 재현), 없으면 기존 랜덤
    const variationSeed = (typeof seed === 'number' && seed >= 0 && seed <= 3 ? seed : null) ?? seedFromSearch(window.location.search) ?? Math.floor(Math.random() * 4);
    /* 챗 첫 질문 목소리 선주문은 B(챗)에서만 — A는 챗을 안 연다. */
    if (mode === 'together') prefetchQ1Voice({ character, theme: finalTheme, level: defaultStoryLevel, variationSeed, language: finalLanguage });
    // 선택값을 세션에도 남긴다 — `location.state`는 그 history 항목의 **메모리**라
    // 다른 사이트(로그인 등)를 거쳐 돌아오면 사라지고, StoryStudio가 "캐릭터를 찾을 수
    // 없습니다"로 홈에 튕긴다. 지금도 `/story-studio/new` 직접 진입에서 재현된다.
    savePendingStoryStart(
      { character, theme: finalTheme, language: finalLanguage, level: defaultStoryLevel, variationSeed },
      typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
      Date.now(),
    );
    // [계측] 챗 진입 **시도**. 게이트 판정 전에 찍어야 게이트 on/off 양쪽에서 같은 뜻이 된다
    // — 판정 후에 찍으면 게이트가 켜진 순간 분모 자체가 줄어 전후 비교가 불가능해진다.
    trackFunnel('story_start_clicked');
    /**
     * [2026-10-09 부모 1분 모드(A)] 「지금 바로 동화 받기」 — 챗(과 그 앞의 로그인 게이트)을 건너뛰고 «만드는 중» 화면으로.
     * 로그인은 결제할 때 받는다(편집장 결정 ②). `story_start_clicked`는 두 입구 모두 센다 — 퍼널 분모가 같아야 비교된다.
     */
    trackFunnel(mode === 'quick' ? 'quick_mode_chosen' : 'together_mode_chosen');
    if (mode === 'quick') {
      navigate('/quick');
      return;
    }
    // ── 채팅 진입 로그인 게이트 (조건 없음 — ADR-0031 §5) ──
    // 저장되는 것은 로그인한 사람만 — 여기서 막으면 만들어지는 모든 것이 처음부터
    // 복구 가능한 계정에 붙는다. 선택값은 바로 위에서 이미 세션에 저장했으므로
    // 로그인 왕복 후 StoryStudio가 복원한다(pendingStoryStart).
    // `wait`는 세션 해석 중 — 판정을 미루지 않으면 **이미 로그인한 사람이 로그인 화면으로 튕긴다**.
    // [ADR-0053] 벽 제거는 **프런트 플래그 AND 서버 확인**일 때만(fail-closed) — `wallLifted.ts`.
    const gate = resolveChatEntryGate({
      authLoading,
      isLoggedIn,
      wallLifted: isWallLifted({
        frontFlag: isChatPaywallCopyEnabled(),
        serverGateOn: readServerGateOn(),
      }),
    });
    if (gate === 'wait') { pendingStartRef.current = { finalTheme, finalLanguage, character, mode, seed }; return; }
    if (gate === 'login') {
      // [계측] story_start_clicked 대비 비율 = 게이트 비용. 이게 없으면 "챗 시작이 줄었다"를
      // 게이트 탓인지 다른 이유인지 구분할 수 없다.
      trackFunnel('chat_gate_blocked');
      navigate(`/login?returnTo=${encodeURIComponent(CHAT_ENTRY_RETURN_TO)}`);
      return;
    }
    // [폐지 2026-08-05 편집장] 여기 있던 **입장 로고음 ①**("별가루 상승")을 뺀다.
    //   챗에 들어서는 순간은 이미 **무대 BGM**(useBgm, 테마별 곡)이 열어 준다. 그 위에
    //   5음계 상승이 겹치면서 "세계에 들어왔다" 하나를 두 소리가 나눠 말하고 있었다 —
    //   팔레트 자기 규칙(한 사건에 한 소리)에 어긋난다. 계속 울리는 배경음을 남기고,
    //   한 번 울고 마는 효과음을 뺀다. 되살릴 땐 git 이력에 레시피가 있다.
    //   ⚠️ 이 자리는 "게이트 통과 뒤"라는 계약이 붙어 있던 곳이다(한 클릭 = 한 번).
    //      다시 소리를 넣는다면 반드시 이 위치여야 한다.
    navigate('/story-studio/new', {
      state: { character, theme: finalTheme, language: finalLanguage, level: defaultStoryLevel, variationSeed },
      // storyBible 제거 — StoryStudio가 랜덤 스타일로 구성 + 초상 백그라운드 생성
    });
  }, [navigate, authLoading, isLoggedIn]);
  // 세션이 확정되면 예약된 시작을 이어서 진행한다(체감 지연 없이).
  useEffect(() => {
    if (authLoading || !pendingStartRef.current) return;
    const p = pendingStartRef.current;
    pendingStartRef.current = null;
    handleStartStory(p.finalTheme, p.finalLanguage, p.character, p.mode, p.seed);
  }, [authLoading, handleStartStory]);


  return { startStory: handleStartStory };
}
