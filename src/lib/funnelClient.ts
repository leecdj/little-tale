import { supabase } from '@/integrations/supabase/client';
import { activeExperiment, assignedArm } from '@/lib/experiments';
import { isInternalDevice, isInternalSession, isNonProductionHost } from '@/lib/internalAccount';

/**
 * 결제 퍼널 3단계 보고 — 프런트에서만 관측 가능한 단계를 서버 카운터에 올린다.
 *
 * 왜 필요한가: 결제 앞 가입 벽이 전환을 얼마나 깎는지 측정할 데이터가 0건이었다.
 * 페이월 노출·계정 생성·결제 시작은 Edge를 거치지 않아 서버가 스스로 셀 수 없다.
 * 서버 계약·PII 0 근거는 `supabase/functions/track-funnel/index.ts` 상단 주석.
 *
 * 계약 2개:
 * 1. **본 흐름 불가침** — await 금지·실패 무시. 계측이 죽어도 결제는 모른다
 *    (서버 `funnelCounter.ts`와 같은 규율). 호출측은 `void trackFunnel(...)`로 쓴다.
 * 2. **세션당 1회** — 같은 유저가 모달을 여닫아도 한 번만 센다. 완벽한 유니크 집계는
 *    아니고(새 탭·새 세션은 다시 셈) 노이즈를 줄이는 수준이다.
 */

import { isAutomatedVisitor } from './automatedVisitor';
/* 🔴 `metaPixel.ts` 는 이 파일에서 `ClientFunnelStage` 를 **`import type`** 으로만 가져간다 —
   타입은 컴파일에 지워지므로 **런타임 순환이 생기지 않는다.** 값으로 가져가면 순환이 되어
   평가 순서에 따라 `undefined` 가 될 수 있다(A3 에서 겪은 그 함정). 그 파일을 고칠 때 확인할 것. */
import { trackMetaStage } from './metaPixel';
import { isPaidAdTag, AD_NO_CLICK_TAG } from './sourceFunnel';

/** 프런트가 보고하는 단계 — 서버 화이트리스트(`_shared/clientFunnelStages.ts`)와 같아야 한다. */
export type ClientFunnelStage =
  | 'landing_view'
  /** [2026-10-08] 랜딩 첫 화면 시작 버튼 클릭(서버 `clientFunnelStages.ts`와 같은 이름). */
  | 'landing_cta_clicked'
  /**
   * [2026-10-11 별 퀘스트 계측] 어느 랜딩 버튼으로 들어왔나(«1분 만에 만들기» / «아이와 함께 15분») · ★2 장소 고름 · ★3 주인공·이름 «다음» ·
   * ★4에서 들어온 버튼과 다른 길을 고름. ★1 = `creation_form_started`, ★4 = `story_start_clicked`. 서버 `clientFunnelStages.ts`의 같은 블록.
   */
  | 'landing_cta_quick'
  | 'landing_cta_together'
  | 'quest_place_picked'
  | 'quest_hero_done'
  | 'quest_mode_switched'
  /** [2026-10-11] 15분 챗이 끝나 책 화면으로 넘어갔다 — 1분 길 `quick_book_ready`의 짝(관리자 «손님 여정» 15분 갈래). */
  | 'together_book_ready'
  /** [2026-10-11] 들어온 버튼 × ★4에서 고른 길 2×2 — qq(1분→1분) · qt(1분→15분) · tt(15분→15분) · tq(15분→1분). 버튼 없이 온 사람은 안 센다. */
  | 'quest_pick_qq'
  | 'quest_pick_qt'
  | 'quest_pick_tt'
  | 'quest_pick_tq'
  /** [2026-10-12] 랜딩 칸이 화면에 들어왔다(세션 1회) — 서버 `clientFunnelStages.ts`의 같은 블록. */
  | 'landing_seen_samples'
  | 'landing_seen_problem'
  | 'landing_seen_how'
  | 'landing_seen_price'
  | 'landing_seen_ways'
  /** [2026-10-09 정합 감사] 10초 머묾 또는 첫 화면 아래로 스크롤 — 서버 `clientFunnelStages.ts`의 같은 블록 주석. */
  | 'landing_engaged'
  /** [2026-10-09] 샘플 동화책을 열었다. */
  | 'demo_opened'
  /** [2026-10-09] 샘플 동화책을 세 장 이상 넘겼다. */
  | 'demo_read'
  /**
   * [2026-10-10 마케팅 지시서 4절] 샘플을 세 장 넘게 읽은 세션이 **시작을 눌렀다**. 카운터는 합계라 «읽은 사람 중 몇 명이
   * 시작했나»를 사후에 못 잇는다 — 그래서 클라가 같은 세션에서 둘을 이어 한 단계로 보낸다(`trackFunnel` 안).
   */
  | 'demo_then_start'
  /** [2026-10-08] 주인공 만들기 폼 첫 손대기(이름 입력 또는 모습 선택). */
  | 'creation_form_started'
  /** [2026-10-09] 이름 칸 첫 입력 — 서버 `clientFunnelStages.ts`의 같은 줄 주석. */
  | 'name_entered'
  /** [2026-10-09] 입구 선택 — 서버 `clientFunnelStages.ts`의 같은 블록. */
  | 'quick_mode_chosen'
  | 'together_mode_chosen'
  | 'quick_book_ready'
  /** [2026-10-09 페이월 계측] 서버 `clientFunnelStages.ts`의 같은 블록. */
  | 'checkout_opened'
  | 'checkout_gate_passed'
  | 'quick_lock_shown'
  | 'quick_lock_login'
  | 'story_start_clicked'
  | 'chat_gate_blocked'
  | 'chat_gate_returned'
  /**
   * [계측 2026-07-31] 미리보기 **도달**. 기존 `preview_cover_requested`는 *요청*이라
   * 생성 실패·중도 이탈까지 성공으로 집계됐다(analytics 감사). 이건 표지가 실제로 화면에
   * 뜬 시점에만 발화한다 — 페이월 앞의 진짜 분모다.
   */
  | 'preview_reached'
  /**
   * [계측 2026-07-31] 게임. 24슬롯이 몰입 장치인지 이탈 지점인지 판정할 유일한 수단.
   * `game_skipped`가 `game_started`에 육박하면 게임이 방해물이라는 뜻이다.
   */
  /**
   * [ADR-0042 2026-08-28] 게임 **제안**(한마디 + [게임하기][건너뛰기]가 뜬 세션). 분모.
   * `game_started`(수락)·`game_declined`(사전 거절)와 셋이 한 벌이다 —
   * `declined/offered`가 높으면 24슬롯이 방해물이라는 뜻이고, 이제 처음으로 그걸 셀 수 있다.
   */
  | 'game_offered'
  /**
   * [ADR-0042] 게임 앞에서 [건너뛰기]를 눌렀다. `game_skipped`(게임 **안**에서 나감)와 다른 축 —
   * 시작도 안 한 거절과 하다가 나간 이탈을 합치면 어느 쪽을 고칠지 알 수 없다.
   */
  | 'game_declined'
  | 'game_started'
  | 'game_skipped'
  /**
   * [게임 감사 2026-08-02 · GAM-P0-001] 게임 완주. **`started - skipped`로 대체할 수 없다** —
   * 도중 이탈(앱 종료·새로고침)이 둘 다에 안 잡혀 조용히 완주로 계산된다.
   * 24슬롯 에코 재저작(팔레트, 편집장 저작)을 시작하기 전에 이 분자를 먼저 본다.
   */
  | 'game_cleared'
  /**
   * [2026-08-06] 게임이 **오류로 조용히 건너뛰어진** 세션 — 렌더 예외·청크 로드 실패
   * (재배포 직후 구버전 탭의 404 포함)로 GameErrorBoundary가 게임을 포기하고 이야기를 이었다.
   * `game_skipped`(아이가 누른 건너뛰기)와 다른 축이다 — 이건 **우리 잘못의 몫**이고,
   * `started - (cleared+skipped)` 차이로는 중도 이탈(앱 종료)과 섞여 구분이 안 된다.
   */
  | 'game_error_skipped'
  /**
   * [진입 시연 2026-08-13] **아이가 조작을 시작했는가.**
   *
   * 편집장 피드백 "게임에 진입할 때 어떤 식으로 게임을 해야 할지 설명이 없어서 당황스럽다"에
   * 대응해 온보딩 큐를 고치고(3.4초 컷 제거) 진입 시연을 붙였는데, **효과를 판정할 수단이
   * 하나도 없었다.** `game_started/skipped/cleared` 셋은 "손을 댔는가"를 못 본다 —
   * 아무것도 안 하고 멍하니 있다가 시간 상한(PLAY_MAX_MS)으로 끝난 판이 `cleared`로 들어온다.
   *
   *   `game_first_input / game_started`      = **조작 개시율**. 1에서 빼면 "손도 못 댄 비율"
   *   `game_input_late  / game_first_input`  = 늦게 시작한 비율 = **당황의 대리 지표**
   *
   * ⚠️ 시연을 걷어내는 탭은 세지 않는다 — 그건 조작이 아니라 시연 종료다.
   *    `phase === "play"`가 된 뒤의 입력만 본다(GameStage 주석).
   * ⚠️ 건너뛰기 탭도 세지 않는다(`data-skip`) — 그건 "이 게임을 안 하겠다"이지 조작이 아니다.
   */
  | 'game_first_input'
  /**
   * 첫 조작이 **늦었다**(FIRST_INPUT_LATE_MS 초과). 무엇을 고칠지 가르는 축이다:
   * 개시율은 높은데 late가 많으면 **시연은 통했으나 느리다**,
   * 개시율 자체가 낮으면 **시연이 안 통했다**. 둘의 처방이 다르다.
   */
  | 'game_input_late'
  /**
   * [계측 2026-07-31] 결제 후 **가치 실현**. 산 사람이 실제로 값어치를 느꼈는지의 대리 지표다.
   * 둘 다 0이면 "결제는 했는데 아무도 쓰지 않는" 상태 — 환불·불만의 선행 신호.
   * `share_created`는 유일한 무료 유입 채널의 분자이기도 하다.
   */
  /**
   * [부록 감사 2026-08-06 · ANL-P0-003] 부록(낱말놀이) 3단 — **부록의 유일한 눈**.
   *
   * 부록은 유료 전용 가치이자 무료 1장 = 전환 후크인데 계측이 0건이었다. 게임이
   * `game_started/skipped/cleared` 셋을 갖는 것과 같은 이유로 셋이 필요하다 —
   * 완주는 뺄셈으로 대체할 수 없다(도중 이탈이 어디에도 안 잡힌다).
   *   opened → 분모 · slot_cleared → 활동이 재미있나 · finished → 네 장이 한 여정인가
   * ⚠️ 세션 1회 가드라 슬롯별로는 안 갈린다(서버 화이트리스트의 같은 블록 주석).
   */
  | 'appendix_opened'
  | 'appendix_slot_cleared'
  | 'appendix_finished'
  /**
   * [「속마음 질문 2 → 낱말놀이 2」 2026-10-01 · 스펙 §13.1] 토론 첫 쪽에 **도달**했다.
   *
   * 🔴 **순서가 뒤집히면서 이 단계의 뜻이 바뀌었다.** 속마음 질문이 뒤장 **첫 장**이라
   *    문턱이 `appendix_opened`와 **같은 쪽**이다 — 그래서 둘의 비는 더는 「아이가 낱말놀이
   *    2장을 지나 토론까지 갔나」가 아니라 **「뒤장에 도달한 책 중 토론이 선 책의 비율」**이다
   *    (플래그 OFF·영어 책·권 판정 실패면 `talkBook`이 null이라 이 단계를 안 쏜다).
   *    토론 안의 이탈을 재려면 새 단계가 필요하다 — 이 하나로는 못 읽는다.
   * ⚠️ 완주(`appendix_finished`)와 섞지 않는다 — 저건 낱말놀이 2장을 **푼** 것이고 이건
   *    토론 쪽에 **선** 것이다. 세션 1회 가드라 두 문항을 갈라 세지는 않는다.
   */
  | 'talk_opened'
  | 'share_created'
  /**
   * ⚠️ **은퇴한 이벤트**(2026-08-04 PDF 기능 제거). 새 세션에서는 절대 발화하지 않는다.
   * 지우지 않는 이유: 계기판의 과거 구간이 이 키를 읽는다 — 빼면 지난 달 수치가 사라진다.
   */
  | 'pdf_downloaded'
  /**
   * [계측 2026-07-31] 사용자에게 실패가 **보인** 순간. 서버 로그와 달리 "사람이 겪었나"를 센다.
   * 3rd-party 에러 트래킹이 0건이라(CONTEXT §5) 이게 유일한 사용자 체감 실패 신호다.
   */
  | 'error_shown'
  /**
   * [계측 AIQ-P0-003] 사용자가 **직접 누른** 재시도. `refs §A2`가 재생성률을
   * "가장 강력한 암묵적 품질 신호"로 지목한다 — 결과물이 마음에 안 들었다는 뜻이니까.
   * ⚠️ 자동 self-heal(`retryPassRef`)과 반드시 구분한다. 섞으면 지표가 죽는다.
   */
  | 'image_retry_clicked'
  /**
   * [2026-08-01] 힌트 카드가 **그림 없이**(글리프 폴백) 렌더된 세션.
   * optionId가 있으면 카드 그림은 언제나 나오므로, 이게 오른다는 건 그 턴이 팔레트 저작본이
   * 아니라 폴백(`companionFallbackChoices`·`DEFAULT_CHOICE_OPTIONS`)이었다는 뜻이다 —
   * 그림 결손이 아니라 **챗 턴 폴백률**을 센다.
   */
  | 'hint_card_art_missing'
  /**
   * [Q3 챗 페이월 2026-08-30] 챗 중(Q4+) 결제 게이트 3단 — 아래 `paywall_shown`과
   * **의도적으로 합치지 않는다.**
   *
   * `paywall_shown`은 **미리보기를 다 본 뒤**에 뜨는 페이월이다(분모=`preview_reached`,
   * 아이가 이야기를 손에 쥔 뒤 결제를 청하는 모델). 이건 그 반대 시점이다 — 아이가 아직
   * 이야기를 만드는 **챗 한복판**(Q4 답변 시도)에서 멈춰 세운다. 둘을 한 카운터로 합치면
   * "미리보기 후 페이월"과 "챗 중 페이월"이 뒤섞여 어느 모델이 전환에 어떻게 기여하는지
   * 영원히 구분할 수 없게 된다 — 그건 지금 결정할 문제가 아니라 **나중에 데이터로 갈릴
   * 질문**이고, 카운터를 나눠야만 그 질문에 답할 수 있다.
   *
   * 셋으로 나눈 이유는 `game_offered/started/skipped`·`appendix_opened/slot_cleared/finished`
   * 신설 때와 같다 — 완주(=결제 후 복귀)를 뺄셈으로 대체할 수 없다.
   *   shown         : 결제 화면이 떴다 = 이 페이월의 분모
   *   gate_passed   : [Fix round 2 정정 2026-08-30] 부모 게이트(간단한 산수 문제)를 통과해
   *                   결제 버튼이 드러났다 — 아직 결제 전이다(실제 결제는 `payment_confirmed`가
   *                   잡는다). `shown` 대비 비율이 게이트 난이도의 실측치다.
   *   dismissed     : 결제 없이 닫았다(뒤로가기 등) — `shown - gate_passed`의 정체를 직접 센다
   *
   * ⚠️ Task 3(이 커밋)은 `shown`만 쏜다 — 화면이 아직 없다(Task 4·5에서 생긴다). `gate_passed`·
   *    `dismissed`는 그 화면이 붙는 후속 태스크에서 발화하지만, 세 값을 **지금 한꺼번에**
   *    선언한다 — 서버 화이트리스트(`_shared/clientFunnelStages.ts`)와 항상 한 쌍으로
   *    맞아야 하는데(2026-08-01 "목록에 없는 단계 = 조용한 400" 실사고), 나중에 하나씩
   *    추가하면 그때마다 두 파일을 함께 고치는 걸 잊을 위험이 반복된다.
   */
  | 'chat_paywall_shown'
  | 'chat_paywall_gate_passed'
  | 'chat_paywall_dismissed'
  /**
   * [ADR-0053] **페이월 안의 로그인 단계.** 벽을 하나로 합친 것이 실제로 이득이었는지는
   * 이 둘 없이는 영원히 못 가린다:
   *   `login_started / chat_paywall_shown` = **로그인 요구가 먹는 비용**
   *   `login_done / login_started`         = 왕복 완주율(카카오 리다이렉트가 삼키는 몫)
   * ⚠️ `chat_paywall_gate_passed`(부모 게이트)와 **다른 축**이다. D2 순서에서 로그인이
   *    게이트 **앞**이므로 두 값을 합치면 어느 벽이 깎았는지 구분할 수 없다.
   */
  | 'chat_paywall_login_started'
  | 'chat_paywall_login_done'
  | 'paywall_shown'
  | 'account_created'
  | 'payment_started'
  /**
   * 🔴 **무료 한 권의 여섯 칸 중 넷** (ADR-0068 · T3 측정 · 2026-10-15).
   *
   * 나머지 둘은 이미 있다 — 분모 `paywall_seen`(= `quick_lock_shown` + `paywall_shown` 합성,
   * `journeyModel`) 과 `free_book_claimed`(**서버**가 찍는다 — 발급이 한 트랜잭션이라 클라가
   * 보고하면 「열렸다고 말했는데 안 열린」 수를 세게 된다, `claim-free-book` 머리 주석).
   *
   * 🔴 **이 넷이 답하는 질문이 각각 다르다** — 하나라도 빠지면 10/23 판정을 못 한다:
   *   `free_book_offered`     자격 있는 부모 **몇 명에게** 무료가 떴나 (발급의 분모)
   *   `free_book_blocked`     **약속했는데 못 받은** 수 — 상한이 실제로 작동하나 (A1 의 낙관적
   *                           약속이 깨지는 유일한 자리라, 이 수가 크면 문구를 되돌려야 한다)
   *   `second_book_paywall`   무료를 **이미 쓴** 계정이 값을 다시 만났다 (두 번째 책의 분모)
   *   `second_book_paid`      그 계정이 **샀다** — ⬅ **이 숫자 하나가 판정이다**
   *                           (「한 권 공짜로 겪은 부모가 두 번째를 사는가」)
   *
   * ⚠️ 「두 번째 책」의 판정 근거는 **서버 자격**이다(`useFreeBookOffer` 가 `eligible:false` 를
   *    준다 = 이미 썼거나 결제한 책이 있다). 클라가 책 수를 세지 않는다 — 세면 기기마다 갈린다.
   */
  | 'free_book_offered'
  | 'free_book_blocked'
  | 'second_book_paywall'
  /** [2026-10-18 리드 마그넷] `/parenting-test` 퍼널 — 서버 `clientFunnelStages.ts`의 같은 블록이 원본. */
  | 'ptest_view'
  | 'ptest_started'
  | 'ptest_done'
  | 'ptest_cta_clicked'
  /** [2026-10-22 계기판 B] 양육 결과에서 동화 버튼을 눌러 **랜딩(퀘스트 시트)에 도착**했다 — 누름(cta)과 도착 사이에서 새는 걸 본다. */
  | 'ptest_landed'
  /** [2026-10-26] 결과의 15분(«아이가 직접 만들기») — ptest_cta_clicked 는 두 버튼 합계 그대로, 이건 15분만. */
  | 'ptest_cta_together'
  /** [2026-10-26 편집장 «리틀테일 랜딩으로 가기는 없어도 되나»] 결과에서 랜딩으로(상단 로고·맨 아래 둘러보기). */
  | 'ptest_home_clicked'
  /** [2026-10-26 리포트 공유] 결과 끝 «다른 엄마에게도 알려 주기»를 눌렀다(카카오톡·인스타 카드·링크 — 세션 1회). */
  | 'ptest_shared'
  | 'ptest_type_care'
  | 'ptest_type_empathy'
  | 'ptest_type_effort'
  | 'ptest_type_autonomy'
  /** [2026-10-18 설계 §5] 리포트 「맞아요 / 아니에요」. */
  | 'ptest_fit_yes'
  | 'ptest_fit_no'
  /**
   * [2026-10-20 · ADR-0070 피봇] `/child-report` 「우리 아이 기질 리포트」 — 스모크 퍼널. 통과선은 수요 원장 P1 이 쥔다
   * (유니크 300+ 에서 `creport_paid`/`creport_view` ≥3% 그린 · <2% kill). 서버 `clientFunnelStages.ts` 의 같은 블록이 원본.
   *   creport_view     화면을 봤다(분모) · creport_started 첫 장면 답함 · creport_done 열두 장면 끝(결제벽 도달)
   *   creport_paywall  결제 버튼을 눌러 시트가 열림 · creport_paid 승인 뒤 리포트가 열림(`/payment/success` 가 쏜다) — 둘 다 P1 기간 기록(ADR-0071 뒤로 안 쏜다)
   *   creport_cta_clicked 리포트의 «직접 만들기 · 15분»을 눌렀다(ADR-0071 → 책) · creport_cta_quick «1분 맛보기»(보조)
   *   creport_gate_shown 잠긴 장(카카오 1탭)이 보였다 · creport_login_clicked «카카오로 계속하기» · creport_unlocked 로그인하고 돌아와 열림(E5-B)
   *   creport_type_*   유형 분포(변별 + 「참여한 아이 중 같은 유형 비율」의 재료) · creport_fit_* 「맞아요/아니에요」
   */
  | 'creport_view'
  | 'creport_started'
  | 'creport_done'
  | 'creport_paywall'
  | 'creport_paid'
  | 'creport_cta_clicked'
  | 'creport_cta_quick'
  /** [2026-10-22 계기판 B] 기질 결과에서 동화 버튼을 눌러 랜딩(퀘스트 시트)에 도착했다. */
  | 'creport_landed'
  | 'creport_home_clicked'
  /** [2026-10-26 리포트 공유] 기질 결과 끝 공유 칸을 눌렀다(세션 1회). */
  | 'creport_shared'
  | 'creport_gate_shown'
  | 'creport_login_clicked'
  | 'creport_unlocked'
  | 'creport_type_explorer'
  | 'creport_type_pioneer'
  | 'creport_type_artist'
  | 'creport_type_observer'
  | 'creport_fit_yes'
  | 'creport_fit_no'
  /**
   * [2026-10-18 결정 1-A·2-A] 생성 단계 — 서버가 같은 범위를 만든다(`clientFunnelStages.ts` PTEST_*_STAGES).
   * v2(2026-10-19): 총점 0~12 · 장면별 응답(q01..q12 × 1|5) · 두 축 0~5(오른쪽 극을 고른 수). 세션 1회 키(`ptest_score`·`ptest_item_<id>`·`ptest_lead`·`ptest_talk`)로 다시 풀어도 한 번만.
   */
  | `ptest_score_${number}`
  | `ptest_item_${string}_${number}`
  | `ptest_lead_${number}`
  | `ptest_talk_${number}`
  /**
   * [운영 계기판 2026-08-04] 실패를 **종류별로** 센다. 계약·PII 근거는 서버 화이트리스트
   * (`_shared/clientFunnelStages.ts`)의 같은 블록 주석. 요약하면 세 가지다:
   * 1. `error_shown` 하나로는 로그인이 깨졌는지 그림이 깨졌는지 구분할 수 없어 경보가 불가능.
   * 2. 심각도는 화면이 아니라 DB(`admin_error_feed`)가 정한다 — 화면·Slack이 갈리면 안 된다.
   * 3. **에러 메시지를 싣지 않는다.** 종류만. 메시지엔 이메일·스토리ID가 섞인다.
   */
  | 'err_login'
  | 'err_payment'
  | 'err_image'
  | 'err_book'
  /**
   * [2026-08-04] BGM이 죽었다가 복구 경로를 탔다(iOS 오디오 세션 강등·스케줄러 정지).
   * 계약·근거는 서버 화이트리스트(`_shared/clientFunnelStages.ts`)의 같은 블록 주석.
   * ⚠️ "안 들린다"가 아니라 **"복구가 발동했다"**를 센다 — 발동 자체가 결함의 흔적이다.
   */
  | 'bgm_silence_recovered'
  /**
   * [미리보기 봉투 2026-08-04 · 결정 5-A] 티저 오퍼 계측.
   *
   * ⚠️ **은퇴했다**(ADR-0045 — 티저 폐지). 새 세션에서는 하나도 발화하지 않고, 자리는 아래
   *    `reveal_*` 3종이 이어받는다. 지우지 않는 이유는 둘이다: 계기판의 과거 구간이 이 키를
   *    읽고, 캐시된 옛 번들이 아직 쏜다(빼면 그 요청이 400 "unknown stage"가 된다 —
   *    2026-08-01 실사고와 같은 모양).
   */
  | 'teaser_offered'
  | 'teaser_opened'
  | 'teaser_failed'
  | 'teaser_skipped'
  /**
   * [ADR-0045] 주인공 리빌 계측 — 위 `teaser_*` 3종을 **이름만 바꿔 이어받는다.**
   * 계약·근거는 서버 화이트리스트(`_shared/clientFunnelStages.ts`)의 같은 블록 주석.
   * `reveal_offered`가 분모(편지가 도착), `opened`가 분자(얼굴을 봤다), `failed`는 그
   * 낙차 중 우리 잘못인 몫(초상 생성 실패).
   *
   * ⚠️ 위 `teaser_*` 4종은 **은퇴했지만 지우지 않는다** — 계기판의 과거 구간이 그 키를 읽고,
   *    캐시된 옛 번들이 아직 쏜다(`pdf_downloaded`와 같은 규율).
   */
  | 'reveal_offered'
  | 'reveal_opened'
  | 'reveal_failed'
  /**
   * [페이월 위치 결정 2026-08-13] 미리보기까지 갔는데 **결제하지 않고 새 이야기를 시작**했다.
   *
   * 왜 필요한가: 편집장 가설이 "무료 미리보기를 보고 '아 이런 거구나' 하고 다른 채팅이나
   * 해보러 간다"인데, 이 행동을 셀 수단이 하나도 없었다. `preview_reached`와 `payment_confirmed`의
   * 낙차만으로는 **그냥 나간 사람**과 **다시 챗으로 돌아간 사람**이 구분되지 않는다 —
   * 처방이 정반대다. 전자면 페이월·무료 구성의 문제이고, 후자면 재생성이 공짜라는 문제다
   * (그 경우 답은 페이월 이동이 아니라 계정당 생성 상한이다).
   *
   * 읽는 법: 분모는 `preview_reached`. 이 수가 `payment_confirmed`에 육박하면 무료 구간이
   * 전환 후크가 아니라 **대체재**로 작동하는 것이고, 그때 무료 장수를 내리는 판단에 증거가 선다.
   *
   * ⚠️ 결제한 사람의 두 번째 책은 여기 안 잡힌다(`hasPaid` 검사) — 그건 이탈이 아니라 재구매다.
   * ⚠️ **하한으로 읽어야 한다.** 세 가지가 이 수를 아래로 민다:
   *    ① 세션 1회 가드 — 한 세션에서 두 번 반복해도 1로 센다.
   *    ② 탭을 닫고 나갔다가 다시 오면 마커가 없어 안 잡힌다(sessionStorage 수명).
   *    ③ 책장에서 **이어하기**를 한 번 거치면 그 자리에서 마커가 지워진다
   *       (`MyLibrary.handleContinue`도 `clearPerStorySession`을 부른다 — 그건 새 챗이 아니라
   *        발화하지 않지만, 정리는 한다).
   */
  | 'new_chat_after_preview'
  /**
   * [지연 SLI 2026-08-15] 체감 지연을 **버킷 비율**로 센다. 규칙·임계의 원본은
   * `src/lib/perfTrackCore.ts`이고, 여기 목록은 그 산출물을 타입으로 고정한 것이다.
   *
   * 왜 `duration_ms`가 아닌가: 이 경로는 단계 이름 카운터라 숫자 필드가 없다.
   * 그런데 벤치마크(LY Corp)의 SLI 자체가 "임계 내에 끝난 **비율**"이라
   * 버킷 카운터가 오히려 정확한 모양이다 — 스키마 변경 0으로 SLO를 걸 수 있다.
   *
   * 읽는 법: `fast / (fast + slow + vslow)` = 그 구간이 빨랐던 **세션 비율**.
   * 중복 제거가 다리 단위라(`latencyDedupKey`) 한 세션은 정확히 한 버킷에만 들어간다.
   *
   * ⚠️ 이 목록·`clientFunnelStages.ts`·`perfTrackCore.ts` 셋은 **한 벌**이다.
   *    하나만 고치면 400 "unknown stage"로 조용히 버려진다(2026-08-01 실사고와 같은 모양).
   */
  | 'lat_library_fast'
  | 'lat_library_slow'
  | 'lat_library_vslow'
  | 'lat_preview_fast'
  | 'lat_preview_slow'
  | 'lat_preview_vslow'
  /** [챗 무음 2026-10-11] 세션에 소리가 났나/왜 안 났나 — 원본 주석은 `useBubbleSequencer.reportVoice`. */
  | 'voice_turn_played'
  | 'voice_silent_fetch'
  | 'voice_silent_start'
  | 'voice_silent_circuit'
  | 'voice_silent_unlock'
  /**
   * [크래시 종류 2026-08-15] **예상 밖** 실패가 무엇이었는지. 근거·축 구분·PII 계약은
   * 서버 화이트리스트(`_shared/clientFunnelStages.ts`)의 같은 블록 주석이 원본이다.
   *
   * 한 줄 요약: `error_shown`은 "실패를 봤다"만 세고 **무엇이 깨졌는지는 안 센다** —
   * 실측에서 13건 중 10건이 정체 불명이었다. 이 축이 그 10건에 이름을 붙인다.
   * 판정 규칙 = `errorInWorld.failureKind`(아이 문구와 같은 정규식 한 벌).
   */
  | 'crash_render'
  | 'crash_chunk'
  | 'crash_network'
  | 'crash_timeout'
  | 'crash_congestion'
  | 'crash_server'
  | 'crash_unknown';

const SENT_KEY_PREFIX = 'funnel_sent_';

/** 이 창(세션)에서 그 단계를 이미 보냈나 — 다음 단계를 «앞 단계를 거친 사람만» 세게 할 때 쓴다(관리자 흐름도가 거꾸로 커지지 않게). */
export function funnelSentInSession(stage: ClientFunnelStage): boolean {
  try { return sessionStorage.getItem(SENT_KEY_PREFIX + stage) === '1'; } catch { return false; }
}

/**
 * 🔴 **세션을 기다리지 않는다** (2026-08-02 개정 — ADR-0031).
 *
 * 옛 코드는 익명 로그인이 설 때까지 최대 5초 기다렸다가, 끝내 안 서면 그 발화를 **버렸다.**
 * `track-funnel`이 유저 세션을 요구했기 때문이다. 그 전제가 두 번 바뀌었다:
 *
 * 1. **익명 세션이 사라진다**(ADR-0031). 기다려도 영영 안 선다 → 로그인 **전** 이벤트
 *    (`landing_view`·`story_start_clicked`·`chat_gate_blocked`)가 **전부 조용히 0**이 된다.
 *    하필 "가입 벽이 전환을 얼마나 깎는가"의 **분모와 이탈 지점**이 그 셋이다.
 *    이 파일의 옛 주석이 이미 같은 실패를 겪고 적어 뒀다 — "분모를 만들려다 분모만 없는 상태".
 * 2. **서버가 유저를 요구하지 않는다.** `track-funnel`은 이제 publishable key만으로 받고
 *    스팸 상한은 레이트리밋이 맡는다. 플랫폼 `verify_jwt=true`는 그대로라 키 없는 호출은
 *    여전히 막힌다.
 *
 * 그래서 기다림을 **통째로 걷어낸다.** 세션이 있으면 `supabase.functions.invoke`가 알아서
 * 실어 보내고(→ 서버가 계정 축으로 셈), 없으면 publishable key로 나간다(→ IP 축).
 * 어느 쪽이든 **발화가 버려지지 않는다.**
 */

/** 유입 출처를 담아 두는 세션 키. 값은 `^[a-z0-9]{1,12}$`로 정제된 짧은 라벨뿐이다. */
const SRC_KEY = 'funnel_src';
/**
 * 공유 링크 귀속 토큰. **개인 식별자가 아니다** — 부모가 만든 링크의 ID이지
 * 방문자의 신분증이 아니라, "이 결제가 어느 링크에서 왔나"만 답한다.
 * 서버는 이 토큰을 저장하지 않는다(share id로 바꿔 넣는다 — 토큰은 책을 여는 비밀이다).
 */
const REF_KEY = 'funnel_ref';

/**
 * 유입 출처 라벨을 세션에 기억한다. **랜딩에서 한 번만** 부른다.
 *
 * ## 왜 이게 개인정보가 아닌가 (이 설계의 존립 근거)
 * 개인을 추적하는 게 아니라 **카운터를 광고별로 쪼개는 것**이다.
 * `landing_view` 하나를 세던 것을 `landing_view__insta` / `landing_view__kakao`로 나눠 셀 뿐,
 * "누가 어디서 왔다"는 어디에도 저장되지 않는다. 저장되는 행은 여전히 `(날짜, 단계, 숫자)`다.
 * 🔴 [2026-10-16 정정] 종전엔 처리방침의 "추적 도구 미사용"과 충돌하지 않는다고 적었다.
 * 그 문구는 **메타 픽셀 설치로 없어졌고**, 인용한 줄 번호도 이미 낡아 있었다. 그래도 이 설계의
 * 존립 근거는 그대로다 —
 * 쿠키도 기기 식별자도 심지 않는다.
 *
 * ## 왜 이렇게까지 좁게 정제하나
 * 이 값이 **DB 컬럼이 아니라 단계 이름의 일부**가 되기 때문이다. 임의 문자열을 허용하면
 * ①카디널리티가 폭발해 대시보드가 못 읽게 되고 ②URL로 아무 문자열이나 DB에 밀어넣는
 * 경로가 열린다. 서버 RPC도 `^[a-z0-9_]{1,40}$`로 이중 검증하지만, 여기서 먼저 막는다.
 *
 * 사용법 — 광고 링크를 `littletale.co.kr/?src=insta`로 만들면 된다.
 */
export function captureFunnelSource(search: string): void {
  try {
    const raw = new URLSearchParams(search).get('src') ?? new URLSearchParams(search).get('utm_source');
    if (!raw) return;
    let clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    if (!clean) return;
    // [2026-10-10 Aside] 광고 꼬리표인데 광고 클릭 표시(fbclid)가 없다 — 메타 검토·링크 미리보기로 보고 따로 센다(`AD_NO_CLICK_TAG`).
    if (isPaidAdTag(clean) && !new URLSearchParams(search).get('fbclid')) clean = AD_NO_CLICK_TAG;
    // 먼저 기록된 출처를 이긴다 — 세션 중 링크를 다시 타도 최초 유입이 진실이다.
    if (sessionStorage.getItem(SRC_KEY)) return;
    sessionStorage.setItem(SRC_KEY, clean);

    // 공유 귀속 토큰도 같은 자리에서 줍는다(`?src=share&ref=<token>`).
    // 출처와 함께 와야 의미가 있으므로 같은 가드 안에 둔다.
    const ref = new URLSearchParams(search).get('ref');
    if (ref && /^[A-Za-z0-9_-]{16,128}$/.test(ref)) sessionStorage.setItem(REF_KEY, ref);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}

/** 이 세션을 데려온 공유 링크 토큰. 없으면 undefined. 결제 발급 때 서버로 넘긴다. */
export function funnelReferral(): string | undefined {
  try {
    return sessionStorage.getItem(REF_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * [결제 귀속 2026-10-06] `export`가 된 이유: **주문 발급(`createPaymentOrder`)이 같은 값을
 * 써야 한다.** 결제 확정의 출처를 서버가 알 길이 여기 말고 없다 — 출처는 `sessionStorage`에
 * 살고 서버는 그걸 못 본다. 복제해서 쓰지 말 것(두 곳이 다른 답을 내면 귀속이 갈린다).
 */
export function funnelSource(): string {
  try {
    return sessionStorage.getItem(SRC_KEY) ?? 'direct';
  } catch {
    return 'direct';
  }
}

/**
 * 이 방문자의 **시장**. 브라우저 언어에서 읽는다.
 *
 * ⚠️ 개인 식별자가 아니다 — `ko`·`en` 같은 두 글자로 접혀 서버 카운터의 집계 축이 될 뿐,
 * 개인 프로필을 만들 수 없다(기기 지문 수집이 아니다). 목록 밖은 `other`로 접힌다.
 *
 * 왜 "책 언어"가 아니라 브라우저 언어인가: 퍼널의 앞쪽(방문·시작·이탈)은 **책이 생기기
 * 전에** 일어나므로 그때 쓸 수 있는 시장 신호가 이것뿐이다. 책 언어가 진짜로 필요한
 * 지표(언어별 저작 폴백률)는 **서버가 책을 만들 때** 직접 싣는다(generate-story-pages).
 */
function funnelMarket(): string {
  try {
    return (navigator?.language ?? '').toLowerCase().split(/[-_]/)[0] || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * 지금 이 브라우저가 속한 **실험군**. 활성 실험이 없으면 `'none'`.
 *
 * 호출부(`trackFunnel(stage)`)는 실험의 존재를 모른다 — 알아야 한다면 실험을 켤 때마다
 * 계측 호출 30곳을 고쳐야 하고, 한 곳만 놓쳐도 그 단계가 실험에서 빠져 퍼널이 어긋난다.
 * 배정·판정 규칙은 `experiments.ts`가 단일 소스다(테스트 동반).
 */
function funnelVariant(): string {
  try {
    const today = new Date().toISOString().slice(0, 10);
    return assignedArm(
      activeExperiment(today),
      typeof localStorage !== 'undefined' ? localStorage : null,
      Math.random(),
    );
  } catch {
    return 'none';
  }
}

/**
 * 화면이 «이 브라우저는 어느 군인가»를 물을 때 쓴다 — **계측이 찍는 값과 같은 함수**다.
 * [2026-09-17] 랜딩 가격 실험(`LANDING_PRICE_EXPERIMENT_ID`)이 첫 소비자. 화면이 따로 뽑으면
 * 계측의 `variant`와 어긋나 «price 문구를 본 사람이 control로 집계»되는 사고가 나므로,
 * 배정은 언제나 이 한 경로다. 활성 실험이 없으면 `'none'` — 화면은 현행 문구를 그린다.
 */
export function experimentArm(): string {
  return funnelVariant();
}

/**
 * @param dedupKey 세션 1회 가드의 키를 단계 이름 대신 이 값으로 잡는다.
 *   **서로 배타적인 단계 묶음**에만 쓴다 — 지연 버킷(`lat_library_fast|slow|vslow`)처럼
 *   한 세션이 그중 정확히 하나에만 들어가야 비율의 분모가 성립하는 경우다.
 *   버킷마다 잠그면 콜드(slow)와 웜(fast)이 **둘 다** 기록돼 분모가 부풀고,
 *   "몇 %의 세션이 빨랐나"에 답할 수 없게 된다. 생략하면 종전대로 단계 이름이 키다.
 */
/**
 * [2026-10-10 지시서 1-2] 1분 책 결제창은 로그인 전(`quick_lock_shown`)과 로그인 뒤(`paywall_shown`) 두 이름으로 쏜다 —
 * 카카오 왕복 한 번에 둘 다 나가면 합칠 때 한 사람이 둘로 센다. 둘이 이 키를 같이 써서 **세션에 하나만** 나간다.
 */
export const QUICK_PAYWALL_DEDUP = 'quick_paywall_seen';

/** 샘플을 세 장 넘게 읽은 세션 표식 — `demo_then_start`를 잇는 데만 쓴다(PII 아님). */
const DEMO_READ_MARK = 'lt_demo_read_session';

export function trackFunnel(stage: ClientFunnelStage, dedupKey?: string): void {
  try {
    if (typeof navigator !== 'undefined' && isAutomatedVisitor(navigator.userAgent ?? '', navigator.webdriver === true)) return;
    if (stage === 'demo_read') {
      try { sessionStorage.setItem(DEMO_READ_MARK, '1'); } catch { /* noop */ }
    }
    if (stage === 'story_start_clicked') {
      try { if (sessionStorage.getItem(DEMO_READ_MARK) === '1') trackFunnel('demo_then_start'); } catch { /* noop */ }
    }
    /* [2026-10-09 편집장] 운영자 기기는 세지 않는다(`internalAccount.ts`) — 합계 카운터라 나중에 못 뺀다. */
    if (isInternalDevice()) return;
    /* [2026-10-09 정합 감사] 로컬 개발 서버·Vercel 미리보기는 실서비스 카운터에 올리지 않는다. */
    if (isNonProductionHost()) return;
    // 세션 1회 가드 — sessionStorage에 단계 이름 플래그만 남는다(PII 아님).
    // 차원은 한 세션 안에서 변하지 않으므로 단계 이름만으로 키를 잡는다.
    const key = SENT_KEY_PREFIX + (dedupKey ?? stage);
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
    /* [2026-10-13 «머묾 122%»] 꼬리표 없이 첫 화면을 센 창이 나중에 광고 링크를 타면, 방문은 «직접»에 머묾은 광고에 붙었다.
       첫 화면을 센 순간의 출처로 잠근다 — «먼저 기록된 출처가 이긴다»를 꼬리표 없는 방문에도 지킨다. */
    if (stage === 'landing_view' && !sessionStorage.getItem(SRC_KEY)) sessionStorage.setItem(SRC_KEY, 'direct');

    void (async () => {
      /* 운영자 계정 세션이면 보내지 않고 기기에 표식을 남긴다(이후 익명 방문도 안 센다) — 판정은 `internalAccount.ts`.
         이 파일은 식별자를 다루지 않는다(PII 0 계약 — `clientFunnelWiring.test.ts`). */
      if (await isInternalSession()) return;
      /**
       * 🔴 [2026-10-16 · 메타 픽셀] 광고 최적화 신호를 **여기서** 함께 쏜다.
       *
       * 이 한 줄의 **자리가 계약이다.** 위의 가드 다섯(봇 · 내부 기기 · 로컬/프리뷰 ·
       * 세션 1회 · 내부 **계정**)을 전부 통과한 뒤라야 한다. 특히 바로 윗줄
       * `await isInternalSession()` **뒤**여야 내부 계정의 행동이 메타로 새지 않는다 —
       * 그 판정만 async 라 위로 올리면 조용히 샌다. `metaPixelWiring.test.ts` 가 순서를 쥔다.
       *
       * 호출부마다 달지 않은 이유: 그러면 이 다섯을 **다시 구현**해야 하고 두 곳이 어긋난다
       * (C27·C33 — 이 리포가 세 번 물린 축). 보내는 것은 **표준 이벤트 이름 하나**뿐이고
       * 단계 이름·식별자·아이 정보는 **아무것도 싣지 않는다**(`metaPixel.ts` 참조).
       */
      /* 🔴 [1차 검수] `try/catch` 가 **필수**다. 이 호출은 정본 퍼널 전송 **앞**에 있어서,
         광고차단기나 확장 프로그램이 `fbq` 를 깨뜨려 던지면 **우리 카운터까지 막힌다** —
         게다가 아래 `.catch` 가 세션 1회 키를 지워 매번 재시도한다. 이 파일 머리의
         「본 흐름 불가침」 계약 위반이었다. 광고 신호 하나가 정본을 볼모로 잡지 않는다. */
      try { trackMetaStage(stage); } catch { /* 광고 신호는 실패해도 본 흐름을 막지 않는다 */ }
      /**
       * [차원화 2026-08-04] 옛 코드는 `landing_view__insta`처럼 **단계 이름에 출처를
       * 이어 붙여** 보냈다. 파서가 `__`를 하나만 읽으므로 유입경로와 실험군을 동시에
       * 실을 수 없었다(설계 §3). 이제 축을 각자 보낸다.
       *
       * `hour`를 클라가 보내는 이유: 서버 이벤트는 서버 시각이 진실이지만, 이 호출은
       * 사용자의 행동 시각이 진실이다. 다만 **UTC로 보낸다** — 로컬 시각을 보내면
       * 시장별로 다른 시계가 한 컬럼에 섞여 시간대 차트가 무의미해진다.
       */
      const { error } = await supabase.functions.invoke('track-funnel', {
        body: {
          stage,
          hour: new Date().getUTCHours(),
          source: funnelSource(),
          market: funnelMarket(),
          variant: funnelVariant(),
        },
      });
      // 실패하면 세션 1회 플래그를 **되돌린다** — 안 그러면 이 세션에서 영영 재시도가 없다.
      // (옛 코드가 "세션 대기 실패"에만 걸던 되돌리기를 **전송 실패 전반**으로 넓힌다.
      //  레이트리밋 429·일시적 네트워크 오류도 이제 재시도 여지를 남긴다.)
      if (error) sessionStorage.removeItem(key);
    })().catch(() => {
      // 던져서 빠져나온 경로에서도 플래그를 남기지 않는다 — 계측은 본 흐름을 죽이지 않되,
      // 조용한 영구 유실도 만들지 않는다. (`.catch`로 쓰는 이유: 런칭 가드가 요구하는
      //  rejection 처리 형태이고, onOk가 던져도 함께 잡는다 — `launchCriticalGuards` 위험5.)
      try { sessionStorage.removeItem(key); } catch { /* noop */ }
    });
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
