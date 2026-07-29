import type { CSSProperties } from "react";
import { Moon, Crown, Gift, Lightbulb, Languages, BookOpen } from "lucide-react";

/**
 * "이런 순간을 만들어요" 마퀴 — 구 후기 마퀴의 자리·모션을 잇는 **약속 프레임** 섹션.
 *
 * 🔴 후기가 아니다. pre-launch라 실사용자 후기가 없고, 창작 후기에 "진짜 이야기" 라벨을
 *    붙였던 것이 표시광고법 리스크로 제거됐다(2026-07-29 마케팅 감사 F1).
 *    그래서 별점·이름·나이·"후기" 라벨을 절대 넣지 않는다 — 실후기가 오인될 형식 금지.
 *    실사용자 후기(기명 동의)가 모이면 이 컴포넌트를 진짜 후기 마퀴로 교체한다.
 */
// 🔴 Sparkles(✨) 아이콘 금지 — 서비스 전역에서 쓰지 않기로 함(2026-07-30 사용자 판정).
const MOMENTS = [
  { icon: Moon, text: '매일 밤 "내가 만든 책 읽어줘"가 시작되는 순간' },
  { icon: Crown, text: '표지에 새겨진 자기 이름을 보고 "내가 작가야!" 하는 순간' },
  { icon: Gift, text: "할머니 생신에 손주가 만든 동화책을 선물하는 순간" },
  { icon: Lightbulb, text: "어른은 못 떠올릴 전개가 아이의 대답에서 튀어나오는 순간" },
  { icon: Languages, text: "내가 만든 이야기라서 영어로도 듣고 싶어지는 순간" },
  { icon: BookOpen, text: '첫 권을 덮자마자 "다음 이야기 만들자!" 하는 순간' },
];

export const MomentsMarquee = () => (
  <div className="overflow-hidden" style={{ "--marquee-duration": "45s" } as CSSProperties}>
    {/* 배열 ×2 복제 = marquee keyframe(-50% 이동)의 무한 루프 전제. gap-4(1rem)와
        keyframe의 -0.5rem 보정이 짝이다 — gap을 바꾸면 keyframe도 함께. hover 시 일시정지. */}
    {/* reduced-motion: 마퀴가 translateX(0)에서 멈추면 overflow-hidden에 카드 대부분이 갇힌다 —
        정적 wrap 그리드로 전환하고 복제 절반은 숨긴다(구 후기 마퀴의 해법 승계, PR#549 검수). */}
    <div className="flex w-max gap-4 animate-marquee hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:px-4">
      {[...MOMENTS, ...MOMENTS].map((m, i) => (
        <div
          key={i}
          aria-hidden={i >= MOMENTS.length}
          className={
            'w-[260px] sm:w-[300px] shrink-0 bg-card rounded-xl border border-border/60 p-4 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md' +
            (i >= MOMENTS.length ? ' motion-reduce:hidden' : '')
          }
        >
          {/* 아이콘 색 = secondary(세이지) — 민트 섹션 배경과 같은 계열로 조화(코랄은 이 블록과 충돌, 2026-07-30 판정) */}
          <m.icon className="w-5 h-5 text-secondary mb-2.5" strokeWidth={1.75} aria-hidden />
          <p className="text-[13px] sm:text-sm text-foreground/90 leading-relaxed break-keep">{m.text}</p>
        </div>
      ))}
    </div>
  </div>
);
