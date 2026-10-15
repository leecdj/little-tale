import { useEffect, useRef, useState } from 'react';
import { CHOICE_DEMO_SETS, choiceCardSrc } from '@/lib/choiceDemoSets';
import { CHOICE_DEMO_SETS_EN } from '@/lib/choiceDemoSets.en';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { BrandFace } from '@/components/ui/BrandFace';
import { DemoLangSwitch, type DemoLang } from '@/components/ui/DemoLangSwitch';
/** 실제 챗 아바타 크기(48). 랜딩 데모는 챗 문법을 그대로 재생하므로 매직넘버 대신 이 상수를 쓴다. */
import { AVATAR_SIZE } from '@/components/ui/AvatarPortrait';
import { cn } from '@/lib/utils';

/**
 * 랜딩 "선택 시연" — 아이가 무엇을 하는지 말로 설명하지 않고 **재생해서 보여준다.**
 *
 * 질문 → 카드 두 장 → 한 장이 선택되고 다른 장이 흐려짐 → 그 선택이 만든 문장.
 * 같은 질문에서 **두 개의 다른 책이 갈리는 것**이 이 시연의 전부다.
 *
 * 🔴 여기 나오는 질문·카드그림·결과문장은 **전부 실제 제품 자산**이다(연출 아님).
 *    문구는 `choiceDemoSets.ts`(팔레트 스냅샷), 그림은 `public/assets/choice-cards/`.
 *    스냅샷이 원본과 어긋나면 `choiceDemoSets.test.ts`가 깨진다.
 *
 * ⚠️ 자동 재생인 이유: 클릭을 요구하면 대부분 누르지 않아 시연이 없는 것과 같아진다.
 *    대신 (a) 뷰포트에 들어와야 시작하고 (b) reduced-motion이면 완성 상태로 정지한다.
 */

/**
 * 단계별 시작 시각(ms). 한 사이클 = 마지막 단계 + 여운.
 *
 * [2026-08-01] 5.2s → 3.6s로 조였다(편집장 "좀더 빨리 움직이면 좋겠다").
 * 줄인 건 **카드가 뜨고 골라지는 구간**이고, 결과 문장이 떠 있는 시간(1.65s)은 남겼다 —
 * 그걸 더 줄이면 마지막 한 줄을 못 읽고 넘어간다. 3세트 합계 15.6s → 10.8s.
 * (2026-08-30에 그 «읽는 시간»만 2.25s로 되돌렸다 — 아래 `CYCLE_MS` 주석.)
 */
const PHASE_AT = { question: 200, options: 700, picked: 1500, result: 1950 } as const;
/**
 * [2026-08-30] 3.6s → **4.2s** (편집장 "조금만, 아주 조금만 더 천천히").
 * 🔴 **늘린 자리는 «읽는 시간»이지 «움직이는 속도»가 아니다.** `PHASE_AT`은 한 밀리초도
 *    안 건드렸다 — 질문이 뜨고 카드가 골라지는 리듬은 2026-08-01에 편집장이 "좀 더 빨리
 *    움직이면 좋겠다"로 직접 조인 값이라, 그걸 되돌리면 그때 결정을 뒤집는 것이 된다.
 *    늘어난 600ms는 전부 **결과 문장이 떠 있는 시간**으로 간다: 1.65s → **2.25s**(+36%).
 * ⚠️ 다음에 "더 천천히"가 오면 여기(`CYCLE_MS`)를 먼저 올릴 것. `PHASE_AT`을 늘리면
 *    화면이 굼떠 보이고, 그건 다른 불만이 된다.
 * 3세트 합계 10.8s → 12.6s.
 */
const CYCLE_MS = 4200;
/**
 * 🔴 **세트는 끊기지 않고 계속 돈다**(편집장 지시 2026-08-30 — "채팅 시연도 동일해,
 *    계속 움직여야 해"). 마지막 세트 다음은 첫 세트다.
 *
 * 종전엔 `MAX_CYCLES`(= 세트 수)만큼만 돌고 마지막 상태로 멈췄다. **WCAG 2.2.2
 * (Pause/Stop/Hide)** — 5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단이 있어야 하는데 랜딩에
 * 정지 버튼을 두는 건 과하다고 보아, "스스로 멈춘다"로 풀었던 설계다. 무한 반복이 되면서
 * 그 수단은 **reduced-motion 하나만 남았다**(아래 effect가 그때 타이머를 아예 안 돌리고
 * 첫 세트의 완성 상태만 세운다). 부록 시연(`AppendixDemo`)도 같은 날 같이 뒤집혔고, 선례는
 * 게임 시연(`GamePlayDemo`, 2026-08-29)이 먼저 밟았다 — 그 파일 머리에 이 거래의 근거가
 * 가장 길게 적혀 있다. 세 시연의 규율은 언제나 같이 움직인다.
 */

/**
 * 말하는 사람의 등장 — **얼굴과 버블이 한 덩어리로 온다**(편집장 2026-08-16).
 *
 * 두 요소가 같은 값을 각자 들고 있으면 한쪽만 고쳐져 다시 어긋난다(실제로 그렇게 어긋나 있었다:
 * 버블만 전환을 갖고 얼굴은 t=0에 즉시 섰다). 그래서 값을 여기 한 번만 적고 둘이 나눠 쓴다.
 * 이동량 10px(`translate-y-2.5`)은 아래 선택지·결과 블록과 같은 값이라 화면 전체의 리듬이 하나다.
 */
const SPEAKER_ENTER = 'transition-all duration-300 ease-out';
const SPEAKER_IN = 'opacity-100 translate-y-0';
const SPEAKER_OUT = 'opacity-0 translate-y-2.5';

/**
 * [2026-09-17 편집장 지시] **한국어·영어 둘 다 보인다 — 부록 시연처럼.**
 * 세 세트를 한 바퀴 돌면 언어가 스스로 갈아 끼워지고(한국어 3 → English 3 → 한국어 …),
 * 스위치를 누르면 그 언어의 **첫 세트부터** 다시 편다. 규율은 전부 `AppendixDemo`가 먼저
 * 세운 것을 그대로 따른다(자동 교대 · 누른 뒤에도 교대는 계속 · reduced-motion에서도 스위치는 선다).
 * 영어 문구는 실제 영어 챗 테이블의 복사본이다(`choiceDemoSets.en.ts` + 스냅샷 테스트).
 *
 * 🔴 아래 «아이가 고른 대로 이야기가 이어져요» 킥커는 **두 언어 모두 한국어**다 — 제품 화면이
 *    아니라 랜딩이 부모에게 다는 이름표라서다(부록 시연의 섹션 제목이 영어판에서도 한국어인 것과
 *    같은 층). 버블·카드·결과 문장만 제품 문구이고 그것만 언어를 따른다.
 */
const SETS_BY_LANG: Record<DemoLang, typeof CHOICE_DEMO_SETS> = { ko: CHOICE_DEMO_SETS, en: CHOICE_DEMO_SETS_EN };

/**
 * [2026-10-13 편집장 «15분 카드 예시가 별로 — 예전에 만든 실제 시연을 보여 주자»] 영어 랜딩(L10) 15분 카드 안:
 * `fixedLang`이면 그 언어만 돈다(스위치·자동 교대 없음), `night`이면 밤하늘 카드 위 색으로.
 */
export const ChoiceDemo = ({ fixedLang, night = false }: { fixedLang?: DemoLang; night?: boolean } = {}) => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [lang, setLang] = useState<DemoLang>(fixedLang ?? 'ko');
  const [index, setIndex] = useState(0);
  /** 0=초기 1=질문 2=선택지 3=선택됨 4=결과 */
  const [phase, setPhase] = useState(0);
  /** 카드 그림 로드 실패한 option id — 깨진 이미지 아이콘 대신 색 타일로 대체 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  /** 스위치를 누르면 올린다 — 재생 effect를 처음부터 다시 세우는 표식(`AppendixDemo`와 같은 장치). */
  const [restart, setRestart] = useState(0);
  const timers = useRef<number[]>([]);
  /**
   * 인터벌 콜백이 읽는 «지금 세트». state 업데이터 안에서 `setLang`을 부르면 StrictMode가
   * 업데이터를 두 번 돌려 언어가 **두 번** 뒤집힌다 — 그래서 부수효과는 업데이터 밖에서,
   * 값은 ref로 읽는다.
   */
  const indexRef = useRef(0);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!inView) return;
    // reduced-motion: 타이머를 아예 돌리지 않고 첫 세트의 **완성 상태**만 보여준다.
    // (모션을 끄면서 콘텐츠까지 감추면 안 된다 — 그건 정보 손실이다.)
    if (reduced) { setPhase(4); return; }

    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    const play = () => {
      clear();
      setPhase(0);
      timers.current = [
        window.setTimeout(() => setPhase(1), PHASE_AT.question),
        window.setTimeout(() => setPhase(2), PHASE_AT.options),
        window.setTimeout(() => setPhase(3), PHASE_AT.picked),
        window.setTimeout(() => setPhase(4), PHASE_AT.result),
      ];
    };
    play();
    const cycle = window.setInterval(() => {
      // `%`가 마지막 세트 다음을 첫 세트로 감는다 — 멈추는 조건은 없다(위 주석).
      const next = (indexRef.current + 1) % CHOICE_DEMO_SETS.length;
      // 🔴 한 바퀴가 끝나면 언어를 갈아 끼운다 — 세트 수는 두 언어가 같다(스냅샷 테스트가 잠근다).
      if (next === 0 && !fixedLang) setLang((l) => (l === 'ko' ? 'en' : 'ko'));
      indexRef.current = next;
      setIndex(next);
      play();
    }, CYCLE_MS);
    return () => { clear(); clearInterval(cycle); };
  }, [inView, reduced, restart, fixedLang]);

  /**
   * 언어를 바꾼다 — **첫 세트부터 다시 편다.** 중간에 갈아타면 «못 본 앞 세트가 다른 언어로
   * 지나갔다»가 된다. 누른 뒤에도 자동 교대는 계속 돈다(클릭은 재생을 가져가는 것이 아니라
   * 위치를 옮기는 것 — `AppendixDemo.onSwitchLang`과 같은 규율).
   */
  const onSwitchLang = (next: DemoLang) => {
    if (next === lang) return;
    setLang(next);
    indexRef.current = 0;
    setIndex(0);
    setRestart((n) => n + 1);
  };

  const set = SETS_BY_LANG[lang][index];
  const [a, b] = set.options;
  /** [2026-10-13 편집장 «emdash 없이»] 랜딩(night) 표시만 « — »를 쉼표로 — 원문 표(스냅샷)는 그대로. */
  const txt = (t: string) => (night ? t.replace(/\s*—\s*/g, ', ') : t);

  return (
    /* [2026-08-14] **데스크탑(lg↑)에서만 카드가 자란다** — 편집장 "왼쪽 데모 height가 너무
       컴팩트, 20% 길게 + 컨텐츠도 재배치"(부록 시연 펼침 480px 확장과 같은 지시).
       실측 387px → 목표 ≈464px. 키를 직접 못 박지 않는 이유: 이 카드의 키는 **정사각 카드
       그림 두 장이 결정**한다(폭이 곧 키다). 그래서 늘리는 방법은 둘뿐이고 둘 다 쓴다 —
       ① 지면 폭을 470까지(카드 그림 187 → 206), ② 마감(패딩·간격·글자)을 한 단계씩.
       ⚠️ 폭 상한은 470이다: lg(1024) 정확히에서 이 열의 폭이 (1024−48−56)/2 = 460px이라
          그 이상은 어차피 열에 잘려 의미가 없다(mx-auto라 넘치진 않는다).
       🔴 lg 미만(2열이 깨져 데모 혼자 서는 폭)은 건드리지 않는다 — 거기서는 옆에 견줄
          대상이 없어 "컴팩트하다"는 판정 자체가 성립하지 않았다. */
    <div ref={ref} data-demo="choice" className="w-full max-w-[420px] lg:max-w-[470px] mx-auto">
      {/* 언어 스위치 — 카드 **밖**(위)에 둔다. 부록 시연과 같은 자리·같은 물건이라 두 시연이
          한 페이지에서 같은 문법으로 읽힌다. 카드 안에 넣으면 `key` 리마운트마다 스위치까지
          다시 그려져 누른 직후 깜빡인다. 시연 층이 aria-hidden이 아니어서 접근성 제약은 없지만
          같은 이유로 밖이 맞다. */}
      {!fixedLang && <DemoLangSwitch ariaLabel="이야기 만들기 시연 언어" lang={lang} onSwitch={onSwitchLang} className="mx-auto mb-3" />}
      {/* 지면 = **연한 민트**(편집장 2026-08-29: "하얀색 말고, 배경이 초록이니까 여기도 연한 초록으로").
          🔴 알파(`bg-mint/10` 등)로는 이 방향이 안 나온다 — 이 카드는 민트 섹션 **위**에 있어서
             민트를 얹을수록 섹션보다 **어두워진다**(실측: 섹션 rgb(229,239,232) vs mint/10 카드
             rgb(220,235,226)). 그러면 그림자와 싸우는 «움푹 팬 카드»가 된다.
             그래서 흰 카드에 민트를 **섞어** 불투명색으로 만든다 — 섹션보다 밝은 채로 초록을 띤다.
             실측 rgb(240,248,244): 섹션보다 밝고(카드로 읽힌다) 흰색과는 거리 20(초록으로 보인다).
          ⚠️ 안쪽 보기 카드는 `bg-card`(흰색) 그대로다 — 초록 지면 위 흰 카드라야 «고를 것»으로 선다.
          하드코딩 값이 아니라 토큰 두 개를 섞는다(DESIGN.md). 글자 대비 11.49:1. */}
      <div className={night ? 'qh-choice-night rounded-[14px] p-3' : 'bg-[color-mix(in_srgb,hsl(var(--card))_86%,hsl(var(--mint)))] rounded-2xl border border-border shadow-lg p-4 sm:p-[18px] lg:p-6'}>
        {/* aria-live를 쓰지 않는다 — 5.2초마다 전체를 다시 낭독하면 스크린리더 사용자에게
            방해가 된다(WCAG 2.2.2). 내용은 DOM에 그대로 있어 순차 탐색으로 읽을 수 있고,
            reduced-motion에선 애초에 완성 상태로 정지한다. */}
        {/* 🔴 key={index} 없으면 새 세트의 카드가 **질문보다 먼저 번쩍인다**(2026-08-03 계측으로 확인).
            사이클이 넘어갈 때 `setIndex`(내용 교체)와 `setPhase(0)`(퇴장)이 같은 커밋에서 일어나는데,
            이 컨테이너가 opacity 1인 채로 살아남으면 **새 카드가 이전 세트의 퇴장 애니메이션을
            대신 재생한다**. 실측: 전환 시점에 카드 opacity 0.73 → 0.11 (250ms 동안 새 카드가 보임),
            질문은 그 뒤에야 올라왔다. key를 주면 노드가 새로 마운트돼 opacity 0에서 시작하므로
            퇴장 애니메이션 자체가 없다.
            ⚠️ 타이밍(PHASE_AT·CYCLE_MS)은 건드리지 않는다 — 편집장이 맞춰 놓은 리듬이다.
            언어도 key에 넣는다 — 스위치로 같은 index(0)에 다른 언어가 오면 index만으로는 리마운트가
            안 일어나 옛 카드가 새 문장의 퇴장 애니메이션을 대신 재생한다(위와 같은 사고). */}
        <div key={`${lang}-${index}`}>
          {/* 브랜드 얼굴 + 버블 (편집장 판정 2026-08-03). "이야기 친구" 라벨은 삭제 — 그림이 말한다.
              ⚠️ 알고 고른 트레이드오프다: 챗 문법상 왼쪽 얼굴 = 말하는 사람이라 여기서는
              빨간머리가 AI처럼 읽힌다. 앱 안 규칙(빨간머리 = 아이 본인, 아이는 오른쪽)과 반대다.
              랜딩은 정확성보다 브랜드 노출을 택했다 — 되돌리려면 얼굴을 빼거나 Mascot으로 바꾼다.
              🔴 Sparkles(✨) 금지(2026-07-30 판정, 서비스 전역).
              items-start: 버블이 두 줄이 돼도 얼굴은 첫 줄에 붙어 있어야 화자로 읽힌다. */}
          {/* [2026-08-16] 얼굴 32 → **AVATAR_SIZE(48)**. 편집장 "너무 작다, 오른쪽 버블에 비례하게".
              32px는 버블 높이(실측 lg 45.3px / 모바일 39.9px)의 71%라 브랜드 얼굴이 아니라
              말머리 점처럼 읽혔다. 숫자를 새로 고르지 않고 **실제 챗 아바타 상수를 그대로 쓴다** —
              이 블록은 이미 ChatBubble의 문법(꼬리 방향·왼쪽 화자)을 베껴 온 자리라, 크기까지
              같아야 "랜딩이 챗을 재생한다"는 전제가 성립한다. 48은 버블 높이와도 거의 같다(106%).
              ⚠️ mt-0.5 제거: 얼굴이 버블보다 커진 뒤로는 2px 내림이 정렬을 오히려 깬다.
              ⚠️ gap-2 → gap-2.5: 챗과 같은 간격(10px). 얼굴이 커진 만큼 8px는 붙어 보인다.
              폭 여유 확인(실측 390px): 행 324 − (48+10) = 266px, 가장 긴 질문 "책상까지 어떻게
              갈까?"가 패딩 포함 ~188px라 줄바꿈 없다. */}
          {/* [2026-08-16 2차] **얼굴과 버블이 같이 온다**(편집장 "아이 마스코트 먼저 나오고
              오른쪽 버블이 나오는데 둘 다 동시에"). 종전엔 얼굴이 전환 없이 그려져 세트가
              바뀌는 순간(`key={index}` 리마운트) **t=0에 즉시** 서고, 버블만 200ms 뒤에
              떠올랐다 — 화자가 먼저 도착하고 말이 늦게 따라오는 모양이라 한 사람이 말을
              시작하는 것으로 안 읽혔다. 얼굴에 버블과 **같은 전환·같은 이동량**을 걸어
              둘을 한 덩어리로 만든다(`phase >= 1` 게이트 공유).
              ⚠️ 값을 복제하지 말 것 — 둘이 갈리면 다시 어긋난다. 그래서 상수 하나로 뽑았다. */}
          <div className="flex items-start gap-2.5">
            <BrandFace size={AVATAR_SIZE} className={cn(SPEAKER_ENTER, phase >= 1 ? SPEAKER_IN : SPEAKER_OUT)} />
            <p
              className={cn(
                /* 꼬리는 왼쪽-아래(bl) — 실제 챗 ChatBubble의 AI 버블과 같은 관례다
                   (`rounded-[18px_18px_18px_5px]`). 데모만 다른 모양을 쓰면 어긋난다. */
                'min-w-0 rounded-[14px] rounded-bl-[4px] px-3.5 py-2.5 lg:px-4 lg:py-3',
                night ? 'bg-white text-[#1c2246] font-bold' : 'bg-sky/30',
                'text-[14.5px] lg:text-[15.5px] leading-snug break-keep',
                !night && 'text-foreground',
                SPEAKER_ENTER,
                phase >= 1 ? SPEAKER_IN : SPEAKER_OUT,
              )}
            >
              {txt(set.question)}
            </p>
          </div>

          <div
            className={cn(
              'grid grid-cols-2 gap-2.5 transition-all duration-300 ease-out',
              night ? 'mt-3' : 'mt-3.5 lg:gap-3 lg:mt-6',
              phase >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5',
            )}
          >
            {[a, b].map((opt, i) => {
              const chosen = i === 0;
              return (
                <div
                  key={opt.id}
                  className={cn(
                    'rounded-xl overflow-hidden border-2 shadow-md',
                    night ? 'bg-white/10' : 'bg-card',
                    'transition-all duration-300 ease-out',
                    /* night(랜딩 L10): 고른 카드도 크기는 그대로 — 테두리만(편집장 «커질 필요 없다»). */
                    phase >= 3 && chosen && (night ? 'border-[#f6c45f]' : 'border-primary -translate-y-1 scale-[1.02]'),
                    phase >= 3 && !chosen && 'opacity-40 border-transparent',
                    phase < 3 && 'border-transparent',
                  )}
                >
                  {/* 카드 그림은 장식이 아니라 선택지 자체지만, 라벨이 바로 아래 있으므로
                      중복 낭독을 피해 alt는 비운다.
                      onError 폴백: 이 섹션의 존재 이유가 **증거**라, 깨진 이미지 아이콘이 뜨면
                      구 마퀴보다 신뢰를 더 깎는다. 실패하면 조용한 색 타일로 대체한다
                      (정적 번들 자산이라 재시도 machinery까지는 과하다 — ChoiceCards는
                      런타임 생성 자산이라 재시도를 쓴다). */}
                  {failed[opt.id] ? (
                    <span className="block w-full aspect-square bg-muted" aria-hidden />
                  ) : (
                    <img
                      src={choiceCardSrc(opt.id)}
                      alt=""
                      loading="lazy"
                      onError={() => setFailed((f) => ({ ...f, [opt.id]: true }))}
                      className="block w-full aspect-square object-cover"
                    />
                  )}
                  <span title={night ? txt(opt.label) : undefined} className={cn('block px-2 py-1.5 lg:px-2.5 lg:py-2 text-xs lg:text-[13px] leading-snug', night ? 'qh-choice-label text-white font-semibold' : 'text-foreground break-keep')}>
                    {txt(opt.label)}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className={cn(
              'rounded-xl transition-all duration-[400ms] ease-out',
              night ? 'mt-3 bg-white/10 px-3.5 py-3' : 'mt-3.5 px-3.5 py-3 lg:mt-6 lg:px-4 lg:py-[18px] bg-muted',
              phase >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
            )}
          >
            {/* 🔴 이 줄은 North Star("읽는 아이 → 만드는 아이")를 랜딩에서 증명하는 유일한
                문장인데, 코랄 10.5px로 얹혀 **2.64:1**(기준 4.5)이었다 — 페이지에서 가장 안
                읽히는 글자가 가장 중요한 문장이었다 (2026-08-23 실측).
                고친 축 셋: ⑴ 잉크를 코랄 → `--ink`(따뜻한 먹색, 브랜드 온도 유지)
                ⑵ 크기를 임의값 10.5/11.5 → 스케일 `text-xs`(12px)
                ⑶ 라벨 위계를 자간·굵기로(킥커 규격) — 색을 빼도 "이건 설명 라벨"로 읽힌다.
                코랄을 뺀 건 손실이 아니다: DESIGN.md 코랄 규칙상 이 화면의 vivid 예산은
                CTA가 이미 쓰고 있다. */}
            <span className={cn('block font-semibold mb-1', night ? 'qh-choice-kicker text-[#f6c45f]' : 'text-xs tracking-[0.14em] text-ink/85 lg:mb-1.5')}>
              아이가 고른 대로 이야기가 이어져요
            </span>
            {/* night: 결과 문장은 늘 두 줄 자리 — 세트가 바뀌어도 카드 키가 같다(편집장 «예시들이 같은 크기»). */}
            <span className={cn('block break-keep', night ? 'qh-choice-result text-white' : 'text-sm lg:text-[15px] leading-relaxed text-foreground')}>{txt(a.result)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
