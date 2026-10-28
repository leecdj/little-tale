/**
 * clientFunnelStages.ts — 클라이언트가 보고할 수 있는 퍼널 단계의 **닫힌 목록**.
 *
 * 왜 화이트리스트인가: 기존 퍼널 단계는 전부 서버가 자기 실행 중에 스스로 기록한다
 * (`bumpFunnel` 호출부 = Edge 내부). 그런데 결제 전환의 결정적 3단계는 **서버를 거치지
 * 않는 프런트 이벤트**라 그 방식으로는 영원히 관측되지 않는다:
 *   - 페이월을 봤는가         → 모달 오픈은 클라 상태 변화일 뿐
 *   - 계정을 만들었는가       → `supabase.auth.updateUser` 직접 호출(우리 Edge 경유 아님)
 *   - 결제를 시작했는가       → mock 모드에선 `create-payment-order`조차 안 부른다
 * 그래서 클라가 단계 이름을 보내는 경로를 하나 연다. 열되, **아무 문자열이나 못 넣게**
 * 서버가 목록을 소유한다(클라 문자열 미신뢰 — submit-survey와 같은 원칙).
 *
 * PII 0 계약(funnelCounter.ts와 동일): 이 목록의 원소는 단계 이름뿐이다. 유저ID·스토리ID·
 * IP를 이 경로에 실을 수 없고, 실으려면 이 파일을 고쳐야 하므로 리뷰에 걸린다.
 */

/** 클라이언트가 보고 가능한 단계 — 이 목록 밖은 전부 거부한다. */
export const CLIENT_FUNNEL_STAGES = [
  /**
   * 랜딩(`/`)을 봤다 = **퍼널 전체의 분모**.
   * 여기가 없으면 최상단이 `chat_q1`이라 "랜딩까지 왔다가 시작도 안 한" 이탈이 통째로 안 보인다
   * (수익화 감사 MON-P1-001 · 계측 설계). 세션당 1회라 대략 세션 수에 대응한다.
   */
  "landing_view",
  /**
   * [2026-10-08] 랜딩 첫 화면의 시작 버튼을 눌렀다. `landing_view`와 `story_start_clicked`(폼 **끝**) 사이가
   * 통째로 비어 «첫 화면 탓인지 폼 탓인지»를 가를 수 없었다 — 이 단계와 아래 `creation_form_started`가 그 칸이다.
   */
  "landing_cta_clicked",
  /**
   * [2026-10-11 별 퀘스트 계측 — 편집장 «1분/15분은 랜딩 버튼에서도, 마지막 ★4에서도 고르는데 다 합쳐져 있다 · 4단계 어디서 그만두나 안 보인다»]
   * landing_cta_quick / landing_cta_together = 어느 랜딩 버튼으로 퀘스트를 열었나(상단 «만들기» 등 그 외 입구는 landing_cta_clicked만).
   * quest_place_picked = ★2 장소 고름 · quest_hero_done = ★3 주인공·이름을 정하고 «다음» · quest_mode_switched = ★4에서 들어온 버튼과 다른 길을 고름.
   * ★1 = creation_form_started, ★4 = story_start_clicked(+ quick/together_mode_chosen).
   */
  "landing_cta_quick",
  "landing_cta_together",
  "quest_place_picked",
  "quest_hero_done",
  "quest_mode_switched",
  /** [2026-10-11] 15분 챗이 끝나 책 화면으로 넘어갔다 — `quick_book_ready`의 짝. */
  "together_book_ready",
  /** [2026-10-11] 들어온 버튼 × ★4에서 고른 길 2×2(qq·qt·tt·tq). */
  "quest_pick_qq",
  "quest_pick_qt",
  "quest_pick_tt",
  "quest_pick_tq",
  /**
   * [2026-10-12 편집장 «읽기만 하고 안 넘어간다 — 어디서 그만 읽나»] 랜딩 칸이 화면에 절반쯤 들어왔다(세션 1회).
   * 샘플 책 → 문제 칸 → 대화 카드 → 가격 순서로 «몇 명이 여기까지 내려왔나»를 센다.
   */
  "landing_seen_samples",
  "landing_seen_problem",
  "landing_seen_how",
  "landing_seen_price",
  /** [2026-10-13 L10] «바쁜 날은 1분, 주말엔 아이와 15분» 두 방법 칸. */
  "landing_seen_ways",
  /**
   * [2026-10-09 데이터 정합 감사] 랜딩 **안쪽**의 세 칸 — 방문과 시작 버튼 사이가 통째로 비어 있었다.
   * 광고 방문 99%가 시작을 안 누르는데, «바로 나갔나 / 둘러보다 나갔나 / 데모까지 보고 나갔나»를
   * 가를 수 없어 처방(첫 화면 vs 데모 vs 폼)을 못 정했다.
   *   landing_engaged = 10초 머물렀거나 첫 화면 아래로 내려갔다(GA4 «참여 세션»과 같은 자).
   *   demo_opened     = 샘플 동화책을 열었다.
   *   demo_read       = 샘플 동화책을 세 장 이상 넘겼다.
   */
  "landing_engaged",
  "demo_opened",
  "demo_read",
  /** [2026-10-10 마케팅 지시서 4절] 샘플을 세 장 넘게 읽은 세션이 시작을 눌렀다(클라가 같은 세션에서 이어 보낸다). */
  "demo_then_start",
  /** [2026-10-08] 시작 폼에 처음 손을 댔다 — 테마 먼저 흐름에선 1단계 테마 고르기, 아니면 이름·모습 입력. 폼 자체의 이탈 분모. */
  "creation_form_started",
  /**
   * [2026-10-09 랜딩 한 단계 시작] 이름 칸에 처음 적었다(세션 1회). `creation_form_started`(테마 탭) →
   * `name_entered` → `story_start_clicked`로 «테마에서 / 이름에서 / 시작 직전에» 나갔는지를 가른다.
   */
  "name_entered",
  /**
   * [2026-10-09 부모 1분 모드] 주인공 카드에서 고른 입구 — A(지금 바로 동화 받기) / B(아이와 함께 만들기).
   * 둘의 비가 «부모가 어느 쪽을 원하나»의 첫 답이다. `quick_book_ready` = A의 책이 조립돼 책 화면으로 넘어감.
   */
  "quick_mode_chosen",
  "together_mode_chosen",
  "quick_book_ready",
  /**
   * [2026-10-09 페이월 계측] 결제 벽 «안쪽» — 종전엔 `paywall_shown` → `payment_started` → `payment_confirmed`뿐이라
   * 시트를 열고 곱셈 확인에서 나갔는지, 확인은 풀고 결제 버튼 앞에서 나갔는지 갈리지 않았다.
   * `quick_lock_*` = 부모 1분 모드의 «로그인하고 이어 보기» 안내창(보임 / 로그인 누름).
   */
  "checkout_opened",
  "checkout_gate_passed",
  "quick_lock_shown",
  "quick_lock_login",
  /**
   * "만들기"를 눌렀다 = **챗 진입 시도**. 랜딩과 chat_q1 사이의 잃어버린 분모.
   * 로그인 게이트(`chatEntryGate.ts`) 판정 **전**에 찍는다 — 게이트가 켜지든 꺼지든
   * 같은 뜻이어야 게이트 도입 전후를 비교할 수 있다.
   */
  // [2026-10-09 ADR-0067] 이제 두 입구(A 1분 · B 챗)를 모두 센다 — 퍼널 분모가 같아야 둘을 비교한다. 챗 진입만 보려면
  // together_mode_chosen을 쓴다(story_start_clicked → chat_q2 비율은 A만큼 낮게 나온다).
  "story_start_clicked",
  /**
   * 로그인 게이트가 로그인 화면으로 보냈다. `story_start_clicked` 대비 비율이 **게이트 비용**이다.
   * 이게 없으면 "챗 시작이 줄었다"를 게이트 탓인지 다른 이유인지 영영 구분 못 한다.
   */
  "chat_gate_blocked",
  /**
   * 로그인 왕복 후 돌아와 시작 의도가 복원됐다(`pendingStoryStart`).
   * `chat_gate_blocked` 대비 비율 = **게이트 회수율**. 낮으면 게이트가 이탈을 만든 것이다.
   */
  "chat_gate_returned",
  /**
   * [Q3 챗 페이월 2026-08-30] 챗 중(Q4+) 결제 게이트 3단. 클라 쪽 근거는
   * `src/lib/funnelClient.ts`의 같은 이름 주석이 원본이다.
   *
   * 왜 아래 `paywall_shown`과 합치지 않나: 그건 **미리보기를 다 본 뒤**에 뜨는 페이월이고
   * (분모=`preview_reached`, 아이가 이야기를 손에 쥔 뒤 결제를 청하는 모델), 이건 그
   * 반대 시점 — 아이가 아직 이야기를 만드는 **챗 한복판**(Q4 답변 시도)에서 멈춰 세운다.
   * 시점이 정반대인 두 페이월 모델을 한 카운터로 합치면 "어느 쪽이 전환에 기여했나"를
   * 영원히 가를 수 없게 된다.
   *
   *   shown       : 결제 화면이 떴다 = 이 페이월의 분모
   *   gate_passed : [Fix round 2 정정 2026-08-30] 부모 게이트(간단한 산수 문제)를 통과해
   *                 결제 버튼이 드러났다 — 아직 결제 전이다(실제 결제는 `payment_confirmed`가
   *                 잡는다). `shown` 대비 비율이 게이트 난이도의 실측치다.
   *   dismissed   : 결제 없이 닫았다(뒤로가기 등) — `shown - gate_passed`의 정체를 직접 센다
   *
   * ⚠️ `gate_passed`·`dismissed`는 결제 화면이 아직 어디에도 마운트되지 않아(후속 태스크에서
   *    붙는다) 이번 배포에서는 발화하지 않는다. 그래도 셋을 지금 함께 올리는 이유는 이 목록과
   *    `src/lib/funnelClient.ts`의 `ClientFunnelStage`가 어긋나면 조용히 400이 되기
   *    때문이다(2026-08-01 실사고와 같은 모양) — 나중에 하나씩 추가하면 그때마다
   *    두 파일을 함께 고치는 걸 잊을 위험이 반복된다.
   */
  "chat_paywall_shown",
  "chat_paywall_gate_passed",
  "chat_paywall_dismissed",
  /**
   * [ADR-0053] **페이월 안의 로그인 단계.** 벽을 하나로 합친 것이 실제로 이득이었는지는
   * 이 둘 없이는 영원히 못 가린다:
   *   `login_started / chat_paywall_shown` = **로그인 요구가 먹는 비용**
   *   `login_done / login_started`         = 왕복 완주율(카카오 리다이렉트가 삼키는 몫)
   * ⚠️ `chat_paywall_gate_passed`(부모 게이트)와 **다른 축**이다. D2 순서에서 로그인이
   *    게이트 **앞**이므로 두 값을 합치면 어느 벽이 깎았는지 구분할 수 없다.
   */
  "chat_paywall_login_started",
  "chat_paywall_login_done",
  /** 결제 모달이 열렸다 = 유저가 지갑 앞에 섰다. 가입 벽 손실의 **분모**. */
  "paywall_shown",
  /** 익명 → 이메일 계정 업그레이드 성공. 가입 벽을 **통과한** 수. */
  "account_created",
  /** 결제 실행 직전(어른확인·약관 통과 후). 결제창까지 **도달한** 수. */
  "payment_started",
  /**
   * 🔴 [ADR-0068 · T3 2026-10-15] 「계정당 한 권 무료」의 여섯 칸 중 **클라가 보고하는 넷**.
   * 나머지 둘 = `paywall_seen`(합성) · `free_book_claimed`(서버가 찍는다).
   * PII 0 계약은 그대로 — 단계 이름뿐이고 계정·스토리는 싣지 않는다.
   */
  /** 무료 칸이 화면에 떴다 — 발급의 **분모**. */
  "free_book_offered",
  /** 무료를 약속했는데 **못 받았다**(402). 상한이 작동하는지 + 낙관적 약속이 깨지는 빈도. */
  "free_book_blocked",
  /** 무료를 **이미 쓴** 계정이 결제 화면을 다시 봤다 — 두 번째 책의 분모. */
  "second_book_paywall",
  /**
   * [2026-10-18 리드 마그넷] `/parenting-test` 「당신은 상위 몇 % 엄마인가요?」 — 광고 진입 상품의 퍼널.
   * 편집장이 광고비를 쓰기 전에 보겠다고 한 다섯 지표가 각각 자기 칸을 가진다:
   *   ptest_view        화면을 봤다(시작률의 분모)
   *   ptest_started     첫 문항에 답했다(시작률)
   *   ptest_done        리포트가 떴다(완주율)
   *   ptest_cta_clicked 리포트의 체험 버튼을 눌렀다(결과 페이지 전환율) → 이후는 랜딩의 기존 단계가 잇는다
   *   ptest_type_*      어느 유형이 나왔나 — 테스트가 변별하는지(한 유형에 몰리면 문항을 고친다)
   * PII 0 계약 그대로 — 답·점수·연락처는 싣지 않는다(연락처는 애초에 받지 않는다, `DEMAND-TESTS.md` M1).
   */
  "ptest_view",
  "ptest_started",
  "ptest_done",
  "ptest_cta_clicked",
  /** [2026-10-22 계기판 B] 결과의 동화 버튼 → 랜딩(퀘스트 시트) 도착. 프런트 `QuestHome` 이 `questHandoff` 를 꺼낼 때 1회. */
  "ptest_landed",
  /** [2026-10-26] 결과의 15분 버튼만 — ptest_cta_clicked 는 두 버튼 합계 그대로(계기판이 합계로 읽는다). */
  "ptest_cta_together",
  /** [2026-10-26 편집장 «리틀테일 랜딩으로 가기»] 결과 → 랜딩(상단 로고 · 맨 아래 «리틀테일 둘러보기»). */
  "ptest_home_clicked",
  /** [2026-10-26 리포트 공유] 결과 끝 공유 칸(카카오톡·인스타 카드·링크) — 받은 사람은 `?src=share` 로 온다. */
  "ptest_shared",
  "ptest_type_care",
  "ptest_type_empathy",
  "ptest_type_effort",
  "ptest_type_autonomy",
  /** [2026-10-18 설계 §5 수용도] 리포트 「맞아요 / 아니에요」 1탭 — 맞아요 70% 미만이면 문안·컷을 고친다. */
  "ptest_fit_yes",
  "ptest_fit_no",
  /**
   * [2026-10-20 · ADR-0070 피봇] `/child-report` 「우리 아이 기질 리포트」 스모크 퍼널 — 프런트 `funnelClient.ts` 의 같은 블록과 한 쌍.
   * 판정 숫자는 `creport_paid`/`creport_view`(수요 원장 P1). PII 0 그대로 — 답·점수·연락처를 싣지 않는다.
   */
  "creport_view",
  "creport_started",
  "creport_done",
  "creport_paywall",
  "creport_paid",
  /* [ADR-0071] 무료 리드 마그넷 → 책 — 리포트의 「아이와 동화 만들기」. */
  "creport_cta_clicked",
  /* [2026-10-21 벤치마크 회신 E5-B·1분 맛보기] 카카오 1탭 잠금 · 보조 책 버튼. */
  "creport_cta_quick",
  /** [2026-10-22 계기판 B] 기질 결과 → 랜딩 도착(위와 같은 자리). */
  "creport_landed",
  "creport_home_clicked",
  "creport_shared",
  "creport_gate_shown",
  "creport_login_clicked",
  "creport_unlocked",
  "creport_type_explorer",
  "creport_type_pioneer",
  "creport_type_artist",
  "creport_type_observer",
  "creport_fit_yes",
  "creport_fit_no",
  // ── [동기화 2026-08-01] 아래는 클라(`src/lib/funnelClient.ts`)가 이미 쏘고 있었는데 이 목록에
  //    없어서 **전부 400 "unknown stage"로 거부**되던 단계들이다. `trackFunnel`이 실패를 삼키므로
  //    계측이 있는 줄 알고 0건이 쌓였다. 클라 목록과 이 목록은 **한 쌍**이다 — 한쪽만 고치지 말 것.
  /** 미리보기 **도달**(표지가 실제로 화면에 뜬 시점). 페이월 앞의 진짜 분모. */
  "preview_reached",
  /** [ADR-0042] 게임 제안(분모)·사전 거절. `game_started`·`game_skipped`와 함께 읽는다. */
  "game_offered",
  "game_declined",
  /** 게임 시작·건너뛰기. `game_skipped`가 `game_started`에 육박하면 게임이 방해물이라는 뜻. */
  "game_started",
  "game_skipped",
  /**
   * [게임 감사 2026-08-02 · GAM-P0-001] 게임을 **끝까지 했다**.
   *
   * 왜 필요한가: 지금 게임 계측은 시작·건너뛰기 둘뿐이라 **완주율을 셀 수 없다.**
   * `started - skipped`로는 안 된다 — 게임 도중 이탈(앱 종료·새로고침)이 둘 중 어디에도
   * 안 잡혀서 그 차이가 조용히 완주로 계산된다. 완주는 자기 이벤트가 있어야 한다.
   *
   * 이 숫자가 먼저 필요한 이유: 감사는 24슬롯 전부가 DILUTER라고 판정했고(결과가 이야기로
   * 0 반영), 그 처방은 **24슬롯 × 팔레트 에코 재저작**이다. 완주율을 모르는 채로 그 저작을
   * 시작하면, 아이 대부분이 건너뛰는 구간에 편집장의 시간을 쏟게 된다. 저작 전에 잰다.
   */
  "game_cleared",
  /**
   * [2026-08-06] 게임이 **오류로 조용히 건너뛰어진** 세션 — 렌더 예외·청크 로드 실패(재배포
   * 직후 구버전 탭의 404 포함)로 GameErrorBoundary가 게임을 포기하고 이야기를 이었다.
   * `game_skipped`(아이의 선택)와 다른 축 — 이건 우리 잘못의 몫이라 따로 세야 경보가 가능하다.
   */
  "game_error_skipped",
  /**
   * [진입 시연 2026-08-13] **아이가 조작을 시작했는가** / 그 시작이 **늦었는가**.
   *
   * 온보딩 큐 수정(3.4초 컷 제거)과 진입 시연을 넣었는데 효과를 판정할 수단이 없었다.
   * `started/skipped/cleared` 셋은 "손을 댔는가"를 못 본다 — 아무것도 안 하다 시간 상한으로
   * 끝난 판이 `cleared`로 들어온다.
   *   first_input / started      = 조작 개시율 (1에서 빼면 손도 못 댄 비율)
   *   input_late  / first_input  = 늦게 시작한 비율 = 당황의 대리 지표
   * 둘을 나눠 세는 이유는 처방이 다르기 때문이다 — 개시율이 낮으면 시연이 안 통한 것이고,
   * late만 많으면 시연은 통했으나 느린 것이다.
   */
  "game_first_input",
  "game_input_late",
  /**
   * [부록 감사 2026-08-06 · ANL-P0-003] 부록(낱말놀이) 3단.
   *
   * 왜 필요한가: 부록은 **유료 전용 가치이자 무료 1장 = 전환 후크**라는 두 역할을 동시에
   * 지는데, 지금 계측이 **한 줄도 없다**(`grep -rn "trackFunnel" src/components/appendix/` → 0건).
   * 그래서 무료 1장을 몇 명이 열고 몇 명이 끝내는지, 끝낸 사람이 결제로 갔는지 하나도 모른다.
   * 24개 미니게임은 시작·건너뛰기·완주 셋을 갖는데(`game_*`) 부록만 눈이 없다.
   *
   * 셋으로 나눈 이유는 `game_cleared` 신설 때와 같다 — **완주를 뺄셈으로 대체할 수 없다.**
   *   opened       : 부록 1장에 도달했다 = 부록 퍼널의 분모
   *   slot_cleared : 한 장을 끝냈다 = 활동 자체가 재미있는가
   *   finished     : 마지막 장까지 갔다 = 네 장이 하나의 여정으로 성립하는가
   * `opened` 대비 `finished`가 낮으면 장수가 많은 것이고, `opened`가 낮으면 진입이 문제다 —
   * 이 둘을 가르지 못하면 다음 개편도 또 감으로 하게 된다.
   *
   * ⚠️ 세션 1회 가드(`trackFunnel`)라 **슬롯별로는 안 갈린다.** 어느 장이 어려운지는 이 셋으로
   *    알 수 없다 — 그건 분모가 서고 난 다음 문제다(단계 이름에 슬롯 번호를 실으면 PII 0 계약과
   *    무관하게 목록이 폭발한다).
   */
  "appendix_opened",
  "appendix_slot_cleared",
  "appendix_finished",
  /**
   * [「낱말놀이 2 → 토론 2」 2026-10-01] 토론 첫 쪽 **도달**. `appendix_opened`가 분모다.
   *
   * ⚠️ 이 줄이 없으면 서버가 400 "unknown stage"로 거부하고 `trackFunnel`이 그 실패를 삼켜
   *    **«계측이 있는 줄 알고 0건»**이 쌓인다(2026-08-01에 실제로 그랬다 —
   *    `appendixFunnelWiring.test.ts` 머리말). 클라 유니온과 이 목록은 한 쌍이다.
   * ⚠️ **배포가 반영이다**(절대룰 #3) — 이 파일은 `_shared`라 `track-funnel`을 다시 배포해야
   *    새 단계가 통과한다. 그 전까지 `talk_opened`는 400으로 떨어진다.
   */
  "talk_opened",
  /** 결제 후 가치 실현. 둘 다 0이면 "샀는데 아무도 안 쓴다" = 환불·불만의 선행 신호. */
  "share_created",
  "pdf_downloaded",
  /** 사용자에게 실패가 **보인** 순간. 3rd-party 에러 트래킹이 0건이라 유일한 체감 실패 신호. */
  "error_shown",
  /** 사용자가 **직접 누른** 재시도 = 결과물이 마음에 안 들었다는 암묵적 품질 신호. */
  "image_retry_clicked",
  /**
   * [2026-08-01] 힌트 카드가 **그림 없이**(글리프 폴백) 렌더된 세션.
   * `choiceCardArt`는 optionId가 있으면 언제나 이미지를 돌려주므로, 이게 오른다는 건
   * 선택지가 팔레트 저작본이 아니라 **폴백**(`companionFallbackChoices`·`DEFAULT_CHOICE_OPTIONS`)
   * 이었다는 뜻 — 그림 결손이 아니라 **챗 턴이 폴백으로 떨어졌다**는 신호다.
   */
  "hint_card_art_missing",
  /**
   * [운영 계기판 2026-08-04] 실패를 **종류별로** 센다.
   *
   * 왜 `error_shown` 하나로 부족한가: 그 단계는 코드 전체에서 한 곳(PreviewStory PDF 저장
   * 실패)에서만 발화하고, 발화해도 **무슨 실패인지 구분이 없다**. 로그인이 통째로 깨져도
   * 계기판에는 `error_shown: 3`만 뜬다 — 로그인인지 결제인지 그림인지 알 수 없으니
   * 경보를 울릴 수도 없다. 3rd-party 에러 트래킹이 0건인 상태에서 이 다섯이 유일한 눈이다.
   *
   * 심각도는 DB(`admin_error_feed`)가 정한다 — 여기서 정하면 화면·알림 두 곳에서 갈린다.
   * `err_login`·`err_payment`는 critical(돈과 계정이 막힌다), 나머지는 warning.
   *
   * ⚠️ PII 0 유지: 에러 **메시지를 싣지 않는다.** 메시지엔 이메일·스토리ID가 섞여 들어올 수
   * 있고, 이 카운터는 처리방침 "추적 도구 미사용"의 존립 근거를 공유한다. 종류만 센다.
   */
  "err_login",
  "err_payment",
  "err_image",
  "err_book",
  /**
   * [2026-08-04] **BGM이 죽었다가 복구 경로를 탔다** — 모바일 "노래만 안 들린다"의 유일한 눈.
   *
   * 왜 자기 이벤트가 필요한가: 같은 증상이 2026-07-30에 한 번 진단·수정되고 "해소"로
   * 선언됐다가(커밋 `772aa9ae`) 돌아왔다. 그 왕복 내내 판정 수단은 **편집장의 귀** 하나였다 —
   * 재현 조건(iOS 오디오 세션 강등)이 실기기·타이밍 의존이라 개발자가 재현할 수 없기 때문이다.
   * 이 카운터가 0에 수렴하는지가 이번 수정의 검증 가능한 성공기준이고, 남아 있으면
   * **아직 못 막은 경로가 있다**는 뜻이다(귀로는 그 구분이 안 된다).
   *
   * PII 0: 세션당 1회, 값은 이 이름 하나. 어느 기기·어느 책인지는 싣지 않는다.
   */
  "bgm_silence_recovered",
  /**
   * [미리보기 봉투 2026-08-04 · 편집장 결정 5-A] 티저 오퍼 3단 — 무료→유료 퍼널의 **첫 후크**.
   *
   * 왜 지금 필요한가: 이 자리의 UI를 말풍선에서 봉투로 바꿨는데(결정 1-E), 지금까지 이 구간엔
   * 계측이 **하나도 없었다**. `preview_reached`는 결제 후 미리보기 화면 도달이라 이 오퍼와
   * 다른 사건이다. 즉 종전에는 "오퍼를 보고 몇 명이 그림을 봤나"를 셀 수단이 없었고,
   * 그래서 UI를 바꿔도 좋아졌는지 나빠졌는지 판정할 수 없었다. A/B를 돌릴 트래픽이 없어
   * 채택은 눈으로 하되(5-A), 판정 근거는 런칭 후 이 셋이 만든다.
   *
   * 읽는 법: `offered`가 분모, `opened`가 분자(= 그림을 실제로 본 아이).
   * `opened` 대비 `preview_reached`(결제 후 도달)가 후크의 최종 효율.
   *
   * ⚠️ [결정 1-C 2026-08-05] 선택 단계를 없앴다 — 편지는 탭 없이 도착하고 스스로 열린다.
   *    그래서 "탭하지 않은 침묵"이라는 위험이 사라진 대신, `offered - opened`의 정체가
   *    **생성 실패**로 바뀌었다. 그 몫을 `teaser_failed`가 직접 센다.
   *    `teaser_skipped`는 발사되지 않지만 목록에 **남긴다** — 캐시된 옛 번들이 아직 쏘고 있고,
   *    여기서 빼면 그 요청이 400 "unknown stage"가 된다(2026-08-01 실사고와 같은 모양).
   *
   * PII 0: 세션당 1회, 값은 이 이름들뿐. 어느 아이·어느 이야기인지는 싣지 않는다.
   */
  "teaser_offered",
  "teaser_opened",
  "teaser_failed",
  "teaser_skipped",
  /**
   * [ADR-0045] 주인공 리빌 계측 — 위 `teaser_*` 3종을 **이름만 바꿔 이어받는다.**
   * 편지가 나르는 것이 이야기 티저에서 주인공 초상으로 바뀌었고, 자리도 Q4에서 Q1~Q2로
   * 옮겨갔다. 같은 이름을 재사용하면 계기판의 시계열에서 두 다른 사건이 한 줄로 섞인다.
   *
   * 읽는 법: `offered`가 분모(편지가 도착한 아이), `opened`가 분자(얼굴을 실제로 본 아이),
   * `failed`는 그 낙차 중 **우리 잘못인 몫**(초상 생성이 끝내 실패). 낙차의 나머지는 이탈이다.
   *
   * ⚠️ 옛 `teaser_*`는 위에 **그대로 남긴다** — 캐시된 옛 번들이 아직 쏘고 있고, 여기서 빼면
   *    그 요청이 400 "unknown stage"가 된다(2026-08-01 실사고와 같은 모양).
   *
   * PII 0: 세션당 1회, 값은 이 이름들뿐. 어느 아이·어느 이야기인지는 싣지 않는다.
   */
  "reveal_offered",
  "reveal_opened",
  "reveal_failed",
  /**
   * [페이월 위치 결정 2026-08-13] 미리보기까지 갔는데 **결제 없이 새 이야기를 시작**했다.
   * 클라 쪽 근거·읽는 법은 `src/lib/funnelClient.ts`의 같은 이름 주석이 원본이다.
   *
   * 한 줄 요약: `preview_reached` → `payment_confirmed` 낙차에서 **"그냥 나간 사람"과
   * "다시 챗으로 돌아간 사람"을 가른다.** 처방이 정반대라(무료 구성 vs 생성 상한)
   * 이 둘을 못 가르면 다음 개편도 또 감으로 하게 된다.
   *
   * ⚠️ 이 목록과 `src/lib/funnelClient.ts`의 `ClientFunnelStage`는 **한 쌍**이다.
   *    한쪽만 고치면 400 "unknown stage"로 조용히 버려진다(2026-08-01 실사고).
   */
  "new_chat_after_preview",
  /**
   * [지연 SLI 2026-08-15] 체감 지연을 **버킷 비율**로 센다.
   * 임계·버킷 규칙의 원본은 `src/lib/perfTrackCore.ts`이고, 여기는 그 산출물의 닫힌 목록이다.
   *
   * 왜 `duration_ms` 컬럼이 아닌가: 이 경로는 단계 이름 카운터라 숫자 필드가 없고,
   * 단계 이름은 RPC에서 `^[a-z0-9_]{1,40}$`만 통과한다. 새 테이블을 파는 대신 버킷을
   * 쓰는 것은 타협이 아니라 벤치마크의 원래 모양이다 — LY Corp의 SLI 예시 자체가
   * "임계 내에 완료한 **비율**"이다(퍼센타일 아님). 스키마 변경 0으로 SLO를 걸 수 있다.
   *
   * 읽는 법: `fast / (fast + slow + vslow)` = 그 구간이 빨랐던 **세션 비율**.
   * 중복 제거가 다리 단위라 한 세션은 정확히 한 버킷에만 들어간다(분모가 성립한다).
   *
   * PII 0 계약은 그대로다 — 실리는 것은 구간 이름과 버킷 이름뿐이고 스토리ID·유저ID가 없다.
   *
   * ⚠️ 이 목록 · `src/lib/funnelClient.ts`의 `ClientFunnelStage` · `perfTrackCore.ts` 셋은
   *    **한 벌**이다. 하나만 고치면 400 "unknown stage"로 조용히 버려진다.
   *    `_shared/latencyWiring.test.ts`가 그 셋의 일치를 잠근다.
   */
  "lat_library_fast",
  "lat_library_slow",
  "lat_library_vslow",
  "lat_preview_fast",
  "lat_preview_slow",
  "lat_preview_vslow",
  /** [챗 무음 2026-10-11] 세션에 소리가 났나/왜 안 났나 — 갈래 정의는 `src/hooks/useBubbleSequencer.ts` 의 `reportVoice`. PII 0. */
  "voice_turn_played",
  "voice_silent_fetch",
  "voice_silent_start",
  "voice_silent_circuit",
  "voice_silent_unlock",
  /**
   * [크래시 종류 2026-08-15 · OBS-P0-003] **예상 밖** 실패가 무엇이었는지.
   *
   * 왜 필요한가: 실측에서 실패를 본 세션이 13건인데 종류가 붙은 것은 3건뿐이었다
   * (`error_shown 13` vs `err_login·err_image·err_book` 각 1). **10건은 정체 불명**이고,
   * 그 비율은 런칭 규모에서 그대로 곱해진다 — 첫 사고 때 "무엇이 깨졌나"를 답할 수단이 없다.
   *
   * 위 `err_*`와 **축이 다르다**:
   *   `err_login`·`err_payment`·`err_image`·`err_book` = **우리가 예상한 도메인 실패**(어디서)
   *   `crash_*`                                        = **예상 밖 실패의 종류**(왜)
   * 그래서 접두사를 갈랐다 — 읽는 사람이 두 축을 한 목록에서 구분할 수 있게 하려는 것이다.
   *
   * ⚠️ 초판 주석은 "섞으면 `alertPolicy`의 심각도 규칙이 의도치 않게 걸린다"고 적었는데
   *    **사실이 아니다**(검수 지적). `severityOf`는 접두사가 아니라 `CRITICAL_STAGES`·
   *    `WARNING_STAGES` **배열의 정확한 멤버십**으로 판정한다 — 이름을 `err_render`로 지었어도
   *    배열에 없으면 그냥 info다. 접두사를 가른 이유는 위험 회피가 아니라 **가독성**이다.
   *
   * 심각도는 지금 전부 `info`다(경보 없음). 기준선이 0이라 임계를 걸면 늑대가 되기 때문이고,
   * **승격 조건은 migration `20260815150000` 주석에 못박아 뒀다**(주간 3세션 또는 런칭 첫 주 후).
   *
   * 판정 규칙의 원본은 `src/lib/errorInWorld.ts`의 `failureKind`이고, 아이 문구
   * (`toChildSafeMessage`)와 **같은 정규식 한 벌**을 본다(두 벌이면 어긋난다).
   *
   * 🔴 `crash_chunk`가 따로 있는 이유: 청크 로드 실패 메시지에 "Failed to fetch"가 들어 있어
   *    지금까지 network와 한 칸에 섞였다. **배포가 나가 옛 탭이 깨진 것**과 **아이 회선이
   *    끊긴 것**은 처방이 정반대다(전자는 우리 배포 타이밍, 후자는 사용자 환경).
   *
   * PII 0 계약은 그대로다 — 실리는 것은 종류 이름뿐이고 메시지·스택·URL은 절대 안 나간다.
   *
   * ⚠️ 이 목록 · `src/lib/funnelClient.ts`의 `ClientFunnelStage` · `errorInWorld.FailureKind`
   *    셋은 **한 벌**이다(`_shared/crashKindWiring.test.ts`가 잠근다).
   */
  "crash_render",
  "crash_chunk",
  "crash_network",
  "crash_timeout",
  "crash_congestion",
  "crash_server",
  "crash_unknown",
] as const;

export type ClientFunnelStage = (typeof CLIENT_FUNNEL_STAGES)[number];

/**
 * 유입 출처 접미사 허용 목록 — `landing_view__insta` 처럼 단계를 광고별로 쪼갤 때 쓴다.
 *
 * 왜 목록인가: 접미사는 **DB 카운터 키의 일부**가 된다. 패턴만 검사하면 익명 세션 하나로
 * 임의 문자열을 무한히 밀어 넣어 테이블을 오염시킬 수 있다(이 파일 상단 "서버가 목록을 소유" 원칙).
 * 미등록 출처는 **거부하지 않고 `__other`로 접는다** — 새 광고를 붙였는데 배포를 안 했다고
 * 계측이 통째로 죽으면(방금 그랬다) 목록의 존재 이유가 없어진다.
 */
export const CLIENT_FUNNEL_SOURCES = [
  "insta", "kakao", "naver", "blog", "yt", "band", "cafe", "mom", "x", "fb", "google",
  /**
   * [인스타·스레드 계열 2026-10-06] 🔴 **이 목록은 마케팅 레포 `ops/link.py`의 `SOURCES`와 한 쌍이다.**
   * 링크를 만드는 쪽이 그 파일이고, 받는 쪽이 여기다. 둘은 **같게 맞추지 않는다** — 성질이 다르다:
   *   - 받는 쪽(여기)은 **넓을수록 안전**하다. 값 하나 더 받는 비용이 0이고, 미등록이면 `other`로
   *     접혀 그 채널이 조용히 사라진다.
   *   - 만드는 쪽(`ops/link.py`)은 **좁을수록 안전**하다. 안 적고 쓰면 오타가 그대로 유입된다.
   * 그래서 여기엔 **쓸 계획이 있는 값 전부**를 미리 넣는다. 추가할 때마다 `track-funnel` 재배포가
   * 필요하고(이 목록은 서버 소유 — 이 파일 상단 원칙), 그 재배포를 빠뜨리면 새 채널이 **조용히 0**이 된다.
   *
   * ⚠️ 등록부 실물은 다섯이다(`igbio`·`threads`·`igstory`·`igad`·`share` — 마케팅 레포 Claude 실측
   *    2026-10-06, `ops/link.py:28-34` · `--check` 통과). `igreel`·`igdm`·`cardnews`는 아직 **만드는
   *    쪽에 없다** — 여기 있는 것은 선배선이다.
   * ⚠️ **`igreel` 열이 0인 것은 결함이 아니다**(설계). 릴스 캡션은 링크가 눌리지 않아 릴스를 본 부모는
   *    프로필(`igbio`)을 거치는 것이 유일한 길이고, 마케팅 레포의 캡션 린터가 캡션 링크를 기계로
   *    반려한다(`ops/link.py:28` 주석 · `scripts/check-comment.py:917` A33 — 같은 실측의 진술).
   * ⚠️ **`threads`는 「프로필 링크」만 센다 — 글 본문은 당분간 0이다.** 편집장 확정(2026-10-07
   *    런칭일): 인스타 프로필에 `?src=igbio`, **스레드 프로필에 `?src=threads`** 를 건다.
   *    그래서 이 둘은 런칭 주부터 값이 들어온다. 반면 예약된 스레드 **글 18건에는 링크가 0건**
   *    이고(마케팅 레포 실측 2026-10-06) 본문에 꼬리표를 심는 손이 아직 없다 — 글 유입은
   *    프로필을 거쳐 `threads`로 뭉쳐 들어온다. 둘을 가르려면 그쪽이 본문 링크를 심어야 한다.
   * ⇒ 즉 **런칭 주에 값이 들어오는 출처는 `igbio`·`threads` 둘**이고 나머지 일곱은 받는 자리만
   *    열린 상태다. 그 일곱이 0인 것을 보고 「귀속이 깨졌다」로 읽지 말 것 — 그 오판을 막기 위해
   *    이 줄이 여기 있다. 배포 뒤에도 **`igbio`가 0**이면 그때는 이 파일이 아니라 **유입 요청 축**
   *    (릴스 캡션 16편에 팔로우·프로필 안내가 0건 — 같은 실측)을 먼저 본다.
   * 🔴 `igbio`·`threads`의 **결제** 열은 또 다른 배선에 달려 있다 — 원장의 `funnel_source`
   *    (`20261006090000_payment_order_funnel_source.sql` · `paymentSourceWiring.test.ts`).
   *    이 목록만 고치고 그걸 안 하면 방문은 갈리는데 결제는 전부 `direct`로 쌓인다.
   * 🔴 `igad`는 예산이 0이어도 **뺀다고 이득이 없다** — 광고를 켜는 날 재배포가 한 번 더 들 뿐이다.
   */
  "igbio", "igstory", "igreel", "igdm", "cardnews", "threads", "igad",
  /**
   * [메타 광고 2026-10-06] 10/8~10/15 소재 3~4안 시험(예산 30만원). **소재마다 한 값**이다 —
   * 광고판 단위로 뭉치면 「어느 소재가 데려왔나」를 못 보고, 그걸 보려고 광고를 돌리는 것이다.
   * 관리자 「유입경로」 표가 `GROUP BY fe.source`라 넷이 자동으로 각자 행이 된다.
   *
   * 🔴 처음 요청은 `ad_meta`였는데 **그 값은 영원히 매칭되지 않는다** — 꼬리표 형식이
   *    `^[a-z0-9]{1,12}$`라 **밑줄이 안 들어간다**(클라 `captureFunnelSource`가 영숫자만 남기고
   *    깎는다). 마케팅 쪽이 같은 제약을 짚어 `metaa`~`metad`로 정정했다. 링크도 그 철자 그대로.
   * ⚠️ `igad`와 다른 축이다 — `igad`는 인스타 내부 광고, 이 넷은 메타 광고 관리자에서 돌리는 것.
   */
  "metaa", "metab", "metac", "metad",
  /**
   * [2026-10-09 정합 감사] 메타 광고 3차 소재(속마음·동화) — 목록에 없어 `other`로 접히던 값.
   * 앞으로의 새 꼬리표는 `unregisteredFunnelSource` → `admit_funnel_source`가 자동으로 받는다.
   */
  "t3sok", "t3dong",
  // [2026-10-10 Aside] 광고 꼬리표인데 fbclid 없는 방문(메타 검토·미리보기 추정) — 클라가 붙이는 **시스템 출처**(링크용 아님).
  //   자동 접수 상한(하루 20개)에 밀려 `other`로 접히지 않게 목록에 둔다.
  "adnoclk",
  // [P5] 공유 링크를 타고 들어온 방문. **광고가 아니라 유기적 유입의 분자**라,
  // 다른 출처와 같은 축에 있어야 "결제 1건이 새 방문 몇 명을 만드나"가 계산된다.
  "share",
  /**
   * [2026-10-22 계기판 B] 꼬리표 없이 두 테스트로 들어온 방문 — 테스트 화면이 **시스템 출처**로 붙인다(광고 꼬리표가 있으면 그게 먼저).
   * 출처는 세션 끝까지 따라가므로 이 방문의 책 완성(quick_book_ready)·결제(주문 원장 funnel_source)까지 같은 줄로 이어진다.
   */
  "creport", "ptest",
  /**
   * 🔴 [2026-10-06] **`direct`가 목록에 없어서 「출처 없는 방문」이 `other`로 접히고 있었다.**
   *
   * 클라는 세션에 출처가 없으면 문자열 `'direct'`를 보낸다(`funnelClient.ts` `funnelSource()`).
   * 그런데 그 값이 이 목록에 없어서 `normalizeFunnelSource`가 **형식 검사는 통과시키고
   * 목록 검사에서 `other`로** 접었다. 그래서 두 가지가 한 칸에 섞였다:
   *   - 「출처 표시 없이 들어온 방문」(= 진짜 direct)
   *   - 「미등록 출처로 들어온 방문」(= 오타·배포 누락 — 이 목록이 존재하는 이유)
   * 관리자 화면은 그동안 *"direct는 출처 표시 없이 들어온 방문입니다"*(`AdminDashboard.tsx`)라고
   * 설명해 왔는데, 그 `direct` 행은 **서버 이벤트의 기본값**(`funnelCounter.ts`의 `?? "direct"`)
   * 으로만 쌓이고 있었다 — 즉 화면의 설명과 실제가 달랐다.
   *
   * 결제 귀속(2026-10-06)이 이 구멍을 **눈에 보이게** 만들었다: 주문 원장에 출처를 박기
   * 시작하면 직접 유입 결제가 `other`에, 옛 주문·mock은 `direct`에 쌓여 **같은 채널이 두 열로
   * 갈린다.** 그래서 여기서 닫는다 — 이제 `direct`는 목록의 값이고 접히지 않는다.
   *
   * ⚠️ 런칭 전 쌓인 행은 **옮기지 않는다**(집계 행이라 소급 재분류가 불가하고, 유입 637건
   *    규모에서 이득이 없다). 즉 런칭 전 `other`에는 두 종류가 섞여 있고 그 뒤로는 갈린다.
   * ⚠️ `?src=direct`로 들어오면 진짜 직접 유입과 구별되지 않는다 — 카디널리티는 안전하고
   *    꼬리표를 그렇게 만들 이유도 없으니 감수한다.
   */
  "direct",
  "other",
] as const;

/**
 * [2026-10-18 결정 1-A·2-A · 2026-10-19 v2] 양육 테스트의 **생성 단계** — 손으로 적지 않고 범위로 만든다. 프런트 `parentingTest.ts`와 한 쌍
 * (범위·장면 id가 어긋나면 조용한 400 — `parentingTest.test.ts`가 이 파일을 읽어 대조한다). PII 0 그대로: 전부 단계 이름뿐.
 *   `ptest_score_<0..12>`    총점(오른쪽 극을 고른 장면 수) 분포 — 「지금까지 참여한 엄마 N명 중 상위 X%」(읽는 쪽 `parenting-test-stats`)
 *   `ptest_item_<id>_<1|5>`  장면별 어느 쪽을 골랐나(1~5 범위로 생성 — 1·5만 쓴다) — 정답이 보이는 장면 찾기(설계 §5)
 *   `ptest_lead|talk_<0..5>` 두 축에서 오른쪽을 고른 수 — 경계(3:2) 비율 · 컷 보정
 * ⚠️ v1.1(16문항 5점 · 총점 16~80 · 축 6~30)은 2026-10-19 배포됐으나 **참여 0건**이었다 — 범위를 바꿔도 잃는 데이터가 없다.
 */
export const PTEST_SCORE_MIN = 0;
export const PTEST_SCORE_MAX = 12;
export const PTEST_AXIS_MIN = 0;
export const PTEST_AXIS_MAX = 5;
/** 12장면 id — 프런트 `PARENTING_QUESTIONS`와 같은 목록(테스트가 대조). [2026-10-19 v2 상황극 2지선다 — 16문항 5점에서 바뀜] */
export const PTEST_ITEM_IDS = ["q01", "q02", "q03", "q04", "q05", "q06", "q07", "q08", "q09", "q10", "q11", "q12"] as const;
const ptestRange = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
export const PTEST_SCORE_STAGES: readonly string[] = ptestRange(PTEST_SCORE_MIN, PTEST_SCORE_MAX).map((n) => `ptest_score_${n}`);
export const PTEST_ITEM_STAGES: readonly string[] = PTEST_ITEM_IDS.flatMap((id) => ptestRange(1, 5).map((v) => `ptest_item_${id}_${v}`));
export const PTEST_AXIS_STAGES: readonly string[] = ["lead", "talk"].flatMap((ax) => ptestRange(PTEST_AXIS_MIN, PTEST_AXIS_MAX).map((n) => `ptest_${ax}_${n}`));

const STAGE_SET: ReadonlySet<string> = new Set([...CLIENT_FUNNEL_STAGES, ...PTEST_SCORE_STAGES, ...PTEST_ITEM_STAGES, ...PTEST_AXIS_STAGES]);
const SOURCE_SET: ReadonlySet<string> = new Set(CLIENT_FUNNEL_SOURCES);

/** 클라가 보낸 값이 허용된 **기본** 단계인가(접미사 없는 형태). 타입 가드 겸용. */
export function isClientFunnelStage(v: unknown): v is ClientFunnelStage {
  return typeof v === "string" && STAGE_SET.has(v);
}

/**
 * 시장(언어) 허용 목록 — 제품이 실제로 제공하는 5개 언어(`StoryDetailsCard`의 `LANGUAGES`).
 * 그 밖은 `other`, 판별 전은 `unknown`. 브라우저 로케일은 임의 문자열이 올 수 있으므로
 * 출처와 같은 이유로 **목록으로 접는다**(카디널리티 폭발 차단).
 */
export const CLIENT_FUNNEL_MARKETS = ["ko", "en", "ja", "zh", "es", "other"] as const;
const MARKET_SET: ReadonlySet<string> = new Set(CLIENT_FUNNEL_MARKETS);

/** 정규화된 계측 입력. 차원은 전부 **안전값으로 접힌다** — 거부하지 않는다. */
export interface NormalizedFunnelInput {
  stage: string;
  /** 0~23 UTC. 판별 불가면 -1. */
  hour: number;
  source: string;
  variant: string;
  market: string;
}

/**
 * 클라가 보낸 값을 카운터 입력으로 정규화한다. **단계가 허용 밖이면 `null`(거부).**
 *
 * [차원화 2026-08-04] 옛 형태는 `landing_view__insta` 문자열 하나였다. 파서가 `__`를
 * 하나만 읽으므로 **유입경로와 실험군을 동시에 실을 수 없었다.** 이제 차원은 각자 온다.
 * 옛 접미사 형태도 계속 받아 준다 — 배포 시차 동안 구 프런트가 그렇게 보내기 때문이다.
 *
 * 🔴 **거부는 단계에만 적용한다.** 차원 하나가 이상하다고 카운트를 통째로 버리면
 *    분모가 사라져 퍼널 전체가 거짓말이 된다. 차원은 언제나 안전값으로 접는다.
 */
export function normalizeClientFunnelInput(raw: unknown): NormalizedFunnelInput | null {
  const body = (raw ?? {}) as Record<string, unknown>;
  const rawStage = typeof body.stage === "string" ? body.stage : null;
  if (!rawStage) return null;

  // 옛 `stage__source` 형태 수용 — 구 프런트가 배포 시차 동안 이렇게 보낸다.
  const sep = rawStage.indexOf("__");
  const stage = sep < 0 ? rawStage : rawStage.slice(0, sep);
  const legacySrc = sep < 0 ? null : rawStage.slice(sep + 2);
  if (!STAGE_SET.has(stage)) return null;

  return {
    stage,
    hour: normalizeFunnelHour(body.hour),
    source: normalizeFunnelSource(body.source ?? legacySrc),
    variant: normalizeFunnelVariant(body.variant),
    market: normalizeFunnelMarket(body.market),
  };
}

export function normalizeFunnelHour(v: unknown): number {
  // ⚠️ `Number(v)`로 뭉뚱그리면 `null`·`""`이 **0으로 접혀** 매일 자정에 가짜 봉우리가
  //    생긴다(테스트가 실제로 잡았다). 시각은 "모른다"와 "0시"가 반드시 달라야 한다.
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,2}$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : -1;
}

/**
 * 미등록 출처는 거부가 아니라 `other`로 접는다 — 새 광고 붙였다고 계측이 죽으면 안 된다.
 *
 * `stored: true` = **우리 서버가 이미 받아들여 원장에 박은 값**을 다시 읽는 자리(결제 확정 두 경로).
 * 그 값은 주문 발급 때 `admitFunnelSource`를 거쳐 들어갔으므로 형식만 보고 그대로 둔다 —
 * 여기서 또 목록으로 접으면 「방문은 `t3sok`인데 결제는 `other`」로 같은 광고가 두 줄로 갈린다.
 */
export function normalizeFunnelSource(v: unknown, opts?: { stored?: boolean }): string {
  if (typeof v !== "string" || !/^[a-z0-9]{1,12}$/.test(v)) return "direct";
  if (SOURCE_SET.has(v)) return v;
  return opts?.stored ? v : "other";
}

/**
 * [2026-10-09 데이터 정합 감사] 목록 밖이지만 **형식은 맞는** 꼬리표 — 서버가 `admit_funnel_source`
 * (하루 새 꼬리표 상한)로 받아들일지 물어볼 후보. 아니면 null.
 *
 * 왜: 감사 실측 10/7~10/9 방문 766 중 **202가 `other`** — 메타 광고 새 소재 꼬리표(`t3sok`·`t3dong`)가
 * 목록에 없어 한 칸에 뭉쳐 「어느 광고가 데려왔나」가 통째로 안 보였다. 목록 갱신은 재배포를 요구해서
 * 광고를 새로 걸 때마다 같은 사고가 난다. 카디널리티는 DB 쪽 하루 상한이 막는다.
 */
export function unregisteredFunnelSource(v: unknown): string | null {
  return typeof v === "string" && isAdmissibleTag(v) && !SOURCE_SET.has(v) ? v : null;
}

/**
 * 🔴 PII 0 계약 — 자동 접수는 **꼬리표처럼 생긴 값만** 받는다(검수 지적 2026-10-09).
 * 클라는 `?src=010-1234-5678`을 `01012345678`로 깎아 보낸다 — 형식(`^[a-z0-9]{1,12}$`)만 보면 통과해
 * 전화번호가 카운터 키·원장에 영구히 남는다. 그래서 **글자가 하나는 있고, 숫자 6자리 이상 연속이 없을 것.**
 * 같은 규칙이 DB `admit_funnel_source`에도 있다(둘 중 하나만 고치면 그쪽으로 샌다).
 */
export function isAdmissibleTag(v: string): boolean {
  return /^[a-z0-9]{1,12}$/.test(v) && /[a-z]/.test(v) && !/\d{6,}/.test(v);
}

/** 실험군. 레지스트리 대조는 클라이언트(선언한 쪽)가 하고, 여기선 형식만 본다. */
export function normalizeFunnelVariant(v: unknown): string {
  return typeof v === "string" && /^[a-z0-9_]{1,24}$/.test(v) ? v : "none";
}

export function normalizeFunnelMarket(v: unknown): string {
  if (typeof v !== "string") return "unknown";
  // `ko-KR` → `ko`. 브라우저 로케일이 지역 접미사를 달고 온다.
  const base = v.toLowerCase().split(/[-_]/)[0];
  if (!/^[a-z]{2}$/.test(base)) return "unknown";
  return MARKET_SET.has(base) ? base : "other";
}
