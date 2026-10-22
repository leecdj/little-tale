/**
 * adTests.ts — «테스트 = 광고 하나» 규칙. 순수 모듈(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «메타 광고 제목에 테스트하는 소재·랜딩을 넣어서(분리하지 말고) — 랜딩 A에 광고 B·C·D,
 *  차트로 한눈에 비교»]
 *
 * 메타 광고 이름 규칙: `L7 · 아이가먼저 · t7a` = 랜딩 버전 · 소재 · 링크 꼬리표(`?src=`).
 * 구분자는 «·», «/», «|», « - » 아무거나. 랜딩이나 소재를 바꾸면 광고를 **복제해 새 이름으로** 건다 —
 * 한 광고의 광고비·결과가 한 조합에만 묶이게(진짜 A/B).
 *
 * 이름에 L이 없는 옛 광고는 `LEGACY_LANDING`(꼬리표 → 버전)으로, 그것도 없으면 «L?»로 둔다.
 */
import type { AdColumn } from './adFunnelCost';
import type { AdInfo } from './metaAdsClient';

/**
 * 랜딩 버전 목록 — 랜딩을 바꿀 때마다 Claude가 한 줄 더하고 `ad_test_log`에도 적는다.
 * `lp` = 광고 링크의 `?lp=` 값(없으면 기본 랜딩). `label` = 대시보드에 보이는 이름.
 */
export const LANDING_VERSIONS: readonly { id: string; since: string; lp: string | null; label: string; note: string }[] = [
  { id: 'L6', since: '2026-10-12T21:20:00+09:00', lp: null, label: 'A 가치 랜딩 (옛판)', note: '광고 첫 줄을 랜딩 맨 위에 · 17~21시엔 수십 번 바뀜(T6는 이 버전으로 묶음)' },
  { id: 'L7', since: '2026-10-12T23:45:00+09:00', lp: null, label: 'A 가치 랜딩', note: '«잔소리 대신, 아이가 주인공인 동화로» · 대화 카드 «위로해 준 적 있어?» · 1분 주황 카드' },
  /** 같은 시기 동시에 도는 «메시지 다른 판» — 광고 링크 `?lp=e`(`landingVariant.ts`). */
  { id: 'L7E', since: '2026-10-13T02:00:00+09:00', lp: 'e', label: 'B 엄마표 영어 랜딩 (옛판)', note: '«영어 선생님 안 해도 돼요 · 집에서 영어랑 친해져요» · 오늘 밤 이렇게 써요 3단계 · 1분 책은 영어로' },
  { id: 'L8E', since: '2026-10-13T02:10:00+09:00', lp: 'e', label: 'B 엄마표 영어 랜딩 (옛판)', note: 'L7E + 대화 카드 «책 속에서 내가 한 영어, 친구한테도» (Are you okay?) · 엄마표 영어 질문 3개' },
  { id: 'L9E', since: '2026-10-13T02:30:00+09:00', lp: 'e', label: 'B 엄마표 영어 (영어 전용)', note: '«아이가 주인공인 영어 동화로, 집에서 영어랑 친해져요» · 샘플 → 두 방법 → 영어로 듣고 고르기 → 엄마 질문 카드 · 1분·15분 모두 영어 책 · English 이름표' },
  /** [2026-10-13 편집장 «올려»] 기본 랜딩이 엄마표 영어로 — 옛 가치 랜딩(L7)은 `?lp=a`로만 열린다. */
  { id: 'L10', since: '2026-10-13T16:30:00+09:00', lp: null, label: '엄마표 영어 메인', note: '«오늘 밤 영어책, 고르지 말고 만드세요» · 책이 읽어 줘요(목소리 5) · 테마별 경험 질문 · 1분/15분 · 미리보기 무료 · FAQ 7' },
  /** [2026-10-21 편집장 결정 1-A·2-A·3-A] 양육 테스트(/parenting-test)의 착지 — `?lp=k` 로만 열린다. 기본(`/`)은 L10 그대로. */
  { id: 'L11', since: '2026-10-21T02:00:00+09:00', lp: 'k', label: 'C 한국어 마음 듣기 랜딩', note: 'L7 골격 «잔소리 대신, 아이 마음을 묻는 동화로» + 챗 시연(한국어·토글) + 대화 카드 + «영어로도» 한 칸(영어 샘플 1권)' },
  /** [2026-10-21 ADR-0071] 기본(`/`)이 옛 가치 랜딩(L7 화면, 한국어·영어 토글)으로 복귀 — L10 은 `?lp=e` 로만. 화면은 L7 과 같다. */
  { id: 'L12', since: '2026-10-21T19:00:00+09:00', lp: null, label: 'A 가치 랜딩 (기본 복귀)', note: 'L7 화면 그대로 기본으로 복귀 · KOR/ENG 토글·폰 언어로 첫 언어 · 엄마표 영어 메인(L10)은 ?lp=e 로만' },
  /** [2026-10-21 리드 마그넷 패널 D5-A] L12 위에 — 첫 화면 약속 하나(광고 첫 줄 «용기·배려·양보» 뺌) · «첫 권은 끝까지 무료»를 히어로 바로 밑으로. */
  { id: 'L13', since: '2026-10-21T21:00:00+09:00', lp: null, label: 'A 가치 랜딩 (약속 하나·무료 위로)', note: 'L12 + 히어로 광고 첫 줄 제거 · 첫 권 무료 칸을 히어로 바로 밑으로 · 테스트 결과에서 오면 ★1 바로 열림(이름 채움·1분 짚음)' },
  /** [2026-10-21 벤치마크 회신 E1-A · 1분은 맛보기] 속마음·잔소리 대신 교육 프레임 — 제품 한 줄을 바꾸고 주 버튼을 15분으로. */
  { id: 'L14', since: '2026-10-21T22:00:00+09:00', lp: null, label: 'A 직접 만드는 동화책', note: '«아이가 직접 만드는, 내 아이만의 동화책» · 주 버튼 «아이와 직접 만들기 · 15분» · 보조 «오늘 밤 1분 맛보기» · 테스트 결과에서 오면 주제 고른 채 ★2부터' },
  /** [2026-10-21 랜딩 정리 G1~G4-A] 다섯 칸으로 줄임 — 살아 있는 시연(L11 부품) · 6주제 칸 · 값 체크리스트 · 폰 첫 화면 버튼. 잔소리·대화 카드·두 가지 방법 뺌. */
  { id: 'L15', since: '2026-10-21T23:00:00+09:00', lp: null, label: 'A 직접 만드는 동화책 (정리판)', note: '히어로(버튼 둘 + 첫 권 무료 한 줄) → 살아 있는 시연 → 어떤 이야기로(6주제, 누르면 그 주제로 시작) → 완성된 책 → 값·받는 것·FAQ' },
  /** [2026-10-21 견본 2 회신 K1-A·K2-A] 히어로 새로 짬(글 위·그림 아래·버튼 짝) + 두 번째 칸 = 이야기 카드(아이가 태블릿을 누르는 그림 + 그 화면, 눌러짐). */
  { id: 'L16', since: '2026-10-22T00:00:00+09:00', lp: null, label: 'A 직접 만드는 동화책 (이야기 카드)', note: '«주인공도, 이야기도 아이가 만들어요» · 그림 밑 «사진 한 장으로 동화 주인공도 돼요» · 버튼 짝 «아이와 직접 만들기 15분» / «1분 만에 만들어 보기» · 두 번째 칸 이야기 카드' },
  /** [2026-10-21 편집장] 이야기 카드 두 단계(① 질문+카드 둘 → ② 다음 장면 그림만, 높이 고정) · `/en` 도 같은 칸·순서의 영어판. */
  { id: 'L17', since: '2026-10-22T09:00:00+09:00', lp: null, label: 'A 직접 만드는 동화책 (카드 2단계 · 영어 맞춤)', note: 'L16 + 이야기 카드 1→2 단계(가운데 단계 삭제 · 두 상태 같은 높이) · /en 히어로·카드·6주제·체크리스트를 한국어 판과 같게' },
];
/** 꼬리표 없는 기본 랜딩 — 광고 이름 예시에 쓴다. */
export const CURRENT_LANDING = 'L17';

/** 이름 규칙 전에 건 광고 — 꼬리표로 랜딩 버전을 정한다. */
const LEGACY_LANDING: Record<string, string> = { t6a: 'L6', t6m: 'L6' };

/**
 * 광고가 보내는 랜딩 — ① 이름의 L번호 ② 링크의 `?lp=`(그 판의 최신 버전) ③ 옛 꼬리표 표 ④ 광고를 만든 때의 기본 랜딩.
 * 이름이 가장 앞 — 사장님이 직접 적은 것이 맞다. 링크는 이름에 L이 없을 때 자동으로 채운다.
 */
export function landingOf(nameLanding: string | null, info: AdInfo | null | undefined, src: string | null): string {
  if (nameLanding) return nameLanding;
  /* [2026-10-13] L10부터 `?lp=a` = 옛 가치 랜딩(L7)으로 가는 꼬리표. */
  if (info?.lp === 'a') return 'L7';
  if (info?.lp) {
    const v = [...LANDING_VERSIONS].reverse().find((x) => x.lp === info.lp);
    return v ? v.id : `L?(lp=${info.lp})`;
  }
  if (src && LEGACY_LANDING[src]) return LEGACY_LANDING[src];
  if (info?.created) {
    const t = Date.parse(info.created.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
    if (Number.isFinite(t)) {
      const base = LANDING_VERSIONS.filter((x) => x.lp == null && Date.parse(x.since) <= t);
      return (base[base.length - 1] ?? LANDING_VERSIONS[0]).id;
    }
  }
  return 'L?';
}

export function landingLabel(id: string): string {
  return LANDING_VERSIONS.find((v) => v.id === id)?.label ?? (id.startsWith('L?') ? '랜딩 모름' : id);
}

export interface ParsedAdName { landing: string; creative: string }

export function parseAdName(name: string, src: string | null, info?: AdInfo | null): ParsedAdName {
  const parts = name.split(/\s*[·|/]\s*|\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  const li = parts.findIndex((p) => /^L\d+[a-z]?$/i.test(p));
  const landing = landingOf(li >= 0 ? parts[li].toUpperCase() : null, info, src);
  const rest = parts.filter((p, i) => i !== li && !(src && p.toLowerCase() === src.toLowerCase()));
  return { landing, creative: rest.join(' · ') || name || src || '이름 없음' };
}

export interface TestCombo extends ParsedAdName { col: AdColumn }

/** 랜딩 버전별로 묶는다 — 버전은 최신 먼저, 버전 안은 광고비 많은 순. */
export function groupByLanding(cols: readonly AdColumn[]): { landing: string; combos: TestCombo[] }[] {
  const map = new Map<string, TestCombo[]>();
  for (const col of cols) {
    if (col.key === '__all') continue;
    const p = parseAdName(col.names[0] ?? col.title, col.src, col.info);
    map.set(p.landing, [...(map.get(p.landing) ?? []), { ...p, col }]);
  }
  const num = (l: string) => { const m = /^L(\d+)/.exec(l); return m ? Number(m[1]) : -1; };
  return [...map.entries()]
    .sort((a, b) => num(b[0]) - num(a[0]))
    .map(([landing, combos]) => ({ landing, combos: combos.sort((a, b) => b.col.spend - a.col.spend) }));
}

/* ─────────────────────────────────────────────────────────────────────────────
 * [2026-10-13 편집장 «옛 광고·새 광고가 섞여서 마케팅을 한눈에 못 본다»]
 * ① 지금 진행 중 요약 ② 켜진 광고만 기본 ③ 메타 켬·끔 자동 기록 ④ 링크가 실제로 가는 랜딩과 이름이 다르면 경고.
 * ──────────────────────────────────────────────────────────────────────────── */

/** 메타 상태가 «돌고 있음»인가 — 켜짐 + 검토 중(곧 돈다). */
export const isLiveStatus = (s: string | null | undefined): boolean =>
  s === 'ACTIVE' || /PENDING|IN_PROCESS|PREAPPROVED/.test(s ?? '');

/** 광고 링크가 **지금** 실제로 보내는 랜딩 — `?lp=a`는 옛 가치 랜딩(L7), `?lp=k`는 L11, `?lp=e`는 L10(ADR-0071 뒤 꼬리표로만), 없음은 지금 기본 랜딩. */
export function liveLandingOf(info: AdInfo | null | undefined): string {
  return info?.lp === 'a' ? 'L7' : info?.lp === 'k' ? 'L11' : info?.lp === 'e' ? 'L10' : CURRENT_LANDING;
}

/** 켜진 광고인데 이름(또는 만든 때)의 랜딩과 링크가 지금 가는 랜딩이 다르면 그 랜딩을 돌려준다 — 숫자가 섞인다는 경고. */
export function landingMismatch(landing: string, info: AdInfo | null | undefined): string | null {
  if (!info || info.status !== 'ACTIVE' || landing.startsWith('L?')) return null;
  const live = liveLandingOf(info);
  return landing === live ? null : live;
}

export interface LiveSummary { ads: number; spend: number; visits: number; paywall: number; paid: number; perPaywall: number | null; perPaid: number | null }

/** 지금 켜진 광고만 합친 숫자(고른 구간 안). */
export function liveSummary(cols: readonly AdColumn[]): LiveSummary {
  const live = cols.filter((c) => c.key !== '__all' && c.info?.status === 'ACTIVE');
  const sum = (f: (c: AdColumn) => number) => live.reduce((a, c) => a + f(c), 0);
  const spend = sum((c) => c.spend), visits = sum((c) => c.counts.visits), paywall = sum((c) => c.counts.paywall), paid = sum((c) => c.counts.paid);
  return {
    ads: live.length, spend, visits, paywall, paid,
    perPaywall: paywall > 0 && spend > 0 ? Math.round(spend / paywall) : null,
    perPaid: paid > 0 && spend > 0 ? Math.round(spend / paid) : null,
  };
}

/** 기록에 쓰는 광고 이름표 — 꼬리표가 있으면 꼬리표, 없으면 광고 이름(120자). */
export const adTarget = (c: AdColumn): string => (c.src || c.names[0] || c.title).slice(0, 120);

export interface StatusChange { target: string; kind: 'ad_on' | 'ad_off'; first: boolean }

/**
 * 메타 상태와 테스트 기록의 마지막 켬·끔을 견준다 — 다르면(또는 기록이 없으면) 새로 적을 줄.
 * 켜짐(ACTIVE)·꺼짐(…PAUSED)만 본다(검토 중·문제 있음은 건너뜀). `log`는 순서 무관.
 */
export function statusChanges(cols: readonly AdColumn[], log: readonly { at: string; kind: string; target: string }[]): StatusChange[] {
  const out: StatusChange[] = [];
  const seen = new Set<string>();
  for (const c of cols) {
    if (c.key === '__all') continue;
    const st = c.info?.status ?? null;
    const kind = st === 'ACTIVE' ? 'ad_on' : st && /PAUSED/.test(st) ? 'ad_off' : null;
    if (!kind) continue;
    const target = adTarget(c);
    if (seen.has(target)) continue;
    seen.add(target);
    const last = log.filter((r) => r.target === target && (r.kind === 'ad_on' || r.kind === 'ad_off')).sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!last) out.push({ target, kind, first: true });
    else if (last.kind !== kind) out.push({ target, kind, first: false });
  }
  return out;
}
