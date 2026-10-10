import { ChildFace, SAMPLE_KID_FACE } from '@/components/HeroTalkCard';
import { BookOpen, Heart } from 'lucide-react';

/**
 * 랜딩 «몰라» 섹션 — **그냥 물으면 vs 아이가 만든 동화로 물으면** 나란히 [2026-10-08 편집장 재설계].
 * 왼쪽(문제) = 막연한 질문에 «몰라.»로 끝나는 대화. 오른쪽(해결) = 아이가 만든 책 장면 위의 속마음 질문과 아이 대답.
 * - 그림 = 샘플 책 「꼬마 요정을 웃게 할 수 있을까?」(`magic-s0B`, 지우 작가) 1쪽.
 * - 질문 = 랜딩 편집장 문안(책 1쪽 질문 「별가루로 뭘 하고 싶어?」를 장면 없이 읽히게 고친 것).
 * - 대답 = 🔴 **지어낸 문안**(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 폰은 위아래로 쌓는다(왼쪽 대화는 낮게).
 */
/* [2026-10-10 편집장] 처음엔 첫 화면 데모와 같은 장면(반복) → 「성 꼭대기의 아기 별」로 바꿨다가 →
   «꼬마 요정을 웃게 할 수 있을까?로, 사진·속마음 활용, 질문은 지어내도 된다»(같은 날).
   그 책(magic-s0B) p3 — 속상한 요정 곁에 앉은 지우. 첫 화면(동생)과 겹치지 않게 **친구** 이야기.
   질문·대답·속마음 해석은 모두 지어낸 시연이다(이 파일 머리 주석과 같은 기준). */
const IMG = '/assets/sample-books/magic-s0B/p03.webp';
const QUESTION = '너도 요정처럼 속상했던 적 있어?';
/* [2026-10-10 편집장 «대답을 더 구체적으로»] */
const ANSWER = ['친구가 어제 내 블록을 뺏어 갔어.', '근데 엄마한테는 말 안 했어.'] as const;
/* [2026-10-10 편집장 «속마음을 어떻게 듣는 건지 모르겠다 — 들어오자마자 의문 없이 이해돼야»]
   «질문 → 아이 대답 → 속마음» 사슬을 끝까지 보인다: 질문 말풍선에 «어디서·누가»(책 마지막 장 · 부모님이 읽어 줌),
   대답 아래에 «그래서 무슨 마음인지». 단정하지 않는다(«~일 수 있어요») — 지어낸 시연 대답이고 해석은 부모 몫이다. */
/* [2026-10-10 편집장 «내용(제목+두 문장)은 좋다 — 색과 표현 방식이 안 어울렸다»] 분홍 상자 → 랜딩 금빛·크림 팔레트로, 대화 끝에 이어 붙인다. */
const INSIGHT_TITLE = '이 대답에 담긴 속마음';
/* [2026-10-10 편집장 «문장 별로, «» 표기도 이상하다»] 첫 예시와 같은 틀(마음 + 필요한 것), 따옴표 없이. */
/* [2026-10-10 편집장 «‘참고 있었던 마음’ 말이 이상하다»] */
const INSIGHT = '속상한 일이 있었는데 엄마 아빠한테 말하지 못하고 혼자 꾹 참았을 수 있어요. 편하게 털어놓을 시간이 필요하다는 신호예요.';

/**
 * [2026-10-09 편집장 «그냥 물으면 / 아이가 만든 동화로 물으면 — 잘 보이게 강조»] 14px 회색·금색 글씨 → **알약 배지**.
 * 비교의 두 축이 이 섹션의 요점이라 제목급으로 읽혀야 한다. 문제 쪽은 회색 + ✕, 해결 쪽은 브랜드 면 + 반짝.
 */
const Label = ({ children, tone }: { children: string; tone: 'muted' | 'primary' }) => (
  /* [2026-10-09 편집장 2차] 아이콘(✕·반짝) 없음. 해결 쪽은 **채운 노랑이 아니라 금색 테두리** — 바로 아래 데모의
     「지우 작가」 배지·아이 대답 말풍선이 채운 노랑이라 같은 색면이면 라벨이 데모의 일부처럼 읽혔다. */
  <p
    className={`mb-3 inline-flex w-fit items-center rounded-full px-3.5 py-1.5 text-base sm:text-lg font-bold break-keep ${
      tone === 'primary'
        ? 'text-primary ring-2 ring-primary/80'
        : 'bg-muted text-muted-foreground ring-1 ring-border'
    }`}
  >
    {children}
  </p>
);

export const LandingTalkSpread = () => (
  <div className="mx-auto grid w-full max-w-[920px] gap-5 md:grid-cols-[0.8fr_1fr] md:items-stretch">
    {/* 그냥 물으면 */}
    <div className="flex flex-col">
      <Label tone="muted">그냥 물으면</Label>
      <div className="talk-plain flex flex-1 flex-col justify-center gap-4 rounded-3xl bg-background p-5 md:p-6 ring-2 ring-border">
        {/* 폰은 한 번만, 데스크탑은 «묻고 또 물어도 몰라»를 세 번 — 오른쪽 카드 높이만큼 빈칸이 생기던 자리(편집장 2026-10-08). */}
        {([
          ['오늘 어땠어?', '몰라.', true],
          ['유치원에서 뭐 했어?', '그냥…', false],
          ['친구랑은 재밌게 놀았어?', '몰라.', false],
        ] as const).map(([q, a, phone]) => (
          <div key={q} className={phone ? 'flex flex-col gap-2.5' : 'hidden md:flex flex-col gap-2.5'}>
            <p className="ml-auto w-fit rounded-[16px_16px_5px_16px] bg-muted px-3.5 py-2 text-[15px] text-foreground">{q}</p>
            <div className="flex items-end gap-2">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold text-muted-foreground">…</span>
              <p className="w-fit rounded-[16px_16px_16px_5px] bg-muted/70 px-3.5 py-2 text-[15px] text-muted-foreground">{a}</p>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* [2026-10-10 편집장 «폰에서 질문 말풍선 때문에 아이 사진이 안 보인다»] 말풍선을 그림 위에서 내려 **그림 → 대화 → 속마음**으로 쌓는다.
        왼쪽 «그냥 물으면»과 같은 대화 모양(부모 질문 오른쪽 · 아이 대답 왼쪽)이라 둘이 나란히 비교된다. */}
    <div className="flex flex-col">
      <Label tone="primary">Little Tale로 물으면</Label>
      <div className="flex flex-1 flex-col overflow-hidden rounded-3xl bg-background ring-2 ring-primary/50 shadow-[0_16px_40px_rgba(70,40,90,.16)]">
        {/* [2026-10-10 편집장 «질문·대답은 사진 안에 있는 게 좋다 — 사진을 정사각형으로 하면 된다»] 그림을 정사각형으로 키워
            질문(위)·대답(아래) 사이로 아이가 다 보이게 한다. 속마음은 그림 아래. */}
        {/* [2026-10-10 편집장 «정사각이라 너무 길다, 특히 데스크탑»] 폰은 정사각(아이가 말풍선 사이로 보여야), md+는 4:3. */}
        <div className="relative aspect-square md:aspect-[4/3]">
          <img src={IMG} alt="사진 속 아이가 주인공인 동화 속 장면: 속상한 꼬마 요정 곁에 앉은 주인공" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
          {/* [2026-10-10 편집장 «지우라고 하지 말고 실물 아이 얼굴을»] 이름 배지 → 사진 한 장(가상의 아이) + «이 사진으로 만든 책». */}
          <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-[hsl(240_40%_14%/.72)] py-1 pl-1 pr-3 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur-sm shadow">
            <img src={SAMPLE_KID_FACE} alt="" aria-hidden className="h-7 w-7 rounded-full object-cover ring-2 ring-white" />
            이 사진으로 만든 책
          </span>
          <div className="absolute right-3.5 top-12 w-fit max-w-[88%] rounded-[16px_16px_5px_16px] bg-[hsl(240_40%_14%/.72)] px-3.5 py-2 ring-1 ring-white/15 backdrop-blur-sm">
            <p className="flex items-center gap-1 text-[11px] font-medium text-white/65 break-keep">
              <BookOpen className="h-3 w-3 shrink-0" aria-hidden />
              책 끝 속마음 질문 · 부모님이 읽어 줘요
            </p>
            <p className="mt-0.5 text-[14px] sm:text-[15px] leading-snug text-white break-keep">{QUESTION}</p>
          </div>
          <div className="absolute inset-x-3.5 bottom-3.5 flex items-end gap-2">
            {/* [2026-10-10 편집장] 데스크탑 챗 데모도 얼굴을 말풍선 두 줄 높이로. */}
            <ChildFace className="md:h-[52px] md:w-[52px]" />
            <p className="w-fit max-w-[85%] talk-answer rounded-[16px_16px_16px_5px] bg-primary px-3.5 py-2 text-[14px] sm:text-[15px] font-semibold leading-snug text-primary-foreground shadow-md break-keep">
              {ANSWER[0]}<br />{ANSWER[1]}
            </p>
          </div>
        </div>
        <div className="p-5 md:p-6">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-bold text-primary break-keep">
              <Heart className="h-4 w-4 shrink-0 fill-primary" aria-hidden />
              {INSIGHT_TITLE}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground break-keep">{INSIGHT}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
);
