import { Moon, Crown, Gift, Lightbulb, Languages, BookOpen } from 'lucide-react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * "그래서 이런 게 남아요" — 완성 후에 집에 남는 것들.
 *
 * 🔴 **후기가 아니다.** pre-launch라 실사용자 후기가 없고, 창작 후기에 "진짜 이야기" 라벨을
 *    붙였던 것이 표시광고법 리스크로 제거됐다(2026-07-29 마케팅 감사 F1, 커밋 8e3d276c).
 *    그래서 별점·이름·나이·"후기" 라벨을 **절대 넣지 않는다** — 실후기로 오인될 형식 금지.
 *    실사용자 후기(기명 동의)가 모이면 이 자리를 진짜 후기로 교체한다.
 *
 * 🔴 이모지 금지 — 아이콘은 lucide SVG만(DESIGN.md §9).
 *
 * [2026-07-31] 마퀴 → 세로 리스트. 왼쪽 ChoiceDemo가 "어떻게"를 재생으로 보여주므로
 * 이 열은 "그래서 뭐가 남는지"를 **스캔되게** 세운다 — 흐르면 데모와 움직임이 경합한다.
 * 모바일에서는 아예 감춘다(편집장 판정): 세로가 길어지고, 데모 하나만으로 이 섹션의
 * 일이 성립한다.
 */
const MOMENTS = [
  { icon: Moon, text: '매일 밤 "내가 만든 책 읽어줘"가 시작되는 순간' },
  { icon: Crown, text: '표지에 새겨진 자기 이름을 보고 "내가 작가야!" 하는 순간' },
  { icon: Gift, text: '할머니 생신에 손주가 만든 동화책을 선물하는 순간' },
  { icon: Lightbulb, text: '어른은 못 떠올릴 전개가 아이의 대답에서 튀어나오는 순간' },
  { icon: Languages, text: '내가 만든 이야기라서 영어로도 듣고 싶어지는 순간' },
  { icon: BookOpen, text: '책을 덮자마자 "다음 이야기 만들자!" 하는 순간' },
];

/** `showKicker` — [2026-10-08 랜딩 개편] 랜딩은 머리말 없이 목록만 둔다. */
export const MomentsList = ({ showKicker = true }: { showKicker?: boolean } = {}) => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  return (
    <div ref={ref}>
      {/* 킥커 — 잉크를 **두 번** 옮겼다.
          ① `text-primary`(면 색)는 2.55:1이라 글자용 코랄 `--primary-ink`로 내렸다(2026-08-23).
          ② 코랄 → **딥그린**(편집장 2026-08-29 "이거는 초록색 톤으로, 배경이 초록이니까").
             이 킥커만 이 초록 섹션에서 유일한 난색이라 섹션 밖 물건처럼 떠 있었다.
             `--secondary-foreground`는 `--secondary`(=이 섹션의 민트)의 **짝 잉크**라
             새 값을 만들지 않고 팔레트 안에서 해결된다.
          🔴 실측(섹션 바탕 = mint/20 위 크림 = rgb(229,239,232)):
             · primary-ink(코랄) 4.67:1 → · secondary-foreground(딥그린) **10.78:1**  ← 지금 값
             · `--mint`(면 색) 1.58:1 — 초록이라고 이걸 쓰면 안 읽힌다(①과 같은 사고). */}
      {showKicker && <p className="text-base font-semibold tracking-[0.14em] text-secondary-foreground mb-3">그래서 이런 게 남아요</p>}
      <div>
        {MOMENTS.map((m, i) => (
          <div
            key={i}
            style={{ animationDelay: `${i * 70}ms` }}
            className={cn(
              'grid grid-cols-[auto,1fr] gap-x-3.5 py-3.5',
              i < MOMENTS.length - 1 && 'border-b border-border',
              inView ? 'animate-rise-in motion-reduce:animate-none' : 'opacity-0 motion-reduce:opacity-100',
            )}
          >
            <span className="w-[30px] h-[30px] rounded-[9px] bg-card shadow-md grid place-items-center shrink-0">
              <m.icon className="w-[15px] h-[15px] text-secondary" strokeWidth={1.75} aria-hidden />
            </span>
            <p className="self-center text-lg leading-snug text-foreground/85 break-keep">{m.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
