/**
 * seoPages — 검색에 내보내는 공개 페이지의 **머리(head) 단일 원본**.
 *
 * [2026-10-21 편집장 «구글·네이버 site: 결과 0건 — 로봇이 받는 본문이 51자, 모든 주소가 같은 index.html»]
 * 빌드 때 `scripts/prerender.ts`가 이 표를 읽어 쪽마다 HTML을 굽는다(본문 + 이 머리).
 * 로봇에게만 다른 HTML을 주지 않는다 — 사람도 같은 파일을 받는다.
 *
 * 🔴 **숫자는 코드와 대조된다**(`seoPages.test.ts`) — 가격·문항 수·걸리는 시간이 화면과 갈라지면 테스트가 깨진다.
 *    요청서의 「16문항 4분」은 #1912에서 12장면·약 2분으로 바뀐 뒤의 낡은 숫자라 화면 쪽을 따랐다.
 * 🔴 여기 없는 주소는 전부 `spa.html`(noindex)로 떨어진다 — 쪽을 더하면 `vercel.json` rewrites·`public/sitemap.xml`도 같이(테스트가 센다).
 *
 * ⚠️ 이 파일은 node(빌드 스크립트)와 브라우저 양쪽에서 읽는다 — 다른 모듈을 import 하지 않는다.
 */

export const SITE_ORIGIN = 'https://littletale.co.kr';
export const OG_IMAGE = `${SITE_ORIGIN}/og-image.jpg?v=20261011`;
/* alt는 그림이 바뀌면 같이 바꾼다(index.html 의 같은 줄과 한 쌍). */
const OG_IMAGE_ALT_KO = 'Little Tale — 아이 사진으로 만드는 맞춤 그림책. 노란 우비를 입은 아이가 숲속에서 꼬마 요정을 만나는 그림';
const OG_IMAGE_ALT_EN = 'Little Tale — a personalized picture book. A child in a yellow raincoat meets a tiny fairy in the forest';

export type SeoPage = {
  /** 주소 — canonical·sitemap·rewrite 원본 */
  path: string;
  /** dist 안에 구울 파일 */
  file: string;
  lang: 'ko' | 'en';
  title: string;
  description: string;
  /** 한국어/영어 짝이 있는 쪽만 — hreflang ko·en·x-default */
  hreflang?: boolean;
  /** Organization + WebSite 구조화 데이터 */
  jsonLd?: boolean;
};

export const SEO_PAGES: readonly SeoPage[] = [
  {
    path: '/',
    file: 'index.html',
    lang: 'ko',
    /* [2026-10-21 벤치마크 회신 E1-A] 검색 문구도 랜딩 한 줄과 같게 — «영어 동화책»은 `/en` 과 L10(`?lp=e`)의 몫. */
    title: '리틀테일 · 아이가 직접 만드는, 내 아이만의 동화책',
    description: '주인공도 이야기도 아이가 골라요. 용기·배려·나눔이 담긴 4~8세 맞춤 동화책, 한국어로도 영어로도. 1분 맛보기부터, 미리보기는 무료예요.',
    hreflang: true,
    jsonLd: true,
  },
  {
    path: '/en',
    file: 'en/index.html',
    lang: 'en',
    title: 'Little Tale · English picture books your child creates',
    description: 'Your child picks what happens next, and a personalized English storybook comes to life. Ages 4 to 8. Free preview.',
    hreflang: true,
    jsonLd: true,
  },
  {
    path: '/parenting-test',
    file: 'parenting-test/index.html',
    lang: 'ko',
    /* [PR1 #1] 화면 제목과 같게 — «상위 %»는 약속하지 않는다. [2026-10-22 첫 화면 문구 회신 양육-B] 제목 «나는 어떤 엄마일까?» · 엄마용. */
    title: '나는 어떤 엄마일까? · 12문항 2분 엄마 대화 습관 체크 · 리틀테일',
    description: '주도권, 마음 대화, 감정 공감으로 보는 엄마의 대화 습관. 이미 잘하고 있는 것과, 오늘 밤 아이에게 물어볼 질문을 알려 드려요.',
  },
  {
    /* 화면에 있는 것만 적는다 — 「1분/15분 차이」는 이 화면에 없다.
       🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 · 단권 6,900. ⚠️ 이 파일은 import 를 못 하므로(머리 주석) 금액이 리터럴이다 —
       `seoPages.test.ts` 가 `checkoutProduct.ts` 의 가격과 대조한다. 가격을 바꾸면 여기도 같이. */
    path: '/product',
    file: 'product/index.html',
    lang: 'ko',
    title: '이용 안내 · 가격과 환불 · 리틀테일',
    description: '앞부분은 무료로 보고, 동화책은 한 권 ₩6,900(부가세 포함). 받는 것(본문 10장·삽화 10장·낭독·공유·책장 보관), 제공 시점, 환불 기준을 안내해요.',
  },
  {
    path: '/terms',
    file: 'terms/index.html',
    lang: 'ko',
    title: '이용약관 · 리틀테일',
    description: '리틀테일(Little Tale) 맞춤 동화책 서비스 이용약관 전문이에요.',
  },
  {
    path: '/privacy',
    file: 'privacy/index.html',
    lang: 'ko',
    title: '개인정보 처리방침 · 리틀테일',
    description: '리틀테일(Little Tale)이 어떤 개인정보를 왜 모으고 어떻게 지키는지 안내해요.',
  },
];

export const seoPage = (path: string): SeoPage | undefined => SEO_PAGES.find((p) => p.path === path);

export const canonicalUrl = (p: SeoPage) => SITE_ORIGIN + p.path;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const ORGANIZATION_JSONLD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: 'Little Tale',
      alternateName: '리틀테일',
      url: `${SITE_ORIGIN}/`,
      logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
      sameAs: ['https://www.instagram.com/littletale.kids/', 'https://www.threads.com/@littletale.ceo'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: 'Little Tale 리틀테일',
      url: `${SITE_ORIGIN}/`,
      inLanguage: ['ko', 'en'],
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    },
  ],
};

/** 쪽마다 다른 머리 태그 — index.html 템플릿의 같은 태그를 갈아 끼운다(`scripts/prerender.ts`). */
export function headTags(p: SeoPage): string {
  const url = canonicalUrl(p);
  const tags = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:site_name" content="Little Tale" />`,
    `<meta property="og:locale" content="${p.lang === 'en' ? 'en_US' : 'ko_KR'}" />`,
    `<meta property="og:image" content="${OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${p.lang === 'en' ? OG_IMAGE_ALT_EN : OG_IMAGE_ALT_KO}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(p.title)}" />`,
    `<meta name="twitter:description" content="${esc(p.description)}" />`,
    `<meta name="twitter:image" content="${OG_IMAGE}" />`,
  ];
  if (p.hreflang) {
    tags.push(
      `<link rel="alternate" hreflang="ko" href="${SITE_ORIGIN}/" />`,
      `<link rel="alternate" hreflang="en" href="${SITE_ORIGIN}/en" />`,
      `<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/" />`,
    );
  }
  if (p.jsonLd) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(ORGANIZATION_JSONLD).replace(/</g, '\\u003c')}</script>`);
  }
  return tags.join('\n    ');
}
