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
      [ // family s0A — 거실 소파
        /* p1 */ `Evening light stretched across the living room.
{주인공} hopped onto the sofa.
Plop!
Buried a face between the cushions.
Beside {주인공}, the dog snoozed away.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Stacked cushions into a castle.
“This is my cushion castle!”
“Dangdang is our castle guard!”
Then, a red star sticker on the wall calendar caught {주인공}'s eye.`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
On the calendar, a big star was drawn.
“Huh? What’s that star?”
Under the red star, it said ‘Dangdang’s Birthday!’
“Today is the day!”
Dangdang wagged his tail on the sofa.`,
        /* p4 */ `“It‘s Dangdang’s birthday, and I have nothing ready!”
{주인공} glanced around the living room.
No party hats, no ribbons in sight.
“If we don‘t have these, we can’t have a party. What do I do?”
Dangdang‘s ears perked up.
Shh! If he hears, it won’t be a surprise party.`,
        /* p5 */ `{주인공} clenched a fist tight.
“I’ll get everything ready and surprise him!”
Just then, %HELPER% tiptoed over.
“There’s a party box from last year in the shed.”
“Let’s grab it while Dangdang’s asleep!”`,
        /* p6 */ `The two headed down the hallway to the shed.
But the wooden floor was so slippery!
“If it thumps, Dangdang will wake up.”
{주인공} held the wall and tiptoed carefully.
Dangdang snoozed on the sofa, still dreaming away.`,
        /* p7 */ `Whoosh!
{주인공} almost took a tumble.
“There must be a quiet way across.”
{주인공} %OBSTACLE_ACT%.
Without a sound, they glided down the hall.`,
        /* p8 */ `Back from the closet with a party box.
Then came a rustle by the sofa.
“The pup's waking up!”
{주인공} %MID_ACT%.
Thankfully, the snores continued.`,
        /* p9 */ `Now just the balloons left to blow up.
But oh no, one slipped from {주인공}‘s hand, whoosh!
The balloon floated up, up to the ceiling.
“Got to catch it. If it pops, we’ll be found out!”
The pup's ears twitched and perked up.`,
        /* p10 */ `{주인공} and %HELPER% exchanged silent glances.
%SOL1_ACT%
“Whew, got it!”
They quickly tied the balloon next to the box.
The two looked at each other and shared a silent grin.`,
        /* p11 */ `Party hats, ribbons, and balloons all ready!
Just then, patter, patter, came footsteps.
They turned to see Dangdang rubbing his eyes!
“One, two, three, happy birthday, Dangdang!”
Dangdang's tail wagged, whoosh, whoosh!`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
They placed a party hat on Dangdang‘s head.
Tied a ribbon around his neck, too.
“The best birthday pup in the world!”
Dangdang licked {주인공}’s hand.`,
        /* p13 */ `The party was over, and {주인공} stood by the calendar.
“Thank you, red star!”
The cushion fort and the slippery floor were all on our side today.
Dangdang rested his chin on {주인공}'s knee.
{주인공} gave Dangdang a big hug.`,
        /* p14 */ `{주인공} straightened the crooked party hat.
“I was scared of the dark storage room, but I did it.”
“It wasn‘t scary at all with you.”
%HELPER% nodded with a smile.
“Let’s plan the next surprise party together!”`,
        /* p15 */ `One by one, the living room lights went out.
The red star on the calendar rested in the dark.
{주인공} whispered under the covers,
“Goodnight, Doggy.”
“I'll throw an even bigger surprise party next year!”`,
      ],
      [ // family s0B — 거실 소파
        /* p1 */ `Evening light stretched long across the living room sofa.
{주인공} hugged a cushion and hopped onto the sofa.
Poof!
This is {주인공}'s favorite spot.
“What game should we play on the sofa today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Stacked the cushions, one by one.
“Cushion castle complete! I'm the castle guard!”
Then, a rustle sounded beneath the castle gate.
“Who could it be? Is there a guest at the castle?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
Peeking under the sofa, the teddy bear didn‘t move.
It was stuck tight, with just its feet poking out.
“Oh no, you got trapped playing hide and seek!”
{주인공} gently grabbed the teddy bear.
“Hold on, I’ll get you out!”`,
        /* p4 */ `{주인공} grabbed the teddy bear's feet and pulled.
“One, two, three! Out you come, bear!”
Heave-ho!
But whoosh! His hands slipped right off.
It was too dark under the sofa to see inside.
“How do I get you out?”`,
        /* p5 */ `{주인공} rolled up his sleeves.
“I‘ll rescue you today, bear!”
Just then, %HELPER% crept over quietly.
“Let’s find a way to get it out together.”
“Okay, let's get some tools first!”`,
        /* p6 */ `The two tiptoed off to find some tools.
But their socked feet slid on the wooden floor!
“If we crash, the teddy bear will be even more scared.”
{주인공} steadied himself against the wall.
Under the sofa, the teddy bear peeked out, waiting.`,
        /* p7 */ `Whoosh! Almost slipped again!
“Quiet, quiet, let's cross safely.”
{주인공} %OBSTACLE_ACT%.
Tiptoe!
They made it across and grabbed the long tool.`,
        /* p8 */ `Back to the sofa they went.
Stretching out, still couldn't reach the teddy bear.
{주인공} %MID_ACT%.
The teddy bear wiggled, moved a little!
“Just a bit more!”`,
        /* p9 */ `The teddy bear got stuck on the sofa leg!
No matter how gently they pulled, it wouldn‘t budge.
“Oh no, it’s even more stuck!”
“It's okay. We can do it together.”`,
        /* p10 */ `{주인공} and %HELPER% looked at each other and nodded.
“One, two, three! Come out, bear!”
%SOL1_ACT%
{주인공} quickly hugged the teddy bear tight.`,
        /* p11 */ `{주인공} hugged the teddy bear tight in their arms.
“Saved you! Not scared now.”
They brushed the teddy bear's fur.
%HELPER% smiled brightly beside them.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
They placed the teddy bear on the highest cushion in the fort.
“From today, you're the king of the castle!”
The teddy bear proudly looked over the living room.`,
        /* p13 */ `{주인공} peeked under the sofa again.
Before, it seemed so dark and far away.
Now, only the empty spot where the teddy bear had been.
“Teddy, don't hide under the sofa next time!”
The teddy bear gave a little nod from atop the cushion castle.`,
        /* p14 */ `{주인공} put the long tool back in its place.
This time, the slippery floor wasn‘t scary at all.
“I’m so glad we found it together.”
%HELPER% shook their head with a smile.
“You didn't give up till the end.”`,
        /* p15 */ `The living room lights went out one by one.
The teddy bear on the cushion castle nodded off.
{주인공} whispered from under the blanket.
“Teddy, let's play hide and seek on the sofa now.”
“What game should we play in the castle tomorrow?”`,
      ],
    ],
    1: [
      [ // family s1A — 고소한 부엌
        /* p1 */ `The kitchen smelled delicious.
{주인공} tied on an apron and came in.
White flour piled high on the table.
Star-shaped cookie cutters sparkled on the shelf.
“Should I make the snack today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
A tap on the flour sent white puffs flying.
A white dot landed on the tip of {주인공}‘s nose!
“I’m a flour snowman!”
Giggling, {주인공} spotted the star cutters.`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
On tiptoes, {주인공} grabbed the star cutter.
“I’ll make star cookies with this!”
The dough bowl and oven were ready.
“We'll bake and share them all!”`,
        /* p4 */ `{주인공} stirred the dough round and round.
But the dough stuck to {주인공}‘s hands.
“The stars keep falling apart!”
The cut-out stars spread into blobs.
“At this rate, they won’t be star cookies, just cookies. What should I do?”`,
        /* p5 */ `{주인공} rolled up {주인공} sleeves.
“I won’t give up. I’ll bake them as stars!”
Just then, %HELPER% came into the kitchen.
“If you knead it longer, it’ll get firm.”
“Okay, let’s knead it some more!”`,
        /* p6 */ `The two pressed the dough together.
Squish, squish, knead, knead.
The dough grew smooth and firm.
Press it with the star cutter again!
This time, the stars came out clear.
“Now we just bake them in the oven!”`,
        /* p7 */ `The flour bag burst open with a pop!
A white flour cloud floated through the kitchen.
“Wow, a snow cloud! But we have to clean it up.”
{주인공} %OBSTACLE_ACT%.
The kitchen was tidy once more.`,
        /* p8 */ `The star dough slid into the oven.
“Now we just need to time it, but oh no! No timer!”
{주인공} %MID_ACT%.
The timer was nowhere to be seen.
“How can we bake without a timer?”`,
        /* p9 */ `Inside the oven, the star dough began to rise.
“If we leave them too long, they‘ll burn!”
“If we take them out too soon, they won’t be done!”
{주인공}‘s heart went thump-thump.
“Isn’t there a way to keep time?”`,
        /* p10 */ `{주인공} had a great idea with %HELPER%.
“What if we sing our song three times?”
%SOL1_ACT%
When they opened the oven door, a yummy smell whooshed out.
The stars were golden and baked just right!
“Whew, perfect timing!”`,
        /* p11 */ `{주인공} stacked the star cookies on a plate.
“Golden star cookies, all done!”
Crunch!
They split the first piece in half and shared.
“The yummiest star in the world!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The star cookies lined up, sparkling on the plate.
“This one‘s for Mom, this one’s for Dad!”
“They'll taste even better with everyone!”`,
        /* p13 */ `{주인공} peeked into the empty dough bowl.
At first, the dough had been a wobbly mess.
“Look! {주인공} made it by squishing and squashing!”
They remembered when the flour bag went poof!
The two looked at each other and giggled.`,
        /* p14 */ `{주인공} took off the apron and looked at the plate.
“At first, {주인공} kept squishing it wrong...”
%HELPER% said with a smile.
“But you finished it anyway.”
{주인공}‘s eyes sparkled.
“Next time, let’s make moon shapes!”`,
        /* p15 */ `The kitchen lights went off one by one.
Star cookies on the plate glowed softly in the moonlight.
{주인공} picked one for each family member.
“Mom‘s star, Dad’s star, and my star!”
%HELPER% laughed.
“Let's eat them together in the morning.”
“Okay!”`,
      ],
      [ // family s1B — 고소한 부엌
        /* p1 */ `The kitchen smelled delicious.
On the table sat a bag of flour and a bowl.
{주인공} paced, waiting for snack time.
The yummy smell made {주인공}'s tummy rumble.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Under the table, {주인공} crawled quietly.
“This is a perfect hiding spot!”
But then, a rustling sound came from the top of the fridge.
{주인공} looked up quickly.
“Huh? What's that noise?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
{주인공} stood on tiptoe in front of the fridge.
A striped tail peeked from the shadow on top.
“It's my tiger toy! How did it get up there?”
The tiger toy teetered on the edge.`,
        /* p4 */ `{주인공} stood on tiptoe and stretched out a hand.
“Tiger, tiger, come to me!”
But fingertips only poked the air.
The tiger toy wobbled even more.
“If it falls, it'll get hurt. What should I do?”`,
        /* p5 */ `{주인공} rolled up sleeves, ready to go.
“I’ll get you down safe, I promise!”
Just then, %HELPER% came over.
“Let’s use a chair to reach it.”
“But watch your step!”`,
        /* p6 */ `They moved the chair in front of the fridge.
Scrape.
“How did the tiger toy get up there?”
“Maybe it hitched a ride with the groceries!”
They giggled and pushed the chair snug.
{주인공} stepped up.`,
        /* p7 */ `Just then, an elbow bumped the flour bag.
Poof! A flour cloud filled the kitchen.
“I can't see anything!”
{주인공} %OBSTACLE_ACT%.
When the white cloud cleared, they could see again.`,
        /* p8 */ `The tiger toy leaned forward more and more.
“Catch it before it falls!”
{주인공} %MID_ACT%.
Fingertips almost touched the toy.
But the tiger toy slipped away—whoosh!
“Oops!”`,
        /* p9 */ `The toy began to fall to the floor.
“No!”
{주인공} reached out but couldn't grab it.
%HELPER% lifted a cushion high.
“Catch it here!”`,
        /* p10 */ `{주인공} and %HELPER% pushed the cushion together.
%SOL1_ACT%
“Whew, it's safe!”
{주인공} hugged the toy tight.`,
        /* p11 */ `{주인공} held the tiger toy close, heart calming down.
“Were you scared? It's okay now.”
%HELPER% checked the toy beside {주인공}.
“No more high places!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The tiger toy plopped onto the kitchen chair.
“Here's your spot, not up high.”`,
        /* p13 */ `{주인공} looked up at the fridge again.
The tiger toy had dangled there before.
“Phew, it's safe now.”
{주인공} wiped the flour scattered on the floor.
The kitchen was clean once more.`,
        /* p14 */ `{주인공} pushed the chair back to its place.
%HELPER% grinned wide.
“We did it together!”
{주인공} held out a hand.
“Let’s do it again next time!”
Clap! Their hands met.`,
        /* p15 */ `The kitchen lights flicked off one by one.
A warm, toasty smell lingered in the air.
The tiger plush on the chair rested peacefully.
{주인공} smiled softly and said,
“Goodnight, Tiger.”
“Let’s share snacks tomorrow!”`,
      ],
    ],
    2: [
      [ // family s2A — 마당 그네
        /* p1 */ `The sun warmed the yard.
{주인공} hopped to the garden by the swing.
Lettuce and cherry tomatoes grew tall.
{주인공} looked around the garden.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
{주인공} swung high up to the sky.
“Wow, so high!”
Then a rustling sound came from the garden.
{주인공} gently stopped the swing.`,
        /* p3 */ `The lettuce leaves rustled softly.
{주인공} %APPROACH_ACT%.
Oh no! A ladybug was flipped over.
Its six legs wiggled frantically.
“Oh no! It can't get up.”`,
        /* p4 */ `{주인공} gently reached out a finger.
“Want to grab on?”
But the ladybug wiggled its legs even faster.
“Oh, I guess my hand is scary.”
{주인공} quickly pulled the hand away.`,
        /* p5 */ `{주인공} crouched down in front of the ladybug.
“Don’t be scared. I’ll help you.”
Just then, %HELPER% heard the sound and came over.
“How about sliding a big leaf underneath?”
“Great! Let’s find a big leaf!”`,
        /* p6 */ `The two looked here and there, searching the lettuce patch.
“Why do you think the ladybug flipped over?”
“Maybe the wind played a trick on it.”
They spotted a leaf as wide as a hand.
“Found it!”`,
        /* p7 */ `Just then—whoosh!
Water sprayed from the sprinkler.
A stream blocked the garden path.
“We have to carry the leaf across!”
{주인공} %OBSTACLE_ACT%.
Finally, they reached the ladybug.`,
        /* p8 */ `Carrying the wide leaf, they went to the ladybug.
{주인공} %MID_ACT%.
They gently touched the leaf's tip to the soil.
The ladybug wriggled up onto the leaf.
“Just a little more!”
Finally, it stood tall on the leaf.`,
        /* p9 */ `Suddenly, a line of ants marched in!
They headed straight for the ladybug.
The ladybug wriggled in surprise.
“Oh no! It'll flip over again!”
“We have to stop the ants!”`,
        /* p10 */ `{주인공} and %HELPER% quickly jumped into action.
%SOL1_ACT%
“Wow, it worked!”
“Phew, that's better now.”
The ladybug stayed still on the big leaf.`,
        /* p11 */ `{주인공} gently placed the big leaf on the ground.
The ladybug wiggled and squirmed.
One step, two steps, it crawled off the leaf.
It stood up straight and perked up its antennae.
“Wow! It's standing up!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The ladybug fluttered its wings.
“Looks like it can fly now!”
Its red back sparkled in the sunlight.`,
        /* p13 */ `The ladybug spread its wings wide.
Flap, flap, up into the air it soared.
Then it paused to look back at {주인공}.
“Now you can go all by yourself!”
{주인공} waved a hand.`,
        /* p14 */ `{주인공} watched the ladybug fly away.
At first, it was stuck upside down,
but now it was soaring through the sky.
“I‘m so glad I helped.”
%HELPER% watched by {주인공}’s side.`,
        /* p15 */ `The evening light settled over the garden.
Droplets sparkled on the lettuce leaves.
“Do you think the ladybug got home okay?”
“Yeah, its wings were strong.”
{주인공} smiled and headed home.`,
      ],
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
      [ // family s3A — 포근한 침대
        /* p1 */ `The night breeze tapped at the window.
{주인공} hopped onto the bed and pulled the blanket up to their toes.
Outside the window, stars twinkled in the sky.
{주인공} gazed at the sparkling stars and said,
“What dream will I have tonight?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
They walked from the bed to the window.
Looking outside,
twinkle! A big star blinked at them.
“Huh? Is that star looking at me?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
They plopped down on the windowsill.
“Did you just call me?”
Blink.
The big star twinkled again, bright and clear.
{주인공} opened their eyes wide.
“It really seems like it hears me!”`,
        /* p4 */ `{주인공} clasped their hands tight.
“Star, I have a wish.”
But just then,
a thick cloud drifted by,
hiding the big star away.
“Oh no! I can't see the star!”`,
        /* p5 */ `{주인공} gazed out the window for a long time.
“Will the star come back when the cloud moves?”
Just then, %HELPER% quietly came over.
“{주인공}, haven‘t you made your wish yet?”
“Nope. I’m waiting for the star to show again.”
%HELPER% sat down next to {주인공}.
“Then I'll wait with you.”`,
        /* p6 */ `They sat side by side on the windowsill.
%HELPER% brought a soft pillow over.
“What’s your wish?”
“It’s a secret! A very, very special one.”
{주인공} hugged the pillow tight.`,
        /* p7 */ `Then, thump!
{주인공}‘s pillow burst open.
White feathers flew all around the room.
“I can’t see a thing!”
{주인공} %OBSTACLE_ACT%.
The windowsill peeked through the feathers.`,
        /* p8 */ `The cloud still hid the big star.
{주인공} %MID_ACT%.
The cloud wriggled and moved a little.
“Oh? It moved!”
But the cloud went back to its place.
The big star was still out of sight.`,
        /* p9 */ `The cloud didn‘t budge again.
Time slipped by slowly.
The starlight grew dimmer and dimmer.
“There’s not much time to wish!”
“But I won't give up.”`,
        /* p10 */ `{주인공} held %HELPER%‘s hand tight.
“Let’s try together.”
%SOL1_ACT%
The sky began to open, bit by bit.
“It's working! The cloud is moving!”
Starlight peeked through the gaps.`,
        /* p11 */ `The cloud drifted away, and the sky opened wide!
A giant star shone bright and clear.
{주인공} closed their eyes tight and clasped their hands.
“Star, please grant my wish.”
After a moment, the big star twinkled, twinkled, twinkled.
{주인공} opened their eyes wide.
“It heard me!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
Starlight streamed through the window, lighting up the room.
{주인공} hugged %HELPER% tight.
“Thanks for waiting with me.”
“It was your wish!”`,
        /* p13 */ `{주인공} picked up a feather from the floor.
It had come from the burst pillow earlier.
The feather waited too, while the clouds held on.
“You're my wish keeper too.”
And {주인공} placed it gently by the pillow.`,
        /* p14 */ `{주인공} spread the blanket smooth and flat.
Then snuggled right underneath.
“Can I make another wish later?”
“Of course. What will it be next time?”
“That’s a secret too!”
{주인공} giggled.`,
        /* p15 */ `Moonlight settled softly on the windowsill.
The feather by the pillow glowed white.
{주인공} looked once more at the big star outside.
“Goodnight, star. Please keep my wish safe.”
The big star twinkled brightly from afar.
{주인공} gently closed their eyes.`,
      ],
      [ // family s3B — 포근한 침대
        /* p1 */ `The night breeze tapped at the window.
{주인공} hopped onto the bed.
The blanket was cozy, and the pillow was soft.
Moonlight gently settled over the blanket.
“What game should we play tonight?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Pulled the blanket up to the top of their head and played star games.
“This is the quiet room of stars!”
Then something under the pillow sparkled and shone!
“Huh? A real star must be hiding!”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
A glimmer peeked through the blanket folds.
Out came a tiny star piece, as small as a fingernail.
But behind it, tiny letters sparkled.
“Wow, a letter from Starland!”`,
        /* p4 */ `{주인공} held the star piece in both hands.
“What does it say?”
But the letters were too blurry.
No matter how hard {주인공} squinted, they couldn’t read it.
“How do I find out what it says?”`,
        /* p5 */ `{주인공} moved to the window.
“It‘ll be clearer in the moonlight!”
Just then, %HELPER% came over.
“Let’s read it together. Two pairs of eyes are better than one.”
“Great, let‘s uncover the star’s secret!”`,
        /* p6 */ `They sat side by side at the window.
%HELPER% tucked a soft pillow behind their backs.
They placed the star piece in the middle of the windowsill.
Tiny letters sparkled in the moonlight.
“Shall we read it?”`,
        /* p7 */ `Then, thump!
The pillow behind them burst.
Feathers fluttered everywhere, blocking their view.
“I can’t see the star piece!”
{주인공} %OBSTACLE_ACT%.
When the feathers settled, the star piece sparkled again.`,
        /* p8 */ `{주인공} quickly picked up the star piece.
“This time, I’ll read it for sure!”
{주인공} %MID_ACT%.
The blurry letters became clear for a moment.
“‘Your, star is.’ I can’t see the rest!”
But then the letters faded and blurred again.`,
        /* p9 */ `Night was slowly deepening.
{주인공}‘s eyelids kept drooping.
The letters grew blurrier and blurrier.
“I really want to read it before I fall asleep...”
%HELPER% looked at {주인공}.
“Sleepy?”
“A little... but I’ll finish it.”`,
        /* p10 */ `{주인공} pressed foreheads with %HELPER%.
“One, two, three. Let's see together.”
%SOL1_ACT%
In that moment, the blurry letters became clear!
“I can see it!”`,
        /* p11 */ `{주인공} and %HELPER% read the letter together.
“Your star is waiting outside the window!”
Both of them jumped and looked up at the window.
In the night sky, one big star was shining bright.
The star piece trembled toward that star.
“That's your home!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The star piece flickered with joy.
“I think it's saying thank you!”
Moonlight filled the room.`,
        /* p13 */ `{주인공} looked at the star piece letter again.
The once blurry words now clear as day.
“It was a letter asking to find its home.”
{주인공} placed the star piece on the windowsill.
The big star twinkled back happily.`,
        /* p14 */ `{주인공} smoothed out the blanket‘s edge.
“Just don’t give up, that's all.”
%HELPER% nodded and whispered,
“Reading together made it twice as fast.”
“Shall we write a reply tomorrow?”`,
        /* p15 */ `Moonlight sat quietly on the windowsill.
Star pieces twinkled up at the big star.
“Dream of the star land tonight.”
“Goodnight, little star.”
{주인공} closed their eyes under the blanket.`,
      ],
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
