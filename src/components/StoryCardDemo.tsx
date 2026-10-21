/**
 * StoryCardDemo — 랜딩 두 번째 칸 «아이가 고른 대로 이야기가 만들어져요»의 카드 한 장.
 *
 * [2026-10-21 편집장 견본 2 회신 K1-A] 옛 시연(`ChatStageDemo` — 무대 그림 + 말풍선 둘 + 안내 줄 + 카드)이 지저분했다.
 * 레퍼런스(Speak·Duolingo — «앱 화면 하나», Bedtimestory — «바로 눌러 보기»)를 따라 덜어 냈다:
 *  - 위: 아이가 태블릿 속 그림 카드를 누르는 그림(밀리 3D · 화면 속 카드 = 아래 카드와 같은 별·요정)
 *  - 아래: 그 화면 — 밀리의 질문 한 줄 + 진짜 선택 카드 둘(`choiceCardSrc`). 누르면 고른 카드만 남고 다음 장면 + 밀리 한마디.
 *  - 1·2·3은 따로 칩을 두지 않고 카드 아래 진행 줄로만(«밀리가 물어요 → 아이가 골랐어요 → 다음 장면이 생겼어요»).
 * 문장은 실제 마법 이야기 팔레트(`ChatStageDemo` 의 magic goal 장면)와 같다 — 시연이 제품과 다른 말을 하지 않게.
 * 계측 없음(새 퍼널 단계는 Edge 화이트리스트·배포가 필요하다 — 효과를 보고 붙인다).
 */
import { useEffect, useRef, useState } from 'react';
import { choiceCardSrc } from '@/lib/choiceDemoSets';
import { cn } from '@/lib/utils';

const ART = '/assets/landing/milli-tablet.webp';
const ASK = '우리 어떤 마법 모험을 떠날까?';
const CHOICES = [
  { id: 'magic.goal.0', label: '꺼진 아기 별을 켜 주자!', next: '/assets/sample-books/magic-s0B/p05.webp', say: '좋아, 아기 별을 다시 반짝이게 만들어 주자!' },
  { id: 'magic.goal.1', label: '우는 요정을 웃게 하자!', next: '/assets/sample-books/magic-s0B/p08.webp', say: '요정 옆에 앉아서 괜찮다고 말해 주자.' },
] as const;
const STEPS = ['밀리가 물어요', '아이가 골랐어요', '다음 장면이 생겼어요'] as const;

export const StoryCardDemo = ({ className }: { className?: string }) => {
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pick = (i: number) => {
    window.clearTimeout(timer.current);
    setPicked(i); setShown(false);
    timer.current = window.setTimeout(() => setShown(true), 600);
  };
  const reset = () => { window.clearTimeout(timer.current); setPicked(null); setShown(false); };
  const step = picked === null ? 0 : shown ? 2 : 1;

  return (
    <div className={cn('qh-story', className)}>
      <img className="qh-story-art" src={ART} alt="태블릿 속 그림 카드를 손가락으로 누르는 아이" loading="lazy" decoding="async" />
      <div className="qh-story-screen">
        <p className="qh-story-ask"><small>밀리</small>{ASK}</p>
        <div className="qh-story-choices" role="group" aria-label={ASK}>
          {CHOICES.map((c, i) => (
            <button
              key={c.id} type="button" aria-pressed={picked === i} onClick={() => pick(i)}
              className={cn('qh-story-choice', picked === i && 'on', picked !== null && picked !== i && 'off')}
            >
              <img src={choiceCardSrc(c.id)} alt="" loading="lazy" decoding="async" />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
        {picked !== null && shown && (
          <div className="qh-story-next" aria-live="polite">
            <img src={CHOICES[picked].next} alt="" loading="lazy" decoding="async" />
            <p><small>밀리</small>{CHOICES[picked].say}</p>
          </div>
        )}
        <div className="qh-story-prog">
          <i aria-hidden>{STEPS.map((s, i) => <b key={s} className={cn(i <= step && 'on')} />)}</i>
          <span>{step + 1} · {STEPS[step]}</span>
          {step === 2 && <button type="button" className="qh-story-again" onClick={reset}>다시 해 보기</button>}
        </div>
      </div>
    </div>
  );
};
