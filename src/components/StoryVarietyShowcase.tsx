import { cn } from '@/lib/utils';
import { STORY_THEMES, backgroundNamesFor, uniformBackgroundCount } from '@/lib/storyThemes';

interface StoryVarietyShowcaseProps {
  /** 완성본 표지 — 정확히 3장. 5장 스택을 3장으로 줄인 근거는 아래 헤더 주석. */
  covers: string[];
}

/**
 * [랜딩 «완성돼요» 섹션 본문] 좌 = 완성본 표지 3권 / 우 = 다양성 워딩 + 테마 6종 · 배경 배지.
 *
 * ## 좌측은 히어로 표지 스택과 **같은 UI**다 (편집장 지시 2026-08-29)
 * `HomePage.tsx` 히어로의 `-space-x` 겹침 · 가운데 `scale-[1.06]` + shimmer · 양옆 ∓6°
 * · hover 시 부채처럼 펼침 — 마크업과 클래스를 그대로 가져왔다. **다른 것은 크기뿐**이다
 * (히어로 148px 고정 → 여기는 112/148/208 반응형). 두 자리가 같은 물건을 가리키므로
 * 형태가 다르면 "다른 것"으로 읽힌다.
 * 🔴 히어로를 고치면 여기도 같이 고쳐야 한다. 공용 컴포넌트로 안 뽑은 이유: 히어로는
 *    `hidden lg:block` 데스크탑 전용 + 고정 px이고 여기는 3단 반응형이라, 지금 합치면
 *    분기 플래그가 붙은 컴포넌트가 된다(그게 더 비싸다).
 *
 * ## 🔴 표지는 아직 «누를 수 없다» — 빠뜨린 게 아니다
 * 편집장 의도는 "히어로 표지 = 이 섹션으로 이동 / 여기 표지 = 실제 동화책이 열림"이다.
 * 그런데 **열 책이 없다**: 라우트는 `/preview/:id`(내 책)와 `/s/:token`(공유 링크)뿐이고
 * 샘플용 id·토큰이 코드에 없다. 죽은 링크를 놓느니 클릭을 안 걸기로 했다
 * (편집장 판정 2026-08-29 — "지금은 클릭 없이 두고 나중에 붙인다").
 * 붙일 때 할 일: 이 블록을 히어로처럼 `<button>`으로 감싸고 `aria-label` + 캡션 한 줄을
 * 더하면 된다. hover 부채 펼침·shimmer는 이미 그대로 있다.
 *
 * ## 왜 5권 스택(SampleSpreadStagger)을 버렸나
 * 그 데스크탑 회전 스택은 **최소 1008px**를 요구한다(그 파일의 실측 주석). 이 섹션이
 * 2단이 되면서 표지가 받는 폭이 절반으로 줄어 구조적으로 못 담는다.
 *
 * ## 왜 md(768)에서 2단인가
 * 1단으로 두면 768에서 섹션이 **1507px**(실측)까지 자란다 — 그 아래 낱말놀이·왜·FAQ가
 * 전부 그만큼 밀린다. 좌 7 : 우 5 — 표지가 이 섹션의 주인공이라 왼쪽이 넓다.
 *
 * ## 이 섹션이 말하는 것 / 말하지 않는 것
 * 랜딩 아래 「왜 Little Tale」이 이미 "아이가 대답하며 만들어요"·"주인공 모습이 한결같아요"를
 * 카드로 주장한다. 그래서 여기서 그 둘을 **다시 주장하지 않는다** — 이 자리의 새 몫은
 * **다양성**(테마 × 배경)이고, 마지막 한 문장만 그 착지로 쓴다.
 *
 * ## 활자
 * 랜딩 활자 종수는 **잠금값**(모바일 5 · 데스크탑 6, charter/BASELINE.md 판례 #8)이라
 * 새 크기를 만들 수 없다. 여기 쓰는 것은 전부 기존 종: `text-lg`(18) · `text-sm`(14) ·
 * `text-xs`(12). 🔴 `text-base`(16)는 **랜딩에 없는 종**이라 쓰면 잠금이 깨진다.
 */
export const StoryVarietyShowcase = ({ covers }: StoryVarietyShowcaseProps) => {
  /** 테마마다 몇 곳인지 — 손으로 적지 않고 **센다**. 배경을 늘리면 문장이 따라 바뀐다. */
  const perTheme = uniformBackgroundCount();

  return (
    <div className="grid md:grid-cols-[7fr_5fr] gap-10 md:gap-8 lg:gap-12 items-center">
      {/* ── 좌: 완성본 3권 — 히어로와 같은 UI, 크기만 다르다 ───────────── */}
      <div>
      <div className="group flex items-end justify-center -space-x-4 sm:-space-x-6 lg:-space-x-10">
        {covers.slice(0, 3).map((src, i) => (
          <span
            key={src}
            className={cn(
              'relative block rounded-xl transition-transform duration-300 ease-out motion-reduce:transition-none',
              i === 1
                ? 'z-10 scale-[1.06] group-hover:scale-[1.10] group-hover:-translate-y-[11px]'
                : i === 0
                  ? '-rotate-6 group-hover:-rotate-[11deg] group-hover:-translate-x-4 group-hover:-translate-y-[7px]'
                  : 'rotate-6 group-hover:rotate-[11deg] group-hover:translate-x-4 group-hover:-translate-y-[7px]',
            )}
          >
            <img
              src={src}
              alt={`Little Tale로 만든 동화책 표지 ${i + 1}`}
              width={208}
              height={208}
              loading="lazy"
              decoding="async"
              className="w-[112px] h-[112px] sm:w-[148px] sm:h-[148px] lg:w-[208px] lg:h-[208px] object-cover rounded-xl border-2 border-card shadow-lg"
            />
            {/* 가운데 한 장만 빛이 훑는다 — 히어로와 같은 신호("여기 있다"). ChoiceCards의 ww-card-shimmer 재사용. */}
            {i === 1 && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl motion-reduce:hidden"
              >
                <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
              </span>
            )}
          </span>
        ))}
      </div>

        {/* 마무리 두 줄 — **표지 바로 아래, 데스크탑만**(편집장 2026-08-29).
            표지가 곧 "다른 책들"의 증거라 주장이 증거에 붙는다.
            🔴 모바일에선 통째로 감춘다: 폰에서는 배지 목록만으로 이미 길고, 이 두 줄이
               「왜 Little Tale」 카드("아이가 대답하며 만들어요"·"주인공 모습이 한결같아요")와
               한 화면 안에서 겹쳐 읽힌다. 감추는 것이지 지우는 것이 아니다. */}
        <div className="hidden md:block mt-7 text-center">
          <p className="text-lg font-semibold text-foreground mb-2 break-keep">
            같은 테마를 골라도, 같은 책은 나오지 않아요.
          </p>
          <p className="text-sm text-muted-foreground break-keep">
            무엇을 도와줄지, 어디로 갈지 아이의 선택에 따라 세상에 하나뿐인 동화책이 만들어져요.
          </p>
        </div>
      </div>

      {/* ── 우: 다양성 워딩 + 테마 6종 · 배경 배지 ───────────────────── */}
      <div className="text-left">
        {/* 🔴 "6"도 "4"도 **세어서** 넣는다. 한때 "여섯 … 네 곳"으로 박혀 있었고, 그러면
            배경을 하나 늘려도 verify는 초록불인 채 이 문장만 조용히 거짓이 된다(검수 FAIL,
            2026-08-29). 색은 「그래서 이런 게 남아요」(MomentsList)와 같은 `--primary-ink`. */}
        <p className="text-lg text-primary-ink mb-4 break-keep">
          {STORY_THEMES.length}가지 테마, {perTheme ?? '여러'}개의 무대
        </p>

        {/* 테마 한 줄 = 작은 그림 + 이름 + 그 테마의 배경 넷(배지).
            배경 이름은 백엔드 팔레트의 미러이고 드리프트 가드가 CI에서 대조한다
            (storyThemes.ts) — 없는 장소를 광고하지 않기 위해서다. */}
        <ul className="flex flex-col gap-2">
          {STORY_THEMES.map((t) => (
            <li key={t.value} className="flex items-center gap-2.5">
              <img
                src={t.image}
                alt=""
                aria-hidden
                width={56}
                height={56}
                loading="lazy"
                decoding="async"
                className="w-14 h-14 shrink-0 rounded-lg object-cover border border-border/60"
              />
              <p className="text-xs font-semibold text-foreground w-8 shrink-0 pt-1">{t.label}</p>
              {/* 칩 면은 **피치**(`--peach`) — 이 섹션이 앉은 크림 바탕과 같은 난색 계열이라
                  민트(`--secondary`)로 두면 지면에서 혼자 튄다(편집장 2026-08-29).
                  🔴 글자는 반드시 `text-foreground`. `text-muted-foreground`로 뒀더니 칩 바탕 위에서
                  **3.14:1**(12px 요구 4.5:1)로 AA 미달이었다 — 실측 2026-08-29. 작은 글자에
                  옅은 잉크 + 옅은 면을 겹치면 둘 다 옅어진다(원장 F11과 같은 뿌리).
                  면 색을 바꿀 때마다 **12px 기준 4.5:1을 다시 재라.** */}
              <ul className="min-w-0 flex flex-wrap gap-1">
                {backgroundNamesFor(t.value).map((name) => (
                  <li
                    key={name}
                    className="text-xs text-foreground bg-peach/25 rounded-full px-2 py-0.5 whitespace-nowrap"
                  >
                    {name}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
