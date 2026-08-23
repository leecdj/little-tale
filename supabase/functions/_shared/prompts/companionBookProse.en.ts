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
        /* p1 */ `The sun was going down. The room turned orange.
{주인공} jumped onto the sofa.
Plop!
{주인공} buried their face between the cushions.
Beside {주인공}, the dog slept.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
The cushions made a castle.
“This is my cushion castle!”
“Dangdang is our castle guard!”
A red star on the calendar caught {주인공}'s eye.`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
On the calendar, a big star was drawn.
“Huh? What’s that star?”
Under the red star, it said ‘Dangdang’s Birthday!’
“Today is the day!”
Dangdang’s tail went back and forth on the sofa.`,
        /* p4 */ `“It’s Dangdang’s birthday, and I have nothing ready!”
{주인공} looked around the living room.
No party hats, no ribbons in sight.
“If we don’t have these, we can’t have a party. What do I do?”
Dangdang’s ears went up.
Shh! If he hears, it won’t be a surprise party.`,
        /* p5 */ `{주인공} made a fist.
“I’ll get everything ready and surprise him!”
Just then, %HELPER% walked over.
“There’s a party box from last year in the shed.”
“Let’s grab it while Dangdang’s asleep!”`,
        /* p6 */ `The two headed down the hallway to the shed.
The wood floor was slippery!
“If it thumps, Dangdang wakes up.”
{주인공} held the wall and walked slowly.
Dangdang slept on the sofa, still dreaming.`,
        /* p7 */ `Whoosh!
{주인공} almost fell down.
“There must be a quiet way across.”
{주인공} %OBSTACLE_ACT%.
Without a sound, they moved down the hall.`,
        /* p8 */ `They came back from the shed with a party box.
Then came a rustle by the sofa.
“The pup's waking up!”
{주인공} %MID_ACT%.
The snores kept going. Good.`,
        /* p9 */ `Now only the balloons were left to blow up.
Oh no, one slipped from {주인공}’s hand, whoosh!
The balloon floated up, up to the ceiling.
“Got to catch it. If it pops, they’ll find us!”
The pup's ears moved and he stood up.`,
        /* p10 */ `{주인공} and %HELPER% looked at each other quietly.
%SOL1_ACT%
“Whew, got it!”
They quickly tied the balloon next to the box.
They looked and shared a grin.`,
        /* p11 */ `Party hats, ribbons, and balloons all ready!
Patter, patter, came footsteps.
They turned to see Dangdang rubbing his eyes!
“One, two, three, happy birthday, Dangdang!”
Dangdang's tail wagged, whoosh!`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
They placed a party hat on Dangdang’s head.
They tied a ribbon around his neck, too.
“The best birthday pup in the world!”
Dangdang licked {주인공}’s hand.`,
        /* p13 */ `The party was over, and {주인공} stood by the calendar.
“Thank you, red star!”
The fort and the floor helped us.
Dangdang put his chin on {주인공}'s knee.
{주인공} gave Dangdang a big hug.`,
        /* p14 */ `{주인공} fixed the party hat. It was not straight.
“I was afraid of the dark room, but I did it.”
“I was not afraid with you.”
%HELPER% smiled and said yes.
“Let’s plan the next surprise party together!”`,
        /* p15 */ `One by one, the living room lights went out.
The red star on the calendar rested in the dark.
{주인공} whispered under the covers,
“Goodnight, Doggy.”
“I will have a big party next year!”`,
      ],
      [ // family s0B — 거실 소파
        /* p1 */ `The sun was going down. Light stretched on the sofa.
{주인공} hugged a cushion. {주인공} jumped on the sofa.
Poof!
This is {주인공}'s favorite spot.
“What game should we play on the sofa today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
{주인공} put the cushions up, one by one.
“Cushion castle complete! I'm the castle guard!”
Then something rustled under the castle gate.
“Who could it be? Is there a guest at the castle?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
The teddy bear was under the sofa.
It was stuck tight, with its feet sticking out.
“Oh no, you got trapped playing hide and seek!”
{주인공} gently took the teddy.
“Hold on, I’ll get you out!”`,
        /* p4 */ `{주인공} grabbed the teddy bear's feet and pulled.
“One, two, three! Out you come, bear!”
Heave-ho! Let's move it!
But whoosh! Their hands slipped right off.
It was too dark under the sofa to see inside.
“How do I get you out?”`,
        /* p5 */ `{주인공} rolled up their sleeves.
“I will save you today, bear!”
Just then, %HELPER% came over quietly.
“Let’s find a way to get it out together.”
“Okay, let's get some tools first!”`,
        /* p6 */ `They tiptoed to get tools.
Their socked feet slid on the floor!
“If we crash, the teddy bear will be even more scared.”
{주인공} held on to the wall.
The teddy bear looked out.`,
        /* p7 */ `{주인공} almost slipped again!
“Quiet, quiet, let's cross safely.”
{주인공} %OBSTACLE_ACT%.
Tiptoe!
They made it across and grabbed the long tool.`,
        /* p8 */ `Back to the sofa they went.
Stretching out, they still couldn't reach the teddy bear.
{주인공} %MID_ACT%.
The teddy bear moved a little!
“Just a bit more!”`,
        /* p9 */ `The teddy bear got stuck on the sofa leg!
It would not move, even when pulled.
“Oh no, it’s even more stuck!”
“It's okay. We can do it together.”`,
        /* p10 */ `{주인공} and %HELPER% said yes.
“One, two, three! Come out, bear!”
%SOL1_ACT%
{주인공} quickly hugged the teddy bear tight.`,
        /* p11 */ `{주인공} hugged the teddy bear tight in their arms.
“Saved you! Not scared now.”
They brushed the teddy bear's fur.
%HELPER% smiled brightly beside them.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
They put the teddy on top of the cushion.
“From today, you're the king of the castle!”
The teddy bear proudly looked over the living room.`,
        /* p13 */ `{주인공} looked under the sofa again.
Before, it seemed so dark and far away.
Now, there was only the empty spot where the teddy bear had been.
“Teddy, don't hide under the sofa next time!”
The teddy nodded from the cushion.`,
        /* p14 */ `{주인공} put the long tool back in its place.
Now the floor was not scary at all.
“I’m so glad we found it together.”
%HELPER% shook their head and smiled.
“You didn't give up till the end.”`,
        /* p15 */ `The living room lights went out one by one.
The teddy on the castle fell asleep.
{주인공} whispered from under the blanket.
“Teddy, let's play hide and seek on the sofa now.”
“What game should we play in the castle tomorrow?”`,
      ],
    ],
    1: [
      [ // family s1A — 고소한 부엌
        /* p1 */ `The kitchen smelled delicious.
{주인공} put on an apron and came in.
White flour piled high on the table.
Star cookie cutters shone on the shelf.
“Should I make the snack today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
A tap on the flour made puffs fly.
A white dot was on {주인공}’s nose!
“I’m a flour snowman!”
{주인공} laughed at the cutters.`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
On tiptoes, {주인공} took the cutter.
“I’ll make star cookies with this!”
The dough bowl and oven were ready.
“We'll bake and share them all!”`,
        /* p4 */ `{주인공} stirred the dough round and round.
But the dough stuck to {주인공}’s hands.
“The stars keep falling apart!”
The stars turned into blobs.
“At this rate, they won’t be star cookies, just cookies. What should I do?”`,
        /* p5 */ `{주인공} rolled up their sleeves.
“I won’t give up. I’ll bake them as stars!”
Just then, %HELPER% came into the kitchen.
“Push it more. It will get hard.”
“Okay, let’s push it more!”`,
        /* p6 */ `The two pressed the dough together.
Squish, squish. Knead, knead.
The dough grew smooth and firm.
Press it with the star cutter again!
This time, the stars came out clear.
“Now we just bake them in the oven!”`,
        /* p7 */ `The flour bag burst open with a pop!
A white flour cloud floated through the kitchen.
“Wow, a snow cloud! But we have to clean it up.”
{주인공} %OBSTACLE_ACT%.
The kitchen was tidy again.`,
        /* p8 */ `The star dough slid into the oven.
“Now we just need to time it, but oh no! There is no timer!”
{주인공} %MID_ACT%.
The timer was nowhere to be seen.
“How can we bake without a timer?”`,
        /* p9 */ `Inside the oven, the star dough began to rise.
“If we leave them too long, they’ll burn!”
“If we take them out too soon, they won’t be done!”
{주인공}’s heart went thump-thump.
“Isn’t there a way to keep time?”`,
        /* p10 */ `{주인공} had a great idea with %HELPER%.
“What if we sing our song three times?”
%SOL1_ACT%
They opened the oven. A warm smell whooshed out.
The star cookies were yellow and just right!
“Whew, perfect timing!”`,
        /* p11 */ `{주인공} put the star cookies on a plate.
“Golden star cookies, all done!”
Crunch!
They split the first piece and shared it.
“The yummiest star in the world!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The star cookies lined up and sparkled.
“This one is for Mom. This one is for Dad!”
“They'll taste even better with everyone!”`,
        /* p13 */ `{주인공} looked into the dough bowl.
At first, the dough was a wobbly mess.
“Look! {주인공} made it by squishing!”
They remembered when the flour bag went poof!
They looked at each other. They giggled.`,
        /* p14 */ `{주인공} took off the apron and looked at the plate.
“At first, {주인공} did it wrong.”
%HELPER% said with a smile.
“But you finished it anyway.”
{주인공}’s eyes were bright.
“Next time, let’s make moon shapes!”`,
        /* p15 */ `The kitchen lights went off one by one.
The star cookies on the plate glowed.
{주인공} picked one for everyone in the family.
“Mom’s star, Dad’s star, my star!”
%HELPER% laughed.
“Let's eat them together in the morning.”
“Okay!”`,
      ],
      [ // family s1B — 고소한 부엌
        /* p1 */ `The kitchen smelled delicious.
A bag of flour and a bowl sat on the table.
{주인공} walked back and forth, waiting for snack time.
The smell made {주인공}'s tummy rumble.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Under the table, {주인공} crawled quietly.
“This is a perfect hiding spot!”
A sound came from the fridge.
{주인공} looked up quickly.
“Huh? What's that noise?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
{주인공} stood on tiptoe in front of the fridge.
A tail showed in the dark.
“It's my tiger toy! How did it get up there?”
The tiger toy moved at the edge.`,
        /* p4 */ `{주인공} stood on tiptoe and stretched out a hand.
“Tiger, tiger, come to me!”
But fingers only touched air.
The tiger toy moved more.
“If it falls, it'll get hurt. What should I do?”`,
        /* p5 */ `{주인공} rolled up their sleeves.
“I’ll get you down safe, I promise!”
Just then, %HELPER% came over.
“Let’s use a chair to reach it.”
“But watch your step!”`,
        /* p6 */ `They moved the chair in front of the fridge.
Scrape.
“How did the tiger toy get up there?”
“Maybe it went with the groceries!”
They laughed and moved the chair close.
{주인공} stepped up.`,
        /* p7 */ `Just then, an arm hit the flour bag.
Poof! A flour cloud filled the kitchen.
“I can't see anything!”
{주인공} %OBSTACLE_ACT%.
When the white cloud cleared, they could see again.`,
        /* p8 */ `The tiger toy leaned forward, more and more.
“Catch it before it falls!”
{주인공} %MID_ACT%.
Their fingers almost touched the toy.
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
        /* p11 */ `{주인공} held the tiger toy close and felt better.
“Were you scared? It's okay now.”
%HELPER% looked at the toy next to {주인공}.
“No more high places!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The tiger toy fell onto the kitchen chair.
“Here's your spot, not up high.”`,
        /* p13 */ `{주인공} looked up at the fridge again.
The tiger toy was up there before.
“Phew, it's safe now.”
{주인공} cleaned the flour off the floor.
The kitchen was clean once more.`,
        /* p14 */ `{주인공} pushed the chair back to its place.
%HELPER% smiled a big smile.
“We did it together!”
{주인공} held out a hand.
“Let’s do it again next time!”
Clap! Their hands met.`,
        /* p15 */ `The kitchen lights turned off one by one.
A warm smell stayed in the air.
The tiger toy on the chair was quiet.
{주인공} smiled softly and said,
“Goodnight, Tiger.”
“Let’s share snacks tomorrow!”`,
      ],
    ],
    2: [
      [ // family s2A — 마당 그네
        /* p1 */ `The sun warmed the yard.
{주인공} ran to the garden by the swing.
Lettuce and small tomatoes grew tall.
{주인공} looked around the garden.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
{주인공} swung high up to the sky.
“Wow, so high!”
Then a sound came from the garden.
{주인공} stopped the swing slowly.`,
        /* p3 */ `The lettuce leaves moved softly.
{주인공} %APPROACH_ACT%.
Oh no! A ladybug was upside down.
Its six legs moved quickly.
“Oh no! It can't get up!”`,
        /* p4 */ `{주인공} reached out a finger slowly.
“Want to grab on?”
The ladybug moved its legs faster.
“Oh, my hand is scary.”
{주인공} quickly pulled the hand away.`,
        /* p5 */ `{주인공} bent down to the ladybug.
“Don’t be scared. I’ll help you.”
Just then, %HELPER% heard the sound and came over.
“How about a big leaf under it?”
“Great! Let’s find a big leaf!”`,
        /* p6 */ `They looked around the lettuce.
“Why is the ladybug upside down?”
“Maybe the wind played a trick on it.”
They spotted a leaf as wide as a hand.
“Found it!”`,
        /* p7 */ `Just then—whoosh!
Water sprayed from the sprinkler.
A stream of water blocked the garden path.
“We have to carry the leaf across!”
{주인공} %OBSTACLE_ACT%.
Finally, they reached the ladybug.`,
        /* p8 */ `Carrying the wide leaf, they went to the ladybug.
{주인공} %MID_ACT%.
They softly touched the leaf's tip to the ground.
The ladybug moved up onto the leaf.
“Just a little more!”
Finally, it stood tall on the leaf.`,
        /* p9 */ `Suddenly, ants came in a line!
They headed straight for the ladybug.
The ladybug moved in surprise.
“Oh no! It will fall over again!”
“We have to stop the ants!”`,
        /* p10 */ `{주인공} and %HELPER% jumped fast.
%SOL1_ACT%
“Wow, it worked!”
“Phew, it’s better now.”
The ladybug stayed still on the big leaf.`,
        /* p11 */ `{주인공} put the big leaf on the ground.
The ladybug moved and danced.
One step, two steps, it crawled off the leaf.
It stood up tall and lifted its antennae.
“Wow! It's standing up!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The ladybug moved its wings.
“Looks like it can fly now!”
Its red back shone in the sun.`,
        /* p13 */ `The ladybug spread its wings wide.
Flap, flap, up it went.
Then it paused to look back at {주인공}.
“Now you can go all by yourself!”
{주인공} waved a hand.`,
        /* p14 */ `{주인공} watched the ladybug fly away.
Before, it was stuck upside down.
But now it flew high in the sky.
“I’m so glad I helped.”
%HELPER% stood by {주인공}.`,
        /* p15 */ `The evening light settled over the garden.
Drops shone on the lettuce leaves.
“Do you think the ladybug got home okay?”
“Yeah, its wings were strong.”
{주인공} smiled and headed home.`,
      ],
      [ // family s2B — 마당 그네
        /* p1 */ `Sunlight spread wide across the yard.
{주인공} swung back and forth on the swing.
Past the garden, the window shone.
A smell came to the yard.
“What snack will it be today?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
The swing went up to the sky.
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
Whoops!
The plate tipped to one side.
{주인공} quickly held it steady.
“Be careful.”`,
        /* p5 */ `“Slow and steady,” {주인공} said.
{주인공} held the plate tight.
Just then, %HELPER% came out to the yard.
“You can get there faster through the garden.”
“Okay!”
{주인공} watched the plate and stepped onto the path.`,
        /* p6 */ `{주인공} went into the narrow path between the garden beds.
%HELPER% went first, looking at the path ahead.
“Is the snack still warm?”
“Yep, it's steaming!”
{주인공} held the plate close to their belly.`,
        /* p7 */ `Then whoosh!
The sprinkler suddenly sprayed water.
Water blocked the garden path.
“The plate can't get wet!”
{주인공} %OBSTACLE_ACT%.
“Phew!”`,
        /* p8 */ `Finally, {주인공} reached the gate next door.
But the doorbell was higher than {주인공} thought.
{주인공} %MID_ACT%.
“Just a little more…”
Right then,
woof woof!
A loud sound came from behind the gate.`,
        /* p9 */ `Woof woof! Baduk, the dog, ran out.
Baduk sniffed the air. He smelled food.
Boing!
Every time Baduk jumped, the plate moved.
“No, these treats are for Grandpa!”
“How can I calm Baduk down?”`,
        /* p10 */ `Baduk kept staring at the plate.
{주인공} held the plate tight and stood next to %HELPER%.
“Let's calm him down together.”
%SOL1_ACT%
Baduk lay down right away.
“Good boy, Baduk.”`,
        /* p11 */ `{주인공} stood in front of the doorbell again.
This time, up on toes!
Ding dong!
The big door swung wide open.
“Here comes your snack!”`,
        /* p12 */ `“Ah, our little helper is here!”
Grandpa took the plate with a smile.
“We did it!”
{주인공} %CELEBRATE_ACT%.
Grandpa gave them a candy with a smile.`,
        /* p13 */ `{주인공} held the candy tight and headed home.
They saw the garden they passed before.
There was the path where the water sprayed,
and the gate where they met the puppy.
“Didn't drop a single one!”
{주인공} smiled a big smile.`,
        /* p14 */ `“This one’s yours, this one’s mine!”
{주인공} shared the candy with %HELPER%.
“Thanks, I'll eat it.”
They sat side by side. They ate candy.
“Mmm, sweet!”`,
        /* p15 */ `The sun went down. The yard turned orange.
The swing moved slowly.
{주인공} smiled. A delivery was coming.
At first, the plate moved a little,
but {주인공} carried it all the way.
{주인공} sat on the swing and gave a little push.
“I can deliver things now.”`,
      ],
    ],
    3: [
      [ // family s3A — 포근한 침대
        /* p1 */ `The night wind tapped on the window.
{주인공} jumped on the bed. The blanket went up to their toes.
Stars shone outside the window.
{주인공} saw bright stars and said,
“What dream will I have tonight?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
They walked from the bed to the window.
Looking outside,
Twinkle! A big star looked at them.
“Huh? Is that star looking at me?”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
They sat down on the windowsill.
“Did you just call me?”
{주인공} blinked.
The big star shone again, bright and clear.
{주인공} opened their eyes wide.
“It really seems like it hears me!”`,
        /* p4 */ `{주인공} held their hands tight.
“Star, I have a wish.”
But just then,
A thick cloud moved by,
hiding the big star.
“Oh no! I can't see the star!”`,
        /* p5 */ `{주인공} looked out the window for a long time.
“Will the star come back when the cloud moves?”
Just then, %HELPER% quietly came over.
“{주인공}, haven’t you made your wish yet?”
“Nope. I’m waiting for the star to show again.”
%HELPER% sat down next to {주인공}.
“Then I'll wait with you.”`,
        /* p6 */ `They sat together on the windowsill.
%HELPER% brought a soft pillow over.
“What’s your wish?”
“It is a secret. A special one.”
{주인공} hugged the pillow tight.`,
        /* p7 */ `Then, thump!
{주인공}’s pillow popped open.
White feathers flew all around the room.
“I can’t see anything!”
{주인공} %OBSTACLE_ACT%.
The windowsill showed through the feathers.`,
        /* p8 */ `The cloud still hid the big star.
{주인공} %MID_ACT%.
The cloud moved a little.
“Oh? It moved!”
But the cloud moved back.
The big star was still out of sight.`,
        /* p9 */ `The cloud did not move again.
Time slipped by slowly.
The starlight got dimmer and dimmer.
“There’s not much time to make a wish!”
“But I won't give up.”`,
        /* p10 */ `{주인공} held %HELPER%’s hand tight.
“Let’s try together.”
%SOL1_ACT%
The sky began to open, bit by bit.
“It's working! The cloud is moving!”
Starlight peeked through the gaps.`,
        /* p11 */ `The cloud moved away. The sky opened wide!
A giant star shone bright and clear.
{주인공} closed their eyes and clasped their hands.
“Star, please grant my wish.”
The big star twinkled again and again.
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
The feather waited too, while the clouds stayed.
“You're my wish keeper too.”
And {주인공} put the feather by the pillow.`,
        /* p14 */ `{주인공} spread the blanket smooth and flat.
Then {주인공} snuggled right underneath.
“Can I make another wish later?”
“Of course. What will it be next time?”
“That’s a secret too!”
{주인공} laughed.`,
        /* p15 */ `Moonlight settled softly on the windowsill.
The feather by the pillow was white.
{주인공} looked once more at the big star outside.
“Goodnight, star. Please keep my wish safe.”
The big star was bright and far.
{주인공} closed their eyes slowly.`,
      ],
      [ // family s3B — 포근한 침대
        /* p1 */ `The night air tapped at the window.
{주인공} jumped onto the bed.
The blanket was warm. The pillow was soft.
Moonlight softly covered the blanket.
“What game should we play tonight?”`,
        /* p2 */ `{주인공} %PLAY_ACT%.
{주인공} pulled the blanket over their head and played star games.
“This is the quiet room of stars!”
Then something under the pillow shone!
“Huh? A real star must be hiding!”`,
        /* p3 */ `{주인공} %APPROACH_ACT%.
A light came through the blanket.
Out came a tiny star piece, as small as a fingernail.
But behind it, tiny words shone.
“Wow, a letter from Starland!”`,
        /* p4 */ `{주인공} held the star piece in both hands.
“What does it say?”
But the words were too fuzzy.
{주인공} squinted but could not see.
“How do I find out what it says?”`,
        /* p5 */ `{주인공} went to the window.
“It’ll be clearer in the moonlight!”
Just then, %HELPER% came over.
“Let’s read it together. Two pairs of eyes are better than one.”
“Great, let’s find the star’s secret!”`,
        /* p6 */ `They sat side by side at the window.
%HELPER% put a soft pillow behind them.
They placed the star piece in the middle of the windowsill.
Tiny letters shone in the moonlight.
“Shall we read it?”`,
        /* p7 */ `Then, thump!
The pillow behind them burst.
Feathers flew everywhere, and they could not see.
“I can’t see the star piece!”
{주인공} %OBSTACLE_ACT%.
When the feathers stopped, the star piece shone again.`,
        /* p8 */ `{주인공} quickly picked up the star piece.
“This time I will read it!”
{주인공} %MID_ACT%.
The fuzzy words were clear for a bit.
“‘Your star is.’ I can’t see the rest!”
But then the words went away again.`,
        /* p9 */ `Night was slowly getting darker.
{주인공}’s eyes kept closing.
The letters were hard to see.
“I really want to read it before I fall asleep...”
%HELPER% looked at {주인공}.
“Are you sleepy?”
“A little... but I’ll finish it.”`,
        /* p10 */ `{주인공} touched foreheads with %HELPER%.
“One, two, three. Let's see together.”
%SOL1_ACT%
The letters were clear now!
“I can see it!”`,
        /* p11 */ `{주인공} and %HELPER% read the letter together.
“Your star is waiting outside the window!”
Both of them jumped and looked up at the window.
In the night sky, one big star was shining bright.
The star piece moved toward that star.
“That's your home!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The star piece was happy and bright.
“I think it's saying thank you!”
Moonlight filled the room.`,
        /* p13 */ `{주인공} looked at the star piece letter again.
The words were big and clear.
“It was a letter asking to find its home.”
{주인공} put the star piece on the windowsill.
The big star was happy and bright.`,
        /* p14 */ `{주인공} smoothed out the blanket’s edge.
“Just don’t give up, that's all.”
%HELPER% said softly,
“Reading together made it twice as fast.”
“Shall we write a reply tomorrow?”`,
        /* p15 */ `Moonlight sat quietly on the windowsill.
The star pieces shone at the big star.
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
