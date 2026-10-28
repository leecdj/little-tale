/**
 * EnglishLanding — 새 메인 랜딩(L10) «Little Tale English · 엄마표 영어».
 *
 * [2026-10-13 편집장 «엄마표 영어로 밀어붙이자 · 부모 페인포인트에 답하는 랜딩 · FAQ 넉넉히»]
 * 근거: 인스타 엄마표 영어 계정 10곳 반응(책 고르기 · 음원 · 책 덮는 아이 · 루틴 · 학원비 · 아이가 직접 · 생활 표현).
 * 한 칸 = 페인포인트 하나. 첫 화면에서 «제품을 보여 주고 들려준다»(지난 랜딩은 91.5%가 첫 화면 아래로 안 내려갔다).
 *
 * 규칙: 부모에게 하는 말은 한국어, 영어는 «책·밀리 안의 글»로만(책 종이색 + 책 글씨).
 *       행동 변화는 단정하지 않는다(«궁금해해요» 수준). 소리는 우리 책 낭독(AI 목소리) — «원어민»이라 쓰지 않는다.
 * 만들기 흐름·고정 버튼·머리글은 `QuestHome`이 그대로 쥔다 — 여기는 랜딩 칸만.
 */
/* 🔴 [2026-10-15 편집장 «이 섹션 자체가 약한거야 — 예전에 실제 데모 만들었던 게 있는데»]
   전수 조사 결과 **만들어 놓고 아무 데서도 안 쓰는 시연이 셋**이었다(2026-10-15 grep):
   `ChatStageDemo`(실제 챗 무대) · `GamePlayDemo`(실제 게임 플레이 영상) · `AppendixDemo`(부록 낱말).
   L10 랜딩 개편(2026-10-13)이 칸을 갈아엎으면서 떨어져 나간 것으로 보인다 — 자산은 전부 멀쩡하다.
   이 칸의 약속은 «아이가 직접 만든다»이므로 **`ChatStageDemo`** 를 쓴다(만드는 장면 그 자체다).
   나머지 둘은 약속이 다르다 — 게임 영상은 «게임화», 부록은 «낱말». 별도 칸 감이라 BACKLOG 로 둔다.
   💡 이 교체로 `ChoiceDemo` 는 호출부가 0이 된다 — 삭제는 안 한다(작업 원칙 #5, 별도 정리 스프린). */
import { ChatStageDemo } from '@/components/ChatStageDemo';
import type { LandingPriceFace } from '@/lib/freeBook';
import { landingCtaFace } from '@/lib/freeBook';
import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play } from 'lucide-react';
import type { SampleBook } from '@/lib/sampleBooks';
import { DIGITAL_PRICE_LABEL } from '@/lib/checkoutProduct';
import { FREE_PREVIEW_PAGES } from '@/lib/storyConstants';
import { trackFunnel } from '@/lib/funnelClient';
import { cn } from '@/lib/utils';
import { STORY_THEMES } from '@/lib/storyThemes';
import { QUEST_LEARN } from '@/lib/questCopy';

/* 🔴 [2026-10-15 편집장] 히어로 그림을 「Can We Make the Little Fairy Smile?」(`magic-s0B-en`)의
   **9쪽**으로. 종전은 `adventure-s3B/p08`(아기 토끼·빛나는 돌)이었다.
   ⚠️ 이 그림은 **장식이 아니라 약속의 증거**다 — 바로 위에 아이 사진 배지(「사진도 넣으면 동화
      주인공까지 돼요」)가 얹히므로, 사진 속 아이와 그림 속 주인공이 **같은 인상**이어야 한다.
      9쪽은 밀리(곱슬머리)가 정면에 서 있고 요정이 **웃고 있어** 그 조건을 만족한다. */
const HERO_IMG = '/assets/sample-books/magic-s0B-en/p09.webp';
/** 들어 보기 장면 = 녹음한 그 쪽(4쪽). */
const SCENE_IMG = '/assets/sample-books/adventure-s3B/p04.webp';
const FACE = '/assets/sample-books/sample-kid-face.webp';
/** STEP 4 대화 카드 = 같은 책 9쪽(밀리가 찾아 준 돌을 아기 토끼에게) — 한 권으로 이어지게. */
/** [2026-10-13 편집장 «엄마·아빠 영어 목소리가 이상하다»] 주제별 대화 카드 질문을 우리 낭독(엄마 목소리 · 원어민 Hailey)으로 만들어 둔 파일. */
const talkAudioFor = (theme: string) => `/assets/landing/talk-${theme}-mom.mp3`;
const COVER_IMG = '/assets/sample-books/adventure-s3B/cover-thumb.webp';
/** 영어 샘플 책 4쪽 앞 네 줄을 우리 책 낭독(generate-tts)으로 목소리 다섯 개 만들어 둔 파일 — 제품 읽어 주기의 다섯 목소리와 같다. */
const VOICES = [
  /* [2026-10-13] 영어 엄마·아빠 = 원어민 배우(Hailey · Dean, #1859). */
  { id: 'mom', label: '엄마' }, { id: 'dad', label: '아빠' }, { id: 'grandma', label: '할머니' },
  { id: 'grandpa', label: '할아버지' }, { id: 'child', label: '아이' },
] as const;
type VoiceId = (typeof VOICES)[number]['id'];
const audioFor = (v: VoiceId) => `/assets/landing/sample-en-p04-${v}.mp3`;
/** 4쪽 실제 문장 앞 네 줄(산문 그대로). */
/** 샘플 책 차례 — 가운데가 «The Baby Star at the Top of the Castle». 목록에 없는 책은 뒤로. */
const SAMPLE_ORDER = ['adventure-s3B', 'magic-s3B-en', 'magic-s0B-en'];
const PAGE4_LINES = ['sat down next to the baby rabbit.', '“I’ll find it for you!”', 'Just then, their explorer friend came to the cave entrance.', '“In deep places, you have to listen well.”'];

const lines = (v: readonly string[]) => v.flatMap((t, i) => [i ? ' ' : null, <span key={t} className="qh-ln">{t}</span>]);

export const L10_COPY = {
  /** [2026-10-13 편집장 «흐름이 논리적이지 않다 · 정보가 파편화»] 한 권(The Baby Rabbit's Shiny Stone) · 한 아이(밀리)로 «오늘 밤 이렇게 돼요» 4단계. */
  /* [2026-10-13 편집장 «혼자인지 같이인지 헷갈린다 · 6개 테마도 있어야»] STEP 1~4 = 부모님 1분 길 하나. 15분(아이와 함께)은 «두 가지 방법»에서만. */
  /* [2026-10-13 편집장 «STEP이 너무 많아 헷갈린다 — 다른 영어 사이트는?»] 벤치마크(윤선생·노부영·잉글리시에그): 만드는 법은 한 칸에 짧게, 나머지 칸은 «얻는 것» 하나씩. */
  makeTitle: ['사진 한 장, 이름 하나면', '우리 아이가 주인공인 영어책'],
  makeNote: '사진은 넣고 싶을 때만 · 1분이면 앞부분이 나와요',
  bookTitle: 'The Baby Rabbit’s Shiny Stone',
  /* [2026-10-13 편집장 «1·3 섞어서 — 고르지 말고 만드세요»] 근거: 인스타 10계정·설문 — 1위 «내 영어·발음», «뭘 사야 할지». */
  /* 🔴 [2026-10-15 판정 1-C] **주어를 부모에서 아이로 뒤집는다.** 부모를 데려온 광고의 약속이
     «아이가 직접 만드는 영어 동화»인데 첫 화면에 그 말이 **한 줄도 없었다**(실측 원장
     `docs/charter/BASELINE.md` — 「주인공」 6회, 「아이가 만든다」 0회). 그래서 바로 위 10-13 판정
     «고르지 말고 만드세요»(주어=부모)를 편집장이 직접 뒤집었다 — 되돌리려면 이 한 줄만 되돌린다.
     ⚠️ 1분 길은 실제로 **부모가 고르는 길**이라(`waysQuick[2]` = 「테마와 이름만 고르면 한 권」)
        이 말이 그 길에서는 참이 아니다. 판정 2-A = «그대로 둔다 — 바로 아래 «두 가지 방법» 칸이
        1분/15분을 글자로 가른다». 즉 **알고 남긴 불일치**지, 못 본 것이 아니다. */
  title: ['오늘 밤 영어책,', '아이가 직접 만들어요'],
  /* [2026-10-13 편집장 «문장을 어디서 끊을지 · 엄마 페인포인트를 더»] 덩어리 = 한 줄(폰에서 안 넘치게 13자 안팎). */
  /* [2026-10-13 편집장 «엄마표 영어는 아이가 재밌어야 가능 — 그게 되는 뉘앙스를»] 효과 단정이 아니라 «재밌어해요» 수준. */
  /* [2026-10-13 편집장 «엄마표 영어 + 인성 교육이 합쳐진 뉘앙스를 살짝»] */
  /* [2026-10-13 편집장 «'골라요'는 '고르지 말고'와 부딪친다 → 테마로 만들어요»] */
  /* 🔴 [2026-10-15 판정 1-C] 본문도 주어가 아이다. «6가지 테마» 줄은 편집장 지시로 **삭제** —
     차별점이 아니라 목록이었고, 지우니 히어로가 515 → 483px 로 줄었다(버튼은 759px 그대로).
     🔴 [2026-10-15 편집장 «좋은데 너무 시각적으로 안 튄다»] 한 줄만 남으면 제목 밑에서 묻힌다.
        그래서 **앞 토막만 형광 띠**(`.qh-l10-hook mark`)로 띄운다 — 두 토막으로 쪼개 둔 이유가
        이것이다. 한 문자열로 합치면 강조가 사라지고, 문장 전체를 칠하면 강조가 배경이 된다. */
  /* 🔴 [2026-10-15 편집장 판정] 문구는 **이것으로 확정**, 띠 스타일도 1안(금색 채움 칩)로 확정.
     ⚠️ 내가 한 번 「고르는 대로 이야기가 달라져요」로 줄였던 것을 편집장이 되돌렸다 — **재론 금지**.
        그때 줄인 이유였던 «첫 화면에 「아이가」가 세 번»은 **아래 시연 칸 제목에서 푼다**(바로 아래 참조). */
  bodyHook: ['아이가 고른 대로', ' 이야기가 이어져요'],
  /* 🔴 [2026-10-15 편집장 «없애도 된다»] `heroMeta` 삭제. 10-13 에 «첫 화면에 가장 센 말 한 줄»로
     넣은 자리였는데, 1-C 에서 제목·본문이 **둘 다** «아이가 만든다»를 말하게 되면서 세 줄이 같은
     화면에서 서로 밀어냈다. 광고 분석의 «첫 화면에서 1분·15분을 빼라»와도 같은 방향이다.
     ⚠️ 1분/15분은 **사라지지 않는다** — 바로 아래 «두 가지 방법» 칸이 그대로 말한다. */
  /* 🔴 [2026-10-15 편집장] 라벨도 무료를 말한다 — 「영어」는 남긴다(이 랜딩의 제안 자체다).
     ⚠️ 돌아온 부모에게는 거짓이라 `ctaUsed` 로 갈린다. */
  /* 🔴 [2026-10-15 편집장] 라벨에서 **「영어」·「동화」를 뺀다** — 「첫 권 무료로 만들기」.
     ⚠️ 바로 위(같은 날 앞선 판정)에 «「영어」는 남긴다 — 이 랜딩의 제안 자체다»라고 적어 뒀는데
        편집장이 **뒤집었다.** 되돌릴 일이 생기면 그 줄이 아니라 이 줄을 되돌린다.
     ⚠️ `ctaUsed`(돌아온 부모)는 **안 건드렸다** — 편집장이 지목한 것은 「첫 권 무료로…」 하나다.
        둘의 말투가 갈리는 것이 신경 쓰이면 판정 한마디로 같이 맞춘다. */
  /* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 이 «처음 온 부모» 얼굴은 이제 안 뜬다(`landingPriceFace` 가 늘 `paid`). 그래도 무료를 약속하지 않게 누구에게나 참인 문구로 맞췄다. */
  cta: '우리 아이 영어 동화 만들기',
  /** 돌아온 부모 — 종전 라벨 그대로. */
  ctaUsed: '우리 아이 영어 동화 만들기',
  /* 🔴 [2026-10-15 판정 ⑴-B] 본 주소의 기본 랜딩이 여기다 — 한국어 랜딩과 같은 캡션을 쓴다. */
  /* 🔴 [2026-10-15 편집장 2차] 「끝까지」를 캡션에도 — 근거는 `questCopy.ts` 의 같은 자리 주석. */
  ctaSub: '미리보기 무료 · 카드 등록 없이', // 🪦 ADR-0072
  /** 돌아온 부모(used·paid) — 「미리보기 무료」는 누구에게나 참이다. */
  ctaSubUsed: '미리보기 무료 · 카드 등록 없이',
  /* 🔴 [2026-10-15 편집장 «사진까지 넣으면 동화 주인공까지 된다는 식으로»] 종전 «사진 한 장으로
     동화 주인공이 돼요»는 **사진이 있어야 되는 것처럼** 읽혔다 — 사실은 선택이다(`makeNote` =
     «사진은 넣고 싶을 때만», `waysQuick[2]` = «사진은 선택»). 「…까지 넣으면 …까지」로 바꿔
     «없어도 되고, 넣으면 더»가 되게 한다. 판정 ③-A(«주인공»을 유지한다)는 그대로 지킨다.
     ⚠️ `QuestHome.tsx` 의 같은 배지(`c.faceCap`·`c.heroCap`)는 **옛 가치 랜딩(`?lp=a`)의 것**이라
        안 건드렸다 — 광고가 닿는 곳은 여기(`/` = englishLp)다. */
  /* 🔴 [2026-10-15 편집장 판정] 「사진 한 장이면 / 동화 주인공까지 돼요」로 **확정**.
     경위: 원안 「사진까지 넣으면 / 동화 주인공까지 돼요」는 「…까지」가 두 번, 내 수정안
     「사진 한 장 더하면」은 **너무 길다**(편집장) — 셋을 재 보고 이것으로 정했다.
     ⚠️ 알고 받는 대가: 「한 장이면」은 **사진이 선택이라는 신호가 약하다**(「…까지 돼요」의
        상승만 남는다).
     🔴 **이 주석은 2026-10-15 에 틀린 것이 됐다**(정정): 여기 적었던 두 근거가 **둘 다 죽었다** —
        `makeNote` 는 **상수만 있고 아무 데서도 안 그려지고**(grep 전수 · 고아), `waysQuick[2]` 는
        편집장 지시로 「오늘 밤 바로 읽어 주세요」만 남았다. 지금 사진이 **선택**이라고 말하는 자리는
        **FAQ 하나뿐**이다(도달 20.8%). 첫 화면은 「사진 한 장이면」이라고만 한다 — 판정 대기. */
  /* 🔴 [2026-10-15 판정 1-ㄴ] 「한 장이면」 → 「도 넣으면」. **「도」 한 글자가 「선택」을 말한다.**
     경위: 랜딩에서 사진이 선택이라고 말하던 자리가 전부 죽어 있었다 — `makeNote` 는 상수만 있고
     안 그려지는 고아였고, `waysQuick[2]` 의 「사진은 선택」은 10-15 지시로 지웠다. 남은 건 FAQ
     하나(도달 20.8%)뿐인데 첫 화면은 「한 장이면」이라 **있어야 하는 것처럼** 읽혔다.
     길이는 오히려 같고(5자), 「…까지 돼요」의 상승도 그대로다. */
  /* 🔴 [2026-10-16] 「사진**도** 넣으면」으로 **되돌렸다** — 이 자리는 하루에 두 번 뒤집혔다.
     경위: 10-15 판정 1-ㄴ으로 「도」(「도」 한 글자가 **선택**을 말한다) → 10-16 편집장 지시로
     「을」 → 같은 날 **「도로 다시 돌리자」로 「도」 복귀**.
     🔴 되돌린 이유가 적혀 있어야 또 뒤집히지 않는다: 「을」로 쓰면 **사진이 필수처럼 읽히고**,
        랜딩에서 사진이 선택이라고 말하는 자리가 **FAQ 하나만 남는다**(광고 퍼널 기준 도달 20.8%
        — `makeNote` 는 고아, `waysQuick[2]` 는 10-15 에 지웠다).
     ⚠️ **재론 금지.** 다시 「을」로 가려면 사진이 선택이라는 말을 첫 화면 어딘가에 **먼저** 세운다. */
  faceCap: '사진도 넣으면',
  heroCap: '동화 주인공까지 돼요',
  /* 🔴 [2026-10-15 판정 3-A] 새 두 번째 칸의 제목.
     ⚠️ 처음엔 판정 ②-B 의 «아이가 고르면 이야기가 바뀌어요»를 그대로 썼는데, 바로 위 후크가
        「아이가 고른 대로 이야기가 이어져요」로 확정되면서 **두 줄이 사실상 같은 문장**이 됐다
        (게다가 첫 화면에서 「아이가」가 세 번). 그래서 이 칸은 **약속을 되풀이하지 않고 «장치»를 보여 준다** —
        아래 시연이 실제로 하는 일(밀리가 묻는다 → 카드 두 장 → 고른 쪽이 밝아진다)의 이름표다. */
  /* 🔴 [2026-10-15 편집장 «너무 약해»] 「이렇게 묻고, 이렇게 골라요」는 **설명**이지 설득이 아니었다.
     바꾼 줄은 부모가 속으로 묻는 것(«우리 애는 영어를 못하는데?»)에 **장치로** 답한다 —
     묻는 쪽이 영어고, 답하는 쪽은 그림이다. 아래 시연이 실제로 그렇게 생겼다(실물 렌더). */
  demoTitle: ['밀리가 영어로 묻고,', '아이가 그림으로 골라요'],
  /* 🔴 [2026-10-15 편집장 «이 섹션 UI 자체도 바꿔 — 우리 톤앤매너와 토스 스타일 직관성에 맞게»]
     토스가 하는 두 가지를 그대로 가져온다.
     ⑴ ~~보고 있는 것에 이름을 붙인다 — 「실제 화면이에요」~~ → **2026-10-16 편집장 지시로 걷었다.**
        그 줄은 「연출 아님, 실물」을 **말로** 하던 자리인데, 이제 시연을 **직접 눌러 볼 수 있다**
        (카드를 누르면 이야기가 갈린다). 눌러 보는 것이 그 말보다 센 증거라 말이 남을 이유가 없다.
        🔴 다시 세우려면 **왜 말이 다시 필요한지**부터 — 그때는 시연이 또 «보는 것»이 됐다는 뜻이다.
     ⑵ **보기 전에 무엇을 볼지 알려 준다** — 세 걸음을 시연 **위**에 둔다.
        ⚠️ 아래가 아니라 위인 데 이유가 있다: 폰 첫 화면에서 시연은 115px 만 보인다(고정 버튼).
           걸음이 아래 있으면 둘 다 안 보이지만, 위에 있으면 **잘려도 무엇인지 안다.**
        ⚠️ 폰에서는 이 걸음이 `display:none` 이다(「한 지면」 정리) — 지금 폰에 뜨는 것은 제목뿐. */
  demoSteps: ['밀리가 영어로 물어요', '아이가 그림으로 골라요', '고른 대로 이야기가 이어져요'],
  page: { play: '들어 보기', pause: '멈추기' },
  samplesTitle: ['이런 영어 동화가', '우리 아이 이름으로 생겨요'],
  /** [2026-10-13 편집장 «소리 듣기는 얼굴이랑 같이»] 사진 → 그 아이가 주인공인 책 한 쪽 → 들어 보기. 녹음이 «Milly»라 이름은 고정. */
  /* [2026-10-13 편집장 «얼굴·이름 칸과 발음 칸 합치기»] */
  listenTitle: ['영어 못해도 괜찮아요', '책이 읽어 줘요'],
  listenFace: '이 사진이 주인공이 됐어요',
  voiceAsk: '누구 목소리로 들어 볼까요?',
  /* 🔴 [2026-10-16 편집장 «내가 주인공인 동화라 또 듣고 싶어 해요 없애자»] `listenNote` **삭제**.
     소비부는 한 곳뿐이었고(`:372`) 그 줄도 같이 걷었다 — 상수만 남기면 고아가 된다(커널 P1).
     ⚠️ 되살리려면 상수와 `<p className="qh-body qh-l10-lead">` 를 **같이** 되살려야 한다. */
  /** 이름이 바뀌는 한 쪽 — 같은 영어 문장에 아이 이름만 갈아 끼운다. */
  nameRest: ' sat down next to the baby rabbit. “I’ll find it for you!”',
  nameNote: '이름(사진은 선택)만 넣으면 주인공이 우리 아이가 돼요. 내 이야기라 더 궁금해해요.',
  quickTitle: ['오늘 뭘 읽히지?', '세 번 누르면 오늘 밤 한 권'],
  quickSteps: [
    ['주제 고르기', '배려·용기·나눔·사랑·끈기·돌봄 — 어떤 아이로 자랐으면 하는지'],
    ['주인공 정하기', '아이 이름만 쓰면 돼요 · 사진은 넣고 싶을 때만'],
    ['만들기', `1~2분이면 앞부분 ${FREE_PREVIEW_PAGES}장이 나와요`],
  ],
  quickCta: '바로 만들기',
  pickTitle: ['아이가 직접 골라', '만드는 영어 이야기'],
  pickAsk: 'A dark cave ahead. What should we do?',
  pickAskGloss: '깜깜한 동굴 앞이야. 어떻게 할까?',
  pickCards: ['Be brave and go in', 'Go with the bunny'],
  pickNote: '밀리가 영어로 묻고, 아이는 그림을 눌러 골라요. 고른 대로 이야기가 이어져요.',
  pickCta: '같이 만들기',
  /* [2026-10-13 편집장 «책에서 나온 대로 물어본다는 느낌»] 실제 대화 카드처럼 «My book, p.N» + 그 쪽 문장 → 그 장면 질문. */
  momTitle: ['다 읽고 뭘 물어볼지', '고민하지 마세요'],
  /* [2026-10-13 편집장 «대화 카드가 실제로 저렇게 안 돼 있다 — 실제 카드 그대로»] 영어 샘플 책(adventure-s3B)의 실제 Talk card 1
     (`content/talk/en` · resolveTalkBook) — 장면 7쪽 · 밀리가 책 내용 세 줄 · 질문 두 줄 · 바로 대답하면 다음 질문. 지어낸 것 없음(한국어 뜻만 붙임). */
  talkLabel: 'Talk card',
  /* [2026-10-13 편집장 «좋은데 복잡 — 특히 모바일»] 한 줄 + 카드(그림 · 질문 · 뜻 · 듣기) + 주제 칩. 책 내용 세 줄·다음 질문은 뺐다. */
  /* [2026-10-13 편집장 «테마 사진 누르면 어떻게 나오는지 · 자기 얘기를 할 수 있게 설계돼 있다고»] */
  /* [피드백 채택 ② 일부] 영어 한 마디가 보이게 — 아이가 영어로 답한다고 단정하지는 않는다. */
  momLead: ['테마마다 아이 생각을 묻는 영어 질문이 나와요'],
  /** [2026-10-13 편집장 «어떤 질문들이 있는지 · 6가지 테마가 용기·배려를 묻게 설계돼 있다»] 실제 영어 대화 카드(`content/talk/en`, 48권)의
      테마별 «아이 자신» 질문 그대로 + 한국어 뜻 + 그 카드의 «어른을 위한 안내»를 한국어로. */
  /* [2026-10-13 편집장 «우정은 나눠 주는 마음인데 질문은 힘들었던 경험 — 테마에 맞게»] 실제 카드(48권) 중 그 주제의 배울 점에 가장 맞는 질문. */
  themeQs: [
    { t: '모험', w: '해 보는 용기', v: 'adventure', q: ['Have you ever been so scared your heart pounded?', 'What gave you courage then?'], ko: '너무 무서워서 가슴이 쿵쾅거린 적 있어? 그때 어떻게 용기를 냈어?', learn: '아이가 무엇을 무서워하고, 어디서 용기를 얻는지' },
    { t: '우정', w: '다가가는 배려', v: 'friendship', q: ['Have you ever seen a friend crying alone?', 'How do you think that friend felt?'], ko: '혼자 울고 있는 친구를 본 적 있어? 그 친구 마음이 어땠을까?', learn: '친구 마음을 알아채고 먼저 다가갈 수 있는지' },
    { t: '가족', w: '표현하는 사랑', v: 'family', q: ['Have you ever felt warm inside with your family?', 'When was that?'], ko: '가족이랑 있을 때 마음이 따뜻했던 적 있어? 언제였어?', learn: '아이가 언제 가족에게 사랑받는다고 느끼는지' },
    { t: '성장', w: '다시 하는 끈기', v: 'growth', q: ['Have you ever felt so tired you wanted to stop?', 'What words would help you then?'], ko: '너무 힘들어서 그만하고 싶었던 적 있어? 그럴 때 누가 뭐라고 해 주면 힘이 날까?', learn: '힘들 때 다시 해 볼 힘을 주는 말이 무엇인지' },
    { t: '마법', w: '알아주는 공감', v: 'magic', q: ['Have you ever seen a friend who needed help?', 'What do you think that friend needed?'], ko: '도움이 필요한 친구를 본 적 있어? 그 친구한테 뭐가 필요했을 것 같아?', learn: '친구 마음을 알아채고 말로 할 수 있는지' },
    { t: '자연', w: '아끼는 돌봄', v: 'nature', q: ['Have you ever seen a little animal that was scared?', 'How do you think it felt?'], ko: '작은 동물이 겁먹은 걸 본 적 있어? 걔는 기분이 어땠을까?', learn: '작은 생명의 마음을 알아채고 말로 할 수 있는지' },
  ],
  themeQLearn: '이 질문으로 알 수 있어요',
  waysTitle: ['오늘 밤은', '어떻게 만들까요?'], // [2026-10-13 편집장] 히어로 아랫줄과 겹쳐서
  /* [2026-10-13 편집장 «부모님 혼자/아이와 함께 + 이름이 두 줄 — 한 줄로, 15분은 아이가 있을 때만이라는 게 보이게»] */
  /* 🔴 [2026-10-15 편집장 «부모님이 1분은 무엇인지 구분이 안 될 듯»] 두 칸이 **누구의 길인지**가
     안 보였다 — 제목이 둘 다 「만들기」로 시작해서 1분도 아이가 하는 줄 읽힌다.
     그래서 비어 있던 눈썹 칸(`[0]`)에 **주어**를 넣어 가른다: 부모님 혼자 ↔ 아이와 함께.
     이 가름이 **판정 2-A 가 서는 자리**다 — 히어로는 「아이가 직접 만들어요」라고 말하고, 1분 길은
     실제로 부모가 고르는 길이다. 그 불일치를 여기서 글자로 가르기로 했다(2-A). 눈썹을 지우면
     첫 화면이 거짓이 된다.
     ⚠️ 1분 설명은 퀘스트 안 모드 선택이 이미 쓰는 말과 맞췄다 — `questCopy.ts` 의
        `quick: ['1분', '부모님이 바로 받기', '오늘 밤, 읽어주며 아이와 마음을 나눠요']`.
        같은 길을 두 화면이 다른 말로 부르면 고른 뒤에 «내가 뭘 고른 거지»가 된다. */
  /* 🔴 [2026-10-15 편집장 «오늘 밤 바로 읽어 주세요만 두자 — 테마와 뭐만 선택하면 한 권 필요 없이»]
     설명을 **얻는 것 하나**로 줄였다. 「테마와 이름만 고르면」은 **방법**인데, 방법은 눌러 보면 안다.
     ⚠️ 알고 받는 대가: 이 줄에 있던 「사진은 선택」이 사라진다. 랜딩에서 사진이 선택이라고 말하는
        자리는 이제 **FAQ 하나뿐**이다(「사진은 넣고 싶을 때만 넣어요」 — 광고 퍼널 기준 도달 20.8%).
        그런데 히어로 배지는 「사진 한 장이면」이라 **있어야 하는 것처럼** 읽힌다. 편집장 판정 대기. */
  waysQuick: ['부모님 혼자', '바로 만들기 · 1분', '오늘 밤 바로 읽어 주세요'],
  waysTogether: ['아이와 함께', '같이 만들기 · 15분', '아이가 고르는 대로 영어 이야기가 이어져요'],
  routineTitle: ['자기 전 한 권,', '내 책장에서 또 들어요'],
  routine: ['같은 책을 여러 번 들을수록 표현이 익숙해져요', '만든 책은 내 책장에 남아 언제든 다시 읽고 들을 수 있어요'],
  /* 🔴 [2026-10-14 · ADR-0068] 「마음에 들면 그때 결제」는 **첫 권에 거짓**이다 — 값 없이 열린다. */
  /* 🔴 [2026-10-15 편집장] 순번을 말한다 — 근거는 `questCopy.ts` 의 `priceTitle` 주석. */
  /* 🪦 ADR-0072 — 무료 한 권 은퇴. 이 얼굴은 안 뜨지만(늘 `paid`) 약속하지 않게 맞췄다. */
  priceTitle: ['필요할 때 한 권씩이에요', '구독 없이 그때그때'],
  /* 🔴 [2026-10-15 판정 ⑹-A] 돌아온 부모에게 위 두 줄은 **거짓**이다. T5 가 한국어 랜딩만
     고쳐서 이 화면에 안 닿았고(검수 발견), 하필 여기가 본 주소의 **기본**이다(옛 랜딩이 `?lp=a`). */
  priceTitleUsed: ['한 권은 이미 받으셨어요', '이 책부터 결제'],
  /** 처음부터 돈을 낸 부모 — 「받으셨어요」는 거짓이라(산 것이다) 무료를 아예 말하지 않는다. */
  /* 🔴 [2026-10-15 편집장 판정 1-ㄱ] 「이 책부터」 → 「필요할 때」. 랜딩에는 **「이 책」이 없다**
     (아직 아무것도 안 만들었다) — 화면에 없는 것을 가리키는 지시어였다.
     ⚠️ 알고 받는 대가: 이 얼굴은 제목 「구독 없이」 + 값 줄 「· 구독 없음」으로 **「구독」을 두 번**
        말한다. 판정판이 그 경고를 띄운 채 1-ㄱ·2-ㄱ을 받았으므로 **의도된 선택**이다. 거슬리면
        둘째 줄을 「약정 없이 그때그때」로 한 단어만 바꾸면 된다(판정 2-ㄷ 안). */
  priceTitlePaid: ['필요할 때 한 권씩이에요', '구독 없이 그때그때'],
  /* [피드백 채택 ③] 받는 것 구체적으로 — 코드로 확인한 것만(10쪽 · 목소리 5가지 · 책장 보관). */
  /* [2026-10-13 편집장 «미리보기 무료 칸 혜택이 지저분 — 모바일»] 토스식 목록: 값 한 줄 + 받는 것 체크 세 줄. */
  /* 🔴 첫 권이 아니라 **다음 책부터**의 값이다(ADR-0068). 「구독 없음」은 그대로 참이다. */
  priceLine: (p: string) => `한 권 ${p} · 구독 없음`, // 🪦 ADR-0072
  /** 🔴 [2026-10-15 편집장 판정 2-ㄱ] used·paid **공용** 줄 — 그래서 한쪽만 보고 고치면 다른 쪽이
   *  어긋난다. 「이 책부터」를 **뺀다**: 시점은 이미 제목이 말한다(② 「이 책부터 결제」 ·
   *  ③ 「필요할 때 한 권씩이에요」). 빼고 나면 이 줄은 **세 얼굴 전부에서 참**이다. */
  priceLineUsed: (p: string) => `한 권 ${p} · 구독 없음`,
  priceItems: ['10쪽 동화 전체', '목소리 5가지로 읽어 주기', '내 책장에서 언제든 다시 듣기'],
  faqTitle: '자주 묻는 질문',
  /* [2026-10-16 편집장 판정 «A안»] FAQ 7개가 한 화면에 늘어서 있었다 — 3개만 두고 접는다(토스 «Less Policy» 번역). */
  faqMore: (n: number) => `질문 ${n}개 더 보기`,
} as const;

/** [2026-10-16 편집장 판정 «A안»] 처음 펼쳐 두는 질문 수. 나머지는 「더 보기」 뒤로.
    ⚠️ 바로 아래 `L10_FAQ` 의 JSDoc 을 가로채지 않게 **이 위치**에 둔다(검수 1차 지적). */
const FAQ_SHOWN = 3;

/** [편집장 «FAQ가 너무 없다»] 엄마표 영어 부모가 실제로 묻는 것 — 답은 제품이 지금 하는 것만. */
// [2026-10-13 편집장 «영어 수준 답이 약하다 — 파닉스 뗀 뒤를 더 현실적으로»] 영어 48권 실측(문장 평균 6단어 · 쪽당 44단어 · 권당 약 450단어 · 낱말 약 200개 · FK 1~2학년).
export const L10_FAQ: { q: string; a: string }[] = [
  { q: '보통 영어 그림책이랑 뭐가 달라요?', a: '아이 이름과 얼굴로, 아이가 주인공이 되는 영어 동화예요. 내 이야기라 아이가 먼저 펼쳐 보고 싶어 해요. 다 읽으면 테마에 맞는 질문 카드가 나와서, 용기나 배려 같은 이야기를 아이 경험으로 나눌 수 있어요.' },
  { q: '1분 만들기와 15분 만들기는 뭐가 달라요?', a: '1분은 부모님이 테마를 고르고 이름·사진만 넣으면 바로 한 권이 나와요. 바쁜 날 오늘 밤 읽기 좋아요. 15분은 아이가 밀리와 영어로 이야기하며, 고르는 대로 이야기가 이어져요.' },
  { q: '우리 아이 영어 수준에 맞을까요?', a: '4~8살 아이에게 맞춰 썼어요. 한 문장이 6단어쯤인 짧은 그림책 영어예요. 글자를 아직 못 읽으면 책이 읽어 주는 소리를 들으며 보고, 파닉스를 배웠다면 글자를 따라 읽어 보세요.' },
  { q: '엄마가 영어를 못해도 되나요?', a: '네. 영어는 책이 읽어 줘요. 엄마, 아빠, 할머니, 할아버지, 아이 목소리 중에 고르면 돼요. 질문 카드에는 한국어 뜻과 물어보는 법이 같이 나와서 그대로 따라 하면 돼요.' },
  { q: '하루에 얼마나 읽으면 되나요?', a: '자기 전에 한 권, 5분쯤이면 돼요. 같은 책을 여러 번 들을수록 표현이 익숙해져요. 만든 책은 책장에 남아 언제든 다시 들을 수 있어요.' },
  /* 🔴 위 가격 절과 같은 이유(ADR-0068). 환불 문구는 손대지 않았다 — 약관이 정본이다. */
  /* 🔴 [2026-10-15 판정 ⑷-A · 검수 [심각] 반영] **큰 약속이 먼저 온다.** 초판은 `QuestHome`
     의 FAQ 만 고쳤는데 **본 주소 `/` 의 기본 랜딩은 여기**다 — 이 답이 옛 순서로 남아
     「N장만 무료」로 읽히고 있었다. 이 스프린이 이미 한 번 겪은 「한쪽 랜딩만 고쳐진」 사고다. */
  /* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 값이 먼저, 미리보기 범위가 다음. */
  { q: '얼마예요? 어디까지 무료예요?', a: `한 권에 ${DIGITAL_PRICE_LABEL}이에요. 만드는 동안에는 앞 ${FREE_PREVIEW_PAGES}장까지 무료로 볼 수 있어요. 구독이 아니라 한 권씩 사요. 책이 제대로 만들어지지 않으면 전액 환불해 드려요. 그 밖에는 바로 열리는 디지털 책이라 환불이 어려워요.` },
  { q: '아이 사진은 안전한가요?', a: '사진은 넣고 싶을 때만 넣어요. 주인공을 그리는 데만 쓰고 바로 지워요. 책은 나와 링크를 받은 사람만 볼 수 있어요.' },
];

function useSamplePlayer() {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<VoiceId | null>(null);
  useEffect(() => () => { ref.current?.pause(); }, []);
  const play = (v: VoiceId) => {
    const cur = ref.current;
    if (cur && playing === v) { cur.pause(); return; }
    cur?.pause();
    const a = new Audio(audioFor(v));
    a.addEventListener('ended', () => setPlaying((p) => (p === v ? null : p)));
    a.addEventListener('pause', () => setPlaying((p) => (p === v ? null : p)));
    ref.current = a;
    setPlaying(v);
    trackFunnel('demo_opened');
    void a.play().catch(() => setPlaying(null));
  };
  return { playing, play };
}

export function EnglishLanding({ openQuest, openSample, samples, priceFace }: {
  openQuest: (m: 'quick' | 'together' | null) => void;
  openSample: (b: SampleBook, el: HTMLElement) => void;
  samples: readonly SampleBook[];
  /** 🔴 **부모(`QuestHome`)가 센 것을 받는다.** 여기서 `useFreeBookOffer` 를 또 부르면
      같은 판정이 두 곳에 생기고, 한쪽만 고쳐지는 사고가 그대로 돌아온다(판정 ⑹-A). */
  priceFace: LandingPriceFace;
}) {
  const C = L10_COPY;
  /* 🔴 [2026-10-16] 큰 버튼의 얼굴 판정은 `landingCtaFace` 한 곳 — 호출부에 삼항을 적지 않는다.
     `pending`(아직 모른다)이 중립으로 조용히 떨어져 라벨이 깜빡인 것이 이 함수가 생긴 이유다. */
  const ctaFace = landingCtaFace(priceFace);
  const { playing, play } = useSamplePlayer();
  const [voice, setVoice] = useState<VoiceId>('mom');
  /* [2026-10-16 편집장 판정 «A안»] FAQ 는 처음 3개만 — 나머지는 「더 보기」 뒤로. */
  const [faqAll, setFaqAll] = useState(false);
  /* 버튼은 누르면 사라진다 — 포커스가 body 로 떨어지지 않게 **처음 열린 질문**에 옮긴다(검수 1차 지적). */
  const faqRef = useRef<HTMLDivElement>(null);
  const openFaq = () => {
    setFaqAll(true);
    requestAnimationFrame(() => {
      faqRef.current?.querySelectorAll('details')[FAQ_SHOWN]?.querySelector('summary')?.focus();
    });
  };
  const [qi, setQi] = useState(0);
  const talkRef = useRef<HTMLAudioElement | null>(null);
  const [talkPlaying, setTalkPlaying] = useState(false);
  useEffect(() => () => { talkRef.current?.pause(); }, []);
  const stopTalk = () => { talkRef.current?.pause(); talkRef.current = null; setTalkPlaying(false); };
  const toggleTalk = () => {
    const cur = talkRef.current;
    if (cur && !cur.paused) { cur.pause(); return; }
    const a = cur ?? new Audio(talkAudioFor(C.themeQs[qi].v));
    if (!cur) {
      a.addEventListener('ended', () => setTalkPlaying(false));
      a.addEventListener('pause', () => setTalkPlaying(false));
      a.addEventListener('play', () => setTalkPlaying(true));
      talkRef.current = a;
    }
    void a.play().catch(() => setTalkPlaying(false));
  };
  return (
    /* 🔴 [2026-10-16 작업요청 2순위 ⑥] 이 통은 **폰에서만** 칸 순서를 바꾸려고 있다.
       ≥768 에서는 `display: contents` 라 **레이아웃에 아무 영향이 없고**(실측으로 확인),
       ≤767 에서만 세로 flex 가 되어 `order` 로 가격 칸을 「1분/15분」 뒤로 올린다.
       ⚠️ DOM 을 옮기지 않은 이유: 옮기면 **데스크탑·태블릿 순서까지** 같이 바뀐다.
          요청서 2순위는 **폰 건**이고, 태블릿 광고가 곧 도는 중이라 거길 건드리면 안 된다.
       ⚠️ 읽는 순서(스크린리더·탭)는 **DOM 순서**를 따른다 — 보이는 순서와 달라진다.
          그래서 옮긴 칸은 **하나뿐**이다(가격). 더 옮기려면 DOM 쪽을 다시 생각할 것. */
    <div className="qh-l10-flow">
      {/* 🔴 [2026-10-15 편집장 «데스크탑 허전한 거 고치고»] `qh-l10-hero` 는 **높이를 덜 쓰려고만**
          붙인 표식이다 — 히어로 기본값(`min-height: 100vh - 60px`)은 옛 가치 랜딩(`?lp=a`)과
          공유라 거기를 건드리면 안 본 화면이 같이 움직인다. CSS 는 `questHome.css` 맨 아래. */}
      <section className="qh-hero qh-l10-hero">
        <div className="qh-hero-img">
          <img src={HERO_IMG} alt="" />
          <div className="qh-face"><img src={FACE} alt="주인공을 그린 아이 사진(예시)" /></div>
          <p className="qh-face-note"><span>{C.faceCap}</span><b>{C.heroCap}</b></p>
        </div>
        <div className="qh-hero-txt">
          <h1 className="qh-h1"><span className="qh-h1-l">{C.title[0]}</span><br /><b className="qh-h1-l">{C.title[1]}</b></h1>
          <p className="qh-body qh-l10-hook"><mark>{C.bodyHook[0]}</mark>{C.bodyHook[1]}</p>
          <div className="qh-ctas qh-cta-inline qh-cta-one">
            <button type="button" className="qh-cta" onClick={() => openQuest(null)}>{ctaFace === 'free' ? C.cta : C.ctaUsed}<small>{ctaFace === 'free' ? C.ctaSub : C.ctaSubUsed}</small></button>
          </div>
        </div>
      </section>

      {/* 🔴 [2026-10-15 판정 3-A·5-A] **말한 다음 바로 보여 준다.** 시연(`ChoiceDemo`)은 10-13 부터
          15분 버튼 **안**에 `aria-hidden` 으로 들어 있었다(882px — 우리 차별점을 버튼 장식으로 썼다).
          판정 4-A 로 거기서 걷고 여기로 옮긴다.
          · `qh-sky-*` 를 **안 붙인다** — 하늘 띠 1~5 를 전부 다시 번호 매기지 않으려는 이유도 있지만,
            히어로와 같은 밤하늘 위에 둬서 «약속(히어로) → 증거(여기)»가 한 덩어리로 읽히게 하려는 것이 먼저다.
          · `aria-hidden` 은 **뗐다**. 버튼 안에 있을 때만 필요했던 것이고(중첩 인터랙티브),
            `ChoiceDemo` 는 원래 노출을 전제로 만들어졌다 — aria-live 를 안 쓰는 이유가 거기 적혀 있다.
          ⚠️ `data-seen` 은 **안 붙였다.** 새 단계(`landing_seen_demo`)는 클라 union + 서버
             `_shared/clientFunnelStages.ts`(없으면 track-funnel 이 400 «unknown stage») + 관리자 RPC
             허용목록 마이그레이션까지 같이 가야 한다 — Edge 배포(절대룰 #3)가 딸린 별건이라 이 브랜치에
             섞지 않는다. 지금도 `landing_view`/`landing_engaged` 와 바로 아래 `landing_seen_ways` 사이에
             끼어 있어 «첫 화면을 넘었나»는 보인다. 쪼갠 수치는 BACKLOG 항목으로 뺐다. */}
      <section className="qh-sec qh-l10s qh-l10-demosec">
        <div className="qh-wrap">
          {/* 🔴 [2026-10-16 편집장 «실제 화면이에요 없애고»] 금빛 한 줄(`qh-l10-tag`)을 걷었다.
              상수(`demoTag`)와 CSS 도 같이 걷었다 — 소비처가 여기 하나뿐이었다. */}
          <h2 className="qh-h2">{lines(C.demoTitle)}</h2>
          {/* 걸음은 **장식이 아니라 설명**이다 — 번호를 `<ol>` 에 맡겨 스크린리더도 순서로 읽는다. */}
          <ol className="qh-l10-steps">
            {C.demoSteps.map((t, i) => <li key={t}><b aria-hidden>{i + 1}</b>{t}</li>)}
          </ol>
          <div className="qh-l10-demo"><ChatStageDemo fixedLang="en" /></div>
        </div>
      </section>

      {/* 두 가지 방법 — [2026-10-13 편집장 «바쁜 날은 1분이 '영어 못해도 괜찮아요' 위에»] 히어로 바로 아래. */}
      <section className="qh-sec qh-sky qh-sky-1 qh-ways qh-l10s" data-seen="ways">
        <div className="qh-wrap">
          {/* [2026-10-13 편집장 «2D 밀리를 아동용으로 귀엽게 — 지난번처럼 여기저기는 말고»] 두 자리만 → 편집장 «오늘 밤 자리만»: 고르기 권유 하나. */}
          <div className="qh-l10-milli-row"><h2 className="qh-h2">{lines(C.waysTitle)}</h2><img className="qh-l10-milli" src="/characters/milli-stage/04-invite.webp" alt="" aria-hidden /></div>
          <button type="button" className="qh-way qh-way-quick" onClick={() => openQuest('quick')}>
            <span>{C.waysQuick[0] && <small>{C.waysQuick[0]}</small>}<b>{C.waysQuick[1]}</b><em>{C.waysQuick[2]}</em></span>
            <i aria-hidden>›</i>
          </button>
          <button type="button" className="qh-way qh-way-together" onClick={() => openQuest('together')}>
            <span className="qh-way-head"><span>{C.waysTogether[0] && <small>{C.waysTogether[0]}</small>}<b>{C.waysTogether[1]}</b><em>{C.waysTogether[2]}</em></span><i aria-hidden>›</i></span>
            {/* 🔴 [2026-10-15 판정 4-A] 여기 있던 시연(`ChoiceDemo`)은 **위 새 칸으로 옮겼다** —
                같은 것이 한 화면에 두 번일 필요가 없고, 버튼은 «고르는 칸»으로 돌아간다.
                (종전 주석: [2026-10-13 편집장 «샘플을 더 샘플처럼 — A안: 안쪽 판 + 금색 예시 칩»]) */}
          </button>
        </div>
      </section>

      {/* 책이 영어로 읽어 준다 — 들어 보기 */}
      <section className="qh-sec qh-sky qh-sky-2 qh-l10s" data-seen="problem">
        <div className="qh-wrap">
          <h2 className="qh-h2">{lines(C.listenTitle)}</h2>
          {/* [2026-10-13 편집장 «사진 빼고 그 쪽 실제 글 3~4줄 · 목소리 다섯 개 고르게(밀리 사진 자리)»] */}
          <div className="qh-l10-scene qh-l10-read">
            <img src={SCENE_IMG} alt="" loading="lazy" />
            {/* [2026-10-13 편집장 «목소리 고르기가 안 예쁘다»] + «동화책 다섯 목소리는 사진 안에» — 그림 위쪽 띠: 세그먼트 + 듣기. */}
            <div className="qh-l10-voicebar qh-l10-voicebar-in">
              <div className="qh-l10-seg" role="radiogroup" aria-label={C.voiceAsk}>
                {VOICES.map((v) => (
                  <button key={v.id} type="button" role="radio" aria-checked={voice === v.id} className={cn(voice === v.id && 'on')} onClick={() => { setVoice(v.id); if (playing) play(v.id); }}>{v.label}</button>
                ))}
              </div>
              <button type="button" className={cn('qh-l10-listen', playing && 'on')} onClick={() => play(voice)} aria-pressed={!!playing}>
                {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                {playing ? '멈추기' : `${VOICES.find((v) => v.id === voice)?.label} 목소리로 듣기`}
              </button>
            </div>
            <div className="qh-l10-scene-text">
              <p lang="en"><b className="qh-l10-name">Milly</b> {PAGE4_LINES.map((l, i) => <span key={i}>{i ? <br /> : null}{l}</span>)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 다 읽으면 — 같은 책 9쪽 + 대화 카드 */}
      <section className="qh-sec qh-sky qh-sky-3 qh-l10s" data-seen="how">
        <div className="qh-wrap qh-how">
          <h2 className="qh-h2">{lines(C.momTitle)}</h2>
          <p className="qh-body qh-how-lead">{lines(C.momLead)}</p>
          {/* [2026-10-13 편집장 «데스크탑: 왼쪽 그림 2×3, 오른쪽 카드»] 폰은 그대로(가로 줄 → 아래 카드). */}
          <div className="qh-l10-talkrow">
          <div className="qh-l10-pick6" role="tablist" aria-label="주제">
            {C.themeQs.map((x, i) => {
              const th = STORY_THEMES.find((t) => t.value === x.v);
              return (
                <button key={x.v} type="button" role="tab" aria-selected={qi === i} className={cn(qi === i && 'on')} onClick={() => { setQi(i); stopTalk(); }}>
                  <img src={th?.image} alt="" loading="lazy" />
                  <b>{x.t}</b>
                  <small>{(QUEST_LEARN.ko[x.v] ?? x.w).replace('\n', ' ')}</small>
                </button>
              );
            })}
          </div>
          <div className="qh-l10-talk qh-l10-talk-only" role="tabpanel">
            <div className="qh-l10-talk-card">
              <span className="qh-l10-talk-label">{C.talkLabel} · {C.themeQs[qi].t} 이야기</span>
              <p className="qh-l10-talk-ask" lang="en">{C.themeQs[qi].q[0]} {C.themeQs[qi].q[1]}</p>
              <p className="qh-l10-talk-ko">{C.themeQs[qi].ko}</p>
              <button type="button" className={cn('qh-l10-talk-play', talkPlaying && 'on')} onClick={toggleTalk} aria-pressed={talkPlaying}>
                {talkPlaying ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}{talkPlaying ? '멈추기' : '들어 보기'}
              </button>
              <div className="qh-l10-talk-follow"><small>{C.themeQLearn}</small><em>{C.themeQs[qi].learn}</em></div>
            </div>
          </div>
          </div>
        </div>
      </section>

      <section className="qh-sec qh-sky qh-sky-4 qh-l10s" data-seen="samples">
        <div className="qh-wrap">
          <h2 className="qh-h2">{lines(C.samplesTitle)}</h2>
          <div className="qh-books">
            {/* [2026-10-13 편집장 «제목은 표지 위에 → 랜딩에선 제목 안 보이게»] 지은이 줄만 · Baby Star 가운데. */}
            {[...samples].sort((a, b) => SAMPLE_ORDER.indexOf(a.id) - SAMPLE_ORDER.indexOf(b.id)).map((b) => (
              <button key={b.id} type="button" className="qh-l10-book" onClick={(e) => openSample(b, e.currentTarget)} aria-label={`${b.title} 넘겨 보기`}>
                <img src={b.coverThumbUrl} alt="" />
                <span className="qh-l10-cover-t" lang="en"><small>written by {b.heroName}</small></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="qh-sec qh-sky qh-sky-5 qh-l10s" data-seen="price">
        <div className="qh-wrap">
          {/* 🔴 한국어 랜딩과 같은 규율 — `pending` 이면 약속을 감춘다(첫 페인트 깜박임). */}
          <div className={priceFace === 'pending' ? 'invisible' : undefined} aria-busy={priceFace === 'pending'}>
          <h2 className="qh-h2">{lines(priceFace === 'paid' ? C.priceTitlePaid : priceFace === 'used' ? C.priceTitleUsed : C.priceTitle)}</h2>
          <div className="qh-l10-price">
            <p className="qh-l10-price-line">{(priceFace === 'default' || priceFace === 'pending' ? C.priceLine : C.priceLineUsed)(DIGITAL_PRICE_LABEL)}</p>
            <ul>{C.priceItems.map((x) => <li key={x}><Check className="h-4 w-4" aria-hidden />{x}</li>)}</ul>
          </div>
          </div>
          {/* ⚠️ CTA 캡션은 **감추지 않는다** — `pending` 이면 `ctaSubUsed`(「미리보기 무료」)가
              뜨는데 그건 **누구에게나 참**이라 거짓을 띄우지 않는다. 자격이 오면 더 센 참으로
              바뀔 뿐 되물리는 것이 아니다. 화면 맨 위 버튼을 로딩 동안 비우는 쪽이 더 나쁘다. */}
          <div className="qh-ctas qh-cta-inline qh-cta-center qh-cta-one">
            <button type="button" className="qh-cta" onClick={() => openQuest(null)}>{ctaFace === 'free' ? C.cta : C.ctaUsed}<small>{ctaFace === 'free' ? C.ctaSub : C.ctaSubUsed}</small></button>
          </div>
          <h3 className="qh-h3">{C.faqTitle}</h3>
          <div className="qh-faq" ref={faqRef}>
            {(faqAll ? L10_FAQ : L10_FAQ.slice(0, FAQ_SHOWN)).map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
            {!faqAll && L10_FAQ.length > FAQ_SHOWN && (
              <button type="button" className="qh-faq-more" onClick={openFaq}>
                {C.faqMore(L10_FAQ.length - FAQ_SHOWN)} ›
              </button>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
