/**
 * StoryCardDemo — 랜딩 두 번째 칸 «아이가 고른 대로 이야기가 만들어져요»의 카드 한 장.
 *
 * [2026-10-21 편집장 견본 2 회신 K1-A] 옛 시연(`ChatStageDemo`)이 지저분했다 — 그림(아이가 태블릿 카드를 누름) + 그 화면.
 * [2026-10-21 편집장 «1·2 단계만, 두 번째엔 카드 없이 사진만, 높이 늘 같게»]
 *  - ① 밀리가 물어요: 질문 한 줄 + 그림 카드 둘
 *  - ② 다음 장면: 카드는 사라지고 그 선택의 다음 장면 그림만(밀리 한마디는 질문 자리에)
 *  - 화면 칸(`qh-story-stage`)은 비율 고정 — 두 상태의 카드 높이가 같다(누를 때 아래가 튀지 않게).
 * 문장은 실제 마법 이야기 팔레트(`ChatStageDemo` magic goal 장면)와 같다. 영어 랜딩(`/en`)은 같은 장면의 영어판.
 * 계측 없음(새 퍼널 단계는 Edge 화이트리스트·배포가 필요하다).
 */
import { useEffect, useRef, useState } from 'react';
import { choiceCardSrc } from '@/lib/choiceDemoSets';
import { cn } from '@/lib/utils';

const ART = '/assets/landing/milli-tablet.webp';
const COPY = {
  ko: {
    alt: '태블릿 속 그림 카드를 손가락으로 누르는 아이', who: '밀리',
    ask: '우리 어떤 마법 모험을 떠날까?',
    choices: ['꺼진 아기 별을 켜 주자!', '우는 요정을 웃게 하자!'],
    say: ['좋아, 아기 별을 다시 반짝이게 만들어 주자!', '요정 옆에 앉아서 괜찮다고 말해 주자.'],
    steps: ['밀리가 물어요', '다음 장면이 생겼어요'], again: '다시 해 보기',
  },
  en: {
    alt: 'A child tapping a picture card on a tablet', who: 'Milly',
    ask: 'What magic adventure should we go on?',
    choices: ["Let's light up the baby star!", "Let's make the fairy smile!"],
    say: ["Alright, let's make the baby star shine again!", "Let's sit by the fairy and tell her it's okay."],
    steps: ['Milly asks', 'The next scene appears'], again: 'Try again',
  },
} as const;
const IDS = ['magic.goal.0', 'magic.goal.1'] as const;
const NEXT = ['/assets/sample-books/magic-s0B/p05.webp', '/assets/sample-books/magic-s0B/p08.webp'] as const;

export const StoryCardDemo = ({ lang = 'ko', className }: { lang?: 'ko' | 'en'; className?: string }) => {
  const t = COPY[lang];
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pick = (i: number) => {
    window.clearTimeout(timer.current);
    setPicked(i);
    /* 고른 카드에 테두리가 잠깐 보인 뒤 다음 장면으로(눌렀다는 확인). */
    timer.current = window.setTimeout(() => setShown(true), 450);
  };
  const reset = () => { window.clearTimeout(timer.current); setPicked(null); setShown(false); };
  const step = shown ? 1 : 0;

  return (
    <div className={cn('qh-story', className)} lang={lang}>
      <img className="qh-story-art" src={ART} alt={t.alt} loading="lazy" decoding="async" />
      <div className="qh-story-screen">
        <p className="qh-story-ask" aria-live="polite"><small>{t.who}</small>{shown && picked !== null ? t.say[picked] : t.ask}</p>
        <div className="qh-story-stage">
          {shown && picked !== null ? (
            <img className="qh-story-next" src={NEXT[picked]} alt="" loading="lazy" decoding="async" />
          ) : (
            <div className="qh-story-choices" role="group" aria-label={t.ask}>
              {IDS.map((id, i) => (
                <button key={id} type="button" aria-pressed={picked === i} onClick={() => pick(i)}
                  className={cn('qh-story-choice', picked === i && 'on', picked !== null && picked !== i && 'off')}>
                  <img src={choiceCardSrc(id)} alt="" loading="lazy" decoding="async" />
                  <span>{t.choices[i]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="qh-story-prog">
          <i aria-hidden>{t.steps.map((s, i) => <b key={s} className={cn(i <= step && 'on')} />)}</i>
          <span>{step + 1} · {t.steps[step]}</span>
          {shown && <button type="button" className="qh-story-again" onClick={reset}>{t.again}</button>}
        </div>
      </div>
    </div>
  );
};
