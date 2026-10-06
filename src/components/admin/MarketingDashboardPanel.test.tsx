/**
 * MarketingDashboardPanel의 **행위** 증거. 소스 문자열 가드
 * (`supabase/functions/_shared/mktDashboardWiring.test.ts`)가 "코드에 이 문자열이 있다"를
 * 잠그는 반면, 여기서는 **렌더된 DOM**이 격리 속성을 실제로 들고 나오는지를 본다.
 *
 * 왜 둘 다 필요한가: 가드는 리팩터로 속성이 다른 파일로 옮겨가면 미탐할 수 있고, 이 테스트는
 * 그 경우에도 DOM을 보기 때문에 안 속는다. 반대로 이 테스트는 "실수로 allow-scripts를 넣었다"를
 * 잡되 왜 안 되는지를 설명하지 못한다 — 그 근거가 가드 쪽에 있다.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';
import MarketingDashboardPanel from './MarketingDashboardPanel';
import { fetchMarketingDashboard, MarketingDashboardError } from '@/lib/marketingDashboard';

// 실제 모듈은 supabase 클라이언트를 거쳐 네트워크를 친다 — 이 파일은 화면 상태만 본다.
vi.mock('@/lib/marketingDashboard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/marketingDashboard')>();
  return { ...actual, fetchMarketingDashboard: vi.fn() };
});

afterEach(() => {
  cleanup();
  vi.mocked(fetchMarketingDashboard).mockReset();
});

const HTML = '<!doctype html><html><body><h1>현황판</h1></body></html>';

/** 저자가 올리는 실제 모양 — `.page` 안에 `.block` 절들이 평면으로 깔린다. */
const SPLITTABLE = `<!doctype html><html><head><style>.page{}</style></head><body><div class="page">
<div class="cover"></div>
<div class="tabs"><span class="tab on">오늘</span></div>
<div class="focus">지금 할 일</div>
<div class="cols"><div>
<div class="block"><h2>오늘 할 일 <span class="c">위에서부터</span></h2>A</div>
<div class="block"><h2>받은함</h2>B</div>
</div><div>
<div class="block"><h2>마케팅 캘린더 <span class="c">표지</span></h2>C</div>
<div class="block"><h2>주간 리뷰 <span class="c">월요일</span></h2>D</div>
</div></div>
</div></body></html>`;

describe('MarketingDashboardPanel', () => {
  it('🔴 받아온 HTML을 스크립트 불가 sandbox iframe으로만 띄운다', async () => {
    vi.mocked(fetchMarketingDashboard).mockResolvedValue({
      html: HTML, bytes: HTML.length, fetchedAt: '2026-10-06T00:00:00.000Z',
    });
    render(<MarketingDashboardPanel />);

    const frame = await screen.findByTitle(/마케팅 현황판/);
    // 빈 sandbox = 스크립트·폼·팝업·상위이동 전부 차단. 빈 문자열과 «속성 없음»은 다르다.
    expect(frame.getAttribute('sandbox')).toBe('');
    expect(frame.getAttribute('srcdoc')).toContain('현황판');
    // 주소는 클라가 아예 모른다 — src가 붙으면 그 전제가 깨진 것이다.
    expect(frame.getAttribute('src')).toBeNull();
    expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');
  });

  it('비밀값 미설정은 「깨졌다」가 아니라 「아직 연결 안 됨」으로 보여준다', async () => {
    vi.mocked(fetchMarketingDashboard).mockRejectedValue(new MarketingDashboardError('not_configured'));
    render(<MarketingDashboardPanel />);
    await waitFor(() => expect(screen.getByText(/아직 연결되지 않았습니다/)).toBeTruthy());
    // 복구 가능한 상태이므로 재시도 길을 남긴다.
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy();
  });

  it('권한 없음은 더 말하지 않는다 — 재시도 버튼도 주지 않는다', async () => {
    vi.mocked(fetchMarketingDashboard).mockRejectedValue(new MarketingDashboardError('forbidden'));
    render(<MarketingDashboardPanel />);
    await waitFor(() => expect(screen.getByText('접근 권한이 없습니다.')).toBeTruthy());
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
    // 무엇이 있는지 알려주지 않는다(AdminDashboard forbidden 분기와 같은 규율).
    expect(screen.queryByTitle(/마케팅 현황판/)).toBeNull();
  });

  it('실패 뒤에는 현황판을 렌더하지 않는다 — 옛 본문이 남으면 틀린 판단을 한다', async () => {
    vi.mocked(fetchMarketingDashboard).mockRejectedValue(new MarketingDashboardError('upstream'));
    render(<MarketingDashboardPanel />);
    await waitFor(() => expect(screen.getByText(/원본을 읽지 못했습니다/)).toBeTruthy());
    expect(screen.queryByTitle(/마케팅 현황판/)).toBeNull();
  });

  it('🔴 한 장을 탭 셋으로 가른다 — 캘린더·주간 리뷰가 제 탭으로 간다', async () => {
    vi.mocked(fetchMarketingDashboard).mockResolvedValue({
      html: SPLITTABLE, bytes: SPLITTABLE.length, fetchedAt: '2026-10-07T00:00:00.000Z',
    });
    render(<MarketingDashboardPanel />);

    await waitFor(() => expect(screen.getByRole('tab', { name: '캘린더' })).toBeTruthy());
    for (const t of ['오늘', '캘린더', '주간 리뷰']) {
      expect(screen.getByRole('tab', { name: t })).toBeTruthy();
    }
    // 「오늘」 탭에는 할 일이 있고 캘린더 것은 없다.
    const first = screen.getByTitle(/마케팅 현황판/).getAttribute('srcdoc') ?? '';
    expect(first).toContain('오늘 할 일');
    expect(first).not.toContain('마케팅 캘린더');
    // 🔴 저자의 가짜 탭 띠와 표지는 빠진다 — 탭이 둘이면 더 혼란스럽다.
    expect(first).not.toContain('class="tabs"');
    expect(first).not.toContain('class="cover"');

    fireEvent.click(screen.getByRole('tab', { name: '캘린더' }));
    await waitFor(() => {
      const doc = screen.getByTitle(/마케팅 현황판/).getAttribute('srcdoc') ?? '';
      expect(doc).toContain('마케팅 캘린더');
      expect(doc).not.toContain('오늘 할 일');
    });
  });

  it('가르지 못하면 통째로 보여준다 — 빈 탭을 내놓지 않는다(fail-open)', async () => {
    vi.mocked(fetchMarketingDashboard).mockResolvedValue({
      html: HTML, bytes: HTML.length, fetchedAt: '2026-10-07T00:00:00.000Z',
    });
    render(<MarketingDashboardPanel />);
    const frame = await screen.findByTitle(/마케팅 현황판/);
    expect(frame.getAttribute('srcdoc')).toContain('현황판');
    expect(screen.queryByRole('tab', { name: '캘린더' })).toBeNull();
    expect(screen.getByText(/통째로 보여줍니다/)).toBeTruthy();
  });
});
