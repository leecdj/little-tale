-- =============================================================================
-- 계측 차원화 — 문자열 인코딩을 실컬럼으로 (2026-08-04)
-- 설계: docs/superpowers/specs/2026-08-04-metrics-system-design.md §3
-- =============================================================================
-- 왜 지금인가: 계측은 **소급이 안 된다.** 런칭 첫 주는 유입이 가장 많고 가설이 가장 많이
--   깨지는 구간인데, 그때 차원이 없으면 그 주의 진실은 영원히 복원 불가다.
--
-- 무엇이 문제였나: 차원을 단계 이름에 문자열로 끼워 넣었다(`landing_view__insta`).
--   파서가 `__`를 하나만 읽으므로 **유입경로와 실험군을 동시에 볼 수 없고**, 시간대까지
--   더하면 아예 불가능하다. 컬럼으로 바꾸면 세 축이 독립적으로 선다.
--
-- PII 계약 유지: 여전히 개인 식별자 0. 전부 집계 카운터다.
--   ⚠️ 다만 시(hour) 버킷은 트래픽이 매우 적은 시기에 한 칸이 한 세션일 수 있다.
--      화면(`/admin`)이 표본 작은 시간대를 그대로 노출하지 않도록 하는 것은 소비 측 책임이다.
-- =============================================================================

-- ── 1. 컬럼 추가 ─────────────────────────────────────────────────────────────
-- 전부 NOT NULL + 기본값이다. NULL을 허용하면 PK에 못 들어가고, 업서트가 NULL 비교로
-- 조용히 새 행을 만든다(PG의 unique는 NULL을 서로 다른 값으로 본다).
ALTER TABLE public.funnel_events
  -- -1 = 구 데이터(시각 미기록). 0~23은 **UTC** — `day`가 이미 UTC라 같은 시계를 쓴다.
  -- KST 고정을 쓰지 않는 이유: 글로벌이면 시장별 현지시 환산이 필요하고, 그러려면
  -- 서버 기준 하나로 저장돼 있어야 한다(설계 §3).
  ADD COLUMN IF NOT EXISTS hour    SMALLINT NOT NULL DEFAULT -1,
  -- 기존 `__insta` 접미사를 승격할 자리. 'direct' = 출처 없는 직접 유입.
  ADD COLUMN IF NOT EXISTS source  TEXT     NOT NULL DEFAULT 'direct',
  -- A/B 실험군. 'none' = 실험에 속하지 않음(대다수).
  ADD COLUMN IF NOT EXISTS variant TEXT     NOT NULL DEFAULT 'none',
  -- 시장(언어). 'unknown' = 판별 전. 값 목록은 제품의 5개 언어를 따른다.
  ADD COLUMN IF NOT EXISTS market  TEXT     NOT NULL DEFAULT 'unknown';

ALTER TABLE public.funnel_events
  DROP CONSTRAINT IF EXISTS funnel_events_hour_check;
ALTER TABLE public.funnel_events
  ADD CONSTRAINT funnel_events_hour_check CHECK (hour BETWEEN -1 AND 23);

-- ── 2. PK 교체 + 옛 데이터 승격 ───────────────────────────────────────────────
-- 순서가 중요하다: 백필이 `stage`를 바꾸는데 그게 현재 PK의 일부라, PK를 먼저 떼지 않으면
-- 중간 상태에서 유일성 충돌이 날 수 있다.
ALTER TABLE public.funnel_events DROP CONSTRAINT IF EXISTS funnel_events_pkey;

-- 옛 행의 `landing_view__insta` → stage='landing_view', source='insta'.
-- 이걸 안 하면 **과거 데이터가 새 쿼리에서 통째로 안 보인다**(stage가 안 맞으니까).
UPDATE public.funnel_events
SET source = SPLIT_PART(stage, '__', 2),
    stage  = SPLIT_PART(stage, '__', 1)
WHERE stage LIKE '%\_\_%'
  AND SPLIT_PART(stage, '__', 2) <> '';

ALTER TABLE public.funnel_events
  ADD CONSTRAINT funnel_events_pkey PRIMARY KEY (day, hour, stage, source, variant, market);

-- 대시보드 조회는 거의 항상 "최근 N일"이라 day 선행 인덱스가 실제 경로다.
CREATE INDEX IF NOT EXISTS funnel_events_day_stage_idx ON public.funnel_events (day DESC, stage);

COMMENT ON COLUMN public.funnel_events.hour IS
  'UTC 0~23. -1 = 차원화 이전 데이터(시각 미기록). KST가 아닌 이유는 day와 같은 시계를 써야 시장별 현지시 환산이 가능하기 때문.';
COMMENT ON COLUMN public.funnel_events.market IS
  '언어 기준 시장(ko/en/ja/zh/es/other). unknown = 판별 전. 개인 식별자가 아니라 집계 축이다.';


-- ── 3. 증가 RPC — 5차원 ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.increment_funnel_stage_dim(
  p_stage   TEXT,
  p_hour    SMALLINT,
  p_source  TEXT,
  p_variant TEXT,
  p_market  TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hour    SMALLINT;
  v_source  TEXT;
  v_variant TEXT;
  v_market  TEXT;
  new_count BIGINT;
BEGIN
  -- 쓰레기 키로 테이블이 팽창하지 않게 서버에서도 거른다(엣지 검증과 이중).
  -- 거부는 0을 돌려준다 — NULL이면 호출측 산술이 조용히 NaN이 되고 경보가 침묵한다.
  IF p_stage IS NULL OR p_stage !~ '^[a-z0-9_]{1,40}$' THEN
    RETURN 0;
  END IF;

  -- 각 차원은 **거부하지 않고 안전값으로 접는다.** 차원 하나가 이상하다고 카운트를
  -- 통째로 버리면, 분모가 사라져 퍼널 전체가 거짓말이 된다(계측은 조용히 죽는 게 최악).
  v_hour    := CASE WHEN p_hour BETWEEN 0 AND 23 THEN p_hour ELSE -1 END;
  v_source  := CASE WHEN p_source  ~ '^[a-z0-9]{1,12}$' THEN p_source  ELSE 'direct'  END;
  v_variant := CASE WHEN p_variant ~ '^[a-z0-9_]{1,24}$' THEN p_variant ELSE 'none'   END;
  v_market  := CASE WHEN p_market  ~ '^[a-z]{2,8}$'      THEN p_market  ELSE 'unknown' END;

  INSERT INTO public.funnel_events(day, hour, stage, source, variant, market, count)
  VALUES (CURRENT_DATE, v_hour, p_stage, v_source, v_variant, v_market, 1)
  ON CONFLICT (day, hour, stage, source, variant, market)
    DO UPDATE SET count = public.funnel_events.count + 1
  RETURNING count INTO new_count;

  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT) TO service_role;

-- 구 1인자 버전은 **남긴다.** 마이그레이션과 Edge 배포 사이에는 항상 시차가 있고,
-- 그 사이 라이브 Edge는 옛 시그니처로 부른다. 지우면 그 창 동안 계측이 통째로 죽는다
-- (bumpFunnel이 실패를 삼키므로 아무도 모른 채 0이 쌓인다).
CREATE OR REPLACE FUNCTION public.increment_funnel_stage(p_stage TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base TEXT;
  v_src  TEXT;
BEGIN
  IF p_stage IS NULL THEN RETURN 0; END IF;
  -- 옛 호출자는 아직 `stage__source` 문자열을 보낸다. 여기서 쪼개 새 경로로 넘긴다.
  v_base := SPLIT_PART(p_stage, '__', 1);
  v_src  := NULLIF(SPLIT_PART(p_stage, '__', 2), '');
  RETURN public.increment_funnel_stage_dim(
    v_base, (-1)::SMALLINT, COALESCE(v_src, 'direct'), 'none', 'unknown'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage(TEXT) TO service_role;


-- ── 4. 결제 원장 통화 ────────────────────────────────────────────────────────
-- 글로벌 결제가 시작되면 KRW와 USD가 한 컬럼에 섞이고, **그 시점 이후 매출 합계는
-- 거짓말이 된다.** 어느 행이 어느 통화였는지 사후에 알 방법이 없다.
-- 기존 행은 전부 Toss(원화 전용)라 백필이 안전하다. PG 확장은 v2지만 컬럼은 오늘 넣는다.
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS currency   TEXT NOT NULL DEFAULT 'KRW',
  -- 환산 스냅샷. 환율은 변하므로 **결제 시점의 원화 환산액**을 굳혀 둬야
  -- 나중에 매출 추이가 환율 때문에 흔들리지 않는다. KRW 주문은 amount와 같다.
  ADD COLUMN IF NOT EXISTS amount_krw INTEGER;

UPDATE public.payment_orders SET amount_krw = amount WHERE amount_krw IS NULL;

ALTER TABLE public.payment_orders
  DROP CONSTRAINT IF EXISTS payment_orders_currency_check;
ALTER TABLE public.payment_orders
  ADD CONSTRAINT payment_orders_currency_check CHECK (currency ~ '^[A-Z]{3}$');

COMMENT ON COLUMN public.payment_orders.amount_krw IS
  '결제 시점의 원화 환산액. 환율이 변해도 과거 매출이 흔들리지 않도록 굳힌 값. KRW 주문은 amount와 동일.';
