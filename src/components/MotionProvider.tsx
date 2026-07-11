/**
 * [게임화 1단계] 모션 스택 루트 — 스펙 §6 (스프링 물리 1급)
 * LazyMotion strict: m.* 외 motion.* 직접 사용 시 throw — 번들 보호 가드레일.
 * reducedMotion="user": OS 모션 감소 설정 존중 (m.* 트랜스폼 애니메이션 자동 비활성).
 */
import { LazyMotion, domAnimation, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export const MotionProvider = ({ children }: { children: ReactNode }) => (
  <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
  </LazyMotion>
);
