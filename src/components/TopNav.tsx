import { Menu, X, Instagram } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { BrandFace } from '@/components/ui/BrandFace';
import { BUSINESS_INFO } from '@/lib/businessInfo';
import { trackFunnel } from '@/lib/funnelClient';

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

/**
 * 상단바 메인 CTA의 크롬 — `variant="hero"`와 **함께** 쓴다.
 *
 * [2026-08-14] 색을 `bg-primary`(단색 코랄)에서 hero 그라데이션으로 옮겼다(편집장 지시).
 * 랜딩의 모든 강조 CTA는 `variant="hero"`인데(DESIGN.md §버튼) 상단바만 단색이라, 같은
 * "시작하기"를 두 가지 색으로 말하고 있었다. 브랜드 CTA 색은 하나여야 한다.
 *
 * ⚠️ `shadow-sm`으로 hero의 글로우를 **낮춘다** — hero 기본 그림자는 `0 6px 16px`라
 *    랜딩 한복판의 큰 버튼용이다. 56px 바 안에 그대로 넣으면 버튼이 바 위에 떠 보인다.
 * ⚠️ `h-11 sm:h-9` = 모바일만 44px(아래 주석 참고). 데스크탑 36px 렌더는 불변.
 */
const NAV_CTA = 'gap-1.5 h-11 sm:h-9 px-4 rounded-xl shadow-sm hover:shadow-md';

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();
  const { isLoggedIn, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    // 🔴 전체 리로드를 유지한다 — 이유만 바뀌었다(③-A 2026-08-03).
    // 옛 이유: `useAnonAuth`가 새 익명 세션 + child_profile을 재생성해야 했다(익명은 이제 없다).
    // 지금 이유: client-nav로 나가면 로그아웃 전 계정의 React 상태(책장 목록·프로필 키·
    // per-story 세션)가 그대로 남아 다음 사용자에게 보인다. 리로드가 그걸 한 번에 지운다.
    window.location.href = '/';
  };

  return (
    <nav className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex justify-between items-center h-14 sm:h-16">
          {/* 좌측 = 로고 + 인스타.
              🔴 **둘을 한 칸으로 묶는다.** 이 줄은 `justify-between`이라 직계 자식 수가
                 곧 배치다 — 인스타를 세 번째 자식으로 넣으면 로고·인스타·우측이 3등분으로
                 벌어져 아이콘이 바 한복판에 뜬다. 묶으면 바깥은 계속 «좌 : 우» 둘이다. */}
          <div className="flex items-center">
          {/* Logo */}
          <button
            onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
            /* `gap-2 sm:gap-2.5` — 데스크탑만 8→10px [2026-09-20].
               🔴 폰은 **일부러 8px 그대로**다. 이 줄의 폭은 계약이다 — 360px에서 로고 121px가
                  1px만 늘어도 우측 CTA와의 여유 13px이 깎인다(`<a>` 주석의 실측). 게다가 폰엔
                  인스타가 없어서 «8 다음 4»라는 리듬 문제 자체가 없다. 고칠 것이 없는 쪽은 안 고친다. */
            className="flex items-center gap-2 sm:gap-2.5 group touch-target transition-transform duration-200 hover:scale-105"
          >
            {/* 앱 안 얼굴과 **같은 컴포넌트**를 쓴다 — 전에는 여기만 별도 자산(타이트 크롭)에
                둥근 사각형 + 주황 링이라 같은 캐릭터가 다른 얼굴로 보였다. 크롬을 복제하지 않고
                컴포넌트를 공유해야 한쪽만 어긋나는 일이 안 생긴다.
                크기는 32px 유지 — 상단바 높이가 56px이라 카드와 같은 43px을 넣으면 바를 꽉 채운다.
                alt는 BrandFace가 비운다(aria-hidden). 버튼 이름은 옆 "Little Tale" 텍스트가 준다 —
                전엔 이미지 alt와 텍스트가 겹쳐 스크린리더가 이름을 두 번 읽었다. */}
            <BrandFace size={32} className="group-hover:shadow-md transition-shadow" />
            <span className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Little Tale
            </span>
          </button>

          {/* 세로 구분선 — «여기까지가 로고»를 말한다 [편집장 결정 2026-09-20 · 2-B].
              구 렌더는 간격이 **8px 다음 4px**이라 뒤가 더 좁았고, 눈은 그걸 «인스타가 글자에
              붙었다»로 읽었다 — 로고 덩어리가 어디서 끝나는지가 안 보이는 것이 결함의 정체였다.
              간격만 벌리는 A안 대신 선을 고른 것은 편집장 판정이다(가장 확실한 분리).
              🔴 **아이콘과 생사를 같이 한다**(`hidden sm:block`). 폰에서 살아 있으면 링크도 없는
                 자리에 선만 남고, 좌측 칸 폭이 늘어 위 `gap` 주석이 지키는 13px 여유를 깎는다.
              `bg-border` = §4-B ① 중립 헤어라인 — 새 색을 만들지 않는다. 높이 20px는 워드마크
              글자 높이(28px)보다 낮게 잡아 선이 글자를 가로막지 않게 한다. */}
          <span aria-hidden className="hidden sm:block ml-3.5 h-5 w-px bg-border" />

          {/* 인스타그램 — 브랜드 옆이 제자리다(계정은 로고가 가리키는 그 브랜드의 것).
              ## 🔴 [2026-10-07] **폰에도 열었다 — 자리는 CTA 라벨에서 가져왔다**
              종전엔 데스크탑 전용이었다(`hidden sm:inline-flex`). 이유는 자리였다: 360px에서
              로고 121 + 우측 194 = 315/328px라 **남는 폭이 13px**이었고(2026-09-20 실측,
              2026-10-07 재실측도 **그대로 13px**) 44px은커녕 아이콘 하나도 안 들어갔다.
              그때 적어 둔 길은 「자리를 뺏어 와야 한다(워드마크 숨김 등) — 브랜드를 깎는
              거래라 편집장 판정 사안」이었는데, **편집장이 세 번째 길을 냈다**: 워드마크가
              아니라 **CTA 라벨을 줄인다**(「동화책 만들기」 → **「시작하기」**, 그리고 로그인
              상태의 「내 책장」 → 폰에서만 「책장」). 브랜드도 로그인 동선도 안 깎고 자리가 생긴다.
              ⚠️ 그래서 이 아이콘과 **아래 CTA 라벨은 한 쌍이다.** 라벨을 긴 것으로 되돌리면
                 360px에서 이 줄이 다시 터진다 — 되돌릴 땐 둘을 같이 보고, **360에서 잰다**.
              ⚠️ 폰에서 44px(`h-11`)인 이유는 우측 버튼들과 같다(손가락). 데스크탑 36px 불변.
              ⚠️ `shrink-0` — 없으면 **아주 좁은 폭에서 탭 상자부터 줄어든다**(329px 실측:
                 44 → 34px). 줄어들 것은 글자가 있는 워드마크지 손가락이 닿는 칸이 아니다.
              ⚠️ 구분선은 **데스크탑에만 남는다**(위 `hidden sm:block`) — 선 하나에 양옆
                 14px씩이 붙어 29px을 먹는데, 그건 폰에서 이 아이콘 하나 값보다 비싸다.
                 그래서 폰은 `ml-0.5`로 로고에 바짝 붙인다.
              잉크는 2계층 — 로고(브랜드)와 우측 CTA(전환) 사이에서 셋째 목소리가 되면
              안 된다. 평상시 `muted-foreground`, 호버에만 또렷해진다. */}
          <a
            href={BUSINESS_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Little Tale 인스타그램 (새 창)"
            /* `ml-3.5`(14px) — 구분선 양옆을 같은 14px로 둔다. 종전 `ml-1`(4px)이
               «글자에 붙은» 원인이었다. 로고 내부(10px) < 구분선 바깥(14px) 순서라야
               «얼굴+이름이 한 덩어리, 그 다음이 링크»로 읽힌다. */
            className="inline-flex shrink-0 items-center justify-center h-11 w-11 ml-0.5 sm:h-9 sm:w-9 sm:ml-3.5 rounded-xl text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Instagram className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </a>
          </div>

          {/* 우측: 계정(보조) + 메인 CTA
              🔴 `h-11 sm:h-9` — 모바일에서만 44px. 데스크탑 렌더는 그대로 36px이다.
                 이유: 폰의 fold 안에서 **전환으로 가는 유일한 물리적 경로가 이 줄**인데
                 113×36 / 57×36으로 HIG 44pt 미달이었다(mobile-flow 감사 MOB-P1-004 실측).
                 마우스는 36px로 충분하고 손가락은 아니다 — 그래서 조건부로 나눈다.
              ⚠️ 바 높이(`h-14` = 56px)는 건드리지 않는다. 44 < 56이라 버튼만 커지고
                 nav 높이는 57px 그대로다 → 랜딩 fold 계산·섹션 위치가 안 밀린다(실측 확인).
                 여기서 바를 같이 키우면 그 순간 이 변경이 랜딩 구조 변경이 된다. */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {loading ? (
              /* 자리지킴이도 같이 키운다 — 안 키우면 세션 해석이 끝나는 순간 줄 높이가
                 36→44로 튄다(로딩 중 자리를 잡아 두는 게 이 div의 유일한 목적이다). */
              <div className="h-11 sm:h-9 w-[7.5rem] sm:w-[10.5rem]" aria-hidden />
            ) : isLoggedIn ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSignOut}
                  className="h-11 sm:h-9 px-2.5 rounded-xl text-base text-muted-foreground hover:text-foreground"
                >
                  로그아웃
                </Button>
                {!hideNavButtons && (
                  <Button
                    size="sm"
                    variant="hero"
                    onClick={() => navigate('/my-library')}
                    className={NAV_CTA}
                  >
                    {/* 같은 이유로 폰에서만 짧다 — 로그인 상태의 좌측은 「로그아웃」(4자)이라
                        비로그인(「로그인」 3자)보다 넓어서, 이쪽이 오히려 더 빠듯하다. */}
                    <span className="text-base font-bold sm:hidden">책장</span>
                    <span className="hidden text-base font-bold sm:inline">내 책장</span>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  // returnTo를 **반드시** 붙인다. 없으면 로그인 화면이 소셜에 redirectTo를
                  // 못 주고, GoTrue가 Site URL(=랜딩)로 되돌린다 — 성공해도 로그아웃 화면처럼
                  // 보이는 그 사고다(2026-08-01). 착지는 로그인 후 가장 자연스러운 책장.
                  onClick={() => navigate(`/login?returnTo=${encodeURIComponent('/my-library')}`)}
                  className="h-11 sm:h-9 px-2.5 rounded-xl text-base text-muted-foreground hover:text-foreground"
                >
                  로그인
                </Button>
                {!hideNavButtons && (
                  <Button
                    size="sm"
                    variant="hero"
                    onClick={() => {
                      // "동화책 만들기"는 맨 위가 아니라 생성 폼(#create)으로 —
                      // 구 동작은 scrollTo(0,0)이라 이미 홈이면 사실상 "맨 위로" 버튼이었다
                      // (2026-07-29 마케팅 감사 F13). 홈 밖이면 hash로 이동, HomePage가 스크롤한다.
                      if (window.location.pathname === '/') {
                        /* [계측 2026-10-08] 랜딩에서 누른 시작 버튼 — 맨 아래 CTA와 같은 단계로 센다(세션 1회). */
                        trackFunnel('landing_cta_clicked');
                        document.getElementById('create')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      } else {
                        navigate('/#create');
                      }
                    }}
                    className={NAV_CTA}
                  >
                    {/* 🔴 **「동화책 만들기」 → 「시작하기」**(편집장 2026-10-07).
                        긴 라벨이 360px 상단바의 마지막 여유를 먹어 인스타 아이콘이 못 섰다 —
                        경위는 위 아이콘 주석. 중간에 「+ 동화책」 안을 거쳤고 편집장이
                        **「그냥 시작하기」**로 정했다(기호 하나로 동사를 때우지 않는다).
                        ⚠️ **뷰포트 분기가 없다** — 두 폭에서 같은 한 마디다. 이 페이지가 이미
                           쓰는 말이기도 하다(랜딩 바닥 「지금 무료로 시작하기」).
                        ⚠️ 가는 곳(`#create`)·색·크기는 그대로다. 라벨만 바뀐다. */}
                    <span className="text-base font-bold">시작하기</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};