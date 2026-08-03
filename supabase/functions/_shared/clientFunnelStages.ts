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
   * "만들기"를 눌렀다 = **챗 진입 시도**. 랜딩과 chat_q1 사이의 잃어버린 분모.
   * 로그인 게이트(`chatEntryGate.ts`) 판정 **전**에 찍는다 — 게이트가 켜지든 꺼지든
   * 같은 뜻이어야 게이트 도입 전후를 비교할 수 있다.
   */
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
  /** 결제 모달이 열렸다 = 유저가 지갑 앞에 섰다. 가입 벽 손실의 **분모**. */
  "paywall_shown",
  /** 익명 → 이메일 계정 업그레이드 성공. 가입 벽을 **통과한** 수. */
  "account_created",
  /** 결제 실행 직전(어른확인·약관 통과 후). 결제창까지 **도달한** 수. */
  "payment_started",
  // ── [동기화 2026-08-01] 아래는 클라(`src/lib/funnelClient.ts`)가 이미 쏘고 있었는데 이 목록에
  //    없어서 **전부 400 "unknown stage"로 거부**되던 단계들이다. `trackFunnel`이 실패를 삼키므로
  //    계측이 있는 줄 알고 0건이 쌓였다. 클라 목록과 이 목록은 **한 쌍**이다 — 한쪽만 고치지 말 것.
  /** 미리보기 **도달**(표지가 실제로 화면에 뜬 시점). 페이월 앞의 진짜 분모. */
  "preview_reached",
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
  "insta", "kakao", "naver", "blog", "yt", "band", "cafe", "mom", "x", "fb", "google", "other",
] as const;

const STAGE_SET: ReadonlySet<string> = new Set(CLIENT_FUNNEL_STAGES);
const SOURCE_SET: ReadonlySet<string> = new Set(CLIENT_FUNNEL_SOURCES);

/** 클라가 보낸 값이 허용된 **기본** 단계인가(접미사 없는 형태). 타입 가드 겸용. */
export function isClientFunnelStage(v: unknown): v is ClientFunnelStage {
  return typeof v === "string" && STAGE_SET.has(v);
}

/**
 * 클라가 보낸 값을 카운터 키로 정규화한다. 허용 밖이면 `null`(거부).
 *
 * - `paywall_shown`            → `paywall_shown`
 * - `landing_view__insta`      → `landing_view__insta`
 * - `landing_view__deadbeef99` → `landing_view__other` (미등록 출처는 접어서 살린다)
 * - `bogus_stage`              → `null`
 */
export function normalizeClientFunnelStage(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const sep = v.indexOf("__");
  if (sep < 0) return STAGE_SET.has(v) ? v : null;
  const base = v.slice(0, sep);
  const src = v.slice(sep + 2);
  if (!STAGE_SET.has(base)) return null;
  if (!src || !/^[a-z0-9]{1,12}$/.test(src)) return base; // 형식 불량 = 출처 없는 것으로 취급
  return SOURCE_SET.has(src) ? `${base}__${src}` : `${base}__other`;
}
