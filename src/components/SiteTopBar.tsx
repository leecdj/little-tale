import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ticket } from 'lucide-react';

/**
 * [2026-10-11 편집장 «내 책장에서 상단 로고가 다 달라진다»] 새 랜딩(`QuestHome`의 `.qh-head`)과 **같은 생김새**의 상단바.
 * 남색 반투명 바 + 금빛 Jua «Little Tale»(얼굴 아이콘 없이 — 편집장 2026-10-11) — 랜딩에서 책장으로 넘어가도 머리가 바뀌지 않는다.
 * 오른쪽 칸은 화면마다 다르다(`right`). 로고를 누르면 첫 화면으로.
 */
export const SiteTopBar = ({ right, onLogo }: { right?: ReactNode; /** 로고를 눌렀을 때 먼저 부른다(계측) — 이동은 그대로 첫 화면. */ onLogo?: () => void }) => {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#141933cc] backdrop-blur-[10px]">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={() => { onLogo?.(); navigate('/'); window.scrollTo(0, 0); }}
          className="inline-flex items-center gap-2 whitespace-nowrap font-jua text-[19px] text-[#f6c45f]"
        >
          Little Tale
        </button>
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
};

/**
 * 이용권 숫자 뱃지 «🎟 2» — 상단 버튼 안에 붙는다. 0·모름이면 그리지 않는다(`creditBadgeCount`가 null).
 * 아이 화면에는 쓰지 않는다(재화 표시는 부모 면 — `creditBalance.ts` 주석).
 */
export const CreditBadge = ({ count, className = '' }: { count: number; className?: string }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full bg-[#f6c45f] px-2 py-0.5 text-[13px] font-bold leading-none text-[#1d1a2c] ${className}`}
    aria-label={`이용권 ${count}장`}
  >
    <Ticket className="h-3.5 w-3.5" aria-hidden />
    {count}
  </span>
);
