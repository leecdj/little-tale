/**
 * companionPaletteI18n.ts — **생성물이다.** 손으로 고치지 말 것.
 *   저작 = docs/content/palette-i18n/<lang>.json · 생성 = node scripts/gen_palette_i18n.ts
 *
 * 책에 인쇄되는 조각만 담는다(챗 문구는 언제나 한국어다):
 *   bookFrag = 아이가 고른 행동이 %…_ACT% 자리에 꽂힌다
 *   label    = 조력자가 %HELPER% 자리에 꽂힌다
 *   helpeeName = 구조 대상 이름
 */
type BookI18n = { bookFrag?: string; label?: string; helpeeName?: string };

const TABLE: Record<string, Record<string, BookI18n>> = {
  "en": {
    "family.play.0": { bookFrag: "clapped hands together and played excitedly" },
    "family.play.1": { bookFrag: "hopped up and down and played excitedly" },
    "family.play.2": { bookFrag: "counted three, two, one and high-fived, playing excitedly" },
    "family.play.3": { bookFrag: "tiptoed and played excitedly" },
    "family.explore.0.a": { bookFrag: "gently pulled out the teddy bear from under the sofa" },
    "family.explore.0.b": { bookFrag: "pulled the calendar close and examined it carefully" },
    "family.ep0.obstacle.a": { bookFrag: "took off socks and tiptoed barefoot" },
    "family.ep0.obstacle.b": { bookFrag: "hopped like a penguin, bouncing on heels" },
    "family.ep0.mid0.a": { bookFrag: "quickly hid the supplies in a box" },
    "family.ep0.mid0.b": { bookFrag: "sneaked behind the sofa" },
    "family.ep0.mid1.a": { bookFrag: "extended a long stick and gently pushed" },
    "family.ep0.mid1.b": { bookFrag: "lowered the fishing rod gently to hook" },
    "family.explore.1.a": { bookFrag: "looked up at the tiger doll on top of the refrigerator" },
    "family.explore.1.b": { bookFrag: "gazed quietly at the cookie cutter on the shelf" },
    "family.ep1.obstacle.a": { bookFrag: "caught the floating flour and tapped it into a bowl" },
    "family.ep1.obstacle.b": { bookFrag: "waved arms like a ghost to catch the floating flour" },
    "family.ep1.mid0.a": { bookFrag: "opened the drawer with a rattle and searched every corner" },
    "family.ep1.mid0.b": { bookFrag: "perked up ears and listened for the ticking sound" },
    "family.ep1.mid1.a": { bookFrag: "quickly brought a basket and held it underneath" },
    "family.ep1.mid1.b": { bookFrag: "stood on a chair and stretched out both hands" },
    "family.explore.2.a": { bookFrag: "gazed quietly at the leaf" },
    "family.explore.2.b": { bookFrag: "ran quickly to grandmother" },
    "family.ep2.obstacle.a": { bookFrag: "splashed through raindrops" },
    "family.ep2.obstacle.b": { bookFrag: "slipped through the rainbow-lit stream" },
    "family.ep2.mid0.a": { bookFrag: "gently held the leaf to stop its shaking" },
    "family.ep2.mid0.b": { bookFrag: "waited quietly until the wind stopped" },
    "family.ep2.mid1.a": { bookFrag: "stood on tiptoe on the step" },
    "family.ep2.mid1.b": { bookFrag: "rode on shoulders and stretched out both hands" },
    "family.explore.3.a": { bookFrag: "lifted the pillow slightly and looked underneath" },
    "family.explore.3.b": { bookFrag: "approached the window and looked up at the night sky" },
    "family.ep3.obstacle.a": { bookFrag: "blew the feathers away with a puff and moved forward" },
    "family.ep3.obstacle.b": { bookFrag: "gently tapped the feathers to make them fly and moved forward" },
    "family.ep3.mid0.a": { bookFrag: "asked the cloud with a puff" },
    "family.ep3.mid0.b": { bookFrag: "sang a twinkling star song" },
    "family.ep3.mid1.a": { bookFrag: "looked closely at the letters through a magnifying glass" },
    "family.ep3.mid1.b": { bookFrag: "shone a flashlight" },
    "family.goal.0": { helpeeName: "Dangdang" },
    "family.goal.1": { helpeeName: "teddy bear" },
    "family.goal.2": { helpeeName: "tiger doll" },
    "family.goal.5": { helpeeName: "ladybug" },
    "family.helper.0": { label: "Mom" },
    "family.helper.1": { label: "Dad" },
    "family.helper.2": { label: "puppy" },
    "family.helper.3": { label: "Grandmother" },
    "family.cs4.s0": { bookFrag: "held their breath and tiptoed, both holding the balloon string tightly! Dangdang was still sound asleep in dreamland" },
    "family.cs4.s1": { bookFrag: "rode on shoulders and reached out to grab the balloon!" },
    "family.cs4.s2": { bookFrag: "gently covered the basket to trap the balloon! Dangdang was still sound asleep in dreamland" },
    "family.cs4.s3": { bookFrag: "extended a long stick to hook the balloon string and brought it down!" },
    "family.cs5.s0": { bookFrag: "Heave-ho! As they lifted the sofa slightly, the teddy bear slipped out!" },
    "family.cs5.s1": { bookFrag: "Heave-ho! As they gently pushed from the other side, the teddy bear slipped out!" },
    "family.cs5.s2": { bookFrag: "As they gently pushed the broom in, the teddy bear slipped out!" },
    "family.cs5.s3": { bookFrag: "Heave-ho! As they lifted the sofa slightly, the teddy bear slipped out!" },
    "family.cs6.s0": { bookFrag: "La la la, as they sang the song three times, ding dong! The oven rang" },
    "family.cs6.s1": { bookFrag: "Woof! Woof! Woof! As they barked exactly three times, ding dong! The oven rang" },
    "family.cs6.s2": { bookFrag: "Clap clap clap! As they clapped a hundred times, ding dong! The oven rang" },
    "family.cs6.s3": { bookFrag: "Tap tap tap, as they counted a hundred footsteps, ding dong! The oven rang" },
    "family.cs7.s0": { bookFrag: "stretched out both arms and caught the tiger doll with a hug!" },
    "family.cs7.s1": { bookFrag: "spread the blanket wide and the tiger doll gently landed!" },
    "family.cs7.s2": { bookFrag: "Whoosh! Spread the apron wide and caught the tiger doll with a hug!" },
    "family.cs7.s3": { bookFrag: "slid a cushion over and the tiger doll gently landed!" },
    "family.cs8.s0": { bookFrag: "piled up a mound of dirt with a front paw, and the ants slowly turned back" },
    "family.cs8.s1": { bookFrag: "dropped droplets of honey, and the ants lined up and went that way" },
    "family.cs8.s2": { bookFrag: "gently covered the path with a large leaf, and the ants changed direction" },
    "family.cs8.s3": { bookFrag: "sprinkled fragrant flower petals, and the ants followed the scent" },
    "family.cs9.s0": { bookFrag: "nodded a greeting, and Baduk wagged his tail happily" },
    "family.cs9.s1": { bookFrag: "offered a cookie, and Baduk ate it up and quieted down" },
    "family.cs9.s2": { bookFrag: "rolled a soft ball, and Baduk chased it excitedly" },
    "family.cs9.s3": { bookFrag: "poured cool milk, and Baduk lapped it up and calmed down" },
    "family.cs10.s0": { bookFrag: "waved the flashlight beam in the sky, and the clouds gently moved aside" },
    "family.cs10.s1": { bookFrag: "blew together, and the clouds slowly began to move" },
    "family.cs10.s2": { bookFrag: "whispered star stories, and the clouds listened and quietly moved aside" },
    "family.cs10.s3": { bookFrag: "opened the window wide, and the night breeze pushed the clouds away" },
    "family.cs11.s0": { bookFrag: "took turns reading each line clearly" },
    "family.cs11.s1": { bookFrag: "pointed to each letter with a finger while reading" },
    "family.cs11.s2": { bookFrag: "put on glasses, and the letters became clear" },
    "family.cs11.s3": { bookFrag: "took a sip of warm milk, and eyes became bright and alert" },
    "family.celebrate.0": { bookFrag: "wiggled and danced with their hips" },
    "family.celebrate.1": { bookFrag: "raised both arms and jumped up high in celebration" },
    "family.celebrate.2": { bookFrag: "gave a loud high-five" },
    "family.celebrate.3": { bookFrag: "rolled around with excitement" },
  },
};

/** 그 언어의 책 조각. 없으면 undefined → 호출부가 한국어 저작으로 폴백한다. */
export function bookI18n(id: string | undefined, language: string | undefined): BookI18n | undefined {
  if (!id || !language || language === "ko") return undefined;
  return TABLE[language]?.[id];
}
