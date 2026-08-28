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
      [ // adventure s0A — 숲속 산책길
        /* p1 */ `Soft leaves covered the path.
{주인공} stepped right in.
“The air feels so nice!”
Crunch! Crunch!
The path made cookie sounds at every step.`,
        /* p2 */ `{주인공} picked up a big armful of leaves.
Whoosh! Up they went over their head.
“It’s snowing, leaf snow!”
{주인공} %PLAY_ACT%.
“I’m the treasure hunt leader!”`,
        /* p3 */ `Something poked {주인공}'s foot.
“Ouch! What’s this?”
{주인공} %APPROACH_ACT%.
A little pebble appeared.
“There’s a tree picture on it!”`,
        /* p4 */ `{주인공} held the pebble up high.
The picture looked just like the big tree in front.
“It’s a treasure map!”
They put the pebble in the tree’s low hole and shouted,
“One, two, three! Open, treasure!”
But only a shell came out.`,
        /* p5 */ `{주인공} brushed off their empty hands.
“I’ll find more trees like this!”
Then %HELPER% came down the path.
“I want to look too.”
Their heart went thump, thump, thump.`,
        /* p6 */ `They climbed up the hill.
Crunch, crunch, they walked together.
“What kind of treasure will it be?”
“Will it be a bright treasure?”
%HELPER% looked around, and {주인공} followed bravely.`,
        /* p7 */ `The ground under the leaves was soft and sank down.
{주인공}'s foot went right in.
“Yikes, it ate my foot right up!”
%HELPER% stopped quickly.
“Let’s go to the edge.”
{주인공} %OBSTACLE_ACT%.
They both went to the edge.`,
        /* p8 */ `They reached the big treasure tree.
{주인공} %MID_ACT%.
“The picture is the same!”
“One, two, three! Open, treasure!”
There was something bright in the high hole.
“I can almost reach it!”
They both looked up.`,
        /* p9 */ `Then, Rumble, rumble.
The sound got louder under the tree.
A big bear was sleeping there.
{주인공}'s heart went thump, thump!
%HELPER% whispered.
“Are you scared?”
{주인공} whispered back that they were a little scared.`,
        /* p10 */ `{주인공} and %HELPER% held their breath and put their heads together.
“Let’s take the quiet path so the bear doesn’t wake up.”
%SOL1_ACT%
The bear kept snoring, still asleep.
“Phew, we did it!”
They smiled quietly at each other.`,
        /* p11 */ `%HELPER% stood under the tree to help.
{주인공} put the pebble up to the high hole.
They used a tiny, tiny voice, so the bear wouldn’t wake up.
“One, two, three! Open, treasure!”
Click! The treasure box popped out.
They hugged the box and walked away from the bear, quiet, quiet.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
Inside the box was an acorn crown.
It was so bright and pretty.
“We really did it.”
{주인공} whispered softly.`,
        /* p13 */ `They passed the place where they first met.
This was where {주인공} picked up the pebble.
“It all started here.”
At first, it was just a tiny stone.
Now, it was the key to the treasure box.
{주인공} held the pebble tight.`,
        /* p14 */ `{주인공} thought about everything today.
They passed the sunken ground.
They quietly went by the bear.
“Thanks for helping me find the way!”
“I had fun too.”
They chatted and smiled proudly.`,
        /* p15 */ `They reached the end of the path.
The leaves went crunch, crunch, quietly.
The acorn crown looked warm and bright.
“What treasure will wait for us tomorrow?”
“Goodnight, forest path.”
{주인공} came home, hugged their pebble, and fell asleep.`,
      ],
      [ // adventure s0B — 숲속 산책길
        /* p1 */ `Soft leaves covered the path.
{주인공} walked into the forest path.
“The air smells sweet!”
Crunch! The path sounded like cookies.
The sunshine danced and smiled.`,
        /* p2 */ `{주인공} picked up leaves with both hands.
“I’m the leaf queen!”
{주인공} %PLAY_ACT%.
Crunch, crunch!
“Leaf snow is falling everywhere!”`,
        /* p3 */ `“Hey! The bushes are shaking!”
Then a little whimper came from the bushes.
{주인공} %APPROACH_ACT%.
A baby rabbit was huddled in the bushes.`,
        /* p4 */ `The baby rabbit sniffled.
“I lost my home...”
There were tiny footprints on the wet dirt path.
“Let’s follow the footprints!”
But the footprints stopped at a puddle.`,
        /* p5 */ `{주인공} squeezed their fists tight.
“I’ll find your home, little rabbit!”
Then %HELPER% came over.
“There are footprints on that dirt too.”
“Great, let’s all go that way!”`,
        /* p6 */ `The three of them followed the footprints.
{주인공} asked the rabbit,
“What does your roof look like?”
“It’s a green clover roof!”`,
        /* p7 */ `The footprints went to a path full of leaves.
As {주인공} took a step,
Poof! Their foot slipped under the leaves.
“Oh no, the leaves ate my foot up!”
{주인공} %OBSTACLE_ACT%.
The three of them followed the footprints again.`,
        /* p8 */ `They followed the footprints again.
Then, from far away, Rumble!
“Let’s go before it rains!”
{주인공} %MID_ACT%.
Then they saw a carrot-shaped clock by the road.
“I dropped it! It’s our house clock!”
They were getting closer to the rabbit’s house.`,
        /* p9 */ `Raindrops started to fall one by one.
Plop, plop.
Suddenly, the rain poured down hard.
The stream swelled up and blocked the path.
“Brrr.” The baby rabbit was cold and afraid.
“Are you scared?”
“A little...”
“It’s okay. We’re together!”`,
        /* p10 */ `{주인공} looked at %HELPER%.
“Let’s find a way!”
%SOL1_ACT%
“Phew! Everyone’s safe!”`,
        /* p11 */ `Footprints showed on the dirt across the way.
{주인공} showed the way with %HELPER%.
Finally, they saw the green clover roof.
“It’s the baby bunny’s house!”
The bunny opened the door and shouted.
“Mom! I’m back!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The bunny family hugged the baby bunny tight.
The bunny mom gave a flower ring.
“Thank you for finding our baby bunny.”`,
        /* p13 */ `The baby bunny stood at the clover house door.
Their little hand waved goodbye.
“Goodbye, {주인공}!”
%HELPER% waved too.
The bunny who was crying this morning
was now smiling bright.`,
        /* p14 */ `The way home was quiet.
{주인공} thought about today.
Their foot slipped under the leaves,
and the stream blocked the path.
“Thanks for helping find the bunny’s house.”
“I liked being together too.”`,
        /* p15 */ `The flower ring was bright on their finger.
Swish, swish went the leaf path, just a little.
“What footprints will wait for us tomorrow?”
{주인공} closed their eyes slowly.
“Goodnight!”`,
      ],
    ],
    1: [
      [ // adventure s1A — 시냇가
        /* p1 */ `{주인공} walked along the water path.
Splash, splash, the stream sang.
“Today I’ll play by the stream!”
The pebbles in the water caught the sunlight.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
As soon as they reached the edge, splash!
“I’m the splish-splash water captain!”
The water sprayed up.
“It sounds like the water is clapping!”`,
        /* p3 */ `Something soft touched their toes.
“Huh? Who tickled me?”
{주인공} %APPROACH_ACT%.
In the grass, two round eyes looked out.
A baby rabbit was curled up in a ball.`,
        /* p4 */ `The baby rabbit wiped their tears and said,
“I got scared by the big water noise and ran away. Then I lost my home.”
“My home is by the big water noise.”
{주인공} listened hard.
“Let’s find the big water noise!”
But all they heard was a little trickle sound.`,
        /* p5 */ `{주인공} plopped down next to the baby rabbit.
“I’ll find it for sure!”
They said bravely.
Just then, %HELPER% came to the water’s edge.
“If you follow the stream, the sound will get louder.”
“Great, let’s go together!”`,
        /* p6 */ `%HELPER% looked between the rocks first.
{주인공} asked the baby rabbit,
“What’s your home like?”
“It’s a round burrow.”
The baby rabbit pointed ahead.
{주인공} jumped along behind.`,
        /* p7 */ `Whoosh!
A playful fish sprayed water.
A big splash blocked the way.
“We have to get past this water!”
{주인공} %OBSTACLE_ACT%.
When the splash was gone, the path showed up again.`,
        /* p8 */ `They went a bit more. ROAR! A big sound came.
The water sound went thump, thump in their tummy.
{주인공} %MID_ACT%.
“I think it’s this sound!”
The baby rabbit put its ears up.
“It feels closer! But it’s not here.”
From over there, the sound grew and grew.`,
        /* p9 */ `But mist started to creep up.
Everything turned foggy white.
“I hear water from everywhere. Which way should we go?”
The baby rabbit’s ears shook.
{주인공} asked softly.
“Are you scared?” “A little.”
%HELPER% stayed close.`,
        /* p10 */ `{주인공} and %HELPER% stopped walking.
“Let’s look around slowly.”
%SOL1_ACT%
After a moment, they pointed the way.
“That way! The big water sound!”
The three of them walked in, quiet and slow.`,
        /* p11 */ `Through the mist, whoosh, the water sound got clear.
“That’s the sound! The big water sound!”
The three followed the water sound.
Behind the rock, a narrow path appeared.
At the end of the path was a round cave.
The baby bunny jumped up.
“Mom! I’m here!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
They jumped up and down, and the baby bunny turned and turned.
A bright rainbow came up over the splash.
The baby bunny gave them a pebble.
“Thank you. It’s my thank-you gift.”`,
        /* p13 */ `The evening light settled in front of the bunny burrow.
The baby bunny looked at the waterfall and said,
“At first, I was afraid of the whoosh sound.”
“But that sound brought us home.”
The stream went splash quietly beside them.`,
        /* p14 */ `The stream going back was calm.
{주인공} counted their steps today.
Wet moss, strong water.
Dry rocks, slow stream.
“I found a way because of %HELPER%.”
%HELPER% said, “That’s right.”`,
        /* p15 */ `{주인공} sat next to %HELPER%.
The small pebble in their hand was warm.
“What kind of water sound will call me tomorrow?”
“Goodnight, stream.”`,
      ],
      [ // adventure s1B — 시냇가
        /* p1 */ `Sunshine danced by the stream.
{주인공} jumped down to the water.
“I hear water!”
Trickle, trickle, the sound came from the woods.
{주인공} decided to follow the sound.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
Splash! Water droplets jumped from their toes.
“Yikes, that’s cold!”
This time, a droplet landed on their nose!
{주인공} giggled.`,
        /* p3 */ `Another droplet! Pop!
This time it bounced from over there.
{주인공} %APPROACH_ACT%.
The water was bright as it flowed into the forest.
“Let’s follow the water!”`,
        /* p4 */ `{주인공} went toward the water sound.
“Follow the water, one step!”
But tall reeds swish-swish blocked the way.
“Huh? I can’t see the path!”
Beyond the reeds, the water sang out, big and strong.`,
        /* p5 */ `Then %HELPER% came over.
“I know this water sound!”
{주인공} opened their eyes wide.
“What is it?”
“Follow the water, and you’ll find Rainbow Falls!”
“Really? Let’s go together!”`,
        /* p6 */ `{주인공} and %HELPER% slipped under the reeds.
A narrow stream stretched ahead.
But suddenly, the water got deep.
“Uh-oh! How do we go now?”
{주인공} looked around the water’s edge.`,
        /* p7 */ `Then, whoosh! A fish sprayed water.
Water drops covered their eyes.
“Ah! I can’t see anything!”
{주인공} %OBSTACLE_ACT%.
When the water settled, they saw the stones in the water.`,
        /* p8 */ `“There are stones!”
{주인공} jumped over each stone.
Past the last stone, a big rock appeared.
{주인공} %MID_ACT%.
Then from behind the rock, ROAR! A big sound filled the air!
“The rainbow waterfall must be close!”`,
        /* p9 */ `{주인공} looked behind the big rock.
The path to the waterfall was right there.
But the path was all wet.
They took one step and whoosh! Their feet kept slipping.
“Whoa!”
{주인공} held onto the rock tight.`,
        /* p10 */ `%HELPER% looked at the rock.
%SOL1_ACT%
“Step here!”
{주인공} went up one step at a time, slow and quiet.`,
        /* p11 */ `When {주인공} stepped on the last big rock,
WHOOSH!
A huge stream of water poured down!
A rainbow appeared in the drops of water.
“Wow!”
“We found it! The rainbow waterfall!”`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
Cold drops landed on their cheek. Pop!
“The waterfall kissed me!”
{주인공} and %HELPER% giggled.
The rainbow stood tall and bright.`,
        /* p13 */ `On the way back, the reeds showed up again.
{주인공} got down low and saw a little gap.
“We came in through here!”
They both slipped under the reeds.`,
        /* p14 */ `{주인공} looked back.
Far away, the rainbow waterfall was bright.
“If you didn’t tell me, I couldn’t have found it!”
%HELPER% said, “That’s right.”
“We found it together!”
{주인공} smiled big.`,
        /* p15 */ `The first star came out above the forest.
From far away, the waterfall sang its big song.
{주인공} listened hard.
“Where should we go next?”
%HELPER% grinned.
They walked side by side along the stream.`,
      ],
    ],
    2: [
      [ // adventure s2A — 초록 언덕
        /* p1 */ `The morning wind came to the green hill.
{주인공} went up the field of green grass.
“Hello, sky!”
Dandelions popped up their heads.
The morning light smiled bright.`,
        /* p2 */ `{주인공} sat in front of the dandelions.
“I’m the fluff captain!”
{주인공} %PLAY_ACT%.
The fluff flew up, all white.
“It tickles! Achoo!”`,
        /* p3 */ `{주인공} ran through the grass and found something strange.
“Huh? What’s that?”
{주인공} %APPROACH_ACT%.
Between the grass, there was an old piece of paper.
“It’s a map! But it’s only half.”`,
        /* p4 */ `{주인공} opened up the piece of paper.
The map stopped right in the middle.
“Where’s the rest?”
Just then, another piece flew by in the wind.
“Where are you going?”
The piece flew up over the hill.`,
        /* p5 */ `{주인공} looked up at the hill.
“I need to find that piece to finish the map!”
Just then, %HELPER% came over.
“Let’s go up and look together!”
{주인공} took a step, heart going thump thump.`,
        /* p6 */ `They followed the paper up the hill.
The grass showed where the paper had been.
“What do you think is on the map?”
“We’ll know when we get to the top.”
Dandelions wobbled at their toes.`,
        /* p7 */ `Whoosh! White dandelion fluff flew all around.
Everything was fuzzy and white.
“Achoo! My nose tickles!”
{주인공} %OBSTACLE_ACT%.
The path opened up beyond the white fluff.`,
        /* p8 */ `At the top of the hill, there was a big rock.
{주인공} %MID_ACT%.
Then, a paper edge stuck out from under the rock.
“Found it! It’s the second piece!”
They put the two pieces together and the picture matched.
But there was still one empty spot on the map.`,
        /* p9 */ `Whoosh! The wind blew strong.
The last piece was stuck in a magpie’s nest at the top of the tree!
“Oh no, it’s too high!”
Thump! {주인공}'s heart was pounding.
“My knees are shaking.”`,
        /* p10 */ `{주인공} and %HELPER% looked at the tree up and down.
“We can get it together!”
%SOL1_ACT%
“Got it!” {주인공} caught it with both hands.`,
        /* p11 */ `They spread the three pieces on the grass.
{주인공} slipped the last piece into the empty spot.
“It fits perfectly!”
The three pieces joined into one map.
A big X appeared right in the middle of the map.`,
        /* p12 */ `“Huh? What’s this?”
{주인공} looked closely at the map.
“Could it be... treasure?”
%HELPER% opened their eyes wide.
“I think it’s a treasure map!”
{주인공} %CELEBRATE_ACT%.`,
        /* p13 */ `The wind blew soft and slow.
The grass swayed quietly.
{주인공} hugged the finished treasure map tight.
“We didn’t find just a map piece...”
{주인공} smiled wide.
“It was a treasure map!”`,
        /* p14 */ `On the way back, {주인공} opened the map again.
“We passed the dandelion seeds, and the wind followed us...”
“And we found the treasure map after all!”
%HELPER% said, “That’s right.”
“Next time, let’s find the X mark!”`,
        /* p15 */ `Back home, {주인공} put the treasure map under their pillow.
“Tomorrow, I’m going to find the treasure!”
{주인공} hugged the map tight.
They tried to close their eyes, but their heart went thump thump.
“Where could the treasure be?”`,
      ],
      [ // adventure s2B — 초록 언덕
        /* p1 */ `The morning wind blew soft on the green hill.
{주인공} jumped up the field of green grass.
“Wow, the sky is so big!”
The dandelions sent their white seeds floating.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
“Dandelion captain, let’s go!”
Whoosh! The seeds danced in the air.
Then one seed landed on their nose.
“Tickly! Achoo!”`,
        /* p3 */ `That’s when it happened.
“Squeak… squeak…”
A little sound came from the bushes.
“Huh? Who’s there?”
{주인공} %APPROACH_ACT%.`,
        /* p4 */ `In the bushes, a baby bunny was curled up.
“My red kite flew away.”
A tear dropped onto a leaf.
{주인공} looked up at the sky.
“Don’t worry. Let’s find it together!”
The baby bunny said yes.`,
        /* p5 */ `%HELPER% came over.
Red pieces were on the ground.
%HELPER% looked at the pieces.
“They’re all pointing this way.”
“Then let’s follow them!”`,
        /* p6 */ `{주인공} went up the hill with %HELPER%.
Hop, hop, hop, the baby bunny followed too.
They went up a little and saw a red piece.
“Look here!”
{주인공} picked up the piece.
Far away, another one caught the light.
“There’s one over there too! Let’s go get it!”`,
        /* p7 */ `But suddenly, whoosh!
A cloud of dandelion fluff came by.
“I can’t see ahead!”
{주인공} %OBSTACLE_ACT%.
When the cloud cleared, they saw the top.`,
        /* p8 */ `The wind blew whoosh at the top.
“Look over there! A red kite!”
{주인공} %MID_ACT%.
Then the kite flew whoosh to the thorn bush.
“Oh no! Don’t go!”`,
        /* p9 */ `Whoosh! The wind blew even harder.
The red kite got stuck in the thorn bush.
The kite string wrapped around the thorns.
{주인공}'s heart went thump, thump.
“Are you scared?”
“Yeah... but we have to save it.”`,
        /* p10 */ `{주인공} and %HELPER% stood in front of the thorn bush.
“Slow, slow, let’s save the kite.”
%SOL1_ACT%
Plop!
The kite fluttered down.`,
        /* p11 */ `But the red tail was still stuck.
“We have to get the tail too!”
%HELPER% lifted a little branch.
Whoosh, the tail came down.
“Oh no! It’s torn!”
The three tied the tail tight with grass.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The baby bunny hugged the red kite tight.
“Thank you! I can fly it again!”
The red tail wiggled and danced.`,
        /* p13 */ `The baby bunny held the kite string tight.
“I won’t let go this time!”
One step, two steps, the bunny ran.
Whoosh! The wind blew.
The red kite flew high, high in the sky.`,
        /* p14 */ `On the way back, {주인공} said,
“I’m glad we followed the red pieces.”
%HELPER% smiled.
“That’s how we found the kite.”
{주인공} smiled big too.`,
        /* p15 */ `The baby bunny waved from the bottom of the hill.
“Come play again!”
“Okay! Next time, let’s fly the kite together!”
The red kite twirled in the sky.
{주인공} waved and headed home.`,
      ],
    ],
    3: [
      [ // adventure s3A — 깜깜 동굴
        /* p1 */ `The wind went whoosh at the mouth of the dark cave.
{주인공} took a step inside.
“Wow! It’s really deep in here!”
A drop of water went plop.
Plop. Plop.
The cave said hello with tiny sounds.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
“Yoo-hoo!”
“Yoo-hoo-hoo!”
The sound danced around and came back.
“Try to catch my voice!”
{주인공} got excited and shouted again.`,
        /* p3 */ `Just then, a bright light came from the wall!
{주인공} %APPROACH_ACT%.
There was a picture of a crystal room on the wall.
“It’s a crystal room!”
At the end of the picture, there was a tiny light.
“What’s that?”`,
        /* p4 */ `{주인공} shined their light on the picture.
Little marks started to show up.
{주인공} pressed one.
Press!
Nothing happened.
“Huh? Why won’t it turn on?”`,
        /* p5 */ `{주인공} looked inside the cave.
“I’m going to find the crystal room!”
%HELPER% came over. Tap, tap.
“In deep places, you must listen well.”
{주인공} listened hard.
“Does the sound show the way?”
“Yep. Let’s find the crystal room together!”`,
        /* p6 */ `They went deeper into the cave.
Pebbles rolled around. Clatter, clatter.
“Whoa! It’s slippery!”
{주인공} moved their feet carefully.
One step, then another step.
They finally got past the pebbles.`,
        /* p7 */ `Oh no, the path broke into two ways!
“Which way should we go?”
“The big path has a long, long answer.”
{주인공} %OBSTACLE_ACT%.
An answer came back from the left.
“The left must be deeper! Let’s go that way!”`,
        /* p8 */ `{주인공} ran down the left path with %HELPER%.
At the end of the dark path, a big room appeared.
“We found it! The crystal room!”
{주인공} %MID_ACT%.
Then they shone the light.
“Knock, knock, open up, door!”
But the door didn’t open.`,
        /* p9 */ `Whoosh!
A strong wind blew.
The light went out.
“Oh no! It’s so dark!”
They couldn’t see anything.
Only the wind went Wooo~.
{주인공} stood close to %HELPER%.`,
        /* p10 */ `“Let’s follow the sound,” said {주인공}.
{주인공} listened hard.
Drip. Drip.
“It’s water drops!”
%SOL1_ACT%
They reached the wall where the sound came from.
A tiny light showed on the wall.`,
        /* p11 */ `%HELPER% stopped right in their tracks.
“Look, it’s shining!”
{주인공} pressed the light mark.
“One, two, three, light up bright!”
Flash!
The crystal room lit up bright.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
“Yahoo!”
The sound ran to the end of the cave.
The crystals filled the room with light.`,
        /* p13 */ `They went back to the mouth of the cave.
Drip. Drip.
The first water drop sound came back.
{주인공} looked back.
“It was so dark at first. I was afraid...”
This time, they smiled.
“Now I’m not afraid of the cave sounds at all!”`,
        /* p14 */ `On the way back, {주인공} said,
“The cave’s answers showed us the way.”
“And the water drops did too!”
{주인공} smiled at %HELPER%.
“We found it because we listened well.”`,
        /* p15 */ `Stars came out above the cave.
{주인공} waved to the cave.
“Crystal room, we’ll come again!”
“We’ll come again…”
A small voice followed from far away.
{주인공} went home with %HELPER%.`,
      ],
      [ // adventure s3B — 깜깜 동굴
        /* p1 */ `It’s the mouth of a dark, dark cave.
{주인공} stood on their tiptoes.
“It’s really deep inside!”
Drip. Drip.
Water drops rang in the cave.`,
        /* p2 */ `{주인공} %PLAY_ACT%.
“Yoo-hoo!”
“Yoo-hoo, yoo-hoo!”
The sound danced around and came back.
“Is my voice following me?”
{주인공} giggled.`,
        /* p3 */ `Then a blue light appeared inside the cave.
{주인공} opened their eyes wide.
“Huh? What’s that?”
As they watched, the blue light came again.
{주인공} %APPROACH_ACT%.`,
        /* p4 */ `Then sniffle, sniffle, a tiny cry was heard.
“My blue stone rolled away...”
They followed the sound and found a baby bunny curled up.
{주인공} pointed to where the blue light was.
“Is that your blue stone?”
The baby bunny said yes.`,
        /* p5 */ `{주인공} got down low next to the baby bunny.
“I’ll find it for you!”
Then %HELPER% came to the mouth of the cave.
“The deeper you go, the more you need to listen.”
“Come with us!”
{주인공} shouted.`,
        /* p6 */ `The three of them held a lantern and went into the cave.
Pebbles rolled under their feet.
“Step on just the flat stones!”
Tap, tap, tap. They made it across the pebbly ground.`,
        /* p7 */ `Oh no, the path broke into two ways!
“Which way is the blue stone?”
“The big path has the long, long answer.”
{주인공} %OBSTACLE_ACT%.
From one side, the answer came back long and slow.
“This way!”
The three of them went toward the long answer.`,
        /* p8 */ `They walked a little, and the path got wider.
{주인공} %MID_ACT%.
“Where could the blue stone be?”
A small blue light showed by the water.
“I think it’s over there!”`,
        /* p9 */ `Just then, whoosh!
The lantern went out.
The three of them were afraid in the dark cave.
“Are you scared?”
“A little...”
%HELPER% whispered.
“Stay close. Let’s listen.”`,
        /* p10 */ `{주인공} and %HELPER% got down low by the puddle.
“Listen close, let’s hear the water.”
Drip, drip. There! A blue light between the drops!
“There it is!”
%SOL1_ACT%
“Phew! All safe!”`,
        /* p11 */ `They put both hands around the blue stone.
They wiped the cold water off with their sleeve.
The blue stone was so bright!
“My blue stone! I found it again!”
The little bunny smiled wide.`,
        /* p12 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
%HELPER% danced around with them.
The little bunny twirled its ears.
“Thank you for finding it!”
The blue stone was bright as a star.`,
        /* p13 */ `It’s time to head outside.
Drip, drop, the water drops said hello.
{주인공} smiled and said,
“At first, I thought it was just water drops.”
“They showed us the way in the dark.”
From deep inside, a little voice said, “Yay!”`,
        /* p14 */ `{주인공} thought about everything today.
They picked flat stones in the rocky field.
They listened to echoes at the fork in the road.
“Even when we were afraid, we found a way.”
“We found it together.”
The three of them smiled proudly.`,
        /* p15 */ `Outside the cave, stars came out in the night sky.
The baby rabbit hugged the blue stone tight and waved.
“Come play again next time!”
{주인공} smiled brightly and waved back.
“Goodbye, blue stone.”`,
      ],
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
