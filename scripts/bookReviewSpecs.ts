/**
 * bookReviewSpecs.ts — 48권 전권 통독 라운드의 **렌더 스펙 표**(편집장 결정 2-A · 2026-09-05).
 *
 * ## 왜 표를 코드로 두는가
 * 「이 결함이 화풍 탓인가, 이 권 탓인가」를 나중에 세려면 **배분이 결정론**이어야 한다.
 * 손으로 48줄을 적으면 한 테마가 한 화풍에 몰려도 아무도 모른다 — 그래서 배분은 규칙이고,
 * 규칙이 지켜졌다는 것은 `bookReviewSpecs.test.ts`가 센다.
 *
 * ## 배분 규칙 (결정 2-A: 48권 × 1판본 · 화풍·세계 균등)
 *   idx = 테마순번×8 + 시드×2 + (B분기 ? 1 : 0)      // 0..47
 *   화풍 = idx % 3                                   // 16권씩 · 한 테마 안에서도 세 화풍이 다 돈다
 *   세계 = (테마순번 + 시드) % 2                      // 24/24 · **분기와 완전 독립**
 *
 * 🔴 세계를 idx에서 파생시키면 분기와 상관된다. `floor(idx/3)%2`를 처음 썼다가 실측에서
 *    **A분기 동물 16 / 사람 8**이 나왔다(idx의 주기 6과 분기의 주기 2가 인수 2를 공유한다).
 *    그러면 「분기 탓」과 「세계 탓」이 영영 안 갈린다. 분기가 안 들어간 `(t+seed)%2`가 유일하게
 *    분기별 12/12/12/12 · 화풍별 8/8을 동시에 만족한다(세 규칙 실측 대조 2026-09-05).
 *
 * ## 주인공 이름에 받침을 섞는 이유
 * 산문은 `{주인공:이가}`·`{주인공:과와}` 같은 **조사 조립 토큰**을 쓴다(`josa`). 받침 있는 이름만
 * 넣으면 「루미가/루미와」 경로가 한 번도 안 밟힌다 — 통독의 목적 중 하나가 그 어색함을 잡는 것이다.
 * 그래서 홀짝으로 받침 유무를 번갈아 배정한다.
 *
 * 🔴 `hero.type`은 **enum 값**이어야 한다(`characterCreation.ts` CHARACTER_TYPES의 `value`).
 *    라벨("토끼")을 보내면 Edge 프리셋이 전부 빗나가 기본값 「어린 마법사」가 나온다
 *    (2026-09-04 샘플북 첫 렌더 10장을 그렇게 날린 이력).
 */
import type { StoryTheme } from "../supabase/functions/_shared/types.ts";

export type ReviewWorld = "animal" | "human";

export type ReviewSpec = {
  /** 후보 JSON·검수판이 쓰는 권 키 — `family-s0A` */
  key: string;
  theme: StoryTheme;
  seed: 0 | 1 | 2 | 3;
  pick: "A" | "B";
  /** 0=3D CGI · 1=2D 치비 · 2=크레용 (CHARACTER_IMAGE_STYLE_VARIANT_HINTS 순서) */
  styleIdx: 0 | 1 | 2;
  world: ReviewWorld;
  hero: { name: string; type: string; typeKo: string; signatureItem: string; accentColor: string };
  /** 표지 바이라인의 「어린 작가」 — 본문엔 안 들어간다(아이 이름 유출 0 가드) */
  authorName: string;
};

/** 검수판·진행판과 같은 테마 순서. 바꾸면 48권 배분이 통째로 달라진다. */
export const REVIEW_THEMES: StoryTheme[] = [
  "family", "adventure", "friendship", "growth", "magic", "nature",
] as StoryTheme[];

export const STYLE_LABEL = ["3D CGI", "2D 치비", "크레용"] as const;

/** 동물 세계에 쓸 프리셋(요정·마법사는 동물이 아니라 제외). */
const ANIMAL_TYPES: { type: string; ko: string }[] = [
  { type: "rabbit", ko: "토끼" }, { type: "cat", ko: "고양이" }, { type: "dog", ko: "강아지" },
  { type: "fox", ko: "여우" }, { type: "bear", ko: "곰" }, { type: "lion", ko: "사자" },
  { type: "dinosaur", ko: "공룡" }, { type: "fairy", ko: "요정" },
];

/**
 * 이름 풀 — **세계별로 가른다.**
 *
 * 세계와 무관하게 뽑았더니 「사람 아이 달콤」·「사람 아이 단풍」이 나왔다(첫 dry 실측). 통독에서
 * 편집장이 「이 이름 이상해요」를 적게 되는데, 그건 저작 결함이 아니라 **검수 표본의 결함**이다 —
 * 가짜 지적 하나가 원장에 들어가면 그 다음 라운드가 그걸 규칙으로 믿는다.
 *
 * 각 풀은 다시 **받침 유무**로 갈린다. 산문이 `{주인공:이가}`·`{주인공:과와}`로 조사를 조립하므로
 * 한쪽만 넣으면 「루미가/루미와」 아니면 「별이가/별이와」 경로가 통째로 안 밟힌다.
 * (배치가 맞는지는 `bookReviewSpecs.test.ts`가 받침을 직접 계산해 센다.)
 */
export const NAMES = {
  human: {
    open: ["서아", "지우", "하나", "유나", "리아", "수아", "예나", "소이", "주아", "미나", "세라", "다희"],
    closed: ["민준", "하준", "도윤", "유찬", "지훈", "시윤", "예린", "다인", "서준", "지민", "유진", "현솔"],
  },
  animal: {
    open: ["루미", "초코", "바다", "하루", "미소", "노리", "다미", "소라", "마루", "보리", "토리", "포도"],
    closed: ["별", "달콤", "방울", "단풍", "햇살", "구름", "밤톨", "눈꽃", "솔잎", "산들", "꽃잎", "새싹"],
  },
} as const;

const ITEMS = ["리본", "안경", "망토", "모자", "목도리", "배낭", "왕관", "지팡이", "목걸이", "장화"];
const COLORS = ["빨강", "주황", "노랑", "초록", "민트", "하늘", "파랑", "남색", "보라", "핑크"];
/** 표지 바이라인용 아이 이름 — 실제 아이 이름이 아니라 데모용 표기다. */
const AUTHORS = ["서아", "민준", "지우", "하윤", "도윤", "수아", "시우", "예린",
  "은우", "다인", "채원", "지호"];

/** 48권 전수. 인자 없이 전체, `themeFilter`를 주면 그 테마만. */
export function buildReviewSpecs(themeFilter?: string[]): ReviewSpec[] {
  const out: ReviewSpec[] = [];
  REVIEW_THEMES.forEach((theme, t) => {
    for (let seed = 0 as 0 | 1 | 2 | 3; seed <= 3; seed = (seed + 1) as 0 | 1 | 2 | 3) {
      for (const pick of ["A", "B"] as const) {
        const idx = t * 8 + seed * 2 + (pick === "B" ? 1 : 0);
        const styleIdx = (idx % 3) as 0 | 1 | 2;
        // 🔴 idx가 아니라 (테마+시드)다 — 위 주석의 실측 근거를 지운 채 idx로 되돌리지 말 것.
        const world: ReviewWorld = (t + seed) % 2 === 0 ? "animal" : "human";
        const closed = idx % 2 === 1;
        const nameSlot = Math.floor(idx / 2);
        const animal = ANIMAL_TYPES[idx % ANIMAL_TYPES.length];
        out.push({
          key: `${theme}-s${seed}${pick}`,
          theme, seed, pick, styleIdx, world,
          hero: {
            name: NAMES[world][closed ? "closed" : "open"][nameSlot % 12],
            type: world === "human" ? "child" : animal.type,
            typeKo: world === "human" ? "어린이" : animal.ko,
            signatureItem: ITEMS[idx % ITEMS.length],
            accentColor: COLORS[(idx * 3) % COLORS.length],
          },
          authorName: AUTHORS[idx % AUTHORS.length],
        });
      }
    }
  });
  return themeFilter?.length ? out.filter((s) => themeFilter.includes(s.theme as string)) : out;
}

export const REVIEW_BOOKS: ReviewSpec[] = buildReviewSpecs();
