import { useEffect, useState } from 'react';
import { chatShellCopy } from '@/lib/chatShellCopy';

/** 그림이 만들어지는 세 단계 — 아이가 읽는 말이라 언어를 따른다. */
const stagesFor = (language?: string) => {
  const c = chatShellCopy(language);
  return [c.sketching, c.coloring, c.finishing] as const;
};

/**
 * 이미지 생성 로딩 — halftone 도트 + 단계 텍스트 순환.
 * 캐릭터 슬롯 + 동화책 페이지 공용. Gemini가 실제 진행률을 안 주므로 텍스트는 타이머 순환.
 * 부모 컨테이너는 `relative`여야 함 (이 컴포넌트는 absolute inset-0).
 */
export const ImageGenLoader = ({ className = '', language }: { className?: string; language?: string }) => {
  const STAGES = stagesFor(language);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStage((s) => (s + 1) % STAGES.length), 1500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-peach/15 via-lilac/10 to-primary/10 ${className}`}>
      {/* Halftone 도트 그리드 — 가운데로 갈수록 진하게, 부드럽게 pulse */}
      <div
        className="grid gap-1 animate-pulse"
        style={{ gridTemplateColumns: 'repeat(7, 6px)' }}
        aria-hidden
      >
        {Array.from({ length: 49 }).map((_, i) => {
          const row = Math.floor(i / 7);
          const col = i % 7;
          const dist = Math.hypot(row - 3, col - 3);
          const opacity = Math.max(0.12, 1 - dist / 4.2);
          return (
            <span
              key={i}
              className="rounded-full bg-primary"
              style={{ width: 6, height: 6, opacity }}
            />
          );
        })}
      </div>
      <p className="text-sm font-medium text-foreground/80">{STAGES[stage]}</p>
    </div>
  );
};
