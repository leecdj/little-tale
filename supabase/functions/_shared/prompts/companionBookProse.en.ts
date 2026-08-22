/**
 * companionBookProse.ts — 책 15장 결정론 저작 테이블 (LLM 0콜).
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작은 docs/content/book-prose-candidates/en/*-15p.json 에서 하고
 *    `node scripts/gen_book_prose.ts` 로 다시 만든다. 게이트도 그 후보 파일을 본다.
 *
 * 48경로(6테마 × 4시드 × 2분기) × 15장.
 * 규격(2026-08-04 확정): 4막 15장 · 무대 4단계 · 후렴 3자리 · 13장 회수.
 *
 * p1·p2도 **분기별로 다르다** — p1 마지막 줄이 아이가 고른 목표를 가리키고(24시드 전부),
 * 가족 s1·s2는 p2까지 갈린다. 그래서 전 페이지를 (theme, seed, branch)로 잡는다.
 */
import { paletteV2For } from "./companionPalette.ts";

/** [theme][seed][branch] = 15장. 미저작이면 null. */
const BOOK_PAGES: Record<string, Record<number, Array<string[] | null>>> = {
  adventure: {
    0: [
      null, // adventure s0A — 미번역
      null, // adventure s0B — 미번역
    ],
    1: [
      null, // adventure s1A — 미번역
      null, // adventure s1B — 미번역
    ],
    2: [
      null, // adventure s2A — 미번역
      null, // adventure s2B — 미번역
    ],
    3: [
      null, // adventure s3A — 미번역
      null, // adventure s3B — 미번역
    ],
  },
  family: {
    0: [
      null, // family s0A — 미번역
      null, // family s0B — 미번역
    ],
    1: [
      null, // family s1A — 미번역
      null, // family s1B — 미번역
    ],
    2: [
      null, // family s2A — 미번역
      [ // family s2B — 마당 그네
        /* p1 */ `Sunlight spread wide across the yard.
{주인공} swung back and forth on the swing.
Beyond the garden, the kitchen window sparkled.
A delicious smell wafted into the yard.
“What snack will it be today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
The swing whooshed up to the sky.
“I'm the king of the yard!”
Then a voice called from the kitchen window.
“{주인공}, can you come here for a moment?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
A plate sat under the kitchen window.
Warm steam rose from beneath the cover.
“Can you take this snack to Grandpa next door?”
“Yes! I'll deliver it!”`,
        /* p4 */ `{주인공} took the plate with both hands.
It felt warm and heavy.
With one step forward,
whoops!
The plate tipped to one side.
{주인공} quickly steadied it.
“Gotta be careful.”`,
        /* p5 */ `“Slow and steady,” {주인공} said.
{주인공} held the plate tight.
Just then, %HELPER% came out to the yard.
“You can get there faster through the garden.”
“Okay!”
{주인공} watched the plate and stepped onto the garden path.`,
        /* p6 */ `{주인공} went into the narrow path between the garden beds.
%HELPER% led the way, checking the path ahead.
“Is the snack still warm?”
“Yep, it's steaming!”
{주인공} held the plate snug against their belly.`,
        /* p7 */ `Then whoosh!
The sprinkler suddenly sprayed water.
A stream blocked the garden path.
“The plate can't get wet!”
{주인공} %OBSTACLE_ACT%.
“Phew!”`,
        /* p8 */ `Finally, {주인공} reached the gate next door.
But the doorbell was higher than expected.
{주인공} %MID_ACT%.
“Just a little more…”
Right then,
woof woof!
A loud sound came from behind the gate.`,
        /* p9 */ `Woof woof! The neighbor's dog, Baduk, dashed out.
Baduk sniffed the air, catching a whiff of treats.
Boing!
Every time Baduk jumped, the plate wobbled.
“No, these treats are for Grandpa!”
“How can I calm Baduk down?”`,
        /* p10 */ `Baduk kept staring at the plate.
{주인공} held the plate tight and stood next to %HELPER%.
“Let's calm him down together.”
%SOL1_ACT%
Baduk settled down right away.
“Good boy, Baduk.”`,
        /* p11 */ `{주인공} stood in front of the doorbell again.
This time, up on tiptoes!
Ding dong!
The big door swung wide open.
“Snack delivery!”`,
        /* p12 */ `“Ah, our little delivery person is here!”
Grandpa took the plate with a smile.
“We did it!”
{주인공} %CELEBRATE_ACT%.
Grandpa handed over a candy with a grin.`,
        /* p13 */ `{주인공} held the candy tight and headed home.
The garden they passed earlier came into view.
There was the path where the water sprayed,
and the gate where they met the puppy.
“Didn't drop a single one!”
{주인공} smiled a big smile.`,
        /* p14 */ `“This one‘s yours, this one’s mine!”
{주인공} split the candy with %HELPER%.
“Thanks, I'll enjoy it.”
They sat side by side, munching the candy.
“Mmm, sweet!”`,
        /* p15 */ `Evening light settled over the yard.
The swing swayed gently.
{주인공} smiled, thinking of the delivery.
At first, the plate wobbled,
but {주인공} carried it all the way.
{주인공} sat on the swing, gave a little push.
“I can deliver things now.”`,
      ],
    ],
    3: [
      null, // family s3A — 미번역
      null, // family s3B — 미번역
    ],
  },
  friendship: {
    0: [
      null, // friendship s0A — 미번역
      null, // friendship s0B — 미번역
    ],
    1: [
      null, // friendship s1A — 미번역
      null, // friendship s1B — 미번역
    ],
    2: [
      null, // friendship s2A — 미번역
      null, // friendship s2B — 미번역
    ],
    3: [
      null, // friendship s3A — 미번역
      null, // friendship s3B — 미번역
    ],
  },
  growth: {
    0: [
      null, // growth s0A — 미번역
      null, // growth s0B — 미번역
    ],
    1: [
      null, // growth s1A — 미번역
      null, // growth s1B — 미번역
    ],
    2: [
      null, // growth s2A — 미번역
      null, // growth s2B — 미번역
    ],
    3: [
      null, // growth s3A — 미번역
      null, // growth s3B — 미번역
    ],
  },
  magic: {
    0: [
      null, // magic s0A — 미번역
      null, // magic s0B — 미번역
    ],
    1: [
      null, // magic s1A — 미번역
      null, // magic s1B — 미번역
    ],
    2: [
      null, // magic s2A — 미번역
      null, // magic s2B — 미번역
    ],
    3: [
      null, // magic s3A — 미번역
      null, // magic s3B — 미번역
    ],
  },
  nature: {
    0: [
      null, // nature s0A — 미번역
      null, // nature s0B — 미번역
    ],
    1: [
      null, // nature s1A — 미번역
      null, // nature s1B — 미번역
    ],
    2: [
      null, // nature s2A — 미번역
      null, // nature s2B — 미번역
    ],
    3: [
      null, // nature s3A — 미번역
      null, // nature s3B — 미번역
    ],
  },
};

/** 배경 이름 → 시드. 팔레트가 진실이므로 여기 복제하지 않는다. */
function seedOfBackground(theme: string, background: string): number {
  return paletteV2For(theme)?.backgrounds?.indexOf(background) ?? -1;
}

function pagesOf(theme: string, seed: number, branch: number): string[] | null {
  if (seed < 0) return null;
  return BOOK_PAGES[theme]?.[seed]?.[branch] ?? null;
}

/** p1(무대 도착). 분기마다 마지막 줄이 다르다 — branch를 꼭 넘길 것. */
export function introProseFor(theme: string, background: string, branch = 0): string | null {
  return pagesOf(theme, seedOfBackground(theme, background), branch)?.[0] ?? null;
}

/** p2(놀이). 대개 분기 공통이지만 가족 s1·s2는 갈린다. */
export function playProseFor(theme: string, background: string, branch = 0): string | null {
  return pagesOf(theme, seedOfBackground(theme, background), branch)?.[1] ?? null;
}

/** p3~p15 본문 13칸. 계약은 옛 20장 때와 같다(호출부 무변경) — 길이만 18→13. */
export function bookBodyProseFor(theme: string, seed: number, branch: number): string[] | null {
  return pagesOf(theme, seed, branch)?.slice(2) ?? null;
}
