import { STORY_THEMES, backgroundCountFor, uniformBackgroundCount } from '@/lib/storyThemes';

interface StoryVarietyShowcaseProps {
  /** 완성본 표지 — 정확히 3장. 5장 스택을 3장으로 줄인 근거는 컴포넌트 헤더 주석 참조. */
  covers: string[];
}

/**
 * [랜딩 «완성돼요» 섹션 본문] 좌 = 완성본 표지 3권 / 우 = 다양성 워딩 + 테마 6종.
 *
 * ## 왜 5권 스택을 버렸나
 * 종전 `SampleSpreadStagger`의 데스크탑 회전 스택은 **최소 1008px**를 요구한다(그 파일의
 * 실측 주석). 이 섹션이 2단이 되면서 표지가 받는 폭이 절반(≈460px)으로 줄어 구조적으로
 * 못 담는다. 그래서 스택을 줄인 게 아니라 **다른 배치(부채꼴 3권)** 로 바꿨다.
 * 부채꼴은 폭을 %로만 잡아 컨테이너 폭에 따라 알아서 줄어든다 — 브레이크포인트 계산이
 * 필요 없다(스택이 계속 폭 사고를 낸 이유가 px 기하였다).
 *
 * ## 이 섹션이 말하는 것 / 말하지 않는 것
 * 랜딩 아래 「왜 Little Tale」이 이미 "아이가 대답하며 만들어요"·"주인공 모습이 한결같아요"를
 * 카드로 주장한다. 그래서 여기서 그 둘을 **다시 주장하지 않는다** — 이 자리의 새 몫은
 * **다양성**(테마 × 배경)이고, 나머지 둘은 다양성 문장의 착지로 마지막 한 문단에만 얹는다.
 * 같은 주장을 두 번 하면 둘 다 약해진다(선언문 "특별한 순간" 중복 삭제 선례).
 *
 * ## 왜 md(768)에서 2단인가
 * 1단으로 두면 768에서 섹션이 **1507px**(실측)까지 자란다 — 그 아래 낱말놀이·왜·FAQ가
 * 전부 그만큼 밀린다. 2단이면 각 칸이 340px로 줄어도 표지(≈197px)·타일(≈105px) 둘 다
 * 알아볼 수 있는 크기라 768부터 접는 편이 싸다. 390은 어차피 1단이다.
 *
 * ## 활자
 * 랜딩 활자 종수는 **잠금값**(모바일 5 · 데스크탑 6, charter/BASELINE.md 판례 #8)이라
 * 새 크기를 만들 수 없다. 여기 쓰는 것은 전부 기존 종: `text-lg`(18) · `text-sm`(14) ·
 * `text-xs`(12). 🔴 `text-base`(16)는 **랜딩에 없는 종**이라 쓰면 잠금이 깨진다.
 */
export const StoryVarietyShowcase = ({ covers }: StoryVarietyShowcaseProps) => {
  /**
   * 계단 3권 — 좌상에서 우하로 흘러내리는 배치. **%만 쓴다**(위 주석).
   * 처음엔 가로 부채꼴이었는데 1280 실측에서 우측 글 덩어리(≈700px)에 눌려
   * 표지가 조연처럼 보였다 — 가로로만 퍼지면 컬럼 높이를 하나도 안 쓴다.
   * 계단은 같은 폭에서 세로를 쓰므로 표지를 키우면서 좌우 무게가 맞는다.
   * left(42%) + w(58%) = 100% · top(36%) + 카드높이(62%×W)가 컨테이너 안에 들어가도록
   * 컨테이너 비율은 aspect-[6/7](H = 1.167W).
   */
  const FAN = [
    { left: '0%', top: '0%', rotate: -4, z: 10 },
    { left: '21%', top: '20%', rotate: 2, z: 20 },
    { left: '42%', top: '40%', rotate: -3, z: 30 },
  ];

  /** 시작할 수 있는 곳의 총수 — 6 × 4. 손으로 적지 않고 **센다**(배경을 늘리면 문장도 따라 바뀐다). */
  const perTheme = uniformBackgroundCount();
  const totalPlaces = perTheme === null ? null : STORY_THEMES.length * perTheme;

  return (
    <div className="grid md:grid-cols-2 gap-10 md:gap-8 lg:gap-14 items-center">
      {/* ── 좌: 완성본 3권 ───────────────────────────────── */}
      <div className="relative w-full max-w-[520px] mx-auto aspect-[6/7]">
        {covers.slice(0, 3).map((src, i) => {
          const f = FAN[i];
          return (
            <img
              key={src}
              src={src}
              alt={`Little Tale로 만든 동화책 표지 ${i + 1}`}
              width={320}
              height={320}
              loading="lazy"
              decoding="async"
              className="absolute w-[58%] aspect-square object-cover rounded-2xl border-2 border-card shadow-lg"
              style={{ left: f.left, top: f.top, zIndex: f.z, transform: `rotate(${f.rotate}deg)` }}
            />
          );
        })}
      </div>

      {/* ── 우: 다양성 워딩 + 테마 6종 ────────────────────── */}
      <div className="text-center md:text-left">
        {/* 🔴 "6"도 "4"도 **세어서** 넣는다. 이 줄은 한때 "여섯 … 네 곳"으로 박혀 있었고,
            그러면 배경을 하나 늘려도 verify는 초록불인 채 이 문장만 조용히 거짓이 된다
            (검수 FAIL 지적, 2026-08-29). 아래 타일·"N곳"과 같은 출처를 쓴다. */}
        <p className="text-sm text-muted-foreground mb-3 break-keep">
          {STORY_THEMES.length}가지 테마, 그리고 테마마다 서로 다른 {perTheme ?? '여러'}곳의 무대.
        </p>

        <ul className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-5">
          {STORY_THEMES.map((t) => (
            <li key={t.value}>
              <img
                src={t.image}
                alt={`${t.label} 테마 배경`}
                width={120}
                height={120}
                loading="lazy"
                decoding="async"
                className="w-full aspect-square object-cover rounded-xl border border-border/60"
              />
              {/* 배경 수는 코드가 센다(storyThemes.backgroundCountFor) — 숫자를 문장에 박으면
                  배경을 늘렸을 때 여기만 옛 숫자로 남는다. */}
              <p className="text-xs mt-1.5 text-foreground break-keep">
                {t.label}
                <span className="text-muted-foreground"> · 배경 {backgroundCountFor(t.value)}곳</span>
              </p>
            </li>
          ))}
        </ul>

        <p className="text-lg font-semibold text-foreground mb-3 break-keep">
          같은 테마를 골라도, 같은 책은 나오지 않아요.
        </p>
        <p className="text-sm text-muted-foreground break-keep">
          {totalPlaces ? `${totalPlaces}곳 가운데 어디에서 이야기가 시작되는지부터 아이마다 달라져요. ` : '어디에서 이야기가 시작되는지부터 아이마다 달라져요. '}
          그 안에서 무엇을 도와줄지, 어디로 갈지도 아이가 고른 대로 이어지고요. 주인공은 아이가 만든
          캐릭터 그대로 첫 장부터 마지막 장까지 함께합니다.
        </p>
      </div>
    </div>
  );
};
