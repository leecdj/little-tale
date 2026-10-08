/**
 * companionBookProse.ts — 책 10장 결정론 저작 테이블 (LLM 0콜).
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작은 docs/content/book-prose-candidates/en/*-10p.json 에서 하고
 *    `node scripts/gen_book_prose.ts` 로 다시 만든다. 게이트도 그 후보 파일을 본다.
 *
 * 48경로(6테마 × 4시드 × 2분기) × 10장.
 * 규격(2026-08-04 확정): 4막 15장 · 무대 4단계 · 후렴 3자리 · 13장 회수.
 *
 * p1·p2도 **분기별로 다르다** — p1 마지막 줄이 아이가 고른 목표를 가리키고(24시드 전부),
 * 가족 s1·s2는 p2까지 갈린다. 그래서 전 페이지를 (theme, seed, branch)로 잡는다.
 */
import { paletteV2For } from "./companionPalette.ts";

/** [theme][seed][branch] = 10장. 미저작이면 null. */
const BOOK_PAGES: Record<string, Record<number, Array<string[] | null>>> = {
  adventure: {
    0: [
      [ // adventure s0A — 숲속 산책길
        /* p1 */ `Fluffy leaves piled up on the path.
{주인공} stepped in softly.
Crunch!
{주인공} scooped up two big handfuls of leaves and tossed them high.
“Oh, snow! Leaf snow!”
{주인공} %PLAY_ACT%.
“I’m the treasure hunting boss!”`,
        /* p2 */ `While playing, tap!
Something rolled away, round and round.
“Huh? What’s this?”
{주인공} %APPROACH_ACT%.
It was a little round pebble.
“Oh, a tree picture!”`,
        /* p3 */ `{주인공} held the pebble up high.
But the tree in the picture had a little round hole.
“Wow, this must be a treasure map!”
{주인공} slipped the pebble into a gap in the tree.
“One, two, three! Open, treasure!”
Plop! Only one piece of bark came out.`,
        /* p4 */ `{주인공} brushed off empty hands.
“That’s okay! I’ll find a tree with a hole!”
Just then, %HELPER% came along the path.
“Let’s look together!”
{주인공}'s heart went thump, thump!`,
        /* p5 */ `The two of them climbed the hill.
Crunch, crunch, the leaves sang.
{주인공}'s foot sank deep into a fluffy pile of leaves.
“Oh no, the leaves ate my foot!”
%HELPER% giggled.
{주인공} %OBSTACLE_ACT%.`,
        /* p6 */ `Along the leafy path, the two of them %MID_ACT%.
At last they reached the big treasure tree.
“The picture is the same. We found it!”
“One, two, three! Open, treasure!”
Something sparkled inside the hole.
“It’s all covered in moss!”`,
        /* p7 */ `But just then, snore, snore! The sound under the tree grew louder.
Over there, a big bear was fast asleep.
“A bear!”
{주인공}'s heart went thump, thump, thump.
%HELPER% whispered.
“Are you scared?”
{주인공} whispered back, a little scared.`,
        /* p8 */ `{주인공} and %HELPER% put their heads close together.
“Shh, let’s find a way so the bear doesn’t wake up!”
%SOL1_ACT%
The bear kept sleeping.
“Phew, we did it!”
The two of them smiled quietly.`,
        /* p9 */ `%HELPER% kept a quiet eye on the bear.
{주인공} touched the pebble gently to the hole.
In a very tiny whisper, so the bear would not wake up.
“One, two, three! Open, treasure!”
Click!
The treasure box jumped out!
The two of them hugged the box and tiptoed away.`,
        /* p10 */ `“We made it!”
{주인공} %CELEBRATE_ACT%.
Ta-da!
Inside the box, an acorn crown sparkled.
“Thanks for helping me find the way!”
“Trail, I’ll come back tomorrow!”`,
      ],
      [ // adventure s0B — 숲속 산책길
        /* p1 */ `Soft leaves covered the path.
{주인공} stepped onto the forest path.
{주인공} %PLAY_ACT%.
Up went two big handfuls of fluffy leaves.
“Poof, poof!”
“It’s leaf snow!”
“Hmm? What was that sound?”`,
        /* p2 */ `“Huh? The bushes are shaking over there!”
A sniffly, snuffly sound came from the bushes.
{주인공} %APPROACH_ACT%.
Inside the bushes, a little rabbit was curled up tight.
“Who are you?”`,
        /* p3 */ `The baby rabbit sniffled.
“I can’t find my home…”
Little footprints showed in the wet dirt.
“You must have come this way!”
“Hop, hop, hop!”
The footprints stopped right at a puddle.
“Huh? The footprints stop here…”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“I’ll find the rabbit’s home!”
Just then, %HELPER% came up.
“There are footprints in the dirt over there, too!”
“All right!”
“Let’s all go together!”`,
        /* p5 */ `The three of them followed the footprints, hop, hop, hop.
“What does your house look like?”
“It has a green clover roof!”
The footprints led to a path piled high with leaves.
One step, and whoosh!
“Oh no, the leaves ate my foot!”
{주인공} %OBSTACLE_ACT%.`,
        /* p6 */ `Off they hopped after the footprints again.
Rumble, rumble!
“Let’s hurry before the rain comes!”
The three of them %MID_ACT%.
“Oh? This stone tower is on the way to my house!”
Dark clouds were rolling closer and closer.`,
        /* p7 */ `Raindrops started to fall one by one.
Soon, the rain came pouring down.
The brook swelled up fast and blocked the path.
The baby rabbit shivered and shook.
“Are you scared?”
“A little…”
“It’s okay. We’re together!”`,
        /* p8 */ `{주인공} looked at %HELPER%.
“All right!”
“Let’s find the way together!”
%SOL1_ACT%
“Phew! Everyone is safe!”`,
        /* p9 */ `Before long, the rain stopped.
The wet dirt made the footprints even clearer.
{주인공} and %HELPER% led the way.
Finally, a green clover roof appeared.
“Over there! That’s the bunny home!”
The baby rabbit pushed the door wide open and shouted.
“Mom! I’m here!”`,
        /* p10 */ `At last, {주인공} and %HELPER% found the bunny home!
{주인공} %CELEBRATE_ACT%.
The rabbit family hugged the baby rabbit close.
The rabbit’s mom gave a clover flower ring as a present.
“Let’s play together again next time!”`,
      ],
    ],
    1: [
      [ // adventure s1A — 시냇가
        /* p1 */ `{주인공} hopped and hopped all the way to the stream.
Splash, splash, the water sang.
“Today I’m going to play and play!”
{주인공} %PLAY_ACT%.
Splash! The spray jumped up, tap, tap, tap.
“Wow, the water is clapping its hands!”
Just then, a rustle came from somewhere close by.`,
        /* p2 */ `Just then something soft brushed {주인공}’s toes.
“Huh?”
“What touched me?”
{주인공} %APPROACH_ACT%.
Two round eyes blinked in the grass.
A baby rabbit was curled up in a little ball.`,
        /* p3 */ `The baby rabbit wiped its tears and said.
“I followed a butterfly, and the water sound went far away.”
“Our home is next to the big water sound!”
{주인공} perked up both ears.
“Ears up! Find the water sound!”
Trickle, trickle.
Only a tiny sound came back.`,
        /* p4 */ `{주인공} plopped down beside the baby rabbit.
“I’ll find it for you!”
{주인공} called out bravely.
Just then!
%HELPER% came up to the water’s edge.
“If we go with the stream, the sound will get louder.”
“Great, let’s go together!”`,
        /* p5 */ `%HELPER% led the way and peeked between the rocks.
“What does your home look like?”
“It’s a round burrow!”
Whoosh! A fish sprayed water up high.
The spray hid the path in a flash.
{주인공} %OBSTACLE_ACT%.
When the splash cleared, the path appeared.`,
        /* p6 */ `A little further on, ROAR, a big sound came rolling in.
{주인공} %MID_ACT%.
“Is this the sound? Ears up! Find the water sound!”
The baby rabbit perked up its ears.
“It’s closer! But it’s not here.”
ROAR! An even bigger roar echoed from over there.`,
        /* p7 */ `Then mist started to creep up.
Everything turned all white and foggy.
“The water sound is coming from everywhere! Which way is it?”
The baby rabbit’s ears shivered and shook.
{주인공} asked softly.
“Are you scared?”
“A little….”
%HELPER% stayed close.`,
        /* p8 */ `{주인공} stopped with %HELPER%.
“Let’s look slowly.”
Shhh! The three of them stood still, right where they were.
%SOL1_ACT%
“That way! The big water sound!”
The three of them walked slowly.`,
        /* p9 */ `Gush, gush! Through the mist the water sound grew clear.
“That’s the sound! I hear the big water sound!”
Following the sound, the three of them found a narrow path behind the rock.
At the end of the path was a round cave.
The baby rabbit hopped up high.
“Mom! I’m here!”`,
        /* p10 */ `At last the three of them found the baby rabbit’s home.
{주인공} %CELEBRATE_ACT%.
Wow! A rainbow sparkled up over the spray!
The baby rabbit gave a rock as a gift.
“If you ever get lost again, we’ll help you!”`,
      ],
      [ // adventure s1B — 시냇가
        /* p1 */ `The sun sparkled by the stream.
{주인공} jumped down to the water.
{주인공} %PLAY_ACT%.
Splash! A drop landed on {주인공}'s nose!
“Wow, that’s cold!”
“Huh? What is that sound?”`,
        /* p2 */ `Just then, trickle, trickle, a water sound came from inside the forest.
A drop sparkled and splashed from over there.
“Oh, over there!”
{주인공} %APPROACH_ACT%.
The water sparkled and flowed deeper into the forest.
“Let’s follow the water!”`,
        /* p3 */ `{주인공} hopped toward the water sound.
“Follow the water, one step!”
But the tall reeds swished and blocked the way.
“Huh? I can’t see the path!”
Beyond the reeds, roar, roar, came the water sound.`,
        /* p4 */ `Just then, %HELPER% came over.
“I’ve heard this water sound before!”
{주인공}’s eyes went big and round.
“What is it?”
“Follow it, and you’ll find the rainbow waterfall!”
“Really? Let’s go together!”`,
        /* p5 */ `{주인공} and %HELPER% went under the tall reeds.
The narrow stream led to deeper water.
“Huh? How do we go from here?”
Just then, pssshh, a fish sprayed water.
Drops covered {주인공}’s eyes.
{주인공} %OBSTACLE_ACT%.
When the water settled, stones appeared in the stream.`,
        /* p6 */ `“There are stones here! Follow the water, one step!”
{주인공} jumped over every stone.
Past the last stone, a big rock came into view.
{주인공} %MID_ACT%.
Just then, from behind the rock, ROAR, a big sound echoed!
“The rainbow waterfall must be close!”`,
        /* p7 */ `{주인공} looked behind the rock.
The path to the waterfall was right there.
But the path was all wet.
One step ahead, and slip!
{주인공}’s feet slipped again and again.
{주인공} almost fell in with a big splash!
“Whoa!”`,
        /* p8 */ `{주인공} held on to the rock tight.
“Let’s find the way together!”
%SOL1_ACT%
“This way!”
{주인공} went slowly behind the waterfall.`,
        /* p9 */ `As {주인공} got behind the waterfall…
Whoosh!
A big stream of water came down!
“Oh, it’s so bright!”
A rainbow appeared in the sunny drops.
“Wow!”
“We found it! The rainbow waterfall!”`,
        /* p10 */ `“We made it!”
{주인공} %CELEBRATE_ACT%.
A cold drop landed on {주인공}'s face!
“The waterfall gave me a kiss!”
“Waterfall, let’s meet again next time!”`,
      ],
    ],
    2: [
      [ // adventure s2A — 초록 언덕
        /* p1 */ `A soft morning wind came over the green hill.
{주인공} jumped up the green field.
“Hello, hill!”
{주인공} %PLAY_ACT%.
Sitting by a dandelion, {주인공} blew. Whoo! The white seeds flew up, soft and ticklish.
“It tickles! Achoo!”
But something went rustle, rustle in the grass.`,
        /* p2 */ `{주인공} followed the rustling sound, and a white paper corner poked out of the tall grass.
“Huh? What’s this?”
{주인공} %APPROACH_ACT%.
“It’s a map! But it’s only half.”
The edges were torn and ragged.
“Where is the other half?”`,
        /* p3 */ `{주인공} opened the paper very, very carefully.
The map stopped right in the middle.
“Huh? Where did the rest go?”
Just then, the wind lifted one piece up, flutter, flutter.
“Wait, I have to catch you!”
{주인공} started to run and reached out, but the piece slipped away.
The piece flew away over the hill.`,
        /* p4 */ `{주인공} looked up at the hill.
“I need to find that to finish the map!”
Just then, %HELPER% came over.
“Let’s go up and look for it together!”
“Let’s go!”
{주인공} took a big, happy step.
“What kind of path will we find?”`,
        /* p5 */ `The two of them followed the paper piece up the hill.
“What do you think is on the map?”
“We will know when we get to the top!”
Whoosh! Dandelion fluff rushed in and covered the way.
“Achoo! My nose is so tickly!”
Then {주인공} %OBSTACLE_ACT%.
Beyond the white fluff, the path opened up again.`,
        /* p6 */ `At the top of the hill, there was a big rock.
{주인공} %MID_ACT%.
“Oh? I see something under the rock!”
“Found it! It’s the second piece!”
“Map, come together!”
The two pieces fit together, and the picture ran right along.
But there was still one empty spot.`,
        /* p7 */ `Just then, whoosh! The wind blew hard.
Up in a magpie nest at the top of the tree, something white was fluttering!
“Ah!”
“It’s too high!”
{주인공}'s heart went thump, thump, thump.
“My knees are wobbly.”
“How can we get it out of that nest?”`,
        /* p8 */ `{주인공} and %HELPER% looked at the tree very carefully.
“We can get it together!”
%SOL1_ACT%
“Got it!”
{주인공} caught it with both hands.`,
        /* p9 */ `The three pieces were spread out on the grass.
{주인공} put the last piece into the empty spot.
“Map, come together!”
“It fits just right!”
The three pieces became one whole map.
A big X appeared in the middle of the map.`,
        /* p10 */ `“We made it!”
{주인공} %CELEBRATE_ACT%.
“Oh! This must be a treasure map!”
{주인공} held the map close.
“Map, tomorrow we’ll find the treasure together!”`,
      ],
      [ // adventure s2B — 초록 언덕
        /* p1 */ `The morning wind went softly on the green hill.
{주인공} jumped up the green field.
“Wow, it’s so wide up there!”
{주인공} %PLAY_ACT%.
Whooo, the dandelion seeds floated up in a round puff.
“Oh, that’s ticklish!”
“Achoo!”`,
        /* p2 */ `And then it happened.
“Eek... Eek...”
A small sound came from the bushes.
{주인공} stopped still, right there.
“Huh? What was that sound?”
{주인공} %APPROACH_ACT%.`,
        /* p3 */ `In the bushes, a baby rabbit was curled up in a ball.
“My red kite flew away.”
“Boo hoo…”
A tear fell plop onto a green leaf.
{주인공} looked way up at the sky.
“Don’t worry. Let’s find it together!”
The baby rabbit nodded with shining eyes.`,
        /* p4 */ `Just then, %HELPER% came rustling over.
“Oh, you came!”
Torn red pieces of the kite tail lay on the ground.
%HELPER% looked this way and that at the pieces.
“Every piece points this way!”
“Follow the red pieces!”`,
        /* p5 */ `{주인공} went up the slope with %HELPER%.
The baby rabbit pattered along behind.
A little way up, they saw another red piece.
“There’s one over there too!”
But whoosh, a cloud of dandelion seeds came rushing in.
{주인공} %OBSTACLE_ACT%.
When the cloud cleared, the top of the hill came into view.`,
        /* p6 */ `At the top, something red came into view far away.
“Look! It’s the red kite!”
{주인공} %MID_ACT%.
Just then, the wind blew, swoosh!
The kite flew off toward the thorn bush.
“Oh no, no!”`,
        /* p7 */ `Whoosh! The wind blew even harder.
Oh no, the red kite got stuck in the thorn bush.
The kite string got all tangled in the thorns.
{주인공}’s heart went thump, thump!
“Are you scared?”
“Yeah… but we have to save it.”`,
        /* p8 */ `{주인공} and %HELPER% stood in front of the thorn bush.
“Careful, slow, let’s save the kite.”
The three of them looked at each other and took one step closer.
“Yah!”
%SOL1_ACT%
The three of them held their breath and caught the kite gently.`,
        /* p9 */ `But the kite tail was still caught in the thorns.
“We have to get the tail out too!”
“Nnngh!”
%HELPER% lifted a twig up just a little.
Swish, the tail slipped right down.
“Oh, the kite tail is torn!”
The three of them tied the tail tight with a long leaf.`,
        /* p10 */ `“We made it!”
{주인공} %CELEBRATE_ACT%.
The baby rabbit hugged the red kite tight.
“Thank you! I can fly it again!”
“Baby rabbit, let’s fly kites together next time!”`,
      ],
    ],
    3: [
      [ // adventure s3A — 깜깜 동굴
        /* p1 */ `The wind went whoosh at the dark cave entrance.
{주인공} held the lantern tight and stepped softly inside.
“Wow! It’s really deep in here!”
Drip. Drip. Water drops fell.
{주인공} %PLAY_ACT%.
“Yahoo!”
“Yahoooo!” The echo swirled back.
But far at the end, something blinked, faint and small.`,
        /* p2 */ `Just then, a light went flash on the wall.
“Huh? What’s that?”
{주인공} %APPROACH_ACT%.
On the wall, someone had drawn a picture of the crystal room.
At the end of the picture, there was a little light mark.
“What could this be?”`,
        /* p3 */ `{주인공} put the light on the picture.
Little spots appeared one by one.
“Twinkle, twinkle, turn on the light!”
{주인공} tried pressing one.
Press! Press!
But nothing happened.
“Huh? Why will it not turn on?”`,
        /* p4 */ `{주인공} looked deeper into the cave.
“I’m going to find it!”
Tap, tap.
%HELPER% came up.
“In deep places, you have to listen well.”
{주인공} perked up both ears.
“Yes! Let’s find it together!”`,
        /* p5 */ `The two of them went deeper into the cave.
Pebbles rolled and rolled.
“Ah!”
“The path goes two ways!”
“The bigger the path, the longer the echo.”
{주인공} %OBSTACLE_ACT%.
The echo came back long from the left.
“The left must be deeper!”`,
        /* p6 */ `{주인공} and %HELPER% ran down the left path.
At the end of the dark path, a big room appeared.
“Found it! It’s the crystal room!”
The two of them %MID_ACT%.
Then {주인공} shone the lantern.
“Twinkle, twinkle, turn on the light!”
But the light didn’t turn on.`,
        /* p7 */ `Right then, whoosh!
A strong wind came.
The lantern blinked out.
“Ah! It’s so dark!”
Nothing could be seen.
Whoo, whoo. Only the wind could be heard.
{주인공} stood close beside %HELPER%.`,
        /* p8 */ `“What should we do?”
{주인공} swallowed hard, gulp.
Drip. Drip. The sound of water came.
{주인공} and %HELPER% held their breath and listened.
%SOL1_ACT%
At last, {주인공} got to the wall where the water dripped.
A little light sparkled on the wall.`,
        /* p9 */ `%HELPER% stopped right there.
“Look, it’s bright!”
{주인공} pushed the light spot.
“Twinkle, twinkle, turn on the light!”
Flash!
The crystal room woke up, bright and shining.
“Wow, we did it!”`,
        /* p10 */ `Big smiles spread all around.
{주인공} %CELEBRATE_ACT%.
The crystals twinkled on and on, all the way to the end of the cave.
The crystals sparkled, twinkle, twinkle.
“Crystal room, I’ll come again!”
“Let’s come back together next time!”`,
      ],
      [ // adventure s3B — 깜깜 동굴
        /* p1 */ `The dark cave mouth was wide open.
Drip. Drip. Water drops rang inside the cave.
{주인공} %PLAY_ACT%.
“Yoo-hoo!”
“Yoo-hoo, yoo-hoo!” The echo came spinning back.
“Oh, my voice is chasing me!”`,
        /* p2 */ `Just then, a blue light rose up deep inside the cave.
{주인공} opened big wide eyes.
“Huh? What’s that?”
The light blinked one more time.
{주인공} %APPROACH_ACT%.`,
        /* p3 */ `Sniff, sniff. A little cry came from somewhere.
Following the sound, there was a baby rabbit all curled up and sniffling.
“My bright stone rolled away.”
{주인공} pointed to where the blue light was.
“Is that light your bright stone?”
The baby rabbit nodded.`,
        /* p4 */ `{주인공} sat down next to the baby rabbit.
“I’ll find it for you!”
Just then, %HELPER% came to the cave entrance.
“In deep places, you have to listen well.”
“Come with us!”
{주인공} shouted out loud.`,
        /* p5 */ `{주인공} lit a lantern and held it up high.
The three of them set off together.
The pebbles rolled this way and that under their feet.
“Step on the flat stones only!” Tap, tap, tap.
But the path split into two!
“The big path has the long echo!”
{주인공} %OBSTACLE_ACT%.
A long echo came back from over there.`,
        /* p6 */ `After a little walk, the path got wider and brighter.
Shining dust was spread all over the ground.
The three of them %MID_ACT%.
“Bright stone, shine for us!”
By the water, the blue light blinked just a little.
“Over there!”
The baby rabbit hopped up.`,
        /* p7 */ `Following the blue light, there was a deep puddle.
When {주인공} took one step, the pebbles rolled away with a rumble.
The bright stone fell into the water with a splash.
{주인공} stretched out a hand.
“Ah!”
“I can’t reach it!”
The baby rabbit’s ears drooped.`,
        /* p8 */ `{주인공} and %HELPER% lay down flat beside the puddle.
“Let’s look into the water very quietly!”
“Bright stone, shine for us!”
Drip, drip. The blue light flickered between the drops!
“There it is!”
%SOL1_ACT%
“Phew, we did it!”`,
        /* p9 */ `{주인공} held the bright stone in both hands.
{주인공} wiped the cold water off with a sleeve.
The blue stone shone so bright!
“My bright stone! I got you again!”
The baby rabbit giggled and bounced on both feet.`,
        /* p10 */ `“We made it!”
{주인공} %CELEBRATE_ACT%.
The baby rabbit hugged the blue stone tight.
“Thank you for finding it!”
“Baby rabbit, let’s play outside the cave next time!”`,
      ],
    ],
  },
  family: {
    0: [
      [ // family s0A — 거실 소파
        /* p1 */ `Evening light stretched long across the living room.
{주인공} built a cushion castle on the sofa.
{주인공} %PLAY_ACT%.
“This is my cushion castle!”
“The guard is Dangdang!”
Snore, zzz.
The castle guard was already fast asleep.`,
        /* p2 */ `Just then, the wall calendar caught {주인공}’s eye.
{주인공} %APPROACH_ACT%.
“Huh? A red star!”
Under the star, it said, ‘Dangdang’s Birthday!’
“Today is the day!”
At that moment, the snoring stopped short.`,
        /* p3 */ `{주인공} quickly clapped a hand over the mouth.
Luckily, the snoring continued on.
“Oh no! I didn’t get anything ready for the birthday!”
No party hats, no ribbons in sight.
“If Dangdang finds out, it won’t be a surprise party. What should I do?”
Shh!
Dangdang’s ears perked up once.`,
        /* p4 */ `{주인공} squeezed both fists tight.
“Okay, a secret surprise party it is!”
From behind, %HELPER% tiptoed over.
“There’s a party box from last year in the storage room.”
“Let’s go before Dangdang wakes up!”
Woof! Sleeping Dangdang muttered in a dream.
“Shh! Even dreaming, you’re still a castle guard.”`,
        /* p5 */ `The two of them stepped out into the hallway toward the storage room.
But the floor was so slippery!
Whoosh!
“Whoa, almost tripped! How do we get across?”
{주인공} %OBSTACLE_ACT%.
The snoring kept right on.
“Great, now to the storage room!”`,
        /* p6 */ `{주인공} and %HELPER% found the party box and crept carefully back!
Rustle! Listen, a sound came from the sofa.
“Oh no, Dangdang might be waking up!”
{주인공} %MID_ACT%.
The two of them held their breath.
The snoring started up again.`,
        /* p7 */ `“Now the balloon is all that’s left!”
{주인공} puffed up both cheeks and blew, whoosh.
The moment the string was tied, squeak! The balloon slipped free!
The balloon floated away, string fluttering behind it.
“Oh no, we have to catch it quietly!”
Twitch, twitch, Dangdang’s ears moved.`,
        /* p8 */ `{주인공} and %HELPER% mouthed a signal to each other.
“Now... is... the... time!”
%SOL1_ACT%
“Phew, got it!”
{주인공} tied the balloon next to the box, quick as a wink.
The two of them looked at each other and smiled without a sound.`,
        /* p9 */ `{주인공} tied the last ribbon tight to the sofa.
The snoring stopped short.
Rustle! The cushions shifted!
Tap, tap, tap, little footsteps, Dangdang walked out rubbing both eyes!
“One, two, three! Happy birthday, Dangdang!”
Dangdang wagged its tail round and round.`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
{주인공} put a party hat on Dangdang’s head.
Dangdang licked {주인공}’s hand.
“Dangdang, let’s always be together, next year and the year after!”
The cushion castle filled with laughter.`,
      ],
      [ // family s0B — 거실 소파
        /* p1 */ `Evening light settled over the living room sofa.
{주인공} stacked the cushions, one on top of another.
“Cushion castle, all done! I am the captain of this castle!”
{주인공} %PLAY_ACT%.
Then, a rustle came from under the castle.
“Huh? What’s that sound?”`,
        /* p2 */ `{주인공} peeked under the sofa, beneath the castle.
A brown foot peeked out from the dark gap.
“It’s a teddy bear! Why are you hiding there?”
{주인공} %APPROACH_ACT%.
But it didn’t budge at all.
“Hang on, I’ll get you out!”`,
        /* p3 */ `{주인공} grabbed the teddy bear’s foot and pulled.
“One, two, three! Come out, bear!”
Heave-ho!
Oops! The teddy bear stayed still, and only {주인공}’s hands slipped off.
Under the sofa, it was darker than night.
“How do I get you out?”`,
        /* p4 */ `{주인공} rolled up both sleeves.
“I’ll get you out today for sure!”
Just then, %HELPER% quietly came over.
“Teddy bear rescue squad, shall we go?”
“Okay! Let’s find a long tool first!”`,
        /* p5 */ `The two of them tiptoed off to find a tool.
On the floor, their socks slid and slipped!
“Whoa! I almost fell on my bottom!”
“If I tumble down with a thud, the bear will be scared.”
{주인공} %OBSTACLE_ACT%.`,
        /* p6 */ `{주인공} came back to the sofa, holding a long tool.
{주인공} %MID_ACT%.
Wiggle!
The teddy bear moved, little by little!
“It’s working, it’s working! Just a little more!”`,
        /* p7 */ `But, clunk!
The teddy bear got stuck tight on the sofa leg.
Pulling gently, pulling hard, it didn’t budge at all.
“Oh no! It’s stuck even tighter!”
%HELPER% gave {주인공}’s shoulder a gentle pat.
“It’s okay. The two of us can get it out.”
“Yes! Let’s do it all at once!”`,
        /* p8 */ `{주인공} and %HELPER% looked at each other and nodded.
“One, two, three! Come out, bear!”
%SOL1_ACT%
{주인공} quickly scooped it up into a warm hug.`,
        /* p9 */ `{주인공} patted the dust off the teddy bear’s fur.
“Phew, it was so dark in there, wasn’t it? You’re okay now.”
Then {주인공}’s eyes went wide.
“Aha! You were playing hide and seek!”
“Next time, hide somewhere easy to find!”
%HELPER% smiled softly beside {주인공}.`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
{주인공} set the teddy bear on top of the cushion castle.
“From today, you are the king of this castle!”
“Bear, let’s guard the castle together again tomorrow!”
The cozy evening slowly grew deep.`,
      ],
    ],
    1: [
      [ // family s1A — 고소한 부엌
        /* p1 */ `The kitchen smelled good.
A bag of flour sat on the table.
{주인공} %PLAY_ACT%.
Tap! A white dot landed on {주인공}’s nose.
“I’m a flour snowman!”
“But what should I make with this?”`,
        /* p2 */ `Then, clatter! A small sound came from the shelf.
“Found it! I’ll make star cookies with that!”
{주인공} %APPROACH_ACT%.
Tiptoe, stretch!
At last, the cookie cutter fit right into {주인공}’s hand.
“We’ll bake them and share with Mom and everyone!”`,
        /* p3 */ `{주인공} stirred the dough around and around in the bowl.
The dough stuck to {주인공}’s hands, squelch, squelch!
“Ack, my hands turned into dough gloves!”
Even with the cutter, the star shapes turned floppy and spread out.
“At this rate, they’ll just be round cookies!”
“What should I do?”`,
        /* p4 */ `{주인공} rolled up both sleeves.
“I won’t give up. I’ll make star shapes for sure!”
Just then, %HELPER% came into the kitchen.
{주인공} pressed the dough down, push, push.
“Squish, squish, press, press!”
Click, the oven began to warm up.
“Oh, the dough is getting firmer and firmer!”`,
        /* p5 */ `Poke, with the cookie cutter! This time the star shape was clear.
Excited, {주인공} pressed hard, and an elbow bumped the flour bag.
Pop!
A cloud of flour floated up into the air.
Then {주인공} %OBSTACLE_ACT%.
The kitchen was clean again.
“Phew! Now all we need to do is bake!”`,
        /* p6 */ `The star dough went into the oven.
“Now we just need to time it. Huh?”
But the timer was nowhere to be seen.
{주인공} %MID_ACT%.
The timer was nowhere to be found.
“How can we bake without a timer?”`,
        /* p7 */ `The star cookies in the oven puffed up more and more.
“If we leave them too long, they’ll turn black and burn!”
“If we take them out too soon, they won’t be done!”
“Oh no!”
“My heart is thumping, thump-thump!”
“Is there a way to keep track of the time?”`,
        /* p8 */ `Then {주인공} and %HELPER% locked eyes.
“That’s it! We can count out loud!”
%SOL1_ACT%
When the oven door opened, a delicious aroma filled the air.
The star cookies were baked just right, golden brown!
“Phew, we made it just in time!”`,
        /* p9 */ `{주인공} put the star cookies on a plate.
“Gold star cookies, all ready!”
Crunch!
The first piece broke in half to share.
“This is the best-tasting star in the whole world!”`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The star cookies lined up, all bright on the plate.
“This one’s Mom’s star, this one’s Dad’s star, and this one’s my star!”
“Next time, let’s bake moon cookies together too!”`,
      ],
      [ // family s1B — 고소한 부엌
        /* p1 */ `The kitchen smelled good.
A bag of flour sat on the table.
{주인공} %PLAY_ACT%.
{주인공} crawled quietly under the table.
“This is my secret hideout!”
Just then, a rustling sound came from somewhere.
“Huh? What’s that sound?”`,
        /* p2 */ `The sound came from above the fridge.
A striped tail peeked out of the shadows.
“It’s the tiger!”
{주인공} %APPROACH_ACT%.
The doll was teetering on the edge.
“Uh-oh, it’s going to fall!”`,
        /* p3 */ `{주인공} stood on tiptoes and reached out.
“Tiger, tiger, come to me!”
But {주인공}'s fingers only poked the air.
The doll tipped, wobbling even more.
“It mustn’t get hurt!”
“What should I do?”`,
        /* p4 */ `{주인공} rolled up both sleeves.
“I’ll get you down safely!”
Just then, %HELPER% came over to the chair.
“That’s it, the chair!”
Another rustling sound came from above.
“Let’s hurry, but watch your step!”`,
        /* p5 */ `{주인공} pulled the chair in front of the fridge.
Stepping up, {주인공} accidentally bumped the flour bag.
Then, poof!
A white cloud of flour puffed into the air.
“Cough, cough! I can’t see!”
{주인공} %OBSTACLE_ACT%.
“Okay, let’s hurry!”`,
        /* p6 */ `The tiger doll leaned further and further forward.
“Tiger, tiger, come to me!”
{주인공} %MID_ACT%.
“A little more, just a little more!”
Just then, whoosh!
The doll slipped away.
“Ah!”`,
        /* p7 */ `The doll spun around and began to fall the wrong way!
“No!”
{주인공} reached out but couldn't touch it.
Just then, %HELPER% rushed in under the doll.
“Gotta catch it!”`,
        /* p8 */ `{주인공} and %HELPER% dashed together under the doll.
“Tiger, tiger, come to me!”
%SOL1_ACT%
“Phew, it’s safe!”
{주인공} hugged the doll close.
“Tiger, are you okay?”`,
        /* p9 */ `“That was scary, huh? You’re safe now.”
{주인공} patted the tiger doll gently.
{주인공} looked the doll over carefully.
“So that rustling sound was you slipping!”
“No more high places for you!”`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
And {주인공} set the tiger doll snugly in the chair at the table.
“Your place is here, not up high.”
Warm, good smells filled the kitchen again.
“Tiger, let’s share a snack together tomorrow!”`,
      ],
    ],
    2: [
      [ // family s2A — 마당 그네
        /* p1 */ `The sun poured warm and bright across the yard.
{주인공} jumped over to the garden by the swing.
The lettuce and the cherry tomatoes were growing fast and tall.
{주인공} %PLAY_ACT%.
“Wow, so high!”
{주인공} swung quick, then a small sound came.
“Huh? What’s that sound?”`,
        /* p2 */ `Rustle, rustle! The lettuce leaves shook.
{주인공} %APPROACH_ACT%.
Oh! A ladybug was flipped upside down.
Its six legs went flap, flap, moving fast.
“Oh no! It can’t get up by itself!”`,
        /* p3 */ `{주인공} reached out a finger softly.
“Here, hold on and stand up!”
So its legs moved even faster.
“Oh, I guess my hand looks scary!”
{주인공} quickly pulled the hand back.
“Then how can I help it up?”`,
        /* p4 */ `{주인공} crouched down in front of the ladybug.
“Don’t be scared, little bug. I’ll help you up.”
Flap, flap, the sound would not stop.
“If only there were something to hold onto…”
Just then, %HELPER% heard the sound and came running.
“That’s it! Let’s find a big wide leaf!”`,
        /* p5 */ `The two of them searched every corner of the lettuce patch.
“Why did the ladybug flip over?”
“Maybe the wind played a big trick!”
“Found it! The widest leaf of all!”
Just then, whoosh! The sprinkler sprayed water across the path.
{주인공} %OBSTACLE_ACT%.
{주인공} made it safely past the spray.`,
        /* p6 */ `{주인공} laid the big leaf gently on the dirt.
But the wind kept lifting the leaf up.
“If it keeps shaking, the ladybug can’t climb on!”
{주인공} %MID_ACT%.
The ladybug wiggled its way onto the leaf.
“That’s it, hold on tight!”
Just then, over there, came a scurrying sound.`,
        /* p7 */ `Scurry, scurry! A line of ants came marching in!
The long black line headed straight for the ladybug.
The ladybug got scared and wiggled again.
“Oh no! It might flip over again!”
“We have to stop the ants from getting there!”`,
        /* p8 */ `{주인공} and %HELPER% quickly blocked the line of ants.
%SOL1_ACT%
“Wow, it worked!”
“Phew, it’s all good now.”
The ladybug rested quietly on the leaf too.`,
        /* p9 */ `“Now come down slowly.”
{주인공} softly pressed down the edge of the leaf.
The ladybug moved and moved.
One step, two steps, down onto the dirt.
And pop! At last, it stood itself up.
Its antenna perked right up.
“Wow! It stood up!”`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
The ladybug spread its wings and flapped up into the air.
Its red back sparkled bright in the sunlight.
“Ladybug, come visit our garden again!”
The swing rocked slowly in the breeze.`,
      ],
      [ // family s2B — 마당 그네
        /* p1 */ `Sunshine filled the yard.
{주인공} %PLAY_ACT%.
{주인공} hopped onto the swing.
Whoosh! Up it went, all the way to the clouds.
“I’m the boss of the yard!”
A warm, savory smell drifted over from the garden.
“Sniff, sniff! What’s that smell?”`,
        /* p2 */ `Mom called from the kitchen window.
“Sweetie, can you come here?”
{주인공} %APPROACH_ACT%.
A covered plate sat beneath the window.
Steam rose up in little puffs.
“Can you take this snack to Grandpa next door?”
“Yes! I’ll deliver it!”`,
        /* p3 */ `{주인공} held the plate with both hands.
Oops, it was warm and heavy.
One step, and wobble!
The snack almost slid right off!
{주인공} quickly steadied the plate.
“Slow down, careful now!”`,
        /* p4 */ `{주인공} held on tight, both hands firm.
Then, patter patter, footsteps!
%HELPER% came into the yard and led the way to the garden.
“You’ll come with me? Great!”
{주인공} watched the plate and stepped onto the garden path.
“Grandpa, just wait a little longer!”`,
        /* p5 */ `Water drops sparkled along the garden path.
%HELPER% led the way, checking the path.
Splash! A sprinkler sprayed water across the path.
“No, the plate can’t get wet!”
{주인공} %OBSTACLE_ACT%.
“Phew! The snack is safe!”`,
        /* p6 */ `{주인공} finally reached the gate next door.
Uh-oh! Even on tiptoe, the doorbell was higher than {주인공} could reach.
{주인공} %MID_ACT%.
“Just a bit more...”
Then, woof, woof! A loud bark rang out from behind the gate.`,
        /* p7 */ `Woof! Woof! Badugi, the dog from next door, ran out.
Badugi sniffed and sniffed at the snack.
Boing! Boing!
Every time Badugi jumped, the plate wobbled.
“No, the snack is for Grandpa!”
“How can I calm Badugi down?”`,
        /* p8 */ `Badugi stared hard at the plate, and nothing else.
{주인공} stood beside %HELPER%, and they traded a quick look.
“Shh, let’s calm him down together.”
%SOL1_ACT%
“Good boy, Badugi. Now, the doorbell!”`,
        /* p9 */ `{주인공} stood in front of the doorbell again.
This time, {주인공} stretched up on tiptoe!
Ding dong!
Footsteps came closer from inside.
The gate swung wide open.
“Snack delivery is here!”`,
        /* p10 */ `“Oh my, our little delivery kid is here!”
Grandpa took the plate and gave {주인공} a candy.
“We did it!”
{주인공} %CELEBRATE_ACT%.
{주인공} held the candy tight and smiled at %HELPER%.
“Let’s deliver together again tomorrow!”`,
      ],
    ],
    3: [
      [ // family s3A — 포근한 침대
        /* p1 */ `The night breeze tapped on the window.
Starlight twinkled all across the night sky.
“Is that star looking at me?”
{주인공} %PLAY_ACT%.
Then {주인공} snuggled deep under the quilt.
Just then, something sparkled outside the window.
“Huh? What was that?”`,
        /* p2 */ `{주인공} %APPROACH_ACT%.
{주인공} plopped right in front of the window.
“Was that you? Twinkle for me!”
Blink! The big star twinkled.
{주인공} opened wide eyes.
“It can really hear me!”`,
        /* p3 */ `{주인공} clasped both hands tight.
“Star, I have a wish.”
But right then…
A thick, round cloud came drifting over.
It hid the big star completely.
“Oh no! I haven’t even said it yet!”`,
        /* p4 */ `“I won’t sleep until the cloud moves!”
Just then, %HELPER% quietly came over.
“Shh! I’m waiting for the star right now.”
%HELPER% sat right down beside {주인공}.
“Then shall we wait together?”`,
        /* p5 */ `%HELPER% held out a pillow.
“What’s your wish?”
“It’s a secret!” {주인공} hugged the pillow tight. Pop!
Feathers burst out everywhere.
{주인공} %OBSTACLE_ACT%.
“Phew, I can see the window again!”`,
        /* p6 */ `The cloud stayed exactly the same.
“Cloud, cloud, please move away!”
{주인공} %MID_ACT%.
The cloud wiggled, just a little.
“It’s working, it’s working! Just a little more!”
But the cloud drifted right back.
“Oh no, no!”`,
        /* p7 */ `No matter how {주인공} called, the cloud wouldn’t budge.
The starlight grew dimmer and dimmer.
“Oh no! I won’t get to make my wish!”
{주인공} pressed both lips together tight.
“But I won’t give up!”`,
        /* p8 */ `{주인공} leaned shoulder to shoulder with %HELPER%.
“This time, let’s do it together!”
“Cloud, cloud, please move away!”
%SOL1_ACT%
Starlight leaked through a gap in the cloud.
“Wow, it’s opening!”`,
        /* p9 */ `The cloud parted and the sky opened wide!
The big star appeared again, bright and clear.
{주인공} made a silent wish.
“If you heard me, twinkle for me!”
The big star twinkled, twinkled, twinkled.
“Three times! It’s sure to come true!”`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
Starlight poured into the room.
{주인공} and %HELPER% looked at each other and smiled.
“Goodnight, star.”
“Let’s wish together again tomorrow night!”`,
      ],
      [ // family s3B — 포근한 침대
        /* p1 */ `The night breeze tapped on the windowsill.
{주인공} %PLAY_ACT%.
Then {주인공} hopped lightly onto the bed.
Moonlight settled softly on the quilt.
“This is the quiet, quiet room of stars!”
Just then, a soft rustle sounded.
“Huh? What’s that sound?”`,
        /* p2 */ `Under the pillow, something twinkled, bright!
{주인공} %APPROACH_ACT%.
The whole space under the pillow glowed bright.
{주인공} pulled it out. Wow! It was a star piece, as small as a fingernail.
The piece rang out, Ring-a-ling, like a tiny bell.
Tiny writing was hiding behind the piece.
“It must be a letter from Starland!”`,
        /* p3 */ `{주인공} held the star piece in both hands.
“What does it say?”
But the writing looked all blurry.
“Show us, little star!”
{주인공} opened both eyes wide, then squinted hard, but nothing helped.
Only the piece rang, Ring-a-ling-a-ling.
“How can I read it?”`,
        /* p4 */ `{주인공} ran quickly to the window.
“It will show in the moonlight!”
Just then, the piece rang, Ring-a-ling, even louder!
“Huh? It must like the window!”
%HELPER% came quietly closer.
“Let’s read it together. Two can see better than one.”
“Okay, let’s solve the secret!”`,
        /* p5 */ `The two of them sat by the windowsill, and %HELPER% tucked a pillow behind {주인공}’s back.
{주인공} set the star piece on the windowsill and leaned back with a thump.
Then, pop! The pillow burst.
“Oh no, a feather blizzard! I can’t see the star piece!”
{주인공} %OBSTACLE_ACT%.
When the feathers settled, the piece twinkled.
“Okay, now let’s read it!”`,
        /* p6 */ `{주인공} picked up the star piece right away.
“This time I can read it!”
{주인공} %MID_ACT%.
The writing became clear for a moment.
“‘Your, star…’ Huh! I can’t see what’s next!”
The piece rang, Ring-a-ling-a-ling, in a hurry.
“Little star, just a bit more!”`,
        /* p7 */ `Without anyone noticing, the night grew late.
{주인공}’s eyelids kept drooping, slower and slower.
“I’m not sleepy! Not sleepy at all!”
Right after, a yawn slipped out, Haaaah.
%HELPER% quietly asked.
“If you’re sleepy, should we read it tomorrow?”
“No! I’ll read it tonight, for sure!”`,
        /* p8 */ `{주인공} and %HELPER% bumped foreheads together over the letter.
“Little star, just one last time!”
%SOL1_ACT%
The writing grew clearer, bit by bit.
“A little more, a little more!”`,
        /* p9 */ `{주인공} and %HELPER% read the letter out loud.
“Your star is waiting outside the window!”
The two of them looked up outside the window at once.
In the night sky, a big star shone bright.
The star piece rang back, Ring-a-ling-a-ling.
“That’s why it kept ringing! That’s your home over there!”`,
        /* p10 */ `“We did it!”
{주인공} %CELEBRATE_ACT%.
Then {주인공} laid the star piece down on the windowsill, carefully.
It was a spot where the big star showed clearly.
The star piece rang, Ring-a-ling, soft and warm.
“That must mean thank you, and good night.”
“Little star, let’s meet here again tomorrow night!”`,
      ],
    ],
  },
  friendship: {
    0: [
      [ // friendship s0A — 놀이터
        /* p1 */ `Sunlight came tapping down onto the playground.
{주인공} raced over to the sandbox.
Down the slide {주인공} went, whooosh!
“I’m the playground boss!”
{주인공} %PLAY_ACT%.
“What was that sound?”`,
        /* p2 */ `Sniffle, sniffle.
Somewhere nearby, someone was crying.
{주인공} %APPROACH_ACT%.
A friend had their face buried in their knees.
“Are you okay?”
“Why are you crying?”`,
        /* p3 */ `The friend quietly shared a secret.
“Nobody wants to play with me.”
{주인공} crouched down beside the friend.
“Wanna play with me?”
The friend shook their head.
“No.”
“You’ll go away soon too.”`,
        /* p4 */ `But {주인공} did not go away.
“I won’t go.”
“Promise.”
Just then, %HELPER% came over.
“The jungle gym is quiet.”
“Ask again softly.”`,
        /* p5 */ `“Want to walk to the jungle gym together?”
When the friend stood up, the three of them walked side by side.
Huh?
A great big seesaw blocked the way.
{주인공} %OBSTACLE_ACT%.
The three of them got past the seesaw safely.
“There it is!”`,
        /* p6 */ `The three of them stopped in front of the jungle gym.
The friend pulled one foot back.
“It’s so high. I’m scared.”
“It’s okay if we go together!”
{주인공} %MID_ACT%.
The two of them climbed the jungle gym one bar at a time.
“Don’t let go of my hand!”`,
        /* p7 */ `Oh no!
Halfway up the jungle gym, the friend’s foot slipped!
“Ahh! I’m going to fall!”
The hand {주인공} was holding slipped right out!
The friend just barely grabbed a metal bar and hung on.
Two little feet swung in the air, wibble wobble.
{주인공}’s heart went thump, thump, thump.
“Hold on just a little longer!”`,
        /* p8 */ `%HELPER% came running toward the jungle gym, pitter patter.
{주인공} and %HELPER% traded a quick look.
And {주인공} leaned in close to the friend.
%SOL1_ACT%
The friend let out a long breath, whew.
“Thank you, thank you so much!”
“I’m so glad!”`,
        /* p9 */ `{주인공} softly reached out a hand again.
“Wanna play with me?”
The friend’s eyes went round and wide.
“You didn’t go away.”
The two hands held on tight, pinky and all.
“Yes, I want to play with you!”`,
        /* p10 */ `“We’re friends at last!”
{주인공} %CELEBRATE_ACT%.
Two sets of footprints dotted the sand side by side.
The friend held {주인공}’s hand tight.
“My friend.”
“Tomorrow let’s ride the seesaw together!”`,
      ],
      [ // friendship s0B — 놀이터
        /* p1 */ `Afternoon sunlight poured down over the playground.
{주인공} went hop, hop, hopping over to the sand pit.
The slide was shiny and the swing swayed back and forth.
{주인공} %PLAY_ACT%.
“Zoom, let’s go!”
Down the slide {주인공} went, whoosh.
“Huh? What’s that sound?”`,
        /* p2 */ `{주인공} heard a little sniffle while playing and playing.
{주인공} %APPROACH_ACT%.
A friend had their face buried deep in their knees.
The friend’s shoulders shook and shook.
“Are you crying?”
“What happened?”`,
        /* p3 */ `“Nobody wants to play with me.”
The friend said it in a tiny voice.
{주인공} asked.
“Why? Then do you want to play with me?”
The friend only shook their head.
Then the friend peeked at the swing.
The friend’s heart was still closed up tight.`,
        /* p4 */ `{주인공} sat down quietly beside the friend.
“You don’t have to smile. I’ll wait.”
Just then, %HELPER% snuggled up close.
“It’s okay to say it slowly.”
But the friend looked at the swing.
And the friend slowly stood up.
“Where are you going?”`,
        /* p5 */ `The friend stopped right in front of the swing.
The friend reached out a hand and put it back down.
On the path after the friend, a big seesaw stood in the way.
“Oh, wobble, wobble! How do I get past?”
{주인공} %OBSTACLE_ACT%.
Safe and sound, {주인공} reached the swing.
“Friend, why aren’t you swinging?”`,
        /* p6 */ `Beside the swing, the friend plopped down.
{주인공} %MID_ACT%.
“Peekaboo!”
“It’s a giggle delivery!”
The friend gave a tiny giggle and went quiet again.
The friend’s heart was still closed up tight, tight.`,
        /* p7 */ `{주인공} was about to be silly one more time.
“Huh?”
The friend hung their head down low.
The friend’s shoulders drooped even more.
“Did I do something wrong?”
{주인공} needed to know the real secret in the friend’s heart.`,
        /* p8 */ `{주인공} and %HELPER% crouched down in front of the friend.
%SOL1_ACT%
“The truth is…”
“I was sad because I couldn’t swing.”
“Nobody would push me.”
{주인공} nodded.
“Oh, I see. Thank you for telling me.”`,
        /* p9 */ `“Then we’ll push you!”
The friend climbed softly onto the swing.
{주인공} gave a gentle push.
“Flying, flying!”
“My heart is wide open!”
Laughter spread all across the playground.`,
        /* p10 */ `“You finally laughed!”
{주인공} and the friend %CELEBRATE_ACT%.
The friend held {주인공}’s hand tight.
“Thank you for waiting for me.”
“Let’s ride the slide together tomorrow too!”
“Promise!”
The afternoon sunlight sparkled on the swing.`,
      ],
    ],
    1: [
      [ // friendship s1A — 나무 아지트
        /* p1 */ `{주인공} came to the tree house.
{주인공} climbed up the ladder.
“This is my secret base!”
{주인공} %PLAY_ACT%.
The flag went flutter, flutter, and danced.
Down below, tap! Something fell.
“What was that sound?”`,
        /* p2 */ `{주인공} went down the ladder.
{주인공} %APPROACH_ACT%.
A shell lay there on the sand.
“Huh? What is this?”
Next to it was a small sandcastle.
“Who made this?”`,
        /* p3 */ `The sandcastle stopped at two floors.
{주인공} put a handful of sand on top.
Crumble!
The dry sand slid down.
“Why won’t it stay up?”
Small footprints led to the beach.
“Who is it? Should I follow?”`,
        /* p4 */ `{주인공} was just about to follow the footprints.
%HELPER% came over close by.
“The bottom of the sandcastle is all crumbly!”
{주인공} touched the sand.
“We need wet sand!”
“To the beach!”`,
        /* p5 */ `“The sand here is wet!”
{주인공} filled a big shell up high with wet sand.
On the way back, the squirrel family blocked the path.
“Shh! Don’t scare them.”
{주인공} dug around in a pocket.
{주인공} %OBSTACLE_ACT%.
The squirrel family moved aside.`,
        /* p6 */ `{주인공} pressed the wet sand down tight under the sandcastle.
This time it did not slide down.
Water came trickling right up to the foot of the sandcastle.
{주인공} %MID_ACT%.
The sandcastle grew much stronger.
“Is it done yet?”
“Let’s go find whose castle it is!”`,
        /* p7 */ `Just then, whoosh!
The sea wind blew in.
A big wave came running.
Foam soaked the foot of the sandcastle.
“Oh no! The castle will fall!”
{주인공}’s heart went thump, thump.
“How can we keep it safe?”`,
        /* p8 */ `“Now!”
{주인공} stood close beside %HELPER%.
%SOL1_ACT%
“Phew, we saved it!”
The three of them caught their breath and looked up at the sandcastle.`,
        /* p9 */ `The wave pulled back far away.
In the wet sand, every footprint showed up clear and sharp.
Just then, someone came running from the beach.
“My sandcastle! Thank you for keeping it safe!”
{주인공} smiled and asked.
“Want to build more together?”
“Yeah!”`,
        /* p10 */ `The three of them put the shell on top.
Sparkle!
{주인공} %CELEBRATE_ACT%.
“It’s our sandcastle!”
“Let’s build it together again tomorrow!”
The three of them looked at the sandcastle for a long, long time.`,
      ],
      [ // friendship s1B — 나무 아지트
        /* p1 */ `The wind went swish around the tree house.
The flag flapped in the wind.
{주인공} %PLAY_ACT%.
{주인공} climbed up the ladder.
Roll, roll, roll!
A little shell stopped right at {주인공}’s feet.
“Why is this here?”`,
        /* p2 */ `Tiny letters were pressed into the shell.
{주인공} %APPROACH_ACT%.
Counting one by one, one of the names was {주인공}’s own.
“Only two?”
The third spot was completely blank.
“Who will write a name here?”`,
        /* p3 */ `{주인공} gave the three chairs a tap, one count each.
“Friend?”
Not a sound came back.
But under a chair there was a little footprint.
The footprints led all the way down the ladder.
“Whose footprints are these?”`,
        /* p4 */ `{주인공} climbed down the ladder very carefully.
“I will find who made these footprints!”
Just then, %HELPER% came over.
“This way!”
The footprints had wet sand on them.
“Let’s go to the water!”`,
        /* p5 */ `The two of them followed the footprints.
Rustle!
A squirrel family pushed past a big leaf and blocked the path.
“May we go past?”
{주인공} %OBSTACLE_ACT%.
The squirrel family moved aside.
“Thank you!”`,
        /* p6 */ `Footprints showed up again on the sand by the water.
A laugh came from somewhere.
“Who is there?”
The two of them %MID_ACT%.
But no one answered.
The footprints led to a big tree.`,
        /* p7 */ `At the tree the footprints stopped!
“Where did they go?”
Just then, a rustling sound came from up above.
{주인공} looked up fast.
Something moved between the leaves.
“Friend, is that you?”`,
        /* p8 */ `{주인공} and %HELPER% stopped side by side under the tree.
“How do we find them?”
%SOL1_ACT%
“Oh, over there!”
A child peeked out from between the leaves.`,
        /* p9 */ `The child climbed down slowly and carefully.
{주인공} smiled and reached out a hand.
“Want to play in our tree house?”
“Yeah!”
The child’s face lit up.
“I wanted to play too!”
The three of them walked to the tree house together.`,
        /* p10 */ `“We found our third friend!”
{주인공} %CELEBRATE_ACT%.
The new friend pressed a name into the blank spot on the shell.
“This is my spot!”
Then the new friend plopped right into the empty chair.
“Let’s all three play together again tomorrow!”`,
      ],
    ],
    2: [
      [ // friendship s2A — 잔디 운동장
        /* p1 */ `Morning sunshine poured down bright and warm over the grassy field.
{주인공} stepped onto the field.
“Wow, this grass is so soft and bouncy!”
{주인공} %PLAY_ACT%.
Just then a ball came rolling by, roll, roll, roll.
“I’ll get it!”
But the ball stopped with a little Tap!`,
        /* p2 */ `A little foot had stopped the ball.
Under the shade of a tree, a friend sat crouched down small.
“Oh? Who is that over there?”
{주인공} %APPROACH_ACT%.
The friend looked up, then dropped their head low again.
“Hi…” the friend mumbled.`,
        /* p3 */ `The friend wiggled their fingertips, wiggle, wiggle.
“I’m always last…”
Over on the team, there was not one empty spot.
{주인공} crouched down in front of the friend.
“Wanna play with us?”
The friend’s lips moved a little, with no words at all.`,
        /* p4 */ `{주인공} stood right next to the friend.
“It’s okay. I’ll go with you!”
Just then %HELPER% hopped right over.
“With three of us, nothing is scary at all!”
The friend stood up from the ground, slowly, slowly.
“Let’s go, side by side!”`,
        /* p5 */ `The three of them walked along the white line.
“Do you like kicking the ball?”
The friend nodded and nodded.
Just then the sprinkler went Squirt! and water sprayed everywhere.
{주인공} %OBSTACLE_ACT%.
The three of them made it safely across the grass.
“Look over there, it’s the kids on the team!”`,
        /* p6 */ `In front of the team kids, the three of them stood side by side.
“This is our friend who wants to play with us. Can we all play together?”
“Our spots are all full…”
{주인공} looked back at the friend.
{주인공} %MID_ACT%.
The friend gave a tiny nod.
Then one of the kids quietly scooted over and made a space.`,
        /* p7 */ `“Then you kick it first!”
All eyes turned to the friend.
The friend froze up like ice.
“I… can’t do it.”
A chatter went around among the kids.
The friend’s face turned red.
“Hold on, wait for us!”`,
        /* p8 */ `{주인공} and %HELPER% rolled the ball over to the friend’s feet, roll, roll, roll.
%HELPER% stood up close beside the frozen friend.
“You can go slow. We are right here.”
%SOL1_ACT%
“Okay, I’ll give it a kick!”
The friend’s voice got stronger.`,
        /* p9 */ `The friend kicked the ball with a big Boom!
The ball flew way, way out across the sky!
“Wow, you kick so well!”
The kids went Hooray! and clapped their hands.
The friend smiled a big wide smile.
“I can do it too!”`,
        /* p10 */ `“Now we are all one team!”
{주인공} %CELEBRATE_ACT%.
{주인공} held the friend’s hand tight and stood in the middle of the playground.
“Doing it together made me brave.”
“Let’s be on the same team tomorrow too!”
Laughter spread over the grass for a long, long time.`,
      ],
      [ // friendship s2B — 잔디 운동장
        /* p1 */ `Warm sunshine settled on the grassy field.
Kids were laughing and kicking a ball across the playground.
{주인공} %PLAY_ACT%.
Just then, one ball came rolling, rolling over.
Thump!
{주인공} caught the ball in a big hug.
“Huh? What’s that smell?”`,
        /* p2 */ `From somewhere, a yummy smell came floating by.
{주인공} %APPROACH_ACT%.
Following the smell, {주인공} found a little basket.
Inside was a soft pile of bread and fruit.
A picnic blanket lay folded beside it.
“Wow!”
“It’s our class picnic basket! Someone left it for all of us to share!”`,
        /* p3 */ `All the kids gathered around in a rush.
“Let’s share and eat together!”
{주인공} began to count the snacks, one by one.
“Seven, eight, nine…”
Huh?
There were more open hands than snacks.
“Oh no! What if there isn’t enough?”`,
        /* p4 */ `{주인공} looked around at the friends.
“Don’t worry, I’ll find a way to share it fair and even!”
Just then, %HELPER% came over.
“Then let’s think it out together.”
{주인공} nodded.
“Okay!”`,
        /* p5 */ `{주인공} and %HELPER% looked at each other and spread the picnic blanket out wide.
The snack basket went right in the middle.
“Let’s share them here, one by one!”
Whoosh!
The sprinkler sprayed water everywhere.
{주인공} hugged the basket tight and %OBSTACLE_ACT%.
The snacks stayed dry and safe.`,
        /* p6 */ `{주인공} slid the picnic blanket over to where the squirt could not reach.
The basket went back in the middle.
The kids sat down in a circle, excited.
{주인공} %MID_ACT%.
“Take one at a time, everybody!”
One by one, the snacks vanished.
Clunk!
In no time, the basket was empty inside.`,
        /* p7 */ `The friend at the very back turned away quietly.
“I’m okay. You eat first.”
{주인공} called the friend back.
“No!”
“It’s only a picnic if we eat together!”
But there were no snacks left.
“What do we do? We need just one more!”`,
        /* p8 */ `{주인공} and %HELPER% stood close beside the friend with empty hands.
“Wait just a little!”
Just then!
%SOL1_ACT%
“Wow, thank you!”
The friend had a snack in hand too.`,
        /* p9 */ `Everyone had a snack in hand!
The sprinkler stopped with a hush, as if its job was done.
“All together!”
“Share, share, let’s all share!”
The voices spread right across the field.
Everyone munched away, Yum, yum!`,
        /* p10 */ `“Sharing all together tastes even better!”
{주인공} %CELEBRATE_ACT%.
The friends shared snacks with each other too.
“Let’s share again tomorrow!”
“Promise!”
Laughter filled the grassy field.`,
      ],
    ],
    3: [
      [ // friendship s3A — 소풍 언덕
        /* p1 */ `The spring breeze blew softly on Picnic Hill.
“Wow, I can see all the way over there!”
{주인공} gently let go of the balloon string.
The balloon floated up into the sky.
“Wow, it’s going so high!”
{주인공} %PLAY_ACT%.
“Huh? What’s that sound?”`,
        /* p2 */ `From the edge of the picnic blanket came a little flap, flap.
{주인공} %APPROACH_ACT%.
A little bird was huddled on the picnic blanket.
“Yikes, a bird!”
“Birdie, what are you doing here?”`,
        /* p3 */ `One of the bird’s wings was drooping down.
{주인공} crouched down very gently.
“Are you okay, little bird?”
“Does it hurt a lot?”
The bird did not move at all.
“Your wing won’t fold up!”
“You can’t fly away like this!”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“I’ll help you for sure!”
Just then, %HELPER% came over.
“If the bird gets scared, it will hurt even more, right?”
“Okay! Let’s help the bird not feel scared.”`,
        /* p5 */ `{주인공} made a cozy spot for the bird to rest.
The bird curled up into a little ball.
Just then, whoosh!
The picnic things floated up into the air.
“Oh no, the bird will get scared!”
{주인공} %OBSTACLE_ACT%.`,
        /* p6 */ `The wind calmed down.
{주인공} %MID_ACT%.
The bird lifted its head a little.
“Are you okay now, little bird?”
The bird moved its wing a little, then stopped.
Just then, snap!
A branch broke with a loud crack.`,
        /* p7 */ `Yikes! The bird jumped in fright!
Tumble, tumble!
The bird rolled down the hill to get away!
“Oh no, it’s dangerous with that hurt wing!”
{주인공}’s heart went thump, thump, thump.
“Let’s follow, quick!”`,
        /* p8 */ `{주인공} scooped up the picnic blanket and ran down the hill with %HELPER%.
“Stop, little bird!”
%SOL1_ACT%
{주인공} spread the picnic blanket out wide.
“Let’s rest here.”
{주인공} lifted the bird onto it very gently.`,
        /* p9 */ `Just then, an animal doctor on a picnic came running.
“Doctor, the bird is hurt!”
“Let me take a look.”
{주인공} picked up a branch to hold the wing steady.
The doctor wrapped the wing up with that branch.
The drooping wing folded up again.
“Phew, it’ll be okay now!”`,
        /* p10 */ `“We did it together!”
{주인공} %CELEBRATE_ACT%.
The bird wiggled its wing a little.
“It doesn’t hurt now, right?”
The bird looked at {주인공} and blinked.
“We’ll come see you tomorrow too. We promise!”`,
      ],
      [ // friendship s3B — 소풍 언덕
        /* p1 */ `The spring breeze blew softly on Picnic Hill.
“Wow!”
“The smell of grass tickles my nose!”
{주인공} %PLAY_ACT%.
Just then, a colorful picnic blanket caught {주인공}’s eye.
“Huh? Why is nobody here?”`,
        /* p2 */ `Looking closely, one side of the picnic blanket was all puffed up.
{주인공} %APPROACH_ACT%.
“Huh? What’s that?”
When {주인공} lifted it very carefully, a lunchbox peeked out.
“Someone must have forgotten it!”`,
        /* p3 */ `{주인공} looked all around for the owner.
{주인공} asked a kid standing nearby.
“Is this your lunchbox?”
“No. Mine is right here.”
The lunchbox had no name on it.
{주인공} gave a little tilt of the head.
“Then whose could it be?”`,
        /* p4 */ `{주인공} softly covered the lunchbox back up.
“We have to find the owner!”
Just then, %HELPER% came over.
“Look, the grass over there is pressed down!”
“Really?”
{주인공}’s eyes sparkled bright.
“Someone must have gone that way!”`,
        /* p5 */ `“Let’s wait here, all the things are still here!”
The two of them sat side by side next to the picnic blanket.
Just then, whoosh!
The wind made everything float up into the air.
“We have to catch them!”
{주인공} %OBSTACLE_ACT%.
Not one thing was lost.`,
        /* p6 */ `The wind stopped.
{주인공} looked around beside the picnic blanket.
A small medicine bag was sitting there.
“Huh? A name tag!”
{주인공} %MID_ACT%.
There were no letters on it, only a little bird picture.
“Maybe it belongs to a friend who takes care of birds!”`,
        /* p7 */ `Just then, whoosh!
The wind blew again.
The name tag slipped right off!
“Oh no! We can’t find the owner without it!”
{주인공} reached out with both hands.
But it was too far to reach.
The name tag fluttered away down the hill.`,
        /* p8 */ `{주인공} and %HELPER% ran down the hill side by side.
The wind stopped all at once.
“It must have landed around here!”
%SOL1_ACT%
“Phew!”
{주인공} held the found name tag tight.
“Someone is running over from there!”`,
        /* p9 */ `It was a child holding a little bird.
“Oh, the bird from the picture!”
{주인공} held out the name tag.
“Is this name tag yours?”
“Yes, it’s mine!”
“I was taking care of a hurt bird and left it behind.”
“Your picnic blanket is over there too, let’s go!”`,
        /* p10 */ `“We did it, we found the owner!”
The two of them %CELEBRATE_ACT%.
The friend sat down in front of the picnic blanket.
“You even kept my lunchbox safe!”
“Thank you!”
“Picnic Hill, let’s meet here again tomorrow!”`,
      ],
    ],
  },
  growth: {
    0: [
      [ // growth s0A — 도서관
        /* p1 */ `The morning library is a quiet land.
{주인공} walked between the bookshelves.
“Today, I’m the library keeper!”
{주인공} %PLAY_ACT%.
“Let’s go!” The empty book cart rolled through the gap, swish!
“Is everything all right, dear guests?”`,
        /* p2 */ `Just then, a big book caught {주인공}'s eye.
“Wow! What’s that up on the bookshelf?”
{주인공} lifted the storybook with both hands, and those arms went wobble, wobble!
{주인공} %APPROACH_ACT%.
The pages were packed full of words.
“How many sleeps until I read it all?”`,
        /* p3 */ `{주인공} bravely read the first line.
No matter how much {주인공} read, the same line spun round and round.
“How many pages so far? Still the first page!”
“One page, then another! Let’s read to the end!”
But the book was still hard.
“Ugh, my eyes are spinning round and round!”`,
        /* p4 */ `{주인공} sat at the desk and squeezed both fists tight.
“Just you wait. I’m going to read to the very end!”
Just then, %HELPER% popped right up.
“Whoa, you scared me!”
“All at once is hard. Let’s turn one page at a time.”`,
        /* p5 */ `The two of them headed to the window seat.
But a big book cart was in the way.
The wheels went creak, creak!
“Shh! Mission start!”
{주인공} %OBSTACLE_ACT%.
The two of them covered their mouths and giggled.
“Mission success!”`,
        /* p6 */ `At last, they sat at the window seat.
But a hard word stood right in the way.
{주인공} %MID_ACT%.
“Aha! So that’s what it means!”
“One page, then another! Let’s read to the end!”
The pages went rustle, rustle.
Little by little, {주인공}’s eyelids grew heavy.`,
        /* p7 */ `{주인공}‘s fingers felt heavy on the page.
The words looked more and more packed together.
{주인공}’s sleepy eyes almost closed.
“We still have half left... should we give up?”
Just then, %HELPER% whispered in {주인공}’s ear.
“Just a little more. Let’s read together.”`,
        /* p8 */ `{주인공} and %HELPER% hooked their pinky fingers tight.
“All the way to the end, promise!”
%SOL1_ACT%
The pages left got smaller, one by one.
“Guess how many pages left? Just one page now!”`,
        /* p9 */ `{주인공} opened the last page.
%HELPER% nodded.
“One page, then another! Let’s read to the end!”
{주인공} read the last line slowly.
Thud! The big book closed.
“I read it all! The real end!”`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
But this is the quiet land, so very, very quietly!
{주인공} stroked the book cover softly.
“Thank you, book.”
“I’ll come see you tomorrow, and the day after too!”`,
      ],
      [ // growth s0B — 도서관
        /* p1 */ `Morning light peeked into the library.
{주인공} went between the bookshelves.
“Shh, everyone is sleeping!”
“Today, I’m the library keeper!”
{주인공} %PLAY_ACT%.
“Who will be my first visitor?”`,
        /* p2 */ `Just then, a snowy white notebook peeked out.
“My first visitor! Welcome, welcome!”
{주인공} %APPROACH_ACT%.
There was not a single word inside.
“Should I write my story here?”
The notebook quietly waited.`,
        /* p3 */ `{주인공} held the pencil tight.
“One, two, three! Story, pop!”
But the pencil stopped short. Freeze! It would not budge.
“Pencil, what’s wrong?”
The notebook was still all white.
“What do I do?”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“I’ll write it anyway. It’s my story!”
Just then, %HELPER% tiptoed close.
“It’s okay, let’s start with just one line.”
“Okay, just one line!”`,
        /* p5 */ `The two of them carried the notebook to the window.
But a book cart blocked the way!
One little push, and the wheels creaked, low and slow.
“Oh no! Quiet, quiet!”
And {주인공} %OBSTACLE_ACT%.
%HELPER% followed behind, giggling.
“Phew, that was close!”`,
        /* p6 */ `By the window, {주인공} and %HELPER% sat side by side.
{주인공} %MID_ACT%.
They remembered the day, one thing at a time.
“A line of sunshine, a line for the cart, a line of laughing!”
“One, two, three! Story, pop!”
The words flowed and flowed, then stopped short at the fourth line.
“Huh? Again?”`,
        /* p7 */ `{주인공}'s mind went all blank.
Even blanker than the notebook!
“What should I write next?”
“I don’t know. Not one bit!”
The pencil wouldn’t move.
Then %HELPER% spoke softly.
“Let’s find it together.”`,
        /* p8 */ `{주인공} and %HELPER% put their foreheads together, bonk!
%SOL1_ACT%
Scritch, scratch! The pencil raced along.
“Go, pencil, go!”
{주인공} wrote one line, then another, all the way to the end.
“Now just one last thing is left!”`,
        /* p9 */ `{주인공} wrote the title in the last empty spot.
{주인공} set the pencil down with a tap.
The two of them shouted together.
“One, two, three! Story, pop!”
This time, the notebook became a wonderful storybook!
“Wow! It’s my very own storybook!”`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
Very, very quietly, of course!
{주인공} slid the notebook gently onto the bookshelf.
“Thank you, notebook.”
“I’ll write the next story with you too!”`,
      ],
    ],
    1: [
      [ // growth s1A — 작은 무대
        /* p1 */ `The little stage lights turned on.
“Wow! A stage!”
{주인공} walked between the empty seats.
“Chair guests, let’s put on a show!”
{주인공} %PLAY_ACT%.
“Today, I’m going to sing!”`,
        /* p2 */ `{주인공} %APPROACH_ACT%.
“Ooh, this is fancy!”
It was just the right spot for singing.
{주인공}'s heart went thump, thump!
“Should I try singing too?”`,
        /* p3 */ `{주인공} opened wide to sing.
But no sound came out.
Squeak! Out came a tiny mosquito sound.
“Uh-oh, where did my voice go?”
{주인공}’s heart went boom-boom.
“What if I can’t sing?”`,
        /* p4 */ `{주인공} sat at the edge of the stage.
“I’m still going to sing.”
Just then, %HELPER% came over.
“Just let out one small sound at a time.”
{주인공} nodded gently.
“Okay, I’ll try!”`,
        /* p5 */ `The two of them walked to the middle of the stage.
Just then, the long curtain slid down with a swish.
“Oh no! The way is blocked!”
{주인공} %OBSTACLE_ACT%.
The curtain wiggled softly.
“See that? Wasn’t I cool?”`,
        /* p6 */ `At last, {주인공} stood in the middle of the stage.
%HELPER% tapped the beat.
Pop! A tiny little voice came out.
“It’s back! My voice!”
{주인공} %MID_ACT%.
A big bright light poured right down.`,
        /* p7 */ `Everything turned white.
{주인공} blinked and blinked.
“Huh? All the words are gone!”
{주인공}'s mouth moved with no sound.
%HELPER% whispered softly.
“It’s okay. The song won’t run away.”`,
        /* p8 */ `{주인공} and %HELPER% faced each other and breathed together.
Whoosh, ahh!
%SOL1_ACT%
The bright light wasn’t scary anymore.
{주인공} stood up straight and tall.
“Now I can sing!”`,
        /* p9 */ `{주인공} looked up and faced the front.
The first line rang out strong and clear.
“Wait! I’m singing right now!”
The second line, then the last line, all the way!
Clap, clap, clap! Applause poured from the seats.`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
The lights spun around the stage.
The floor sparkled, shiny and bright.
“Thank you, stage.”
“Let’s sing here together next time!”`,
      ],
      [ // growth s1B — 작은 무대
        /* p1 */ `Pop! A bright light lit up the little stage.
{주인공} walked between the seats.
“Hello, empty chair guests! Watch me closely!”
{주인공} %PLAY_ACT%.
“I’m the star of the stage today!”`,
        /* p2 */ `{주인공} %APPROACH_ACT%.
“Huh? What is that?”
In the middle of the stage, a round light sparkled.
“A shiny yellow circle of light!”
“How about dancing up there? I’m excited already!”`,
        /* p3 */ `{주인공} hopped one step forward.
Hands up, feet to the side!
“One, two, three! Toes, dance!”
But the little feet got all twisted up.
“Whoa? Toes, where are you going?”
“What if I can’t dance?”`,
        /* p4 */ `{주인공} sat at the edge of the stage and squeezed a fist.
“But I still want to dance to the end!”
Just then, %HELPER% slid right over.
“Did your toes lose their way?”
“Count the beat one by one, and you’ll see the way. I’ll count with you!”
“Really? Yes, let’s do it!”`,
        /* p5 */ `The two of them walked to the middle of the stage.
But then, swish! The curtain slid down.
Poof! The circle of light hid behind the curtain.
“Hey! Give my circle back!”
{주인공} %OBSTACLE_ACT%.
“Wait, circle of light! Here I come!”`,
        /* p6 */ `At last, {주인공} stood right in the middle of the circle of light.
{주인공} %MID_ACT%.
“One, two, three! Toes, dance!”
Tap, tap! The toes landed right on every beat.
“It works! My toes are listening!”`,
        /* p7 */ `Just then, feet got all tangled up.
The little body wobbled this way and that.
“Whoa! The stage is spinning round and round!”
{주인공} waved both arms in a hurry.
%HELPER% quickly stood by.
“It’s okay. Slowly, just look right here!”`,
        /* p8 */ `{주인공} looked right at %HELPER% and took a slow breath.
%SOL1_ACT%
{주인공} stood up tall and grinned.
“So I just walk on the beat!”
“Now, one last spin! Here I go!”`,
        /* p9 */ `{주인공} took another step.
“One, two, three! Toes, dance!”
This time, hands and feet matched the beat just right.
Whirl! One last spin, all the way around!
Clap, clap, clap!
“I danced all the way to the end!”`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
The lights twinkled and followed the dancing toes.
{주인공} gently brushed the stage floor.
“Thank you, stage.”
“Circle of light, let’s dance together again next time!”`,
      ],
    ],
    2: [
      [ // growth s2A — 미술 교실
        /* p1 */ `Sunlight streamed into the art room.
{주인공} stood in front of the shelf.
“Hello, clay! Hello, drawing paper!”
All the art things smiled and waited.
{주인공} %PLAY_ACT%.
“What should I try first today?”`,
        /* p2 */ `Just then, one lump of clay stood out.
{주인공} %APPROACH_ACT%.
“Let’s make a doll!”
Swoosh! One pull, and the little body stood up.
The squishy body slowly flopped back down.
“Huh? Why do you keep lying down?”`,
        /* p3 */ `Poke, poke! On went the arms and legs.
“Rub, rub, press! Arms and legs, stay on!”
Plop, plop.
The arms and legs ran off in every direction.
Only the body was left, all alone.
“Oh no! What if I can’t make it?”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“I won’t give up! I will make it!”
Just then, %HELPER% came over.
“Want to hear a little secret?”
“Poke it on, and it plops off. Let’s rub, rub first!”`,
        /* p5 */ `The two of them set off for the big table.
Uh-oh! A paint jar had tipped over.
Drip, drip! The paint spread out on the floor!
“Wow! A rainbow puddle!”
{주인공} %OBSTACLE_ACT%.
The two of them giggled.`,
        /* p6 */ `{주인공} and %HELPER% set the clay on the big table.
{주인공} %MID_ACT%.
“Rub, rub, press! Arms and legs, stay on!”
Snap! One arm stuck on tight.
“Yes! It’s on!”
But then the arm slowly drooped down.
“Whoa, no, no!”`,
        /* p7 */ `Plop! The arm fell off again.
The leg rolled away too.
“Stick it on, and it falls off!”
“Should we give up now?”
%HELPER% smiled and said,
“If it falls off, we can stick it back on a hundred times!”`,
        /* p8 */ `{주인공} rolled up sleeves with %HELPER%.
“Operation Rub, Rub!”
Together they rubbed and rubbed until the clay was soft.
%SOL1_ACT%
{주인공} held a breath and waited.
“Please, please don’t fall off!”`,
        /* p9 */ `“Rub, rub, press! Arms and legs, stay on!”
They gave it a little shake.
It didn’t budge one bit!
“You’re not running away now!”
{주인공} took a brush and dotted on two little eyes.
The doll stood up tall.
“I made it. I did it!”`,
        /* p10 */ `{주인공} %CELEBRATE_ACT%.
Up went the doll, right in the middle of the shelf.
“It looks wonderful!”
{주인공} smiled a big proud smile.
“Thank you, clay.”
“I’ll make things with you tomorrow, too.”`,
      ],
      [ // growth s2B — 미술 교실
        /* p1 */ `The afternoon sun filled the art room.
{주인공} stood in front of the shelf.
“Wow! A mountain of paints!”
{주인공} %PLAY_ACT%.
Something white peeked out from the corner of the shelf.
“Huh? What’s that?”`,
        /* p2 */ `A snow-white sheet of drawing paper was waiting for {주인공}.
“It was you! Let’s paint a picture together!”
{주인공} %APPROACH_ACT%.
Smoothing the paper out, nice and flat.
“What should I draw for you? Drumroll, please!”`,
        /* p3 */ `{주인공} dipped the brush deep into the paint.
“Swish, swish, come out, great picture!”
Oh no! Drip, drip! The paint ran right down.
A splotch plopped onto the paper, splat!
“No! My picture!”
“What if I can’t paint at all?”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“I won’t cry. I’ll paint it again!”
Just then, %HELPER% slid right over.
“Just a little water, and a gentle brush tip!”
{주인공} looked up with big, shiny eyes.
“Let’s try again at the big table!”`,
        /* p5 */ `The two of them set off for the big table.
A puddle of paint spread wide across the floor.
“Look! A colorful lake!”
{주인공} %OBSTACLE_ACT%.
The two of them giggled.
“Okay, this time it’s for real!”`,
        /* p6 */ `{주인공} and %HELPER% spread the drawing paper wide on the big table.
{주인공} %MID_ACT%.
“Brush tip nice and gentle, swish, swish!”
The colors spread out soft and pretty.
“It’s working, it’s working!”
But then an elbow bumped the water cup. Thunk!
“Uh-oh?”`,
        /* p7 */ `Splash! Water poured all over the paper.
The colors tangled and ran everywhere.
“My picture! It’s all smudged!”
A little sniffle tried to sneak out.
Just then, %HELPER% patted {주인공} on the shoulder.
“It’s okay. Together, the two of us can find a way!”`,
        /* p8 */ `{주인공} and %HELPER% put their heads together and looked at the paper.
%SOL1_ACT%
“Wow! Now I can paint!”
%HELPER% smiled a big, warm smile.
“See? What did I tell you?”
{주인공} gripped the brush tight again.
“Let’s go all the way to the end!”`,
        /* p9 */ `{주인공} dotted on the very last color.
“Swish, swish, come out, great picture!”
This time, the paint listened well.
The drawing paper filled up with grand, happy colors.
{주인공} set the brush down with a proud little tap.
“I painted it! I really, truly painted it!”`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
{주인공} set the painting neatly on the shelf.
The colors shone bright and sparkly.
“Thank you, paper.”
“Next time, let’s paint together again!”`,
      ],
    ],
    3: [
      [ // growth s3A — 자전거 동산
        /* p1 */ `A cool breeze blew across Bike Hill.
“Whee!”
{주인공} zoomed down the slope.
Out in the grass, {주인공} %PLAY_ACT%.
“I can do anything today!”
Just then, a tiny ring-a-ling came riding on the breeze.`,
        /* p2 */ `The sound came from a bike beside the tree!
{주인공} %APPROACH_ACT%.
{주인공} gave the bell a ring. Ding-ding!
“Oh? You don’t have training wheels!”
{주인공}’s toes only just touched the ground.
“This is so exciting. Wow!”`,
        /* p3 */ `{주인공} took a deep breath and put a foot on the pedal.
“It’s a spell. Look ahead, pedal, ring-ring!”
The wheel rolled one slow half turn.
Wobble!
{주인공} quickly put one foot down.
“Don’t wobble, bike!”
“What if I can’t ride all by myself?”`,
        /* p4 */ `{주인공} stood next to the bike again.
{주인공} squeezed both fists tight.
“Two-wheeler, today is the day I ride you!”
Just then, %HELPER% came over with a big grin.
“Your spell carried all the way down the uphill path! Let’s try it together!”
“Okay!”`,
        /* p5 */ `The two of them took the flat path, avoiding the hill.
A bumpy patch of gravel blocked the way.
Crunch-crunch, bumpity-bump!
“Bike, you take a little rest.”
{주인공} %OBSTACLE_ACT%.
%HELPER% came along, pulling the bike.
“Rocky road, when will you end?”`,
        /* p6 */ `The path turned smooth again.
{주인공} got on the seat and %MID_ACT%.
%HELPER% held the saddle tight from behind.
The two of them shouted together.
“Look ahead, pedal, ring-ring!”
The wheels rolled along, fast and strong.
“Here I go! Huh? Why does it feel empty behind me?”`,
        /* p7 */ `The hand holding the saddle had let go!
{주인공} was pedaling all alone.
The bike did a wibbly-wobbly dance.
“Whoa, I can’t do it alone!”
“Should we give up?”
Just then, %HELPER% shouted.
“Remember our spell?”`,
        /* p8 */ `{주인공} and %HELPER% shouted with one voice.
“Look ahead, pedal, ring-ring!”
%SOL1_ACT%
{주인공}’s hands squeezed the handlebars tight.
The wind tickled {주인공}’s cheeks.
“Huh? Wow! I’m riding all by myself!”`,
        /* p9 */ `The wheels sang a happy song.
Zoom-zoom!
“Look ahead, pedal, ring-ring!”
{주인공} rode steadily and looked straight ahead.
{주인공} didn’t stop once, all the way to the end of the path.
“I did it! I rode all by myself!”`,
        /* p10 */ `{주인공} %CELEBRATE_ACT%.
{주인공} parked the two-wheeler neatly by the tree.
The saddle glowed softly in the evening light.
{주인공} smiled a big proud smile.
“Thank you, bike. I’ll ride with you again tomorrow!”
Ring-a-ling!
The bell rang a happy hello, too.`,
      ],
      [ // growth s3B — 자전거 동산
        /* p1 */ `A cool breeze blew across Bike Hill.
{주인공} stood at the bottom of the hill.
Out in the grass, {주인공} %PLAY_ACT%.
The wind scurried off, up and over the hill.
“Huh? Where are you going?”`,
        /* p2 */ `Just then, {주인공} saw the top of the hill past the bike.
{주인공} %APPROACH_ACT%.
The uphill slope stretched up and up.
A tree stood tall at the very top.
“Wow, it’s really far!”
“Can I get all the way up there?”`,
        /* p3 */ `{주인공} pushed the pedals hard.
“One turn, another turn! To the top!”
Ding ding!
But the wheels slid back, and the bell’s ring went quiet.
“Huh? Hey! I’m going backward!”
The bike came to a sudden stop.
“What if I can’t make it up?”`,
        /* p4 */ `{주인공} held the bike tight.
{주인공} squeezed both fists, too.
“I won’t give up!”
“I will get to the top!”
Just then, %HELPER% came over with a big grin.
“Let’s take it step by step, not all at once!”`,
        /* p5 */ `The two of them set off toward the hill again.
But a wide patch of gravel blocked the path.
Bumpity-bump, crunch-crunch!
“Bike, let’s cross nice and slow.”
{주인공} %OBSTACLE_ACT%.
%HELPER% huffed and puffed, pulling the bike over every bump.
“We’re not even halfway across!”`,
        /* p6 */ `Past the gravel, the uphill path began.
{주인공} %MID_ACT%.
“One turn, another turn! To the top!”
The bike slowly went up.
“It’s working, it’s working! It’s going up!”
Just then, {주인공}'s legs started to feel weak.`,
        /* p7 */ `This time, the pedals would not budge at all.
Huff, puff!
{주인공} slid off the bike, all worn out.
“My legs have no strength left.”
“I guess this is it.”
Just then, %HELPER% came and stood right beside {주인공}.
“Don’t just look up there, look right in front of you.”`,
        /* p8 */ `{주인공} hooked pinky fingers with %HELPER%.
“Let’s go together!”
%SOL1_ACT%
Then {주인공} hopped up onto the saddle.
The wheels went around and around.`,
        /* p9 */ `Just then, the air up above turned cool.
{주인공} looked up fast.
“Wow! The tree is right there!”
“One turn, another turn! To the top!”
{주인공} pedaled with spirit.
Finally, {주인공} reached the tree.
“The top! I made it all the way up!”`,
        /* p10 */ `“I did it!”
{주인공} %CELEBRATE_ACT%.
The whole hill spread out wide below.
The breeze came back, soft and gentle.
“Thank you, bike.”
“Let’s climb it together again tomorrow!”`,
      ],
    ],
  },
  magic: {
    0: [
      [ // magic s0A — 마법 숲
        /* p1 */ `A silver mist spread through the magic forest.
{주인공} popped out from between the trees.
{주인공} gathered two whole handfuls of stardust.
“My hands are magic hands!”
{주인공} %PLAY_ACT%.
But one speck of stardust fluttered off into the bushes.`,
        /* p2 */ `Just then, the bushes flickered softly.
“Hmm? Who’s hiding?”
{주인공} %APPROACH_ACT%.
A baby star was curled up quietly in the grass.
Its whole body was grey.
The baby star looked into {주인공}’s eyes and gave one tiny blink of light!`,
        /* p3 */ `“I fell from the sky.”
The baby star sounded grumpy and sad.
{주인공} cupped it gently in both hands.
“Twinkle, twinkle, light up!”
{주인공} blew on it, hoo, hoo, and patted it, pat, pat.
Still, it stayed quiet in those hands.
“Huh? Why won’t it light up?”`,
        /* p4 */ `{주인공} sat snuggled right next to the baby star.
“Don’t worry. I’ll light you up, I promise!”
Then it blinked, blink, blink, two times!
Just then, %HELPER% came through the mist.
And whispered, very softly.
“A star has to be in its spot to light up.”
“Let’s follow the stardust trail!”`,
        /* p5 */ `The three of them followed the stardust trail, step by step.
But the path ahead was full of bouncy mushrooms.
%HELPER% stepped on one first, and boing! Up it bounced.
“Whoa! The path is all bouncy!”
{주인공} %OBSTACLE_ACT%.
The three of them burst into giggles.
“Look, the stardust goes all the way over there!”`,
        /* p6 */ `{주인공} %MID_ACT%.
After a long walk, the three of them reached the biggest tree.
Its top was so high it nearly touched the sky.
All three of them shouted together.
“Twinkle, twinkle, light up!”
Blink, blink, blink! The grey edges gave a little glow.
“That’s three! Now we just need to get up to the sky!”`,
        /* p7 */ `“I want to try flying up!”
The baby star fluttered and floated up a little.
But then, plop, it sank right back down.
“It’s too high!”
The sky was still so far away.
{주인공}'s heart went thump, thump, thump.
%HELPER% whispered softly.
“It’s okay. There must be a way.”`,
        /* p8 */ `{주인공} and %HELPER% looked up at the sky.
“Stardust, light the way!”
The two of them gathered the stardust and blew it up into the sky, whoo.
%SOL1_ACT%
“Goodbye! Be brave!”
{주인공} held both hands tight.
“A little more, just a little more!”`,
        /* p9 */ `The baby star stopped right in the middle of the sky.
“Here! This is my spot!”
{주인공} shouted, loud and clear.
“Twinkle, twinkle, light up!”
All the saved-up blinks burst out at once.
Flash! The night sky lit up with a big, bright smile.`,
        /* p10 */ `“We lit it! We did it!”
{주인공} %CELEBRATE_ACT%.
The baby star twinkled brightly and said hello.
Stardust drifted softly down from the sky.
“Thank you. You’re my very first friends.”
“Let’s twinkle together tomorrow night too!”
{주인공} waved up at the sky for a long, long time.`,
      ],
      [ // magic s0B — 마법 숲
        /* p1 */ `A silver mist drifted softly through the magic forest.
{주인공} gathered a handful of sparkly stardust.
Whoosh! The dust landed right on {주인공}’s nose.
“Achoo! That tickles!”
{주인공} %PLAY_ACT%.
Just then, there was a sniffle from across the forest.`,
        /* p2 */ `A big mushroom was wobbling all by itself.
Sniffle, sniffle. Someone was crying behind it.
{주인공} stopped still.
“Who’s there? Is the mushroom crying?”
{주인공} %APPROACH_ACT%.
A little fairy was hugging a grey star.
“Huh? Why is the star grey?”`,
        /* p3 */ `The little fairy spoke in a tiny voice.
“The starlight went out. I couldn’t keep it safe.”
{주인공} quietly sat down beside the fairy.
“You must feel so sad.”
The fairy’s head drooped low.
“What if it never lights up again?”`,
        /* p4 */ `Just then, %HELPER% came over and spoke.
“Starlight comes back when it hears laughter.”
“Really?” {주인공} jumped right up.
“Let’s find the laughing flowers!”
%HELPER% pointed to the stardust trail.
“Follow me! The laughing flowers are at the end of this trail!”`,
        /* p5 */ `The three of them walked side by side along the stardust.
But the path was covered with bouncy mushrooms.
The moment they stepped on one, boing! Up they flew!
“Whoa! The forest wants to play with us!”
{주인공} %OBSTACLE_ACT%.
“Laughing flowers, just wait a little!”`,
        /* p6 */ `A round clearing opened up in front of the three of them.
It was right where the stardust trail stopped.
“Here it is! Huh?”
There wasn’t a single laughing flower.
Tears welled up in the fairy’s eyes.
{주인공} %MID_ACT%.
“It’s okay. We’ll find them, I promise.”`,
        /* p7 */ `Just then, the fairy burst into tears.
“Waah! I couldn’t keep the starlight safe!”
Drip, drop, the tears made a little puddle.
Even the forest flowers drooped their heads.
%HELPER% said softly.
“It’s okay to cry. We’ll make you laugh, for sure.”`,
        /* p8 */ `{주인공} caught %HELPER%’s eye and gave a little wink.
And {주인공} sat down close beside the fairy.
%SOL1_ACT%
The fairy wiped away the tears with a sniffle.
The corners of the fairy’s lips curled up, just a tiny bit.
“You almost laughed, didn’t you?”`,
        /* p9 */ `{주인공} looked at the stardust in one palm.
“I know! It made me sneeze too!”
Whoosh! The dust landed on the fairy’s nose.
“Oh, it tickles! Ah, ah, achoo!”
The fairy giggled at that big sneeze.
The laughing flowers bloomed, and the grey star lit up, pop!
“The star is shining!”`,
        /* p10 */ `“The magic worked!”
{주인공} %CELEBRATE_ACT%.
The little fairy held up the shining star.
“Thank you! The star is bright again.”
“Let’s laugh together again next time!”
Laughter sparkled all through the silver forest.`,
      ],
    ],
    1: [
      [ // magic s1A — 마법사 탑
        /* p1 */ `Morning sunlight peeked into the wizard’s tower.
{주인공} pushed the round door and stepped inside.
“Whoa! Everything is floating around!”
{주인공} %PLAY_ACT%.
“I’m the tower wizard!”
Just then, from somewhere came a tiny hiccup!`,
        /* p2 */ `Hic! Sniff! The sound came from behind the curtain on the window ledge.
“Huh? Who’s there?”
A little fairy was curled up behind the curtain.
Two tiny bare feet wiggled.
{주인공} %APPROACH_ACT%.
The fairy wiped away a tear.
Hic! There it was again.`,
        /* p3 */ `The fairy spoke, almost crying.
“My hiccups won’t let me make a wish.”
{주인공} puffed up both cheeks and shouted.
“Sparkle, sparkle! Laughter, pop!”
The corners of the fairy’s mouth twitched up.
Just then, hic! The smile hid away again.`,
        /* p4 */ `{주인공} sat down beside the fairy.
“I won’t leave you alone. I’ll make you laugh, I promise!”
Just then, %HELPER% came over.
“There’s a laughter box in the deep room under the tower.”
The fairy looked up quickly.
“Okay! Let’s go find it together!”`,
        /* p5 */ `The three of them went down the stairs one by one.
%HELPER% checked the way up ahead.
But rumble! The stairs turned into a slide.
“Aaah! This tower is a little trickster!”
{주인공} %OBSTACLE_ACT%.
The hiccupping fairy let out a tiny giggle.
“Just a little more!”`,
        /* p6 */ `At the end of the slide was a deep room.
A box on the shelf rattled and shook.
“There it is! The laughter box!”
{주인공} %MID_ACT%.
“Sparkle, sparkle! Laughter, pop pop!”
The hiccups stopped.
But hic! A great big hiccup burst out.`,
        /* p7 */ `Hic! Hic!
With every hiccup, sparkly dust went pop, pop!
The whole room filled up with dust.
“Oh no! The box will get buried!”
The fairy’s eyes filled with tears.
%HELPER% said.
“Let’s put the hiccups to sleep first!”`,
        /* p8 */ `{주인공} and %HELPER% gently sat down next to the fairy.
“Don’t cry, little hiccup. We’ll stay with you.”
%SOL1_ACT%
The hiccups got quieter and quieter.
The last hiccup melted away with a pop.
The sparkly dust slowly settled down.
“There! Now let’s open the laughter box!”`,
        /* p9 */ `{주인공} opened the laughter box just a little.
A feather floated up out of the box.
“Sparkle, sparkle! Laughter, pop pop pop!”
The feather tickled the bottom of the fairy’s feet.
“Eek, that tickles!”
The fairy giggled and giggled.`,
        /* p10 */ `“The magic worked!”
{주인공} %CELEBRATE_ACT%.
Instead of hiccups, the room was full of laughter.
“Thank you! Now I can make my wish.”
The fairy pressed two hands together.
“Please let the three of us laugh together again!”
The three of them smiled big at each other.`,
      ],
      [ // magic s1B — 마법사 탑
        /* p1 */ `Morning came to the wizard’s tower.
{주인공} pushed the round door.
“Wow! Things are floating all around!”
{주인공} %PLAY_ACT%.
“I’m a little wizard!”
Just then, there was a tiny sound.
“What’s that sound?”`,
        /* p2 */ `The sound came from the window.
{주인공} %APPROACH_ACT%.
Zzz, zzz. Zzz, zzz.
In a flowerpot, a wishing flower was fast asleep.
Its bud was shut tight, and its head was bowed low.
“Shh, it’s sleeping!”`,
        /* p3 */ `{주인공} cupped the bud in both hands.
Those fingertips felt warm and cozy.
“Wake up, it’s morning!”
“Hands together, light together, bloom, wishing flower!”
Zzz, zzz.
The bud stayed shut tight.
“How do I wake it up?”`,
        /* p4 */ `{주인공} stayed right by the flowerpot.
“I’ve decided.”
“I’ll stay until it wakes up!”
Just then, %HELPER% came over.
“A wishing flower wakes up in the sunshine.”
“The sun room downstairs is the brightest!”`,
        /* p5 */ `The two of them went to the stairs.
Rattle! The stairs turned into a slide.
“The tower is playing tricks!”
%HELPER% took care of the flowerpot.
{주인공} %OBSTACLE_ACT%.
Zzz. The flower kept right on sleeping.`,
        /* p6 */ `The sun room was bright all over.
{주인공} %MID_ACT%.
“Hands together, light together, bloom, wishing flower!”
Wiggle, wiggle.
The bud opened up just a tiny bit.
“It’s waking up!”
Just then, rumble, it grew dark outside the window.`,
        /* p7 */ `Rumble! Storm clouds covered up the sun.
The sun room went dark.
“Oh no! The sunshine is hiding!”
The bud closed up tight and fell back asleep.
%HELPER% whispered.
“Let’s find the sunshine again!”`,
        /* p8 */ `{주인공} and %HELPER% looked up at the sky.
“Please! I’ll keep the flower safe in my hands!”
%SOL1_ACT%
The clouds melted away, and the window grew bright again.
The bud took a soft little breath.
“It’s stretching!”`,
        /* p9 */ `{주인공} moved the flowerpot into the middle of the sunshine.
Both hands cupped the bud gently.
“Hands together, light together, bloom, wishing flower!”
Swish, pop! It bloomed wide open!
Sunset-colored petals spread out.
A sweet smell filled the whole tower.
“It woke up!”`,
        /* p10 */ `“The magic worked!”
{주인공} %CELEBRATE_ACT%.
Stardust floated up from the petals.
The window ledge sparkled and shone.
“Thank you, wishing flower.”
“I’ll wake you up again tomorrow morning!”`,
      ],
    ],
    2: [
      [ // magic s2A — 반짝 연못
        /* p1 */ `Morning light danced on the clear water of Sparkle Pond.
{주인공} %PLAY_ACT%.
Plop! A water drop jumped up.
“The water answered me!”
Just then, a strange sound came drifting over.
“Fwoo… hsss… fwoo…”
“What’s that sound?”`,
        /* p2 */ `The sound came from the middle of the pond.
{주인공} %APPROACH_ACT%.
On a lily pad, a wishing flower was nodding off, all sleepy.
“Hello?”
“Mmm… five more minutes…”
“The flower is talking in its sleep!”`,
        /* p3 */ `{주인공} scooped up a handful of water.
{주인공} flung it hard, all the way over there.
“Wishing flower, drink up and bloom!”
Splash! The water landed just in front of the flower.
The flower pulled its petals up like a blanket.
“Oh my, it wants to sleep even more?”`,
        /* p4 */ `{주인공} knelt down by the water.
“How do I wake it up?”
Just then, %HELPER% came over.
“Want to hear a little secret?”
“That flower blooms when water touches the middle of its petals.”
“Okay! Let’s find a way to get close!”`,
        /* p5 */ `%HELPER% led the way.
Bubble, bubble! Rainbow bubbles puffed up everywhere.
“The whole path is blocked!”
{주인공} %OBSTACLE_ACT%.
The two of them giggled among the bubbles.
“Flower, wait for us!”`,
        /* p6 */ `{주인공} %MID_ACT%.
At last, {주인공} reached the very edge of the water.
Tap, tap! {주인공} tapped on the water.
Ripples spread out in round little rings.
The lily pad swayed and the petals gave a shiver.
“It worked! But it’s too far away!”`,
        /* p7 */ `The water was deep, with no path to walk on.
“How do we get there?”
{주인공}'s heart went thump, thump, thump.
The flower just kept on snoozing.
%HELPER% grinned and whispered.
“If there’s no path, we can make one!”`,
        /* p8 */ `{주인공} looked at %HELPER%.
“One, two, three!”
%SOL1_ACT%
At last, they reached the lily pad in the middle of the pond.
The wishing flower was right there, so close!
“Now it’s really time to wake it up!”`,
        /* p9 */ `{주인공} tapped on the water, tap, tap.
Ripples spread out gently.
“Wishing flower, drink up and bloom!”
Splash! Water poured right into the middle of the petals.
“Mmm… it’s morning!”
The flower bloomed wide open.
“Wow, the pond is so bright!”`,
        /* p10 */ `“It woke up! It bloomed!”
{주인공} %CELEBRATE_ACT%.
Glitter floated up into the air.
Every ripple sparkled and shone.
The wishing flower smiled and spoke.
“Thank you for waking me up!”
“Let’s make flowers bloom together again!”`,
      ],
      [ // magic s2B — 반짝 연못
        /* p1 */ `Morning light shimmered on Sparkle Pond.
{주인공} tiptoed carefully to the water.
“The water is a mirror!”
{주인공} %PLAY_ACT%.
Just then, boom! A sound rang out.
“Huh? What’s that sound?”`,
        /* p2 */ `Boom, bang! Boom, bang!
The sound came from a big door covered in moss.
{주인공} %APPROACH_ACT%.
{주인공} gently touched the cold door handle.
The handle gave a little shiver.
“Someone must be in there!”`,
        /* p3 */ `“Hey! Is someone out there?”
The gatekeeper shouted from inside the door.
“It’s locked, and I can’t get out!”
{주인공} put both hands together and shouted.
“Knock, knock, knock! Door, oh door, open up!”
The door didn’t budge one bit.
“What do I do?”`,
        /* p4 */ `{주인공} sat down in front of the door.
“I’ll open it for you, I promise!”
Then the door answered, boom, boom.
Just then, %HELPER% came up close.
“If we look closely at the door, we’ll find a way.”
“Okay! Let’s look together!”`,
        /* p5 */ `Just then, bubbles popped up from the water, pop, pop.
Rainbow bubbles covered up the door.
“Oh! The door is hiding!”
“A bubble booped my nose! That tickles!”
{주인공} %OBSTACLE_ACT%.
“Hee hee! They’re tickle bubbles!”`,
        /* p6 */ `{주인공} stood close to the door again.
{주인공} %MID_ACT%.
This time, the two of them shouted together.
“Knock, knock, knock! Door, oh door, open up!”
Clunk! The door rattled, but it stayed shut.
“Huh? Why won’t it open?”`,
        /* p7 */ `The keyhole was stuffed with green moss.
Moss filled the door crack too, so the door wouldn’t move.
“Achoo! My nose is so tickly!”
“How do we open this?”
%HELPER%’s eyes lit up.
“Let’s clear away the moss first!”`,
        /* p8 */ `{주인공} and %HELPER% counted to three side by side.
“One, two, three!”
%SOL1_ACT%
Clunk! The door gave a little shake.
“Yes! It’s going to open now!”
A big “Hooray!” came from inside the door.`,
        /* p9 */ `{주인공} held the door handle with both hands.
The three of them stood in a row and shouted together.
“Knock, knock, knock! Door, oh door, open up!”
Screech.
The big door slowly opened.
“It’s open!”`,
        /* p10 */ `“The magic worked!”
The gatekeeper hopped right out.
“No matter how hard I banged from inside, it wouldn’t work!”
{주인공} %CELEBRATE_ACT%.
“Let’s play together every day now!”
Laughter filled all of Sparkle Pond.`,
      ],
    ],
    3: [
      [ // magic s3A — 하늘 사탕성
        /* p1 */ `Clouds puffed up in front of the candy castle in the sky.
{주인공} gave the candy wall a little tap.
“Wow, it smells like strawberries!”
{주인공} %PLAY_ACT%.
But from somewhere came a tiny sound.`,
        /* p2 */ `Clang! A sound came from the castle gate.
“Huh? What was that?”
{주인공} %APPROACH_ACT%.
The gate was shut tight.
Clang, clang! There it was again.
“Someone must be inside!”`,
        /* p3 */ `{주인공} pushed the gate hard with both hands.
“One, two, three! Open up, candy gate!”
The teasing gate wouldn’t budge.
Only a sweet smell drifted out.
“Hmph! Can’t I do it alone?”`,
        /* p4 */ `{주인공} plopped down in front of the gate.
“I’m still going to open it!”
Just then, %HELPER% quietly came over.
“If two of us shout, maybe the gate will listen.”
“Let’s go around the front yard and try again!”`,
        /* p5 */ `The two of them ran to the front yard.
Huh? The ground was all jelly!
One step, and boing! Up into the air they went.
“My bottom keeps flying to the sky!”
{주인공} %OBSTACLE_ACT%.
“Hee hee! See you again, jelly path!”`,
        /* p6 */ `Back at the gate, the two of them stood tall.
{주인공} %MID_ACT%.
The two of them shouted together.
“One, two, three! Open up, candy gate!”
The gate opened just a crack.
“Shouting together worked!”
Thump, thump! Footsteps came closer and closer from inside.`,
        /* p7 */ `Oh my! A big jelly bear was sitting in front of the gate.
“I heard you and came running, but…”
Grrrumble! The jelly bear’s tummy thundered.
“I’m too hungry to take one more step.”
%HELPER% whispered.
“When a friend is hungry, let’s share some food first.”`,
        /* p8 */ `{주인공} and %HELPER% shouted together.
“Come out, yummy magic!”
%SOL1_ACT%
Munch, munch! The jelly bear gobbled it up in no time.
“Thank you! Full tummy, big muscles!”`,
        /* p9 */ `The jelly bear jumped up, full of energy.
“This time, let’s all three shout!”
“One, two, three! Open up, candy gate!”
Three voices made the gate go boom.
Creeeak! The castle gate swung wide open.
“Wow! Look over there!”`,
        /* p10 */ `“It’s open! The magic worked!”
{주인공} %CELEBRATE_ACT%.
A dazzling candy garden spread out wide.
The three of them picked candies and shared them.
“Thank you, jelly bear! Let’s eat together again!”`,
      ],
      [ // magic s3B — 하늘 사탕성
        /* p1 */ `Clouds puffed up over the candy castle in the sky.
{주인공} put a hand on the candy wall.
“Wow, it’s sweet! It smells like strawberries!”
Then {주인공} %PLAY_ACT%.
“I’m the boss of the candy castle!”
Just then, the light at the top blinked once.`,
        /* p2 */ `Swish, the light at the top went out.
Sniffle, sniffle. Someone was crying, too.
“Huh? Who’s crying?”
{주인공} %APPROACH_ACT%.
A star decoration was trembling.
“The star has turned grey!”`,
        /* p3 */ `The baby star spoke in a tiny voice.
“I’m so sleepy. My light won’t shine.”
{주인공} put both hands together and shouted.
“Hands together, hearts together! Light up, twinkle!”
But the star stayed dark and cold.
Just then, the star’s tummy went growl.
“Huh? What was that sound just now?”`,
        /* p4 */ `{주인공} looked up at the top.
“I won’t leave you alone. I’ll light you up!”
Just then, %HELPER% came over.
“A star’s light goes out when it’s hungry.”
{주인공} asked with sparkling eyes.
“Then can candy be star food?”
“Good idea! Let’s climb up to the top!”`,
        /* p5 */ `On the way, the two of them filled their pockets with candy.
But the front yard was all squishy jelly.
Boing, boing! Every step bounced them up.
“Wow, the ground wants to play with me!”
{주인공} %OBSTACLE_ACT%.
%HELPER% bounced along behind, boing.
“Wall, wait for us! Here we come!”`,
        /* p6 */ `At last, the two of them reached the bottom of the castle wall.
Hands together, they shouted.
“Hands together, hearts together! Light up, twinkle!”
Blink. The starlight came on a little.
“Getting closer worked!”
{주인공} %MID_ACT%.
But the top was still so far away.`,
        /* p7 */ `The candy wall was slippery.
One step up, and slide! Slide again!
“Aaah, I can’t climb up!”
{주인공}'s heart went thump, thump, thump.
“What if the star goes out completely?”
%HELPER% whispered softly.
“There’s always a way. Let’s find it together!”`,
        /* p8 */ `{주인공} looked at %HELPER%.
“Let’s go! One, two, three!”
%SOL1_ACT%
“Wow, the sky is right here!”
The baby star blinked back hello.`,
        /* p9 */ `{주인공} took the candy out of the pockets.
“Here, star food! Eat them one by one.”
The baby star’s cheeks turned rosy pink.
“Hands together, hearts together! Light up, twinkle!”
Flash!
The baby star lit up, so bright!`,
        /* p10 */ `“The magic worked!”
{주인공} %CELEBRATE_ACT%.
Starlight flowed down along the castle wall.
The whole candy castle sparkled and shone.
“Now tell us when you’re hungry, baby star!”
“Okay! Let’s twinkle together tomorrow night too!”`,
      ],
    ],
  },
  nature: {
    0: [
      [ // nature s0A — 시냇가
        /* p1 */ `Trickle, trickle, the stream flowed by.
{주인공} came up to the stone bridge.
{주인공} %PLAY_ACT%.
Splish, splash! A fish splashed in the stream.
Pop! A water drop flew right into the bushes.
Sparkle, sparkle!
“Huh? The bushes just sparkled!”`,
        /* p2 */ `{주인공} %APPROACH_ACT%.
{주인공} gently pushed the grass aside.
“Wow!”
It was a small clover patch.
“Look at all these leaves!”
{주인공}’s heart went pitter-patter.
“Could there be a four-leaf clover here?”`,
        /* p3 */ `{주인공} counted the leaves one by one.
“One, two, three.”
“Huh? Three again.”
{주인공} put both hands together.
“One, two, three, four! Four-leaf, come out!”
Silence.
“Where is number four hiding?”`,
        /* p4 */ `{주인공} plopped down on the grass.
“I won’t get up until a four-leaf comes out!”
Just then, %HELPER% came over.
“There’s a big clover patch across the way.”
Up they jumped!
“Let’s go, quick!”`,
        /* p5 */ `The path across was squishy, squelchy mud.
Squelch! One foot sank right in.
“My foot is gone!”
Heave-ho! Out came the foot.
{주인공} %OBSTACLE_ACT%.
“We made it! Look over there!”`,
        /* p6 */ `At last, they reached the big clover field.
{주인공} %MID_ACT%.
“Louder this time!”
“One! Two! Three! Four! Four-leaf, please come out!”
Three, three, three again!
Just then, behind them — rustle!`,
        /* p7 */ `Rustle, rustle.
The tall grass wrapped around the two of them.
The way back was gone.
“Where are we? There’s no path!”
{주인공}’s heart went boom-boom.
%HELPER% whispered.
“It’s okay. We can find the way again.”`,
        /* p8 */ `{주인공} looked at %HELPER%.
“One, two, three, go!”
%SOL1_ACT%
“This is it!”
“One, two, three…”`,
        /* p9 */ `%HELPER% suddenly stopped still.
“Shh. Look here.”
{주인공} crouched down beside %HELPER%.
In the sunlight, one little leaf swayed.
“One, two, three, four! Four-leaf, come out.”
The leaf answered.
“One, two, three… four!”`,
        /* p10 */ `“Four leaves!”
{주인공} %CELEBRATE_ACT%.
{주인공} gently held the four-leaf clover.
“Thank you, clover.”
The two of them looked at each other and smiled.
“Let’s come back and find more next time!”`,
      ],
      [ // nature s0B — 시냇가
        /* p1 */ `Trickle, trickle! The stream sparkled bright.
{주인공} got to the water’s edge.
“Wow, the water is so clear!”
{주인공} %PLAY_ACT%.
Splish, splash! A fish tickled {주인공}’s toes.
“Ooh, that tickles!”
Just then, a small sound came from far away.`,
        /* p2 */ `Peep! Peep! This time it was loud and clear.
“Who is that? It’s not a fish!”
{주인공} %APPROACH_ACT%.
Up in the tree across the stream, a nest sat at the end of a branch.
The nest was wobbling in the wind, just barely holding on.
“The baby birds are over there!”`,
        /* p3 */ `The wide stream blocked the way.
“How do I get over there?”
Just then, a gust of wind whooshed in.
The nest wobbled this way and that.
“What do I do? Baby birds, hold on tight!”
The only answer was peep, peep, peep.`,
        /* p4 */ `{주인공} crouched by the water.
{주인공} squeezed both fists tight.
“Baby birds, I’ll keep you safe!”
Just then, %HELPER% came over and said,
“There’s a stone bridge over there! Let’s go to the tree together!”
{주인공} jumped right up.
“Okay, let’s go!”`,
        /* p5 */ `{주인공} hopped across the stone bridge, one stone at a time.
But then a squishy, soggy mud puddle appeared.
Squelch! {주인공}’s foot sank right in.
“Yikes, the mud is pulling my foot!”
Heave-ho! {주인공} pulled it free and %OBSTACLE_ACT%.
%HELPER% followed close behind.
“The tree is just a little farther!”`,
        /* p6 */ `At last, {주인공} and %HELPER% reached the big tree wrapped in vines.
Peep, peep! Two baby birds were crying.
The mother bird was nowhere to be seen.
“Baby birds! Wait just a little longer!”
{주인공} %MID_ACT%.
%HELPER% looked up at the nest with worry.
“Oh no! It’s wobbling again!”`,
        /* p7 */ `Whoosh! The wind shook the whole tree.
The nest tipped over.
A baby bird almost slid right out!
“No, don’t fall!”
{주인공}'s heart went thump, thump, thump.
%HELPER% shouted.
“Now! It’s our turn to help!”`,
        /* p8 */ `“Let’s save the nest!”
{주인공} looked at %HELPER% and nodded.
%SOL1_ACT%
The nest did not tip anymore.
“Just a little more!”`,
        /* p9 */ `Slowly, the wind calmed down.
%HELPER% checked the nest carefully.
{주인공} held the wobbly side steady.
“Phew, we did it!”
“Baby birds, you’re okay now! I’m so glad!”
Peep, peep! At last, a brave little answer came back.`,
        /* p10 */ `“We saved the nest!”
{주인공} %CELEBRATE_ACT%.
Just then, the mother bird came fluttering down.
Tweet, tweet! She wrapped her wings around the baby birds.
“Thank you for keeping my babies safe!”
“Baby birds, I’ll keep you safe next time, too!”
The stream went trickle, trickle, and sparkled bright.`,
      ],
    ],
    1: [
      [ // nature s1A — 꽃밭
        /* p1 */ `Whoosh! The wind blew through the flower field.
{주인공} stood at the narrow flower path.
“Look at all the flowers!”
{주인공} %PLAY_ACT%.
Flutter! A butterfly brushed {주인공}’s nose.
“Achoo!”
Just then, something sparkled right by {주인공}’s feet.`,
        /* p2 */ `Just then, a tiny flower by both feet caught {주인공}’s eye.
{주인공} %APPROACH_ACT%.
The little flower kept its petals shut tight.
“Huh? Why aren’t you blooming?”
{주인공} took a good look, nose right up close.
“Shh! Maybe it’s fast asleep.”`,
        /* p3 */ `{주인공} softly shook the little flower.
“One, two, three! Wake up, little flower!”
The petals didn’t move at all.
“Then I’ll whisper! Wake up now!”
Still, the petals would not open. Not at all.
“You sleepyhead!”`,
        /* p4 */ `{주인공} sat on the grass and made a fist.
“Just you wait, I will make it bloom!”
Just then, %HELPER% came over.
“That flower blooms when the wish flower wakes up.”
“The wish flower is deeper in the garden.”
{주인공} jumped up.
“Wish flower, wait for us!”`,
        /* p5 */ `The two of them went into the narrow flower path.
Just then, the path turned all white.
Poof! Dandelion seeds filled the air all around.
“Yikes! I can’t see!”
{주인공} %OBSTACLE_ACT%.
Finally, the flower path came into view again.
“Yes, we’re almost there!”`,
        /* p6 */ `At last, the two of them reached the deep part of the flower garden.
Right in the middle stood a great big wish flower.
“Wow, it’s so big!”
{주인공} %MID_ACT%.
“One, two, three! Wish flower, wake up!”
The petals still stayed shut tight.
“Huh? Can’t it hear me?”`,
        /* p7 */ `The petals didn’t move at all.
“Was I too quiet? Wake uuup!”
Still, everything stayed quiet.
The evening sun dipped down low.
{주인공}'s heart went thump, thump!
%HELPER% whispered.
“Every flower likes something different.”`,
        /* p8 */ `{주인공} and %HELPER% sat side by side next to the wish flower.
“Let’s find out what you like.”
%SOL1_ACT%
“Oh! It moved!”
A rosy light peeked out between the petals.
{주인공} held still, hardly breathing.`,
        /* p9 */ `{주인공} put both hands together.
“One, two, three! Wish flower, wake up!”
Swoosh! The petals opened wide.
“It’s blooming!”
A sweet smell filled the air.
The whole flower garden lit up.`,
        /* p10 */ `“We woke it up!”
{주인공} %CELEBRATE_ACT%.
The wish flower swayed softly.
The sweet smell floated all the way down the flower path.
Over there, the little flower unfolded its petals too.
“Thank you, wish flower. Let’s smell the flowers together tomorrow!”`,
      ],
      [ // nature s1B — 꽃밭
        /* p1 */ `Whoosh! The wind blew through the flower field.
{주인공} stepped into the flower field.
“Wow, there are so many flowers!”
{주인공} %PLAY_ACT%.
Flutter, flutter! A butterfly brushed {주인공}’s nose.
Rustle! A sound came from the bushes.
“What was that?”`,
        /* p2 */ `A light blinked between the bushes.
“Huh? Could it be a firefly?”
{주인공} %APPROACH_ACT%.
{주인공}’s heart went pit-a-pat.
A tiny yellow light, as small as a pea, blinked and blinked!
When {주인공} gently reached out, the light quickly hid away.
“Where did it go?”`,
        /* p3 */ `{주인공} sat down in front of the bushes.
“Firefly, I won’t scare you.”
Blink! The light twinkled again.
{주인공} felt so glad and shouted out loud.
“Hello! Come play with me!”
The light was startled and quickly hid away.
“Was my voice too loud?”`,
        /* p4 */ `{주인공} squeezed both fists tight.
“Still, I really want to meet the firefly!”
Just then, %HELPER% quietly came over.
“It’s too bright here. Fireflies like the shade.”
{주인공} stood up bravely.
“Okay, let’s go to the shade!”`,
        /* p5 */ `The two of them went into the narrow flower path.
Dandelion seeds floated and swayed in the air.
A white cloud of seeds blocked the path.
{주인공}’s nose felt all tickly.
“Achoo!”
Then {주인공} %OBSTACLE_ACT%.
“We made it through!”`,
        /* p6 */ `At last, the two of them reached the inside of the flower garden.
A light blinked under a leaf.
{주인공} %MID_ACT%.
This time, {주인공} called very softly.
“Hello, it’s me again.”
Twinkle! The light peeked out from behind the leaf.
{주인공} took a happy step closer.`,
        /* p7 */ `Oh no! The light hid deeper behind the leaf.
It didn’t come out, even after waiting.
“Maybe we were too scary...”
{주인공}'s heart went thump, thump, thump.
Just then, %HELPER% whispered quietly.
“We have to be gentle with shy ones.”
“Gentle... okay, let’s try!”`,
        /* p8 */ `{주인공} and %HELPER% looked at each other and nodded.
“Now, it’s our turn.”
%SOL1_ACT%
Blink, blink! The light answered softly.
{주인공} stayed still and waited.`,
        /* p9 */ `{주인공} gently opened one hand.
“Don’t be scared now. Want to hop on?”
“One, two, three!”
Softly, softly! The firefly landed on {주인공}’s hand.
The little yellow light twinkled and lit up {주인공}’s hand.
“We met! I’m so glad!”`,
        /* p10 */ `Little lights lit up one by one in the flower garden.
Whirr! The firefly flew up and said hello.
{주인공} %CELEBRATE_ACT%.
The flower garden twinkled and glowed.
“Nice to meet you, firefly.”
“Let’s twinkle together tomorrow night too.”`,
      ],
    ],
    2: [
      [ // nature s2A — 큰 나무
        /* p1 */ `Rustling sounds filled the space under the tree.
“Wow! What a big tree!”
{주인공} %PLAY_ACT%.
The autumn wind blew, and the leaves fluttered up, up into the sky.
“It’s snowing! Leaf snow!”
Just then, something sparkled at {주인공}’s toes.
“Huh? What’s that?”`,
        /* p2 */ `The sparkly thing was a bright red maple leaf.
“Wow!”
{주인공} %APPROACH_ACT%.
Looking closely, yellow leaves and orange leaves were gathered there too.
Each leaf was as big as {주인공}’s hand and so lovely.
“They’re so colorful and pretty!”`,
        /* p3 */ `{주인공} picked out only the pretty leaves and counted them.
“One leaf, two leaves, three leaves.”
“Yes! I’ll make a wonderful leaf crown with these!”
Crunch! But the rest were crunchy and broke as soon as {주인공} grabbed them.
Even laid out in a circle, there were not enough leaves.
“Autumn leaves! Where can I find more pretty ones?”`,
        /* p4 */ `{주인공} sat down glumly on a tree root.
“I really want to make a wonderful crown…”
Just then, hop! %HELPER% appeared.
“There are lots of pretty leaves piled up back there! Want to come along?”
{주인공} tucked the three leaves into a pocket and jumped right up.
“Yes! Let’s go!”`,
        /* p5 */ `The two of them walked down the colorful forest path.
Plop! {주인공}’s foot disappeared into the leaves.
“Whoa! I can’t see my foot!”
{주인공} pulled the foot free and %OBSTACLE_ACT%.
Rustle, rustle! The two of them giggled and giggled.
“It’s that way! We’re almost there!”`,
        /* p6 */ `At last, the two of them reached the big pile of fallen leaves.
{주인공} picked out the pretty leaves.
“One leaf, two leaves… ten leaves already!”
{주인공} %MID_ACT%.
“Autumn leaves, gather up just a little more!”
Just then, whoosh! A cold autumn wind blew in.`,
        /* p7 */ `Whoosh, whoosh!
The autumn wind grew stronger and stronger.
All the gathered leaves flew up and away.
“No! Leaves, don’t go!”
%HELPER% shouted out loud.
“Let’s catch the flying leaves!”`,
        /* p8 */ `{주인공} and %HELPER% chased the flying leaves and stretched their hands way up.
%SOL1_ACT%
“Got you! One leaf, two leaves… six leaves!”
But that was still not nearly enough for a crown.
“What should we do? We need more leaves!”`,
        /* p9 */ `Just then, %HELPER% pointed to a corner under the tree.
“Look here! The autumn wind gathered up all the leaves!”
“Leaves, there you are!”
The pretty leaves were piled up in a soft, fluffy heap.
{주인공} took the three leaves from the pocket too and wove them all in a circle.
“Wow, the wonderful crown is all done!”`,
        /* p10 */ `{주인공} put on the finished crown and %CELEBRATE_ACT%.
“Thank you, autumn leaves.”
%HELPER% smiled brightly.
“Let’s make a crown together again next fall!”
“Yes! It’s a promise!”
The autumn wind swayed the leaves, swish, swish.`,
      ],
      [ // nature s2B — 큰 나무
        /* p1 */ `Rustle, rustle.
{주인공} came to the big tree.
“Wow! It could touch the clouds!”
{주인공} %PLAY_ACT%.
Crunch, crunch, the red maple leaves flew high.
“It’s leaf snow!”
A small sound came from somewhere.`,
        /* p2 */ `The sound came from a small hole in the tree.
“Sniffle, sniffle… hoot…”
“Who’s crying?”
{주인공} %APPROACH_ACT%.
“Is someone there?”
Inside the hole was dark and quiet.`,
        /* p3 */ `{주인공} slipped a hand into the hole.
“Ah!”
The hole was too narrow.
No matter how far {주인공} stretched, the fingers couldn’t reach.
“Just wait a bit! I’ll help you for sure!”
Instead of an answer, the crying only got louder.`,
        /* p4 */ `{주인공} sat by the tree roots and spoke.
“Don’t cry. I’ll save you for sure!”
Just then, hop! %HELPER% appeared.
“I heard the crying. There’s a low hole in the back!”
The two of them bravely ran down the back path.`,
        /* p5 */ `The colorful leaf path was soft and fluffy.
Poof! %HELPER% disappeared into the leaves.
“Huh? Where did you go?”
{주인공} %OBSTACLE_ACT%.
“Boo!” %HELPER% popped out.
The two of them giggled.`,
        /* p6 */ `At last, the two of them reached the back hole.
{주인공} %MID_ACT%.
“Hello? We’re here!”
There was no answer.
In the fluffy leaves was a baby owl.
Its little body shook and shook.`,
        /* p7 */ `“Sniffle, sniffle…”
“I lost my mom….”
The baby owl curled up tight.
Tears filled its eyes.
Its scared feathers stood up.
%HELPER% whispered softly.
“Let’s warm up its scared heart first.”`,
        /* p8 */ `{주인공} and %HELPER% tiptoed close.
“Shh.”
%SOL1_ACT%
“Let’s find your mom!”
The three of them shouted together.
“Mom Owl! Where are you?”`,
        /* p9 */ `Just then, %HELPER% stopped in their tracks.
“Wait! I hear something up there!”
“Hoot! Hoot!”
At last, an answer came from the high branch.
{주인공} looked up between the branches.
“Found her! It’s the mom owl!”`,
        /* p10 */ `The baby owl fluttered up high.
It snuggled into its mom.
“We did it!”
{주인공} %CELEBRATE_ACT%.
The baby owl waved its wings, safe and happy.
“Goodbye! We’ll help again next time!”`,
      ],
    ],
    3: [
      [ // nature s3A — 단풍 언덕
        /* p1 */ `{주인공} reached the top of Maple Hill.
“Wow! It’s red all over!”
{주인공} %PLAY_ACT%.
{주인공} tossed a bunch of leaves into the air.
“It’s snowing, red snow!”
Rustle! A little sound came from somewhere.`,
        /* p2 */ `Just then, one spot in the leaves wiggled and wiggled.
{주인공} stopped right away.
“Something just wiggled right there!”
{주인공} %APPROACH_ACT%.
A pointy spike peeked through the leaves.
“Who are you?”`,
        /* p3 */ `{주인공} got down low and moved the leaves.
The pile of leaves rustled and wriggled, like it was stuck.
“It’s okay, I’ll help you!”
But no matter how much {주인공} cleared, the leaves never ended.
“Can you hear me?”
There was no answer.
“What do I do? I can’t reach!”`,
        /* p4 */ `{주인공} clasped both hands tight.
“I will find you, no matter what!”
Just then, %HELPER% popped up with a hop.
“Hedgehogs slide down deep into the pile, you know.”
“So if we go down, can we meet it?”
“Yes! Let’s go together!”`,
        /* p5 */ `The two of them went down the hill.
Poof! {주인공}’s foot sank into the leaves.
“Whoa! Where did my foot go?”
{주인공} %OBSTACLE_ACT%.
The two of them giggled as they cleared the path.
“We’re almost there!”`,
        /* p6 */ `At the bottom of the hill lay a big leaf pile.
“Hey! Are you in there?”
There was no answer.
{주인공} %MID_ACT%.
A tiny nose peeked out.
“A hedgehog!”
Whoosh! The autumn wind came.`,
        /* p7 */ `Whoosh, whoosh!
The autumn wind heaped the leaves up high.
The tiny nose disappeared.
“Oh no! It’s buried even deeper!”
%HELPER% stayed right by {주인공}’s side.
“It’s okay, let’s get it out softly, together.”`,
        /* p8 */ `{주인공} and %HELPER% sat down close to the pile of leaves.
“Gently, so it won’t get scared!”
%SOL1_ACT%
“Phew, it’s out!”
The hedgehog blinked its eyes open.`,
        /* p9 */ `{주인공} crouched down next to the hedgehog.
“Were you scared? It’s okay.”
{주인공} took the leaves off its spikes, one by one.
The hedgehog stretched out wide.
It touched {주인공}’s hand with its nose, boop!
“Did you just answer me?”`,
        /* p10 */ `“We saved the hedgehog!”
{주인공} %CELEBRATE_ACT%.
The hedgehog spun around happily.
“I’ll come back! Let’s play together next time!”
Pop! A red leaf dropped from its spikes.`,
      ],
      [ // nature s3B — 단풍 언덕
        /* p1 */ `Rustle, rustle, the dry leaves shook.
{주인공} stood on the leaf hill.
{주인공} %PLAY_ACT%.
Tossed the leaves up to the sky.
“It’s snowing, red snow!”
Swish, swish, a leaf sound came from the top of the hill.
“Huh? What’s that?”`,
        /* p2 */ `A yellow light sparkled at the top of the hill.
“Oh? Look over there!”
{주인공} %APPROACH_ACT%.
Through the branches, a golden tree peeked out.
Every single leaf was gold.
“Wow, so bright!”`,
        /* p3 */ `{주인공} ran pitter-patter toward the sparkly tree.
“Wait for me, gold tree!”
But {주인공}’s foot sank into the leaves, plop!
Plop, again!
Swoosh, down went {주인공}, bump on the bottom!
“There are too many leaves!”`,
        /* p4 */ `{주인공} crouched down on the hill path.
“But I’ll still bravely climb to the top!”
Just then, %HELPER% popped out of the bushes.
“I know the rocky path! Follow me!”
“Really? Great, let’s go!”`,
        /* p5 */ `The two of them hopped along the rocky path.
But the leaves were piled up high again.
{주인공} went plop, and %HELPER% went plop!
“Where did my foot go?”
Then {주인공} %OBSTACLE_ACT%.
The two of them giggled.
“Off we go!”`,
        /* p6 */ `The gold tree is right there!
A big hollow full of leaves blocked the path.
{주인공} %MID_ACT%.
“Gold tree, here we come!”
One step, plop!
{주인공}’s foot sank right down again.
“Uh-oh, what’s going on?”`,
        /* p7 */ `Plop, plop, every step sank deeper and deeper.
Across the hollow, the golden tree shimmered.
“How do we get across?”
Just then, %HELPER% grinned and whispered.
“If we can’t walk, there must be another way!”
“Another way?”`,
        /* p8 */ `{주인공} and %HELPER% looked at each other and nodded.
%SOL1_ACT%
When they looked back, the hollow was far behind.
The gold light danced right before their eyes.
“We’re almost there!”`,
        /* p9 */ `{주인공} bravely climbed the last slope.
One step, two steps, and at last, the top!
“Gold tree, we’re here!”
Sparkle!
All the gold leaves shone at once.
“The tree answered!”`,
        /* p10 */ `“Wow! A real golden tree!”
{주인공} %CELEBRATE_ACT%.
One gold leaf floated softly into {주인공}’s hand.
“Thank you, gold tree.”
“We’ll come back together next year!”
The golden tree sparkled on and on.`,
      ],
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
