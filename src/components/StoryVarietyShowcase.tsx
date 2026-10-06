import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STORY_THEMES, backgroundNamesFor, uniformBackgroundCount } from '@/lib/storyThemes';
import type { SampleBook } from '@/lib/sampleBooks';
import { LANDING_VALUE_STACK } from '@/lib/checkoutProduct';
import { SampleCoverArt } from '@/components/sample/SampleCoverArt';

/**
 * 표지 3권 아래 — **한 권에 담기는 것** (편집장 결정 2-A, 2026-09-17).
 *
 * 외부 피드백(CoLearn 비교)의 유효타 «무엇을 사는가가 흐리다»에 답하는 자리다. 제공물
 * (본문·그림·뒤 4장·목소리·책장)을 시연 넷이 흩어서 보여주긴 했지만 **세어 주는 칸이
 * 없었고**, 폰은 과정 4단계까지 숨겨 그 칸이 0이었다.
 * ⚠️ 공유(F9)는 **기능으로는 살아 있다** — 2026-10-07에 이 목록에서만 뺐다(받는 «물건»이
 *    아니라 할 수 있는 «행동»이라 다른 줄과 층위가 달랐다. 경위 = `LANDING_VALUE_STACK` 주석).
 *
 * 🔴 자리가 **왼쪽(표지) 열**인 이유: 이 목록은 «그 책 한 권에 든 것»이라 물건(표지) 옆이 맞다.
 *    오른쪽 열의 몫은 다양성 하나(파일 머리 주석 «이 섹션이 말하는 것») — 거기 얹으면 열이
 *    두 가지를 말하게 된다.
 * 🔴 문구는 `LANDING_VALUE_STACK` 하나에서 온다 — 챗 페이월과 **같은 네 줄**이라(2026-10-07
 *    확정, 플래그 ON에서 문자열까지 같다) 두 화면이 다른 수·다른 약속을 말할 수 없다.
 *    여기서 항목을 새로 쓰지 말 것. 줄 수가 바뀌면 아래 2열 균형(2+2)도 함께 본다.
 * 🔴 가격은 없다. 랜딩 가격 노출은 별도 결정(1-A, 런칭 A/B)이다.
 *
 * 활자는 이 섹션의 기존 종(14·16)만 쓴다 — 랜딩 활자 종수는 잠금값(파일 머리 «활자»).
 * 킥커 잉크 `--primary-ink`: 크림 위 5.51:1(상품안내 B1 실측값과 같은 짝). 체크 아이콘도 같은 잉크.
 * 항목은 폰 1열, sm부터 2열 — 세로로 길게 서면 «리스트를 읽는 페이지»가 된다.
 * [2026-10-07] 여섯 줄(3+3) → **네 줄(2+2)**. 대시 절이 빠지면서 한 줄이 한 가지만 말하고,
 * 두 열이 같은 키로 서서 칸이 안 어긋난다 — 홀수였을 때 생기던 꼬리 한 줄이 없다.
 */
const LandingValueStack = () => (
  <div className="w-full max-w-[420px] sm:max-w-[560px] lg:max-w-[668px]">
    <p className="mb-2.5 text-base font-semibold tracking-[0.14em] text-primary-ink">한 권에 담기는 것</p>
    <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {LANDING_VALUE_STACK.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Check className="mt-[5px] h-4 w-4 shrink-0 text-primary-ink" strokeWidth={2.25} aria-hidden />
          <span className="text-lg leading-snug text-foreground/85 break-keep">{item}</span>
        </li>
      ))}
    </ul>
  </div>
);

/**
 * 테마 목록의 **머리말** — 「6가지 테마, 24개의 무대」 딱 그 한 마디.
 *
 * ## 🔴 자리를 두 번 옮겼고, 세 번째로 제목 아래에 되돌리지 말 것
 * [2026-08-29 ①] 오른쪽 칼럼 리드 → ② h2 「이런 동화책이 완성돼요」 아래 부제(«…아이의 선택에
 * 따라 같은 무대도 다른 이야기가 돼요»까지 붙은 긴 문장) → ③ **편집장이 그 부제를 걷어내고
 * 수만 남겨 여기로 내렸다**("이거 삭제 … 각 테마 정렬한 곳 상단에 그냥 적어두자").
 * 이유는 자리에 있다: 이 수가 가리키는 물건(테마 여섯 줄 · 배지 스물넷)이 **바로 아래 있다.**
 * 제목 밑에 두면 아직 안 보이는 것을 예고하는 문장이 되고, 여기 두면 목록의 이름표가 된다.
 * 그래서 문장이 아니라 **명사구**이고 마침표가 없다.
 *
 * 🔴 "6"도 "24"도 **세어서** 넣는다. 한때 "여섯 … 네 곳"으로 박혀 있었고, 그러면 배경을
 * 하나 늘려도 verify는 초록불인 채 이 문장만 조용히 거짓이 된다(검수 FAIL, 2026-08-29).
 *
 * 활자는 아래 무대 이름 배지보다 위를 유지한다(지금 리드 18 · 배지 폰 13 / sm부터 14 —
 * 2026-08-30 확대 전에는 14/12였고, 배지 폰만 2026-09-20에 한 칸 더 올라갔다).
 * **위계가 값이지 값 자체가 값이 아니다** — 배지를 키울 때마다 이 줄이 여전히 위인지 확인한다.
 * 잉크는 `text-foreground`: 14px에 `text-muted-foreground`를 쓰면 AA 하한에 붙는다(같은 사고가
 * 아래 배지 주석에 있다 — 옅은 잉크 + 옅은 면을 겹치면 둘 다 옅어진다).
 */
const StoryVarietyCounts = () => {
  const perTheme = uniformBackgroundCount();
  /** 무대 총수 = 테마 × 테마당 배경. 이것도 **센다** — 6이나 4를 고치면 24가 따라 바뀐다. */
  const total = perTheme === null ? null : STORY_THEMES.length * perTheme;
  return (
    <p className="mb-3 text-lg font-semibold text-foreground break-keep">
      {STORY_THEMES.length}가지 테마, {total ?? '여러'}개의 무대
    </p>
  );
};

interface StoryVarietyShowcaseProps {
  /** 완성본 3권 — 표지이자 팝업이 열 책. 5장 스택을 3장으로 줄인 근거는 아래 헤더 주석. */
  books: SampleBook[];
  /** 표지를 눌렀다 — 두 번째 인자는 «누른 표지의 화면 중심»(팝업이 그 점에서 자란다). */
  onOpen: (book: SampleBook, origin: { x: number; y: number }) => void;
}

/**
 * [랜딩 «완성돼요» 섹션 본문] 좌 = 완성본 표지 3권 / 우 = 다양성 워딩 + 테마 6종 · 배경 배지.
 *
 * ## 좌측은 히어로 표지 스택과 **같은 UI**다 (편집장 지시 2026-08-29)
 * `HomePage.tsx` 히어로의 `-space-x` 겹침 · 가운데 `scale-[1.06]` + shimmer · 양옆 ∓6°
 * · hover 시 부채처럼 펼침 — 마크업과 클래스를 그대로 가져왔다. **다른 것은 크기뿐**이다
 * (히어로 148px 고정 → 여기는 112/148/124/236/264 반응형 — md에서 한 번 줄었다가 lg부터 커진다.
 * 768에서 2단이 되며 칸이 좁아지고, lg부터는 우측이 고정폭이라 남는 폭을 표지가 전부 가져간다). 두 자리가 같은 물건을 가리키므로
 * 형태가 다르면 "다른 것"으로 읽힌다.
 * 🔴 히어로를 고치면 여기도 같이 고쳐야 한다. 공용 컴포넌트로 안 뽑은 이유: 히어로는
 *    `hidden lg:block` 데스크탑 전용 + 고정 px이고 여기는 3단 반응형이라, 지금 합치면
 *    분기 플래그가 붙은 컴포넌트가 된다(그게 더 비싸다).
 *
 * ## 표지를 누르면 **그 책이 열린다** [2026-09-04]
 * 구 주석은 "열 책이 없다(라우트는 /preview/:id·/s/:token뿐)"였다 — 그 전제가 끝났다.
 * `sampleBooks.ts`에 완성본 3권이 실물로 들어왔고(본문 10쪽 + 삽화 + 부록), 라우트가 아니라
 * **팝업**(`SampleBookDialog`)이 연다. URL은 안 바뀐다 — 닫으면 이 자리로 돌아온다.
 *
 * 🔴 표지는 **그 책의 진짜 표지**다(ADR-0045 · `COVER_SOURCE_PAGE`쪽 그림 + 제목 + 작가명).
 *    마케팅용으로 따로 만든
 *    그림을 걸면 누르는 순간 다른 책이 열려 거짓말이 된다 — 그래서 구 sample-5·6·7을 걷었다.
 *    부수 효과로 이 섹션이 **853KB 가벼워졌다**(926KB jpg 3장 → 73KB webp 썸네일 3장).
 * ⚠️ 랜딩에는 `coverThumbUrl`(528)을 건다. 원본(1024)은 팝업 안에서만 쓴다.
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
 * 카드로 주장한다. 그래서 여기서 그 둘을 **다시 주장하지 않는다** — 이 자리의 몫은
 * **다양성**(테마 × 배경) 하나다.
 * 🔴 한때 "같은 테마를 골라도, 같은 책은 나오지 않아요." + "…세상에 하나뿐인 동화책이
 *    만들어져요."를 표지 아래에 뒀다가 **편집장이 걷어냈다**(2026-08-29). 되살리지 말 것 —
 *    표지 셋과 배지 스물넷이 이미 그 말을 하고 있어서 글이 증거를 설명하는 꼴이 됐다.
 * ⚠️ [2026-09-17 · 편집장 결정 2-A] 표지 아래에 **«한 권에 담기는 것»** 목록(`LandingValueStack`)이
 *    섰다. 위 2026-08-29 판정과 다른 물건이다 — 그때 걷은 것은 증거를 다시 *설명하는 주장*이었고,
 *    이건 제공물을 *세는 명세*(결제 시트와 같은 재료)다. 주장 문장을 이 자리에 되살리는 근거로
 *    쓰지 말 것. 근거·자리 선택은 그 컴포넌트 주석.
 *
 * ## 활자
 * 랜딩 활자 종수는 **잠금값**(모바일 5 · 데스크탑 6, charter/BASELINE.md 판례 #8)이라
 * 새 크기를 만들 수 없다. 여기 쓰는 것은 전부 기존 종: 18 · 16 · 14다.
 * 🔴 **구 주석은 16을 금지했는데 그 근거가 뒤집혔다**(2026-08-30 편집장 확대). 16은 이제
 *    히어로 신뢰 배지·FAQ 답변이 쓰는 종이라 랜딩에 존재한다. 반대로 이 섹션에서 12는
 *    사라졌다 — 한 단계씩 올리라는 지시였다. **잠금 판정은 값 목록이 아니라 상단 뷰포트
 *    실측**이므로, 이 파일을 고칠 때는 목록을 외우지 말고 charter_audit를 다시 돌린다.
 */
export const StoryVarietyShowcase = ({ books, onOpen }: StoryVarietyShowcaseProps) => {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-[1fr_280px] gap-10 md:gap-8 lg:gap-12 items-center">
      {/* ── 좌: 완성본 3권 — 히어로와 같은 UI, 크기만 다르다 ───────────── */}
      {/* 🔴 **겹치지 않는다** [2026-09-04, 두 번 고쳐서 여기 왔다].
          ① 표지에 제목이 얹히면서 종전 겹침(−16/−24/−40px)이 바깥 두 권의 제목을 글자 단위로
             잘라 먹었다 → 겹침을 −8/−12/−16으로 줄였다.
          ② 그런데 제목이 **한 줄**이 되자(편집장 지시) 글자가 카드 양끝까지 뻗어, 줄인 겹침에도
             다시 가렸다(실측: 「…있을까«?»」·「«W»here Did the…」).
          ③ 틈으로 바꿨다가, **편집장이 조율판에서 겹침 −20px으로 되돌렸다**(2026-09-04).
             ⚠️ 그러면 ①②의 위험이 돌아온다 — 가운데 카드가 `z-10`이라 **양옆 표지의 바깥쪽
                제목 끝**을 덮을 수 있다. 값을 바꿀 때는 반드시 세 표지의 제목 끝을 눈으로 볼 것.
          ④ **그 위험은 지금 실제로 일어나 있고, 편집장이 그대로 두기로 했다**(2026-09-05).
             실측: 가운데 카드가 오른쪽 표지 제목 앞 **23px**(1440에서)을 덮어
             「The Baby Rabbit's Shiny Stone」이 「aby Rabbit's…」로 보인다. 폰(390)에서는
             93px 중 20px이라 비율이 더 크다. 옛 제목(「Where Did the Stone Roll To?」)도
             똑같이 「ere Did…」로 잘렸다 — **제목을 바꿔서 생긴 결함이 아니다.**
             🔴 «고쳐 두자»고 다시 손대지 말 것. 제시한 안 둘(활자 축소 5.6cqw · 양옆 제목만
                안쪽 여백)을 편집장이 보고 **A(그대로)** 를 골랐다. 마우스를 올리면 카드가
                벌어져 다 읽히고, 접근성 이름(`aria-label`)에는 제목이 온전히 들어 있다.
                다시 열려면 그 판정부터 뒤집어야 한다.
          ⚠️ 폭 계산: lg에서 3×236 − 겹침 40 = 668px로 좌측 칼럼(772px) 안. 카드를 키우려면
             이 수부터 다시 잰다(xl 264는 종전에 넘쳐서 걷었다). */}
      {/* 왼쪽 열 = 표지 3권 + 그 아래 «한 권에 담기는 것»(2-A). 표지 묶음의 마크업·클래스는
          그대로고, 세로로 하나 더 쌓였을 뿐이다 — 히어로 스택과 «같은 UI» 계약은 표지 묶음에
          걸린 것이라 이 래퍼는 그 계약 밖이다. */}
      {/* 표지 묶음 ↔ 제공물 목록 간격. [2026-09-23] `gap-7 lg:gap-8`(28/32px) →
          **`gap-9 lg:gap-10`(36/40px)** — 편집장 「아주 조금 더 넓게, 모바일 데스크탑 둘 다」.
          둘 다 +8px다. 표지는 «물건»이고 목록은 «명세»라 같은 덩어리로 붙어 읽히면 안 된다.
          ⚠️ [2026-09-23 정정] 폰에서는 목록이 통째로 숨으므로 이 간격은 **데스크탑에서만** 일을
             한다(자식이 하나면 `gap`은 적용되지 않는다). */}
      <div className="flex flex-col items-center gap-9 lg:gap-10">
      <div className="group flex items-end justify-center -space-x-5">
        {books.slice(0, 3).map((book, i) => (
          <button
            key={book.id}
            type="button"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onOpen(book, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
            /* 누르기 직전에 표지 원본(1024)을 당겨 둔다 — 팝업이 열리자마자 표지가 서 있다.
               `<link rel=prefetch>`가 아니라 Image()인 이유: 취소·중복이 브라우저 캐시에서
               알아서 접히고, 랜딩 초기 로딩에는 한 바이트도 안 얹힌다(누를 때만 돈다). */
            onPointerEnter={() => { const im = new Image(); im.src = book.coverImageUrl; }}
            aria-label={`${book.authorName} 작가의 동화책 「${book.title}」 읽어보기`}
            className={cn(
              'relative block rounded-xl transition-transform duration-300 ease-out motion-reduce:transition-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              'active:scale-[.97]',
              i === 1
                ? 'z-10 scale-[1.06] group-hover:scale-[1.10] group-hover:-translate-y-[11px]'
                : i === 0
                  ? '-rotate-6 group-hover:-rotate-[11deg] group-hover:-translate-x-4 group-hover:-translate-y-[7px]'
                  : 'rotate-6 group-hover:rotate-[11deg] group-hover:translate-x-4 group-hover:-translate-y-[7px]',
            )}
          >
            {/* 제목·작가명이 표지에 얹힌다 — 팝업을 열었을 때의 표지와 **같은 조판**이다
                (`SampleCoverArt` 헤더). 그림만 걸어 두면 «무슨 책인지 모르는 그림 세 장»이 된다. */}
            <SampleCoverArt
              book={book}
              sizeClassName="w-[104px] h-[104px] sm:w-[140px] sm:h-[140px] md:w-[116px] md:h-[116px] lg:w-[236px] lg:h-[236px]"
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
          </button>
        ))}
      </div>
      {/* 🔴 **폰에서는 이 칸을 통째로 감춘다**(편집장 2026-09-23 3차 판정).
          같은 날 세 번 움직였다: ①블록째 숨김 → ②「문구만 없애라는 거야, 책에 뭐가 있는지는
          유지해야 해」로 라벨만 숨김 → ③「이거 다 하이드」로 다시 블록째. 지금은 ③이다.

          ⚠️ **잃는 것을 적어 둔다.** 이 칸은 2026-09-17에 외부 피드백(CoLearn 비교)의 유효타
             «무엇을 사는가가 흐리다»에 답하려고 편집장이 직접 세운 것이다(결정 2-A). 랜딩에서
             제공물(본문·삽화·낱말놀이·목소리·공유·책장)을 **세어 주는 자리는 여기 하나뿐**이고,
             나머지는 결제 시트라 퍼널을 통과한 뒤에야 나온다. 즉 **주 트래픽인 폰에서 그 답이
             다시 0이 된다** — 되살릴 이유가 생기면 그 판정부터 읽을 것.
          `sm`(640) 기준인 이유: 이 파일이 쓰는 다른 분기(목록 1열↔2열)와 같은 전환점이다. */}
      <div className="hidden sm:block w-full">
        <LandingValueStack />
      </div>
      </div>

      {/* ── 우: 테마 6종 · 배경 배지 ─────────────────────────────────── */}
      <div className="text-left">
        <StoryVarietyCounts />
        {/* 테마 한 줄 = 작은 그림 + 이름 + 그 테마의 배경 넷(배지).
            배경 이름은 백엔드 팔레트의 미러이고 드리프트 가드가 CI에서 대조한다
            (storyThemes.ts) — 없는 장소를 광고하지 않기 위해서다. */}
        <ul className="flex flex-col gap-2">
          {STORY_THEMES.map((t) => (
            <li key={t.value} className="flex items-center gap-2">
              {/* 썸네일은 **배지가 1줄로 서는 한도**에서 최대로 키운 값이다(편집장 2026-08-29
                  "간격 자체는 테마 이미지를 더 키우자"). 한도를 정하는 것은 가장 긴 조합
                  «가족»(거실 소파·고소한 부엌·마당 그네·포근한 침대)이고, 남는 폭은 뷰포트마다 다르다.
                  🔴 md에서만 한 번 줄었다가 lg에서 되돌아온다 — 768은 2단이 반반이라 칸이 344px로
                     가장 좁다. 이 숫자들을 만지면 **네 뷰포트에서 배지 줄 수를 다시 셀 것**(원장에 표 있음).
                     실측 없이 키우면 «가족»(가장 긴 조합)만 조용히 2줄이 된다.
                  ⚠️ 한때 lg 88 · xl 96까지 키웠다가 되돌렸다 — 1440 섹션이 612 → 852px로 불었다.
                     "이미지를 키우자"는 **모바일** 지시였고, 데스크탑엔 원래 여백이 있었다.
              */}
              <div className="relative w-[72px] h-[72px] md:w-[60px] md:h-[60px] lg:w-[72px] lg:h-[72px] shrink-0 rounded-lg overflow-hidden border border-border/60">
                <img
                  src={t.image}
                  alt=""
                  aria-hidden
                  width={72}
                  height={72}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                {/* 🔴 테마명은 **사진 위에 얹힌다**(전 구간) — 옆 라벨 칸(32px)이 배지가 쓸
                    폭을 먹어서 390·768에서 배지가 2줄로 접혔다(편집장 2026-08-29 "2열인 게 이상해서").
                    라벨을 사진으로 옮기면 그 폭이 배지에게 돌아가 6테마 전부 **1줄**로 선다.
                    처음엔 lg(1024) 이상에서만 옆 라벨을 남겼는데, 거기서 «가족»이 **1px 차이**로
                    접혔다(필요 268 / 가용 267 실측). 라벨 칸 32px + 간격 8px가 정확히 그 원인이라
                    전 구간을 오버레이로 통일했다 — 분기 하나가 사라지고 썸네일도 커졌다.

                    **그림을 가리지 않는다** — 불투명 띠로 한 번 만들었다가 반려됐다(편집장: "사진은
                    그대로 두고 오버레이 형식으로 하얀 폰트로"). 그래서 아래에서 위로 사라지는
                    그라데이션 + 흰 글자다.
                    🔴 그라데이션 세기는 취향이 아니라 **가독성 하한**이다. 여섯 씬이 밝기가 제각각이고
                       (하늘 사탕성=밝음 · 깜깜 동굴=어두움) 그림 위 글자는 헌장 대비 스캔에서 제외되므로
                       (판례 #3) 자동으로 안 잡힌다. `from-black/80 via-black/55`는 **최악(순백 배경)에서도**
                       흰 글자가 AA를 넘도록 잡은 값이다 — 옅게 바꾸려면 6장 전부 실측하고 바꿀 것.
                       `pb-1.5`는 글자를 아래 모서리에서 띄운 값(편집장 "너무 하단에 붙어 있어").
                       글자를 더 올리면 그라데이션이 옅은 구간으로 들어가므로 **올릴 때마다 다시 잰다.** */}
                <span className="absolute inset-x-0 bottom-0 pt-5 pb-1.5 bg-gradient-to-t from-black/80 via-black/55 to-transparent text-center text-sm font-semibold text-white leading-tight">
                  {t.label}
                </span>
              </div>
              {/* 칩 면은 **피치**(`--peach`) — 이 섹션이 앉은 크림 바탕과 같은 난색 계열이라
                  민트(`--secondary`)로 두면 지면에서 혼자 튄다(편집장 2026-08-29).
                  🔴 세기는 `/25` → **`/15`**(편집장 2026-08-29 "좀 더 흐리게 연하게, 너무 튀어").
                     실측(peach 18 85% 72% 를 지면 40 30% 97% 위에 합성):
                       · /25 = rgb(248,226,215) · 지면과의 거리 ΔRGB **37.8**
                       · /15 = rgb(249,235,227) · 지면과의 거리 ΔRGB **22.7**  ← 지금 값
                       · /10 = rgb(249,239,233) · 지면과의 거리 ΔRGB 15.1 (칩으로 안 읽히기 시작)
                     **옅게 가는 방향은 글자 대비가 안전하다** — `text-foreground` 대비가 오히려
                     10.00 → 10.67로 올라간다(면이 지면 쪽으로 밝아지므로). 위험한 방향은 반대,
                     즉 **잉크를 옅게 하는 것**이다(아래 🔴).
                  🔴 글자는 반드시 `text-foreground`. `text-muted-foreground`로 뒀더니 칩 바탕 위에서
                  **3.14:1**(12px 요구 4.5:1)로 AA 미달이었다 — 실측 2026-08-29. 작은 글자에
                  옅은 잉크 + 옅은 면을 겹치면 둘 다 옅어진다(원장 F11과 같은 뿌리).
                  면 색을 바꿀 때마다 **12px 기준 4.5:1을 다시 재라.**
                  🔴 **폰 활자는 12 → 임의값 13px이고, 그 1px의 값은 좌우 여백에서 나왔다**
                     (편집장 2026-09-20 "모바일에서 24개의 무대 이거 잘 안 보이더라 · row는 유지하는
                     선에서"). 한도를 정하는 줄은 여기서도 «가족»이고, 폰 390에서 배지가 쓸 수 있는
                     폭은 **278px**이다(칸 358 − 썸네일 72 − 간격 8). 실측:
                       · 12px · 좌우 6 = 268.5  (여유 9.5 — 종전)
                       · 13px · 좌우 6 = 285.8  ❌ 접힌다
                       · 13px · 좌우 4 = **269.8** (여유 8.2) ← 지금 값
                       · 14px · 좌우 4 = 287.2  ❌ · 간격까지 2로 줄여도 281.2 ❌
                     **즉 표준 종(14)은 폰에서 안 들어간다** — 3.2px이 모자라고, 그 3.2px은
                     썸네일(72)을 깎아야만 나온다. 썸네일 72는 편집장이 «더 키우자»고 정한 값이라
                     (위 주석) 여기서 임의로 뒤집지 않았다. 14로 가려면 그 결정부터 다시 받는다.
                     ⚠️ 굵기는 올려도 소용없다 — 한글은 `Gowun Dodum`(단일 굵기)으로 떨어져서
                        `font-medium`이 폭만 0.2px 먹고 화면은 그대로다(실측).
                     ⚠️ 여백 축소는 **폰에서만**이다(`sm`부터 종전 6px). 640 이상은 칸이 훨씬
                        넓어 이 문제가 없고, 괜히 건드리면 데스크탑 칩이 같이 좁아진다.
                  🔴 줄 수는 뷰포트마다 **의도적으로 다르다**(편집장 2026-08-29):
                     · lg 미만 = 가로 **1줄**. 폰·태블릿에선 세로가 비싸다.
                     · lg 이상 = **2열 그리드로 2줄 고정**. 우측을 280px로 묶어 남는 폭을 표지에 준다.
                       `flex-wrap`으로 두면 «모험»만 3+1로 접혀 줄 끝이 들쭉날쭉했다 — 그래서 grid다.
                       칸을 채우고(`stretch` 기본) 글자를 가운데 두어 2×2가 격자로 읽히게 한다.
                  🔴 lg 이상에서 `lg:flex-1`이 **여섯 줄의 배지를 같은 크기로 묶는다**(편집장 2026-08-29
                     "마지막 테마 크기만 다른 것 같은데"). 이게 없으면 각 `ul`이 제 내용만큼만 넓어져
                     칸(`1fr`)이 줄마다 달라진다 — 실측: 다섯 줄은 73.9~74.8px인데 «자연»(시냇가·꽃밭·
                     큰 나무·단풍 언덕)만 **63.0px**였다. 이름이 가장 짧은 줄이 혼자 작아 보이는 것이라
                     내용을 고쳐서는 못 막는다. `flex-1`로 남는 폭(280 − 썸네일 72 − 간격 8 = 200px)을
                     전부 받으면 여섯 줄이 **모두 98.0px**로 같아진다. 배경 이름이 바뀌어도 안 흔들린다.
                     ⚠️ 이 값은 우측 칼럼 280px과 썸네일 72px에 매여 있다 — 둘 중 하나를 고치면
                        가장 긴 «하늘 사탕성»이 칸 안에 드는지 다시 잰다.
                  좌우 여백은 `px-1.5`가 기본이고 `xl`에서만 넓힌다 — 1024에서 `px-2`로 뒀을 때
                  가장 긴 «가족»(거실 소파·고소한 부엌·마당 그네·포근한 침대)이 접혔던 값이다. */}
              <ul className="min-w-0 flex flex-wrap gap-1 lg:flex-1 lg:grid lg:grid-cols-2">
                {backgroundNamesFor(t.value).map((name) => (
                  <li
                    key={name}
                    className="text-[13px] sm:text-sm text-foreground bg-peach/15 rounded-full px-1 sm:px-1.5 xl:px-2 py-0.5 whitespace-nowrap lg:text-center"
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
