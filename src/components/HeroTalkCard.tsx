/**
 * HeroTalkCard — 첫 화면 «속마음 질문 → 아이 대답» 대화 카드 [2026-10-08 편집장 재설계].
 *
 * 약속(«잠들기 전 아이 생각을 들어요»)의 모양을 첫 화면에서 바로 보인다. 종전 «도는 질문 한 줄»을 대화 한 쌍으로 바꿨다.
 * - 질문 = 가운데 샘플 책(`magic-s0B`, 지우 작가) 3쪽 장면(우는 꼬마 요정)에 기댄 랜딩 문안(편집장 결정 — 원문보다 아이 자신의 일을 직접 묻는다).
 * - 대답 = 🔴 **지어낸 문안**이다(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 작가 이름은 광고(「지우가 만든 동화」)·«몰라» 카드·표지와 같은 «지우» 하나다.
 */
const AUTHOR = "밀리"; // [2026-10-11] 랜딩 샘플 = 릴스의 3D 밀리
/* [2026-10-08 편집장] 랜딩 문안 — 책 3쪽 장면(우는 요정)에 기대어 «아이 자신의 최근 일»을 묻는다. 책 안 질문 원문은 그대로. */
const QUESTION = ["너도 요정처럼", "친구 때문에 속상했던 적 있어?"] as const;
const ANSWER = ["응, 어제 민준이가 내 블록 탑", "무너뜨려서 울었어."] as const;

/** 아이 쪽 동그라미 — 밀리 얼굴(묻는 쪽)과 헷갈리지 않게 아이 이름(«지우»)으로 선다. */
/**
 * [2026-10-10 편집장 «데모에서 «지우»라고 하지 말고 실물 아이 얼굴을 넣자»] 대답한 아이 = 사진 동그라미.
 * 🔴 **AI로 만든 가상의 아이**다(실존 인물 아님) — 샘플 책 세 권의 주인공을 그린 그 사진(`scripts/gen_sample_book.ts`).
 */
export const SAMPLE_KID_FACE = "/assets/sample-books/sample-kid-face.webp";
export const ChildFace = ({ className = "" }: { className?: string }) => (
  <img src={SAMPLE_KID_FACE} alt="" aria-hidden className={`h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white ${className}`} />
);

export const ChildDot = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center talk-answer rounded-full bg-[hsl(var(--peach))] text-[11px] font-bold text-hero-ink ring-2 ring-white ${className}`}>
    {name}
  </span>
);

/**
 * [2026-10-09 편집장 «데스크탑은 A»] 상자 없이 인용 두 줄 — 질문(크림) + 아래 지우의 대답(금빛). 라벨·선·칩 없음.
 * 데스크탑 첫 화면은 책 세 권이 주인공이라 그 아래는 캡션처럼 조용히 둔다.
 */
const QuoteLines = ({ className = "" }: { className?: string }) => (
  <figure className={`mx-auto max-w-md text-center ${className}`}>
    <p className="text-[17px] lg:text-lg font-semibold leading-snug text-foreground break-keep">“{QUESTION[0]} {QUESTION[1]}”</p>
    <p className="mt-2.5 lg:mt-3 text-[15px] lg:text-base leading-snug text-primary-ink break-keep">— {AUTHOR}: {ANSWER[0]} {ANSWER[1]}</p>
  </figure>
);

/**
 * [2026-10-09 편집장 «모바일은 3안»] 종전 카드(라벨 아이콘·별 구분선·이름 칩)에서 정보를 덜어낸다: 아이콘·별 구분선·이름 칩을 빼고,
 * 짧은 라벨 → 질문(크림) → 대답(금빛) → «— 지우» 꼬리 한 줄.
 */
const CardLite = () => (
  <div className="mt-8 flex w-full justify-center">
    <figure className="w-full max-w-md rounded-3xl bg-card px-5 py-5 text-left shadow-[0_18px_44px_-12px_rgba(0,0,0,.45)] ring-1 ring-white/10">
      <figcaption className="text-xs font-semibold tracking-wide text-muted-foreground">책 전용 대화 카드</figcaption>
      <p className="mt-2 text-[17px] font-semibold leading-snug text-foreground break-keep">“{QUESTION[0]}<br />{QUESTION[1]}”</p>
      <p className="mt-3.5 border-l-2 border-primary-ink/50 pl-3 text-[16px] leading-snug text-primary-ink break-keep">
        {ANSWER[0]}<br />{ANSWER[1]}
        <span className="mt-1 block text-xs font-semibold text-muted-foreground">— {AUTHOR}</span>
      </p>
    </figure>
  </div>
);

export const HeroTalkCard = () => (
  <>
    <div className="lg:hidden"><CardLite /></div>
    <div className="hidden lg:block"><QuoteLines className="mt-10" /></div>
  </>
);
