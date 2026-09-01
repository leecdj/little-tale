# 영어 챗 **카드** 보고 (en)

카드 823장(1984줄)을 보고 **532건**을 고쳤다(되돌림 13건).

자 = 카드 계약(`chatKind.ts` KIND_CONTRACT) + 이 공정의 네 가지: 틀린 낱말 · 비문 · 사라진 소리말 · 네 필드 불일치.
🔴 이 공정은 `audit_chat_voice`와 **계약이 반대**다 — 카드 `qFrag`·`value`는 주어가 없어야 프레임에 꽂힌다.

🔴 **이 표는 «모델이 낸 것»의 기록이지 최종 상태가 아니다.** 아래 ⚠️ 표시된 줄은
검수 뒤 되돌리거나 다시 고쳤다 — 지금 라이브에 나갈 값은 언제나 `en.json`이 정본이다.

| 종류 | 키 | 한국어 | 전 | 후 | 왜 |
|---|---|---|---|---|---|
| display | `family.explore.0.a.display` | 🧸 곰인형을 살펴보자! | 🧸 Let's check the teddy bear! | **🧸 Let's pull the teddy bear!** | display와 value가 다른 동작 |
| display | `family.ep0.rest0.a.display` | 🧸 먼지를 폭폭 털어 주자! | 🧸 Let's dust it off! | **🧸 Let's dust it off — puff puff!** | 폭폭 소실 |
| display | `family.ep0.rest0.b.display` | 🎂 파티 자리에 앉혀 주자! | 🎂 Let's sit it at the party! | **🎂 Let's sit the teddy bear at the party!** | 목적어 소실 및 불일치 |
| display | `family.ep0.bye1.a.display` | 🧸 이마를 콩 맞대고 인사하자! | 🧸 Let's touch heads and say goodbye! | **🧸 Let's touch heads with a boop and say goodbye!** | 콩 소실 |
| value | `family.ep0.bye1.a.value` | 이마를 콩 맞대고 인사하기 | touched heads and said goodbye | **touched heads with a boop and said goodbye** | 콩 소실 |
| display | `family.ep1.mid1.a.display` | 🧺 바구니로 받치자! | 🧺 Catch it with a basket! | **🧺 Support it with a basket!** | 받치기와 잡기 불일치 |
| value | `family.ep1.mid1.a.value` | 바구니로 받치기 | caught it with the basket | **supported it with the basket** | 받치기와 잡기 불일치 |
| value | `family.ep1.rest1.a.value` | 포근한 담요 덮어 주기 | covered with a soft blanket | **covered them with a soft blanket** | 관사 없는 비문 |
| display | `family.ep1.bye1.a.display` | 🐯 앞발을 흔들어 주자! | 🐯 Wiggle its front foot! | **🐯 Wiggle its front foot — wiggle wiggle!** | 살랑살랑 소실 |
| value | `family.ep1.bye1.a.value` | 앞발 살랑살랑 흔들어 주기 | wiggled its front foot | **wiggled its front foot wiggle wiggle** | 살랑살랑 소실 |
| display | `family.ep2.mid1.b.display` | 🦘 폴짝 뛰어서 눌러 보자! | 🦘 Jump up and try pressing it! | **🦘 Hop up and try pressing it!** | 폴짝 소실 |
| value | `family.ep2.mid1.b.value` | 폴짝 뛰어올라 누르기 | jumped up and pressed | **hopped up and pressed** | 폴짝 소실 |
| display | `family.ep2.rest0.a.display` | 👀 어디로 가는지 바라보자! | 👀 Watch where it goes! | **👀 Let's follow it with our eyes!** | 바라보자와 따라가기가 어긋남 |
| value | `family.ep2.rest0.a.value` | 무당벌레 눈으로 따라가기 | followed the ladybug with my eyes | **followed it with my eyes** | 바라보자와 따라가기가 어긋남 |
| display | `family.ep2.rest1.a.display` | 🍬 주머니에 쏙 넣어 두자! | 🍬 Put it in the pocket! | **🍬 Put it in my pocket!** | 관사 없는 비문 |
| value | `family.ep2.rest1.a.value` | 사탕 주머니에 넣기 | put candy in the pocket | **put candy in my pocket** | 관사 없는 비문 |
| value | `family.ep2.rest1.b.value` | 사탕 바로 입에 넣기 | put candy in my mouth | **ate the candy right away** | 사탕을 먹는 행동이 서로 다르게 표현됨 |
| display | `family.ep2.bye1.a.display` | 🙇 허리를 굽혀 꾸벅 인사하자! | 🙇 Bow and say goodbye! | **🙇 Bow and say goodbye — bow-bow!** | 꾸벅 소실 |
| value | `family.ep2.bye1.a.value` | 허리 굽혀 꾸벅 인사하기 | bowed and said goodbye | **bowed and said goodbye — bow-bow** | 꾸벅 소실 |
| display | `family.explore.3.b.display` | ✨ 창밖을 보자! | ✨ Let's look outside the window! | **✨ Let's look outside!** | 창밖을 보자와 창밖 별을 올려다보기의 불일치 |
| value | `family.explore.3.b.value` | 창밖 별을 올려다보기 | looked up at the stars outside | **looked outside** | 창밖을 보자와 창밖 별을 올려다보기의 불일치 |
| display | `family.ep3.obstacle.a.display` | 🪶 깃털을 후 불자! | 🪶 Blow the feathers away! | **🪶 Blow the feathers away — whoosh!** | 후 소실 |
| value | `family.ep3.obstacle.a.value` | 깃털을 후 불며 지나가기 | blew the feathers away | **blew the feathers away with a whoosh** | 후 소실 |
| display | `family.ep3.obstacle.b.display` | 🖐️ 깃털을 톡톡 날리자! | 🖐️ Tap the feathers away! | **🖐️ Tap tap the feathers away!** | 톡톡 소실 |
| value | `family.ep3.obstacle.b.value` | 깃털을 톡톡 날리며 지나가기 | tapped the feathers away | **tap-tapped the feathers away** | 톡톡 소실 |
| display | `family.ep3.mid1.a.display` | 🔍 돋보기로 자세히 보자! | 🔍 Look closely with a glass! | **🔍 Look closely with a magnifying glass!** | 돋보기는 magnifying glass |
| value | `family.ep3.mid1.a.value` | 돋보기로 자세히 보기 | looked closely with a glass | **looked closely with a magnifying glass** | 돋보기는 magnifying glass |
| value | `family.ep3.rest0.a.value` | 별 조각 손에 쥐고 있어 보기 | held the star piece in my hand | **held the star piece in my hand and stayed still** | value에 'stay still' 없음 |
| display | `family.ep3.rest1.b.display` | ✨ 손으로 살살 닦아 주자! | ✨ Wipe it with our hand! | **✨ Wipe the star piece gently!** | 별 조각을 닦는 동작이 손으로 닦는 동작과 어긋남 |
| value | `family.ep3.rest1.b.value` | 별 조각 살살 닦아 주기 | wiped the star piece | **wiped the star piece gently** | 별 조각을 닦는 동작이 손으로 닦는 동작과 어긋남 |
| display | `family.goal.0.display` | 🎉 강아지 생일 파티를 열자! | 🎉 Let's have a puppy party! | **🎉 Let's throw a surprise party!** | 강아지 파티와 깜짝 파티가 어긋남 |
| label | `family.goal.1.label` | 곰인형 구하기 | Teddy Help | **Get Teddy Bear** | label과 나머지가 어긋남 |
| value | `family.goal.1.value` | 곰인형을 구해 주기 | helped the teddy bear | **got the teddy bear** | label과 나머지가 어긋남 |
| label | `family.goal.3.label` | 간식 배달 | Snack Time | **Snack Delivery** | label과 나머지가 어긋남 |
| label | `family.goal.5.label` | 무당벌레 구하기 | Ladybug Help | **Upside-Down Ladybug Help** | 뒤집힌 무당벌레를 돕는 내용 |
| display | `family.goal.5.display` | 🐞 무당벌레를 구해 주자! | 🐞 Let's help the ladybug! | **🐞 Let's help the upside-down ladybug!** | 뒤집힌 무당벌레를 돕는 내용 |
| qFrag | `family.goal.6.qFrag` | 별님에게 소원을 빌어 볼까 | make a wish to the star | **wish on a star** | label과 나머지가 어긋남 |
| value | `family.goal.6.value` | 별님에게 소원을 빌기 | made a wish to the star | **wished on a star** | label과 나머지가 어긋남 |
| display | `family.goal.7.display` | ⭐ 별 조각을 살펴보자! | ⭐ Let's look at the star piece! | **⭐ Let's find the secret of the star piece!** | label과 나머지가 어긋남 |
| display | `family.helper.0.display` | 👩 엄마랑 같이 하자! | 👩 Let's do it with Mom! | **👩 Let's hold hands with Mom!** | 손잡기 언급이 없음 |
| value | `family.helper.0.value` | 다정한 엄마랑 함께 하기 | did it with kind Mom | **held hands with kind Mom** | 손잡기 언급이 없음 |
| display | `family.helper.1.display` | 👨 아빠랑 같이 하자! | 👨 Let's do it with Dad! | **👨 Let's ride on Dad's shoulders!** | 목말 타기는 소실 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| value | `family.helper.1.value` | 든든한 아빠랑 함께 하기 | did it with strong Dad | **rode on Dad's shoulders and did it together** | 목말 타기는 소실 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| display | `family.cs0.s1.display` | 🛋️ 소파 뒤로 살금살금 숨자! | 🛋️ Tiptoe behind the sofa! | **🛋️ Tiptoe quietly behind the sofa!** | 살금살금 소실 |
| display | `family.cs4.s0.display` | 🤫 엄마랑 살금 잡자! | 🤫 Let's tiptoe with Mom! | **🤫 Let's tiptoe quietly with Mom!** | 살금살금 소실 |
| value | `family.cs4.s0.value` | 엄마랑 살금살금 잡기 | tiptoed with Mom | **tiptoed quietly with Mom** | 살금살금 소실 |
| display | `family.cs6.s3.display` | 🐾 강아지랑 발소리로 세자! | 🐾 Count with puppy steps! | **🐾 Count with puppy steps — patter patter!** | 발소리 의성어 소실 |
| value | `family.cs6.s3.value` | 강아지랑 발소리로 시간 세기 | counted time with puppy steps | **counted time with puppy steps — patter patter** | 발소리 의성어 소실 |
| display | `family.cs8.s2.display` | 🍃 강아지랑 잎으로 덮어 보자! | 🍃 Let's cover them with leaves with the puppy! | **🍃 Let's cover them with the leaves with the puppy!** | 관사 없는 비문 |
| value | `family.cs8.s2.value` | 강아지랑 잎사귀로 덮기 | covered them with leaves with the puppy | **covered them with the leaves with the puppy** | 관사 없는 비문 |
| value | `family.cs9.s0.value` | 강아지랑 인사하기 | waved to the puppy | **waved hello to the puppy** | 인사 방식이 어긋남 |
| display | `family.cs9.s2.display` | 🎾 공을 데굴데굴 굴리자! | 🎾 Roll a ball! | **🎾 Roll the ball to the puppy!** | 의성어 소실 · 강아지에게 공을 굴리는 내용 |
| value | `family.cs9.s2.value` | 강아지랑 말랑 공을 굴리기 | rolled a ball to the puppy | **rolled the ball to the puppy** | 의성어 소실 · 강아지에게 공을 굴리는 내용 |
| qFrag | `family.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | jump for joy | **do a hop-hop jump for joy** | 폴짝폴짝 소실 |
| value | `family.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | jumped for joy | **did a hop-hop jump for joy** | 폴짝폴짝 소실 |
| value | `family.celebrate.2.value` | 짝 소리 나게 하이파이브하기 | gave a high five | **gave a loud high five** | 짝 소실 |
| qFrag | `family.rest.1.qFrag` | 이불 속에 쏙 들어가 볼까 | go under the blanket | **go snuggly under the blanket** | 쏙 소실 |
| display | `family.rest.1.display` | 🛏️ 이불 속에 쏙 들어가자! | 🛏️ Let's go under the blanket! | **🛏️ Let's go snuggly under the blanket!** | 쏙 소실 |
| value | `family.rest.1.value` | 이불 속에 쏙 들어가 쉬기 | went under the blanket to rest | **went snuggly under the blanket to rest** | 쏙 소실 |
| label | `family.rest.2.label` | 꼭 껴안기 | Hugging tight | **Big Hug** | label과 나머지가 어긋남 |
| display | `family.rest.2.display` | 🤗 꼭 껴안고 쉬자! | 🤗 Let's hug and rest! | **🤗 Let's give a big hug and rest!** | label과 나머지가 어긋남 |
| value | `family.rest.2.value` | 꼭 껴안고 쉬기 | gave a big hug to rest | **gave a big hug and rested** | label과 나머지가 어긋남 |
| display | `family.cs6.s2.display` | 👏 아빠랑 손뼉으로 세자! | 👏 Count with claps with Dad! | **👏 Count time with claps with Dad!** | 관사 없는 비문 |
| display | `family.cs10.s0.display` | 🔦 할머니랑 손전등 켜자! | 🔦 Turn on the light with Grandma! | **🔦 Turn on the flashlight with Grandma!** | 손전등은 flashlight |
| value | `family.cs10.s0.value` | 할머니랑 손전등을 비추기 | shone the light with Grandma | **shone the flashlight with Grandma** | 손전등은 flashlight |
| display | `family.cs10.s1.display` | 🌬️ 엄마랑 후~ 입김 불자! | 🌬️ Blow with Mom! | **🌬️ Blow with Mom — whoo!** | 후 소실 |
| value | `family.cs10.s1.value` | 엄마랑 입김을 후 불기 | blew with Mom | **blew with Mom — whoo** | 후 소실 |
| value | `family.cs10.s2.value` | 할머니랑 별 이야기를 읽기 | read a star story with Grandma | **told a star story with Grandma** | 들려주자와 읽기가 어긋남 |
| display | `family.cs11.s1.display` | 🗣️ 엄마한테 읽어 달라 하자! | 🗣️ Let's ask Mom to read it! | **🗣️ Let's read with Mom!** | display와 value의 동작이 다름 |
| display | `family.cs11.s3.display` | 🥛 엄마랑 우유를 먼저 마시자! | 🥛 Let's drink milk with Mom first! | **🥛 Let's drink warm milk with Mom first!** | 우유의 온도 불일치 |
| qFrag | `family.advance.2.qFrag` | 양말 스케이트로 슝 가 볼까 | slide with sock skates | **zoom with sock skates** | 슝 소실 |
| display | `family.advance.2.display` | 🧦 양말 스케이트로 슝! | 🧦 Let's slide with sock skates! | **🧦 Zoom with sock skates!** | 슝 소실 |
| value | `family.advance.2.value` | 양말 스케이트로 미끄러져 가기 | slid with sock skates | **zoomed with sock skates** | 슝 소실 |
| display | `family.ep0.obstacle.a.display` | 🧦 양말 벗고 맨발로 콩콩! | 🧦 Take off socks and tiptoe! | **🧦 Take off socks and tiptoe hop-hop!** | 콩콩 소실 |
| value | `family.ep0.obstacle.a.value` | 양말 벗고 맨발로 건너기 | took off socks and tiptoed across | **took off socks and tiptoed hop-hop across** | 콩콩 소실 |
| display | `family.ep0.obstacle.b.display` | 🐧 펭귄처럼 뒤꿈치로 쫑쫑! | 🐧 Waddle like a penguin! | **🐧 Waddle like a penguin — waddle waddle!** | 쫑쫑 소실 |
| display | `family.ep1.obstacle.a.display` | ❄️ 그릇에 담자! | ❄️ Put it into the bowl! | **❄️ Tap tap, put it into the bowl!** | 톡톡 소실 |
| value | `family.ep1.obstacle.a.value` | 톡톡 잡아 그릇에 담기 | put it into the bowl | **tapped it in and put it into the bowl** | 톡톡 소실 |
| display | `family.ep1.obstacle.b.display` | 👻 유령처럼 휘휘 잡자! | 👻 Grab it like a ghost! | **👻 Swish swish, grab it like a ghost!** | 휘휘 소실 |
| value | `family.ep1.obstacle.b.value` | 유령처럼 휘저어 잡기 | grabbed it like a ghost | **swish swish, grabbed it like a ghost** | 휘휘 소실 |
| display | `family.ep2.obstacle.a.display` | 💦 첨벙첨벙 뛰어가자! | 💦 Splash through the water! | **💦 Splash splash through the water!** | 의성어 소실 · display와 value의 불일치 |
| value | `family.ep2.obstacle.a.value` | 물방울을 맞으며 뛰어가기 | ran through the water drops | **splashed through the water drops** | 의성어 소실 · display와 value의 불일치 |
| display | `family.cs5.s1.display` | 🧸 아빠랑 쏙 밀자! | 🧸 Push it out with Dad! | **🧸 Push it out with Dad — whoosh!** | 쏙 소실 |
| value | `family.cs5.s1.value` | 아빠랑 쏙 밀기 | pushed it out with Dad | **pushed it out with Dad — whoosh!** | 쏙 소실 |
| display | `family.cs5.s2.display` | 🧹 엄마랑 빗자루로 밀자! | 🧹 Use a brush with Mom! | **🧹 Use a broom with Mom!** | 빗자루는 brush가 아니라 broom |
| value | `family.cs5.s2.value` | 엄마랑 빗자루로 밀기 | used a brush with Mom | **used a broom with Mom** | 빗자루는 brush가 아니라 broom |
| display | `family.cs6.s0.display` | 🎵 아빠랑 노래로 세자! | 🎵 Count with songs with Dad! | **🎵 Count time with songs with Dad!** | 관사 없는 비문 |
| label | `adventure.play.0.label` | 신발 끈 | Shoe strings | **Shoelaces** | 신발 끈은 shoelaces |
| qFrag | `adventure.play.0.qFrag` | 신발 끈을 꽉 묶고 출발할까 | tie our shoe strings tight and go | **tie our shoelaces tight and go** | 신발 끈은 shoelaces |
| display | `adventure.play.0.display` | 🥾 신발 끈 꽉 묶고 출발! | 🥾 Tie shoe strings tight and go! | **🥾 Tie shoelaces tight and go!** | 신발 끈은 shoelaces |
| value | `adventure.play.0.value` | 신발 끈을 꽉 묶고 출발하기 | tied my shoe strings tight and set off | **tied my shoelaces tight and set off** | 신발 끈은 shoelaces |
| display | `adventure.play.2.display` | 📣 야호~ 하고 외치고 출발! | 📣 Shout yay and start! | **📣 Yay! Shout and start!** | 야호 소실 |
| qFrag | `adventure.play.3.qFrag` | 폴짝 뛰며 출발할까 | hop and start our journey | **hop hop and start our journey** | 폴짝 소실 |
| display | `adventure.play.3.display` | 🐸 폴짝 뛰며 출발! | 🐸 Hop and start! | **🐸 Hop hop and start!** | 폴짝 소실 |
| display | `adventure.ep0.obstacle.a.display` | 🐸 폴짝 뛰어나오자! | 🐸 Jump out like a frog! | **🐸 Hop-hop, jump out like a frog!** | 폴짝 소실 |
| value | `adventure.ep0.obstacle.a.value` | 폴짝 뛰어나오기 | jumped out like a frog | **hop-hopped and jumped out like a frog** | 폴짝 소실 |
| display | `adventure.ep0.obstacle.b.display` | 🌀 데굴데굴 굴러 나오자! | 🌀 Roll out like a ball! | **🌀 Roll out like a ball — tumble tumble!** | 데굴데굴 소실 |
| value | `adventure.ep0.obstacle.b.value` | 데굴데굴 굴러 나오기 | rolled out like a ball | **rolled out like a ball — tumble tumble** | 데굴데굴 소실 |
| display | `adventure.ep0.mid1.a.display` | 🏃 후다닥 달려가자! | 🏃 Run quickly! | **🏃 Zoom zoom — run quickly!** | 후다닥 소실 |
| value | `adventure.ep0.mid1.a.value` | 후다닥 달려가기 | ran quickly | **zoomed zoomed and ran quickly** | 후다닥 소실 |
| display | `adventure.ep0.rest0.b.display` | 👑 우리가 써 보자! | 👑 Let's try it on! | **👑 Let's try on the crown!** | 왕관이 명시되지 않음 |
| display | `adventure.ep0.rest1.a.display` | 💍 손가락에 쏙 껴 보자! | 💍 Slip it on a finger! | **💍 Slip it on a finger — pop!** | 쏙 소실 |
| value | `adventure.ep0.rest1.a.value` | 꽃반지 손가락에 껴 보기 | put the flower ring on a finger | **put the flower ring on a finger — pop!** | 쏙 소실 |
| display | `adventure.ep0.rest1.b.display` | 🌸 향기를 맡아 보자! | 🌸 Smell the flower! | **🌸 Smell the flower ring!** | 꽃반지의 향기 |
| display | `adventure.ep0.bye0.a.display` | 🐰 코를 콩! 맞대자! | 🐰 Touch noses! | **🐰 Touch noses — boop!** | 의성어 소실 |
| value | `adventure.ep0.bye0.a.value` | 코를 콩 맞대고 인사하기 | touched noses to say goodbye | **touched noses with a boop to say goodbye** | 의성어 소실 |
| display | `adventure.ep0.bye1.a.display` | 💍 꽃반지를 흔들며 인사하자! | 💍 Wave the flower ring! | **💍 Wave the flower ring and say goodbye!** | 인사 동작이 소실됨 |
| value | `adventure.ep0.bye1.a.value` | 꽃반지 흔들며 인사하기 | waved the flower ring | **waved the flower ring and said goodbye** | 인사 동작이 소실됨 |
| display | `adventure.ep0.bye1.b.display` | 🤗 다 같이 꼬옥 안아 주자! | 🤗 Give a big group hug! | **🤗 Give a big, warm group hug!** | 꼬옥 소실 |
| value | `adventure.ep0.bye1.b.value` | 다 같이 꼬옥 안아 주기 | gave a big group hug | **gave a big, warm group hug** | 꼬옥 소실 |
| display | `adventure.ep1.obstacle.b.display` | 💧 물방울을 튀기자! | 💧 Splash water droplets! | **💧 Splash water droplets — pop pop!** | 팡팡 소실 |
| value | `adventure.ep1.obstacle.b.value` | 물방울을 팡팡 튀기며 가기 | splashed water droplets | **splashed water droplets pop pop** | 팡팡 소실 |
| display | `adventure.ep1.mid0.a.display` | 🏃 후다닥 서두르자! | 🏃 Hurry along! | **🏃 Zoom, hurry along!** | 후다닥 소실 |
| value | `adventure.ep1.mid0.a.value` | 후다닥 서두르기 | hurried along | **zoomed and hurried along** | 후다닥 소실 |
| value | `adventure.ep1.mid0.b.value` | 토끼 손 꼭 잡고 가기 | held the rabbit's hand tightly | **held the rabbit's hand tightly and went slowly** | value에 '천천히'가 없음 |
| display | `adventure.ep1.mid1.a.display` | 💪 용감하게 성큼성큼! | 💪 Walk bravely! | **💪 Walk bravely — stomp stomp!** | 성큼성큼 소실 |
| value | `adventure.ep1.mid1.a.value` | 용감하게 성큼성큼 걷기 | walked bravely | **walked bravely, stomp stomp** | 성큼성큼 소실 |
| value | `adventure.ep1.rest0.b.value` | 폭포 물에 손 담가 보기 | put hands in the waterfall | **put our hands in the waterfall** | 관사 없는 비문 |
| display | `adventure.ep1.rest1.a.display` | 👀 구슬 안을 들여다보자! | 👀 Peek inside the stone! | **👀 Peek inside the marble!** | 구슬은 marble |
| value | `adventure.ep1.rest1.a.value` | 구슬 안 들여다보기 | peeked inside the stone | **peeked inside the marble** | 구슬은 marble |
| value | `adventure.ep1.rest1.b.value` | 토끼한테 구슬 비춰 주기 | shined the stone on the rabbit | **shined the bead on the rabbit** | 구슬은 stone이 아니라 bead |
| display | `adventure.ep1.bye0.b.display` | 🤗 하나씩 꼬옥 안아 주자! | 🤗 Give each one a big hug! | **🤗 Give each one a big squeeze hug!** | 꼬옥 소실 |
| value | `adventure.ep1.bye0.b.value` | 하나씩 꼬옥 안아 주기 | gave each one a big hug | **gave each one a big squeeze hug** | 꼬옥 소실 |
| display | `adventure.explore.2.a.display` | 🗺️ 조각을 자세히 보자! | 🗺️ Let's look closely at the piece! | **🗺️ Let's look closely at the map piece!** | 지도 조각이 piece로만 번역됨 |
| display | `adventure.ep2.obstacle.a.display` | 🌬️ 후~ 불며 달리자! | 🌬️ Blow and run fast! | **🌬️ Whoo! Blow and run fast!** | 후 소실 |
| display | `adventure.ep2.rest1.a.display` | 🗺️ 무슨 그림인지 펼쳐 보자! | 🗺️ Spread it out and see the picture! | **🗺️ Spread out the map piece!** | display와 value가 다른 행동 |
| display | `adventure.ep2.rest1.b.display` | 🎒 주머니에 쏙 넣어 두자! | 🎒 Put it in the pocket! | **🎒 Put it in the pocket — zip!** | 쏙 소실 |
| value | `adventure.ep2.rest1.b.value` | 지도 조각 주머니에 넣기 | put the map piece in the pocket | **put the map piece in the pocket — zip!** | 쏙 소실 |
| display | `adventure.ep3.mid1.a.display` | 👣 자국을 따라가 보자! | 👣 Let's follow the footprints! | **👣 Let's follow the sparkle path!** | 자국이 sparkle path가 됨 |
| display | `adventure.ep3.rest1.b.display` | 🌟 머리 위로 높이 들자! | 🌟 Let's hold it high above our head! | **🌟 Let's hold the shiny stone high above our head!** | 반짝돌이 stone으로 번역됨 |
| value | `adventure.ep3.rest1.b.value` | 반짝돌 높이 들어 보기 | held the stone high | **held the shiny stone high** | 반짝돌이 stone으로 번역됨 |
| display | `adventure.ep3.bye0.b.display` | 🤗 꼬옥 안고 인사하자! | 🤗 Let's give a big hug goodbye! | **🤗 Let's give a big squeeze hug goodbye!** | 꼬옥 소실 |
| value | `adventure.ep3.bye0.b.value` | 꼬옥 안고 인사하기 | gave a big hug goodbye | **gave a big squeeze hug goodbye** | 꼬옥 소실 |
| value | `adventure.ep3.bye1.b.value` | 동굴 앞까지 배웅하기 | walked to the cave door | **walked them to the cave door** | 배웅이 사라짐 |
| label | `adventure.goal.1.label` | 아기 토끼 구출 | Save the Baby Bunny | **Help the Baby Bunny** | label과 나머지가 어긋남 |
| value | `adventure.goal.1.value` | 길 잃은 아기 토끼를 도와주기 | helped the lost baby bunny | **helped the baby bunny** | label과 나머지가 어긋남 |
| value | `adventure.goal.3.value` | 찢어진 지도 조각을 모아 붙이기 | collected and put together the torn map | **collected the map pieces** | value가 다른 동작을 설명함 |
| value | `adventure.goal.6.value` | 데굴데굴 굴러간 반짝돌을 찾아 주기 | found the bright stone that rolled away | **found the bright stone that rolled away with a roll-roll** | 데굴데굴 소실 |
| display | `adventure.cs0.s0.display` | 🪢 밧줄을 꽉 잡고 나오자! | 🪢 Grab the rope and pull out! | **🪢 Grab the rope and heave-ho out!** | 영차 소실 |
| value | `adventure.cs0.s0.value` | 밧줄을 꽉 잡고 영차 빠져나오기 | grabbed the rope and pulled out | **grabbed the rope and heave-ho pulled out** | 영차 소실 |
| value | `adventure.cs0.s1.value` | 긴 나뭇가지를 잡고 폴짝 빠져나오기 | grabbed the long stick and hopped out | **grabbed the long stick and hop-hop hopped out** | 폴짝 소실 |
| display | `adventure.cs1.s0.display` | 🎵 자장가를 불러 주자! | 🎵 Let's sing a song! | **🎵 Let's sing a lullaby!** | 자장가가 song으로 잘못 번역됨 |
| value | `adventure.cs1.s0.value` | 자장가를 불러서 아기 곰을 스르르 재우기 | sang a song and put the baby bear to sleep | **sang a lullaby and put the baby bear to sleep** | 자장가가 song으로 잘못 번역됨 |
| display | `adventure.cs3.s0.display` | 🗺️ 지도에서 다른 길을 찾자! | 🗺️ Let's find another path on the map! | **🗺️ Let's find another path on the treasure map!** | 보물 지도에서 길 찾기 |
| value | `adventure.cs3.s0.value` | 보물 지도에서 돌아가는 길을 찾기 | found a way around on the treasure map | **found another path on the treasure map** | 보물 지도에서 길 찾기 |
| value | `adventure.cs4.s0.value` | 강아지랑 몰래 지나가기 | went quietly past with the puppy | **found another way with the puppy** | 다른 길 찾기와 몰래 지나가기 불일치 |
| display | `adventure.cs4.s3.display` | 🎵 파랑새랑 자장가를 부르자! | 🎵 Sing a song with the blue bird! | **🎵 Sing a lullaby with the bluebird!** | 자장가가 song으로 번역됨 |
| value | `adventure.cs4.s3.value` | 파랑새랑 자장가 부르기 | sang a song with the blue bird | **sang a lullaby with the bluebird** | 자장가가 song으로 번역됨 |
| value | `adventure.cs6.s1.value` | 다람쥐 따라 바위 폴짝 건너기 | hopped across rocks following the squirrel | **hopped across rocks following the squirrel with a hop-hop** | 폴짝 소실 · 행동 불일치 |
| display | `adventure.cs6.s3.display` | 🌿 다람쥐랑 이끼를 걷어내자! | 🌿 Clear the green stuff with the squirrel! | **🌿 Clear the moss with the squirrel!** | 이끼는 moss |
| value | `adventure.cs6.s3.value` | 다람쥐랑 이끼 걷어내기 | cleared the green stuff with the squirrel | **cleared the moss with the squirrel** | 이끼는 moss |
| value | `adventure.cs8.s0.value` | 다람쥐랑 나무를 슝슝 오르기 | climbed the tree with the squirrel | **climbed the tree with the squirrel, swoosh swoosh** | 슝슝 소실 |
| display | `adventure.cs9.s1.display` | 🤠 밧줄로 당기자! | 🤠 Let's pull it with a rope! | **🤠 Let's pull it with the rope!** | 관사 없는 비문 |
| value | `adventure.cs9.s1.value` | 모험가 친구랑 밧줄로 당기기 | pulled it with a rope with the adventurer friend | **pulled it with the rope with the adventurer friend** | 관사 없는 비문 |
| value | `adventure.cs9.s2.value` | 다람쥐랑 가시 가지 젖히기 | pushed the thorny branches aside with the squirrel | **pressed the branches down with the squirrel** | 눌러보자와 젖히기가 어긋남 |
| value | `adventure.cs10.s0.value` | 모험가 친구랑 등불 켜기 | lit the light with the adventurer friend | **lit the lantern with the adventurer friend** | value의 light는 lantern이 아님 |
| value | `adventure.cs11.s0.value` | 모험가 친구랑 낚싯대로 낚기 | fished it out with a fishing pole and the adventurer friend | **fished it out with a fishing pole** | value에 친구가 추가됨 |
| display | `adventure.cs11.s1.display` | 🐶 헤엄쳐서 가져오자! | 🐶 Let's swim and get it! | **🐶 Let's splash and swim to get it!** | 의성어 소실 · 행동 불일치 |
| label | `adventure.advance.1.label` | 폴짝폴짝 | Hop, hop | **Hop over** | label과 나머지가 어긋남 |
| value | `adventure.advance.1.value` | 폴짝폴짝 뛰어가기 | hopped | **hopped over there** | label과 나머지가 어긋남 |
| label | `adventure.celebrate.1.label` | 만세 점프 | Hooray jump | **Hooray Jump** | 폴짝폴짝 소실 |
| qFrag | `adventure.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | do a hooray jump | **do a hop-hop hooray jump** | 폴짝폴짝 소실 |
| display | `adventure.celebrate.1.display` | 🙌 만세 점프를 하자! | 🙌 Let's do a hooray jump! | **🙌 Let's do a hop-hop hooray jump!** | 폴짝폴짝 소실 |
| value | `adventure.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | did a hooray jump | **did a hop-hop hooray jump** | 폴짝폴짝 소실 |
| qFrag | `adventure.celebrate.3.qFrag` | 짝 하이파이브를 할까 | give a high five | **give a clap high five** | 짝 소실 |
| value | `adventure.celebrate.3.value` | 짝 소리 나게 하이파이브하기 | gave a high five | **gave a clap high five** | 짝 소실 |
| label | `adventure.rest.0.label` | 나무 그늘 | the tree shade | **The Tree Shade** | display와 나머지가 어긋남 |
| display | `adventure.rest.0.display` | 🌳 나무 그늘에 앉아 쉬자! | 🌳 Let's sit and rest under the tree! | **🌳 Let's sit and rest under the tree shade!** | display와 나머지가 어긋남 |
| value | `adventure.rest.0.value` | 나무 그늘에 앉아 쉬기 | sat and rested under the tree | **sat and rested under the tree shade** | display와 나머지가 어긋남 |
| label | `friendship.play.0.label` | 손잡고 출발 | Hold hands and start | **Hold Hands and Count** | 출발과 셋 세기가 어긋남 |
| qFrag | `friendship.play.1.qFrag` | 폴짝 뛰며 시작할까 | hop and jump to start | **hop hop and jump to start** | 폴짝 소실 |
| display | `friendship.play.1.display` | 🐸 폴짝! 뛰며 시작! | 🐸 Hop! Let's jump and start! | **🐸 Hop hop! Let's jump and start!** | 폴짝 소실 |
| qFrag | `friendship.play.2.qFrag` | 빙글빙글 돌며 시작할까 | spin around to start | **spin around and start** | 빙글빙글 소실 및 label과 나머지가 어긋남 |
| value | `friendship.play.2.value` | 빙글빙글 돌며 시작하기 | turned around to start | **spun around and started** | 빙글빙글 소실 및 label과 나머지가 어긋남 |
| display | `friendship.ep0.obstacle.a.display` | 🏃 달려가 슝 뛰어넘자! | 🏃 Run and jump over it! | **🏃 Run and swoosh jump over it!** | 슝 소실 |
| value | `friendship.ep0.obstacle.a.value` | 달려가서 시소를 슝 뛰어넘기 | ran and jumped over the seesaw | **ran and swoosh jumped over the seesaw** | 슝 소실 |
| value | `friendship.ep0.obstacle.b.value` | 시소를 타고 폴짝 넘기 | hopped over the seesaw | **used the seesaw to hop over** | 폴짝 소실 · 시소를 타고 넘기 |
| display | `friendship.ep0.mid1.b.display` | 🎪 인형극을 보여 주자! | 🎪 Do a doll show! | **🎪 Do a puppet show!** | 인형극은 puppet show |
| value | `friendship.ep0.mid1.b.value` | 인형극을 보여 주기 | did a doll show | **did a puppet show** | 인형극은 puppet show |
| display | `friendship.ep0.rest1.a.display` | 🙌 높이 들고 만세를 하자! | 🙌 Raise our hands and cheer! | **🙌 Raise our joined hands and cheer!** | 잡은 손 높이 들기 |
| value | `friendship.ep0.rest1.a.value` | 잡은 손 높이 들고 만세 하기 | raised my hands and cheered | **raised our joined hands and cheered** | 잡은 손 높이 들기 |
| value | `friendship.ep0.bye0.b.value` | 꼬옥 안아 주기 | gave a big hug | **gave a big squeeze hug** | 꼬옥 소실 |
| display | `friendship.ep0.bye1.a.display` | 🤙 다음에 또 만나자고 약속하자! | 🤙 Promise to meet again! | **🤙 Let's make a finger promise!** | 손가락 걸고 약속하기 |
| value | `friendship.explore.1.a.value` | 낙서를 자세히 읽기 | read the writing carefully | **looked closely at the writing** | 낙서를 자세히 보자 |
| display | `friendship.ep1.mid0.b.display` | 🪣 물길을 다른 쪽으로 돌리자! | 🪣 Let's change the water! | **🪣 Let's divert the water!** | 물길을 돌리는 동작이 물을 바꾸는 것으로 번역됨 |
| value | `friendship.ep1.mid0.b.value` | 물길을 돌려 막기 | changed the water | **diverted the water** | 물길을 돌리는 동작이 물을 바꾸는 것으로 번역됨 |
| display | `friendship.ep1.rest0.b.display` | 🏖️ 모래 위에 비스듬히 꽂자! | 🏖️ Let's lean it on the sand! | **🏖️ Let's lean the flag on the sand!** | 깃발이 사라짐 |
| display | `friendship.ep1.rest1.a.display` | ✋ 하나씩 만져 보자! | ✋ Let's touch them one by one! | **✋ Let's touch the seashells one by one!** | 조개껍데기 소실 |
| display | `friendship.ep1.rest1.b.display` | 🐚 귀에 대고 소리를 들어 보자! | 🐚 Let's listen to them! | **🐚 Let's listen to the seashells!** | 조개껍데기라는 말이 없음 |
| display | `friendship.ep1.bye0.b.display` | 🤗 어깨동무하고 인사하자! | 🤗 Let's put our arms around each other to say goodbye! | **🤗 Let's link arms to say goodbye!** | 어깨동무는 서로의 어깨에 팔을 두르는 것 |
| value | `friendship.ep1.bye0.b.value` | 어깨동무하고 인사하기 | put my arms around each other to say goodbye | **linked arms to say goodbye** | 어깨동무는 서로의 어깨에 팔을 두르는 것 |
| value | `friendship.ep1.bye1.a.value` | 셋이 손 모아 겹치기 | put my hands together | **put our hands together** | 셋이 손 모아 겹치기 |
| display | `friendship.ep2.rest1.b.display` | 🙌 다 같이 잘 먹었다고 외치자! | 🙌 Let's say we liked the meal! | **🙌 Let's say we enjoyed the meal!** | 잘 먹었다는 표현은 meal이 아닌 식사에 대한 것 |
| value | `friendship.ep2.rest1.b.value` | 다 같이 잘 먹었다고 외치기 | said we liked the meal | **said we enjoyed the meal** | 잘 먹었다는 표현은 meal이 아닌 식사에 대한 것 |
| display | `friendship.ep2.bye0.b.display` | 👋 내일 운동장에서 보자고 하자! | 👋 Let's say see you at the playground tomorrow! | **👋 Let's say, 'See you at the playground tomorrow!'** | 비문 |
| value | `friendship.ep2.bye0.b.value` | 내일 운동장에서 보자고 하기 | said see you at the playground tomorrow | **said, 'See you at the playground tomorrow!'** | 비문 |
| display | `friendship.explore.3.a.display` | 👀 친구들한테 가 보자! | 👀 Let's go to the friends! | **👀 Let's look at the friends!** | 관사 없는 비문 · display와 value가 어긋남 |
| display | `friendship.ep3.obstacle.a.display` | 🏃 폴짝 뛰어 잡자! | 🏃 Let's jump and catch them! | **🏃 Let's hop and catch them!** | 폴짝 소실 |
| value | `friendship.ep3.obstacle.a.value` | 폴짝 뛰어 소풍 물건을 잡기 | jumped and caught the picnic things | **hopped and caught the picnic things** | 폴짝 소실 |
| display | `friendship.ep3.rest0.a.display` | 🐦 두 손으로 조심조심 건네자! | 🐦 Let's hand it over with both hands! | **🐦 Let's hand it over carefully with both hands!** | 조심조심 소실 |
| value | `friendship.ep3.rest0.a.value` | 두 손으로 조심조심 건네기 | handed over the bird with both hands | **handed over the bird carefully with both hands** | 조심조심 소실 |
| value | `friendship.ep3.rest0.b.value` | 바구니째 살며시 드리기 | handed over the basket | **handed over the basket gently** | 살며시 소실 |
| display | `friendship.ep3.bye0.a.display` | 🙇 수의사 선생님에게 새를 부탁하자! | 🙇 Let's ask the animal doctor to take care of the bird! | **🙇 Let's ask the vet to take care of the bird!** | 수의사 선생님은 vet |
| value | `friendship.ep3.bye0.a.value` | 꾸벅 인사하고 새를 부탁하기 | bowed and asked the animal doctor to take care of the bird | **bowed and asked the vet to take care of the bird** | 수의사 선생님은 vet |
| qFrag | `friendship.goal.0.qFrag` | 새 친구한테 먼저 다가가 볼까 | go up to the new friend first | **hold hands with the new friend** | 손잡기와 다가가기가 어긋남 |
| value | `friendship.goal.0.value` | 새 친구랑 손잡고 놀기 | played with the new friend while holding hands | **held hands with the new friend** | 손잡기와 다가가기가 어긋남 |
| label | `friendship.goal.2.label` | 모래성 쌓기 | Building a Sandcastle | **Building a Big Sandcastle** | 커다란 모래성이 누락됨 |
| display | `friendship.goal.2.display` | 🏰 모래성을 쌓자! | 🏰 Let's build a sandcastle! | **🏰 Let's build a big sandcastle!** | 커다란 모래성이 누락됨 |
| display | `friendship.goal.4.display` | 🔍 친구를 찾아보자! | 🔍 Let's find our friend! | **🔍 Let's find the third friend!** | 세 번째 친구가 빠짐 |
| label | `friendship.goal.5.label` | 팀에 껴 주기 | Including a Friend in the Team | **Including the Last Friend** | label과 나머지가 어긋남 |
| display | `friendship.goal.5.display` | 🤝 우리 팀에 초대하자! | 🤝 Let's invite them to our team! | **🤝 Let's include the last friend in our team!** | label과 나머지가 어긋남 |
| label | `friendship.goal.7.label` | 돗자리 주인 찾기 | Finding the Picnic Blanket Owner | **Finding the Empty Picnic Blanket Owner** | 빈 돗자리 여부가 어긋남 |
| display | `friendship.goal.7.display` | 🧺 돗자리 주인을 먼저 찾아보자! | 🧺 Let's find the owner of the picnic blanket first! | **🧺 Let's find the owner of the empty picnic blanket first!** | 빈 돗자리 여부가 어긋남 |
| label | `friendship.helper.1.label` | 아기 고양이 | the baby cat | **the kitten** | 아기 고양이는 kitten |
| qFrag | `friendship.helper.1.qFrag` | 아기 고양이랑 같이 할까 | play with the baby cat | **play with the kitten** | 아기 고양이는 kitten |
| display | `friendship.helper.1.display` | 🐱 아기 고양이랑 같이 하자! | 🐱 Let's play with the baby cat! | **🐱 Let's play with the kitten!** | 아기 고양이는 kitten |
| value | `friendship.helper.1.value` | 야옹야옹 아기 고양이랑 함께 하기 | played with the meowing baby cat | **played with the meowing kitten** | 아기 고양이는 kitten |
| qFrag | `friendship.helper.3.qFrag` | 아기 오리랑 같이 할까 | play with the baby duck | **play with the waddling baby duck** | 뒤뚱뒤뚱 소실 |
| display | `friendship.helper.3.display` | 🦆 아기 오리랑 같이 하자! | 🦆 Let's play with the baby duck! | **🦆 Let's play with the waddling baby duck!** | 뒤뚱뒤뚱 소실 |
| display | `friendship.cs0.s0.display` | 🐸 폴짝 뛰어서 잡자! | 🐸 Jump up and grab it! | **🐸 Hop up and grab it!** | 폴짝 소실 |
| value | `friendship.cs0.s0.value` | 폴짝 뛰어서 모자를 잡기 | jumped up and grabbed the hat | **hopped up and grabbed the hat** | 폴짝 소실 |
| value | `friendship.cs1.s1.value` | 막대기로 공을 데굴데굴 굴려 꺼내기 | rolled the ball out with a stick | **rolled the ball out with a stick, roll roll** | 데굴데굴 소실 |
| display | `friendship.cs2.s0.display` | 🥄 모래 삽으로 꾹꾹 다지자! | 🥄 Press it down with the sand spade! | **🥄 Press it down with the sand shovel!** | 모래 삽은 sand shovel · 꾹꾹 소실 |
| value | `friendship.cs2.s0.value` | 모래 삽으로 꾹꾹 다져서 다시 쌓기 | pressed it down with the sand spade and made it again | **pressed it down firmly with the sand shovel and made it again** | 모래 삽은 sand shovel · 꾹꾹 소실 |
| value | `friendship.cs4.s1.value` | 고양이랑 꼭 안아 주기 | gave a big hug with the cat | **gave a big hug to the cat and our friend** | 고양이와 친구를 안아 주자 |
| value | `friendship.cs4.s2.value` | 강아지랑 나란히 앉아 기다리기 | sat quietly with the puppy | **sat quietly with the puppy and waited** | value에 기다리기가 없음 |
| display | `friendship.cs4.s3.display` | 👀 고양이와 친구 눈을 맞추자! | 👀 Look into our friend's eyes with the cat! | **👀 Look into the cat's eyes!** | 관사 없는 비문 |
| value | `friendship.cs4.s3.value` | 고양이랑 눈 맞추기 | looked into eyes with the cat | **looked into the cat's eyes** | 관사 없는 비문 |
| value | `friendship.cs5.s0.value` | 강아지랑 영차 끌어올리기 | pulled up with the puppy | **pulled up with the puppy — heave-ho!** | 영차 소실 |
| value | `friendship.cs5.s1.value` | 고양이랑 영차 끌어올리기 | pulled up with the cat | **heave-ho pulled up with the cat** | 영차 소실 |
| display | `friendship.cs6.s3.display` | 🍃 참새랑 나뭇잎 지붕을 덮자! | 🍃 Cover the roof with leaves with the little bird! | **🍃 Cover the roof with the little bird!** | 관사 없는 비문 |
| display | `friendship.cs7.s2.display` | 🧶 고양이랑 실을 따라가자! | 🧶 Follow the string with the cat! | **🧶 Follow the yarn with the cat!** | 실은 털실 |
| value | `friendship.cs7.s2.value` | 고양이랑 털실 따라가기 | followed the string with the cat | **followed the yarn with the cat** | 실은 털실 |
| display | `friendship.cs7.s3.display` | 🎵 참새랑 노래를 부르자! | 🎵 Sing a song with the little bird! | **🎵 Sing a song with the sparrow!** | 참새는 sparrow |
| value | `friendship.cs7.s3.value` | 참새랑 노래로 부르기 | sang a song with the little bird | **sang a song with the sparrow** | 참새는 sparrow |
| display | `friendship.cs8.s0.display` | 🐦 참새랑 응원을 하자! | 🐦 Cheer with the little bird! | **🐦 Cheer with the sparrow!** | 참새는 sparrow |
| value | `friendship.cs8.s0.value` | 참새랑 응원해 주기 | cheered with the little bird | **cheered with the sparrow** | 참새는 sparrow |
| display | `friendship.cs8.s1.display` | 🦆 오리랑 같이 응원하자! | 🦆 Cheer with the duck! | **🦆 Quack quack, cheer with the duck!** | 꽥꽥 소실 |
| value | `friendship.cs8.s1.value` | 아기 오리랑 꽥꽥 응원하기 | cheered with the duck | **quack quack, cheered with the duck** | 꽥꽥 소실 |
| display | `friendship.cs8.s2.display` | 👏 참새랑 박수를 쳐 주자! | 👏 Clap with the little bird! | **👏 Clap with the sparrow!** | 참새는 sparrow |
| value | `friendship.cs8.s2.value` | 참새랑 박수 맞춰 주기 | clapped with the little bird | **clapped with the sparrow** | 참새는 sparrow |
| display | `friendship.cs9.s0.display` | 🐦 참새랑 물어다 주자! | 🐦 Ask the little bird to bring it! | **🐦 Let's bring it with the little bird!** | 참새와 함께 물어다 주기 |
| value | `friendship.cs9.s0.value` | 참새랑 간식 물어다 주기 | brought a snack with the little bird | **brought it with the little bird** | 참새와 함께 물어다 주기 |
| display | `friendship.cs9.s2.display` | 🍓 참새랑 열매를 따 오자! | 🍓 Pick berries with the little bird! | **🍓 Pick berries with the sparrow!** | 참새는 sparrow |
| value | `friendship.cs9.s2.value` | 참새랑 산딸기 따 오기 | picked berries with the little bird | **picked berries with the sparrow** | 참새는 sparrow |
| value | `friendship.cs10.s2.value` | 아기 오리랑 날개로 받아 주기 | caught it with the baby duck's wings | **caught it with the duck's big wings** | 관사 없는 비문 |
| value | `friendship.cs11.s0.value` | 아기 오리랑 날아간 그림 찾기 | found the picture with the duck | **ran with the duck to find it** | 달려가서 찾자와 날아간 그림 찾기 어긋남 |
| display | `friendship.cs11.s1.display` | 🐶 강아지랑 냄새로 찾자! | 🐶 Let's sniff it out with the puppy! | **🐶 Sniff sniff — let's sniff it out with the puppy!** | 킁킁 소실 |
| value | `friendship.cs11.s1.value` | 강아지랑 냄새 길 따라가기 | followed the smell path with the puppy | **followed the sniff sniff smell path with the puppy** | 킁킁 소실 |
| qFrag | `friendship.advance.0.qFrag` | 살금살금 걸어가 볼까 | tiptoe over there | **tiptoe quietly over there** | 살금살금 소실 |
| display | `friendship.advance.0.display` | 🤫 살금살금 걸어가자! | 🤫 Let's tiptoe! | **🤫 Tiptoe quietly!** | 살금살금 소실 |
| value | `friendship.advance.0.value` | 살금살금 걸어가기 | tiptoed over there | **tiptoed quietly over there** | 살금살금 소실 |
| qFrag | `friendship.advance.1.qFrag` | 폴짝폴짝 뛰어가 볼까 | hop over there | **hop hop over there** | 폴짝폴짝 소실 |
| display | `friendship.advance.1.display` | 🐸 폴짝폴짝 뛰어가자! | 🐸 Let's hop! | **🐸 Hop hop!** | 폴짝폴짝 소실 |
| value | `friendship.advance.1.value` | 폴짝폴짝 뛰어가기 | hopped over there | **hopped hop hop over there** | 폴짝폴짝 소실 |
| display | `friendship.advance.3.display` | 🎵 콧노래 부르며 가자! | 🎵 Let's hum a tune! | **🎵 Let's go over there humming!** | label과 display가 다름 |
| label | `friendship.celebrate.1.label` | 만세 점프 | Jumping hooray | **Hooray Jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| qFrag | `friendship.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | do jumping hooray together | **do a hop-hop hooray jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| value | `friendship.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | did a jumping hooray together | **did a hop-hop hooray jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| value | `friendship.celebrate.3.value` | 손잡고 빙글빙글 돌기 | turned around holding hands | **spun around holding hands** | 빙글빙글 소실 |
| label | `friendship.rest.1.label` | 나무 그늘 | Shade of the tree | **Shade of the Tree** | label과 나머지가 어긋남 |
| display | `friendship.rest.1.display` | 🌳 나무 그늘에 앉아 쉬자! | 🌳 Let's sit in the shade! | **🌳 Let's sit in the shade of the tree!** | label과 나머지가 어긋남 |
| display | `growth.play.0.display` | 💪 팔 걷어붙이고 시작! | 💪 Roll up sleeves and start! | **💪 Roll up our sleeves and start!** | 관사 없는 비문 |
| label | `growth.play.2.label` | 파이팅 | High five | **Fighting Spirit** | 파이팅은 high five가 아님 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| qFrag | `growth.play.2.qFrag` | 파이팅 하이파이브로 시작할까 | start with a high-five | **start with a fighting spirit** | 파이팅은 high five가 아님 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| display | `growth.play.2.display` | 🖐️ 하이파이브를 하자! | 🖐️ Let's high-five! | **🖐️ Let's show our fighting spirit!** | 파이팅은 high five가 아님 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| value | `growth.play.2.value` | 파이팅 하이파이브로 시작하기 | started with a high-five | **started with a fighting spirit** | 파이팅은 high five가 아님 | ⚠️ **이후 되돌림/재수정 — 최종값은 `en.json`이 정본** |
| display | `growth.ep0.obstacle.a.display` | 🐛 수레 밑을 살금살금 기어가자! | 🐛 Let's crawl under the cart! | **🐛 Let's crawl quietly under the cart!** | 살금살금 소실 |
| value | `growth.ep0.obstacle.a.value` | 수레 밑으로 살금 기어가기 | crawled under the cart | **crawled quietly under the cart** | 살금살금 소실 |
| display | `growth.ep0.obstacle.b.display` | 🦘 수레 옆으로 폴짝 지나가자! | 🦘 Let's hop past the cart! | **🦘 Let's hop-hop past the cart!** | 폴짝 소실 |
| value | `growth.ep0.mid0.a.value` | 그림을 보고 알아맞혀 보기 | looked at the pictures to guess | **looked at the pictures closely** | value가 display와 어긋남 |
| display | `growth.ep0.rest1.b.display` | ✋ 표지를 살살 쓰다듬자! | ✋ Let's touch the cover! | **✋ Let's gently touch the cover!** | 살살 소실 · label과 나머지가 어긋남 |
| value | `growth.ep0.rest1.b.value` | 책 표지 살살 쓰다듬기 | touched the book cover | **gently touched the cover** | 살살 소실 · label과 나머지가 어긋남 |
| display | `growth.explore.1.a.display` | 🎪 무대 위로 올라가 보자! | 🎪 Climb onto the stage! | **🎪 Tiptoe onto the stage!** | 살금살금 소실 · display와 value가 어긋남 |
| display | `growth.ep1.obstacle.a.display` | 🤸 재주넘기로 폴짝 넘자! | 🤸 Let's jump over it! | **🤸 Let's do a cartwheel jump!** | 폴짝 소실 · 재주넘기 누락 |
| value | `growth.ep1.obstacle.a.value` | 재주넘기로 커튼을 폴짝 넘기 | jumped over the curtain | **did a cartwheel jump over the curtain** | 폴짝 소실 · 재주넘기 누락 |
| display | `growth.ep1.obstacle.b.display` | 💫 빙글빙글 돌아 커튼을 빠져나가자! | 💫 Let's spin through it! | **💫 Let's spin through the curtain!** | 빙글빙글 소실 및 커튼 언급 없음 |
| value | `growth.ep1.obstacle.b.value` | 빙글빙글 돌아 커튼을 빠져나가기 | twirled through the curtain | **spun through the curtain** | 빙글빙글 소실 및 커튼 언급 없음 |
| display | `growth.ep1.mid1.a.display` | 👏 손뼉으로 박자를 세자! | 👏 Let's clap our hands to the beat! | **👏 Clap clap to the beat!** | 짝짝 소실 |
| display | `growth.ep1.rest0.a.display` | 🙇 허리를 굽혀 꾸벅 인사하자! | 🙇 Let's bow and say thank you! | **🙇 Let's bow and say thank you — bow!** | 꾸벅 소실 |
| value | `growth.ep1.rest0.a.value` | 허리 굽혀 꾸벅 인사하기 | bowed and said thank you | **bowed and said thank you — bow!** | 꾸벅 소실 |
| display | `growth.explore.2.a.display` | 🖐️ 찰흙을 만져 보자! | 🖐️ Touch the clay! | **🖐️ Squish the clay!** | 조몰락 소실 · display와 value 불일치 |
| value | `growth.explore.2.a.value` | 조몰락 찰흙을 만져 보기 | played with the clay | **squished the clay** | 조몰락 소실 · display와 value 불일치 |
| display | `growth.ep2.obstacle.a.display` | 🖐️ 손바닥을 콩콩 찍으며 건너자! | 🖐️ Let's hop across using our hands! | **🖐️ Let's hop across making hand marks!** | 콩콩 소실 |
| display | `growth.ep2.obstacle.b.display` | 👣 발바닥을 콩콩 찍으며 건너자! | 👣 Let's hop across using our feet! | **👣 Let's hop across with a stomp-stomp!** | 콩콩 소실 · 발도장과 발바닥이 어긋남 |
| value | `growth.ep2.obstacle.b.value` | 발도장을 콩콩 찍으며 건너기 | hopped across using footprints | **hopped across with a stomp-stomp** | 콩콩 소실 · 발도장과 발바닥이 어긋남 |
| display | `growth.explore.3.a.display` | 🚲 가까이 가서 살펴보자! | 🚲 Go closer and look! | **🚲 Go closer and touch the bike!** | 가까이 가서 살펴보자와 만져 보기가 어긋남 |
| value | `growth.explore.3.a.value` | 자전거 앞으로 다가가서 만져 보기 | went closer to touch the bike | **went closer and touched the bike** | 가까이 가서 살펴보자와 만져 보기가 어긋남 |
| value | `growth.explore.3.b.value` | 언덕 위에서 가만히 지켜보기 | watched quietly from the hill | **watched from far away** | 멀리서와 언덕 위에서의 불일치 |
| display | `growth.ep3.obstacle.a.display` | 🦘 성큼성큼 크게 뛰어넘자! | 🦘 Jump big and strong over it! | **🦘 Jump big and strong over the rocks!** | 성큼성큼 소실 · 관사 없는 비문 |
| value | `growth.ep3.obstacle.a.value` | 성큼성큼 크게 자갈을 뛰어넘기 | jumped big over the rocks | **jumped big and strong over the rocks** | 성큼성큼 소실 · 관사 없는 비문 |
| display | `growth.ep3.obstacle.b.display` | 🐰 콩콩 가볍게 뛰어넘자! | 🐰 Hop lightly over it! | **🐰 Hop hop lightly over it!** | 콩콩 소실 |
| value | `growth.ep3.obstacle.b.value` | 콩콩 가볍게 자갈을 뛰어넘기 | hopped lightly over the rocks | **hopped hop hop lightly over the rocks** | 콩콩 소실 |
| display | `growth.ep3.mid1.a.display` | 🐢 천천히 한 걸음씩 올라가자! | 🐢 Climb step by step, slowly! | **🐢 Let's climb step by step, slowly!** | display와 value의 어조 불일치 |
| value | `growth.ep3.mid1.a.value` | 천천히 한 걸음씩 오르기 | climbed step by step | **climbed step by step, slowly** | display와 value의 어조 불일치 |
| display | `growth.ep3.mid1.b.display` | 💪 쉬어 가며 올라가자! | 💪 Climb with rests in between! | **💪 Let's climb with rests!** | 비문 · 다른 동작 |
| value | `growth.ep3.mid1.b.value` | 힘내서 곧장 오르기 | climbed with energy | **climbed with rests** | 비문 · 다른 동작 |
| display | `growth.ep3.rest0.b.display` | 🚲 한 바퀴 더 돌아보자! | 🚲 Ride around once more! | **🚲 Let's ride around once more!** | 벨 소리 소실 · display와 value 불일치 |
| value | `growth.ep3.rest0.b.value` | 페달 밟으며 벨 울리기 | pedaled while ringing the bell | **pedaled while ringing the bell, ding ding!** | 벨 소리 소실 · display와 value 불일치 |
| display | `growth.ep3.bye0.b.display` | ✋ 손잡이를 톡톡 두드리며 인사하자! | ✋ Tap the handles and say goodbye! | **✋ Tap the handles — tap tap — and say goodbye!** | 톡톡 소실 |
| value | `growth.ep3.bye0.b.value` | 손잡이 톡톡 두드리고 가기 | tapped the handles and left | **tapped the handles — tap tap — and left** | 톡톡 소실 |
| label | `growth.goal.6.label` | 두발자전거 타기 | Riding a bike | **Riding a bicycle** | 두발자전거는 bicycle |
| qFrag | `growth.goal.6.qFrag` | 두발자전거 타기에 도전해 볼까 | try riding a bike | **try riding a bicycle** | 두발자전거는 bicycle |
| display | `growth.goal.6.display` | 🚲 두발자전거 타기에 도전할래! | 🚲 Try riding a bike! | **🚲 Try riding a bicycle!** | 두발자전거는 bicycle |
| value | `growth.goal.6.value` | 두발자전거 타기에 도전하기 | tried riding a bike | **tried riding a bicycle** | 두발자전거는 bicycle |
| display | `growth.goal.7.display` | 🚩 언덕 끝까지 가기에 도전할래! | 🚩 Climb to the top of the hill! | **🚩 Zoom up to the top of the hill!** | 씽씽 소실 |
| value | `growth.goal.7.value` | 언덕 꼭대기까지 오르기에 도전하기 | climbed to the top of the hill | **zoomed up to the top of the hill** | 씽씽 소실 |
| label | `growth.helper.2.label` | 단짝 짝꿍 | best friend | **Best Friend** | 단짝 짝꿍이 friend로 바뀜 |
| display | `growth.helper.2.display` | 👫 짝꿍이랑 같이 하자! | 👫 Let's do it with my friend! | **👫 Let's do it with my best friend!** | 단짝 짝꿍이 friend로 바뀜 |
| label | `growth.helper.3.label` | 든든한 형 | big brother | **Big Brother** | 관사 없는 비문 · label과 나머지가 어긋남 |
| qFrag | `growth.helper.3.qFrag` | 든든한 형이랑 같이 할까 | do this with the big brother | **do this with my big brother** | 관사 없는 비문 · label과 나머지가 어긋남 |
| display | `growth.helper.3.display` | 👦 형이랑 같이 하자! | 👦 Let's do it with my brother! | **👦 Let's do it with my big brother!** | 관사 없는 비문 · label과 나머지가 어긋남 |
| value | `growth.helper.3.value` | 든든한 형이랑 함께 하기 | did it with the big brother | **did it with my big brother** | 관사 없는 비문 · label과 나머지가 어긋남 |
| display | `growth.cs1.s0.display` | 🔖 끼워 둔 책갈피를 찾아보자! | 🔖 Let's look for the page marker! | **🔖 Let's look for the bookmark!** | 책갈피는 bookmark |
| value | `growth.cs1.s0.value` | 끼워 둔 책갈피 찾아보기 | found the page marker | **found the bookmark** | 책갈피는 bookmark |
| value | `growth.cs1.s1.value` | 마지막에 본 그림을 떠올려서 찾기 | remembered the last picture | **remembered the last picture and found it** | value에서 '찾기'가 누락됨 |
| value | `growth.cs2.s0.value` | 상상 안경을 쓰고 떠올리기 | put on the pretend glasses | **put on the pretend glasses and imagined** | 떠올리기 소실 |
| display | `growth.cs4.s1.display` | 🗣️ 마이크에 대고 우렁차게 외쳐보자! | 🗣️ Shout loudly into the mic! | **🗣️ Shout loudly into the microphone!** | 마이크는 microphone |
| value | `growth.cs4.s1.value` | 마이크에 대고 우렁차게 외쳐 보기 | shouted loudly into the mic | **shouted loudly into the microphone** | 마이크는 microphone |
| display | `growth.cs7.s1.display` | 👣 박자 방울 소리에 맞춰 발을 굴러보자! | 👣 Step to the bell sound! | **👣 Step to the ding-dong of the bell!** | 의성어 소실 |
| value | `growth.cs7.s1.value` | 박자 방울 소리에 맞춰 발을 굴러 보기 | stepped to the bell sound | **stepped to the ding-dong of the bell** | 의성어 소실 |
| display | `growth.cs8.s1.display` | 💦 물을 손끝으로 콕콕 발라주자! | 💦 Dab some water on it with your fingers! | **💦 Dab dab some water on it with your fingers!** | 콕콕 소실 |
| value | `growth.cs8.s1.value` | 물을 손끝으로 콕콕 발라 찰흙을 주무르기 | dabbed water with fingers and kneaded the clay | **dabbed dab dab water with fingers and kneaded the clay** | 콕콕 소실 |
| display | `growth.cs10.s1.display` | 🧹 마른 붓으로 살살 정리하자! | 🧹 Let's brush it with a dry brush! | **🧹 Let's gently tidy up with a dry brush!** | 살살 정리하자와 문질러 정리하기의 불일치 |
| value | `growth.cs10.s1.value` | 마른 붓으로 살살 문질러 정리하기 | brushed the mixed spot with a dry brush | **gently tidied up with a dry brush** | 살살 정리하자와 문질러 정리하기의 불일치 |
| display | `growth.cs11.s1.display` | 🖍️ 덧칠 물감을 톡톡 더해 고치자! | 🖍️ Tap on more paint to fix it! | **🖍️ Tap tap on more paint to fix it!** | 톡톡 소실 |
| value | `growth.cs11.s1.value` | 덧칠 물감을 톡톡 더해 색을 고치기 | tapped on more paint to fix the color | **tapped tap tap on more paint to fix the color** | 톡톡 소실 |
| display | `growth.cs12.s1.display` | 🦶 발끝으로 땅을 콩콩 짚어 보자! | 🦶 Tap the ground with your toes! | **🦶 Tap the ground with your toes — tap tap!** | 콩콩 소실 · 관사 없는 비문 |
| value | `growth.cs12.s1.value` | 발끝으로 땅을 콩콩 짚어 보기 | tapped the ground with toes | **tapped the ground with my toes** | 콩콩 소실 · 관사 없는 비문 |
| display | `growth.cs13.s0.display` | 🧻 수건으로 쓱쓱 닦자! | 🧻 Wipe it off with a towel! | **🧻 Wipe it off with a towel — swish swish!** | 쓱쓱 소실 |
| value | `growth.cs13.s0.value` | 수건으로 쓱쓱 닦기 | wiped it off with a towel | **wiped it off with a towel — swish swish** | 쓱쓱 소실 |
| display | `growth.cs13.s1.display` | 💧 물웅덩이를 살짝 피해서 돌아가자! | 💧 Go around the puddle! | **💧 Go around the puddle carefully!** | 살짝 소실 |
| value | `growth.cs13.s1.value` | 물웅덩이를 살짝 피해서 돌아가기 | went around the puddle | **went around the puddle carefully** | 살짝 소실 |
| display | `growth.cs17.s0.display` | 🧒 친구랑 같이 고민하자! | 🧒 Let's think with a friend! | **🧒 Let's talk with a friend!** | 이어 말하기와 고민하기가 다름 |
| value | `growth.cs18.s3.value` | 짝꿍이랑 손동작으로 가사 떠올리기 | used gestures with my partner to remember the words | **matched gestures with my partner** | 손동작 맞추기와 가사 떠올리기가 어긋남 |
| value | `growth.cs19.s0.value` | 선생님 동작 따라 맞추기 | matched the teacher's moves | **watched the teacher's hand** | 손짓과 동작이 어긋남 |
| value | `growth.cs19.s2.value` | 선생님이랑 하나 둘 셋 박자 세기 | counted one, two, three with the teacher | **counted one, two, three with the teacher — one, two, three!** | 의성어 소실 |
| display | `growth.cs19.s3.display` | 🪞 짝꿍이랑 거울 보듯 마주 보자! | 🪞 Look at each other like a mirror with a partner! | **🪞 Look at each other like in a mirror with a partner!** | 관사 없는 비문 |
| value | `growth.cs19.s3.value` | 짝꿍이랑 거울 보듯 동작 맞추기 | matched moves like a mirror with a partner | **matched moves like in a mirror with a partner** | 관사 없는 비문 |
| display | `growth.cs20.s0.display` | 👫 짝꿍이랑 꾹 눌러 보자! | 👫 Let's press it with our friend! | **👫 Let's press it firmly with our friend!** | 꾹 소실 |
| value | `growth.cs20.s0.value` | 짝꿍이랑 팔다리 꾹 붙이기 | pressed the arms and legs with my friend | **pressed the arms and legs firmly with my friend** | 꾹 소실 |
| display | `growth.cs22.s1.display` | 🧒 친구 응원을 들어 보자! | 🧒 Listen to your friend! | **🧒 Listen to your friend's cheer!** | 관사 없는 비문 |
| value | `growth.cs22.s1.value` | 친구 응원을 들으며 달리기 | ran while listening to friend's cheer | **ran while listening to my friend's cheer** | 관사 없는 비문 |
| display | `growth.cs22.s2.display` | 🗣️ 형과 박자를 맞추자! | 🗣️ Match your brother's count! | **🗣️ Match your brother's rhythm!** | 박자와 동작이 어긋남 |
| value | `growth.cs22.s2.value` | 형이랑 박자 맞추며 타기 | rode while matching your brother's moves | **rode while matching your brother's rhythm** | 박자와 동작이 어긋남 |
| value | `growth.cs22.s3.value` | 앞에 있는 곳을 바라보며 달리기 | rode while looking ahead | **ran while looking ahead** | 달리기와 ride의 불일치 |
| value | `growth.cs23.s1.value` | 친구랑 노래 부르며 오르기 | sang with my friend while climbing | **sang with my friend** | 노래 부르기와 오르기가 어긋남 |
| display | `growth.cs23.s2.display` | 💨 형이랑 숨 고르자! | 💨 Let's catch our breath with the big brother! | **💨 Let's catch our breath with my brother!** | 관사 없는 비문 |
| qFrag | `growth.celebrate.0.qFrag` | 해냈다 하고 외칠까 | shout we did it | **shout, 'We did it'** | 주어 불일치와 관사 없는 비문 |
| display | `growth.celebrate.0.display` | 📣 해냈다~ 하고 외치자! | 📣 Let's shout we did it! | **📣 Let's shout, 'We did it!'** | 주어 불일치와 관사 없는 비문 |
| value | `growth.celebrate.0.value` | 해냈다 하고 신나게 외치기 | shouted I did it with joy | **shouted, 'We did it' with joy** | 주어 불일치와 관사 없는 비문 |
| label | `growth.celebrate.1.label` | 만세 점프 | Hooray jump | **Hooray Jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| qFrag | `growth.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | do a hooray jump | **do a hop-hop hooray jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| value | `growth.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | jumped up and down with joy | **did a hop-hop hooray jump** | 폴짝폴짝 소실 · label과 나머지가 어긋남 |
| qFrag | `growth.celebrate.2.qFrag` | 으쓱으쓱 어깨춤을 출까 | do a shoulder dance | **do a shrug-shrug shoulder dance** | 으쓱으쓱 소실 |
| display | `growth.celebrate.2.display` | 💃 으쓱으쓱 어깨춤을 추자! | 💃 Let's do a shoulder dance! | **💃 Let's do a shrug-shrug shoulder dance!** | 으쓱으쓱 소실 |
| value | `growth.celebrate.2.value` | 으쓱으쓱 어깨춤 추기 | did a shoulder dance | **did a shrug-shrug shoulder dance** | 으쓱으쓱 소실 |
| display | `growth.rest.0.display` | 🌳 그늘에 앉아 쉬자! | 🌳 Let's sit in the shade! | **🌳 Let's sit and rest in the shade!** | display만 다름 |
| qFrag | `growth.rest.2.qFrag` | 곁에 앉아 도란도란 얘기할까 | sit close and have a chat | **sit close and have a chat together** | 도란도란 소실 |
| display | `growth.rest.2.display` | 🤗 곁에 앉아 도란도란! | 🤗 Let's sit close and chat! | **🤗 Let's sit close and chat together!** | 도란도란 소실 |
| value | `growth.rest.2.value` | 곁에 앉아 도란도란 이야기하기 | sat close and chatted | **sat close and chatted together** | 도란도란 소실 |
| label | `magic.play.1.label` | 지팡이 붕붕 | Magic stick spin | **Magic wand spin** | 마법 지팡이는 wand |
| qFrag | `magic.play.1.qFrag` | 지팡이를 붕붕 흔들며 출발할까 | wave the magic stick and go | **wave the magic wand and go** | 마법 지팡이는 wand |
| display | `magic.play.1.display` | 🪄 지팡이 붕붕! 하고 출발! | 🪄 Wave the magic stick, go! | **🪄 Wave the magic wand, go!** | 마법 지팡이는 wand |
| value | `magic.play.1.value` | 지팡이를 붕붕 흔들며 출발하기 | waved the magic stick and went | **waved the magic wand and went** | 마법 지팡이는 wand |
| qFrag | `magic.play.2.qFrag` | 수리수리 출발 주문을 외칠까 | say the magic words to start | **say abracadabra to start** | 수리수리 소실 |
| display | `magic.play.2.display` | ✨ 수리수리 얍! 주문 출발! | ✨ Magic words, go! | **✨ Abracadabra! Let's go!** | 수리수리 소실 |
| value | `magic.play.2.value` | 수리수리 출발 주문을 외치기 | said the magic words to start | **said abracadabra to start** | 수리수리 소실 |
| value | `magic.explore.0.a.value` | 살금살금 다가가 보기 | tiptoed quietly | **tiptoed quietly to see** | 다가가다 소실 |
| display | `magic.ep0.obstacle.a.display` | 🐸 폴짝폴짝 건너뛰자! | 🐸 Let's hop like a frog! | **🐸 Let's hop-hop like a frog!** | 폴짝폴짝 소실 |
| value | `magic.ep0.obstacle.a.value` | 폴짝폴짝 건너뛰기 | hopped like a frog | **hop-hop like a frog** | 폴짝폴짝 소실 |
| display | `magic.ep0.obstacle.b.display` | 🎵 박자에 맞춰 콩콩 가자! | 🎵 Let's go to the beat! | **🎵 Let's go to the beat — boing boing!** | 콩콩 소실 |
| value | `magic.ep0.obstacle.b.value` | 통통 박자에 맞춰 가기 | moved to the beat | **moved to the beat — boing boing** | 콩콩 소실 |
| display | `magic.ep0.mid0.a.display` | 🏃 후다닥 달려가자! | 🏃 Let's run quickly! | **🏃 Let's dash quickly!** | 후다닥 소실 |
| value | `magic.ep0.mid0.a.value` | 후다닥 서두르기 | ran quickly | **dashed quickly** | 후다닥 소실 |
| value | `magic.ep0.rest0.b.value` | 별가루 후 불어 보기 | blew on the star dust | **blew on the star dust with a whoosh** | 후 소실 |
| display | `magic.explore.1.a.display` | 🤫 살며시 옆에 앉자! | 🤫 Let's sit down quietly beside! | **🤫 Let's sit down quietly beside them!** | 옆에 앉자 · beside는 전치사 |
| value | `magic.explore.1.a.value` | 살며시 옆에 앉기 | sat down quietly beside | **sat down quietly beside them** | 옆에 앉자 · beside는 전치사 |
| display | `magic.ep1.obstacle.b.display` | 🙌 손 번쩍 들고 슝 내려가자! | 🙌 Let's go down with our hands up! | **🙌 Let's go down with our hands up — swoosh!** | 슝 소실 |
| value | `magic.ep1.obstacle.b.value` | 손 번쩍 들고 내려가기 | went down with hands up | **went down with hands up — swoosh** | 슝 소실 |
| display | `magic.ep1.rest0.b.display` | ✨ 반짝이는 날개를 구경하자! | ✨ Let's watch the sparkling wings! | **✨ Let's watch the fairy's sparkling wings!** | 날개가 요정의 것임을 명시 |
| value | `magic.ep1.rest0.b.value` | 요정 날개 구경하기 | watched the fairy's wings | **watched the fairy's sparkling wings** | 날개가 요정의 것임을 명시 |
| value | `magic.ep1.bye0.a.value` | 손바닥에 앉혀 인사하기 | greeted by letting her sit on the hand | **greeted by letting her sit on our hand** | 관사 없는 비문 |
| display | `magic.ep1.bye0.b.display` | 🧚 다시 만나자고 약속하자! | 🧚 Let's promise to meet again! | **🧚 Let's make a pinky promise!** | 손가락 걸고 약속하기 |
| value | `magic.ep1.bye0.b.value` | 손가락 걸고 약속하기 | made a promise with fingers | **made a pinky promise** | 손가락 걸고 약속하기 |
| display | `magic.explore.2.a.display` | 🌸 연잎 쪽을 보자! | 🌸 Let's look at the leaf! | **🌸 Let's look at the lotus leaf!** | 연잎은 lotus leaf |
| value | `magic.explore.2.a.value` | 연잎 쪽을 살펴보기 | looked at the leaf | **looked at the lotus leaf** | 연잎은 lotus leaf |
| display | `magic.ep2.obstacle.a.display` | 💦 뿅뿅 터뜨리며 가자! | 💦 Pop them as we go! | **💦 Pop them with a pop as we go!** | 의성어 뿅뿅 소실 |
| value | `magic.ep2.obstacle.a.value` | 방울을 뿅뿅 터뜨리며 가기 | popped the bubbles as I went | **popped the bubbles with a pop as I went** | 의성어 뿅뿅 소실 |
| display | `magic.ep2.obstacle.b.display` | 🫧 후~ 크게 불며 가자! | 🫧 Blow them away! | **🫧 Blow them away — whoo!** | 후~ 소실 |
| value | `magic.ep2.obstacle.b.value` | 방울을 후 크게 불며 가기 | blew the bubbles away | **blew the bubbles away — whoo!** | 후~ 소실 |
| display | `magic.ep2.mid0.a.display` | 🏃 물가를 빙 돌아가자! | 🏃 Go around the water! | **🏃 Go around the water — whoosh!** | 빙의 소실 |
| value | `magic.ep2.mid0.a.value` | 물가를 빙 돌아가기 | went around the water | **went around the water with a whoosh** | 빙의 소실 |
| value | `magic.ep2.mid0.b.value` | 가까운 길을 찾기 | looked for a quick way | **looked for a closer way** | 길의 성질이 어긋남 |
| display | `magic.ep2.mid1.a.display` | 👂 귀를 대고 들어 보자! | 👂 Listen closely! | **👂 Put our ear to it and listen!** | 귀 대고 듣기와 그냥 듣기가 어긋남 |
| value | `magic.ep2.mid1.a.value` | 귀 대고 들어 보기 | listened closely | **put my ear to it and listened** | 귀 대고 듣기와 그냥 듣기가 어긋남 |
| display | `magic.ep2.rest0.a.display` | 👃 향기를 킁킁 맡아 보자! | 👃 Smell the flower! | **👃 Sniff sniff the flower!** | 킁킁 소실 |
| value | `magic.ep2.rest0.a.value` | 소원 꽃 향기 맡기 | smelled the wish flower | **sniffed the wish flower** | 킁킁 소실 |
| display | `magic.ep2.rest0.b.display` | 💧 이슬을 한 방울 더 주자! | 💧 Give it another drop of dew! | **💧 Give the wish flower some dew!** | display와 value의 동작이 어긋남 |
| display | `magic.ep2.rest1.a.display` | 👀 미끄럼틀 끝을 살펴보자! | 👀 Look at the end of the slide! | **👀 Look up at the end of the slide!** | 올려다보기가 살펴보기로 변함 |
| value | `magic.ep2.rest1.a.value` | 무지개 미끄럼틀 올려다보기 | looked up at the rainbow slide | **looked up at the end of the slide** | 올려다보기가 살펴보기로 변함 |
| display | `magic.explore.3.a.display` | 🚪 성문을 콩콩 두드리자! | 🚪 Let's knock on the castle door! | **🚪 Let's knock-knock on the castle door!** | 콩콩 소실 |
| display | `magic.ep3.obstacle.a.display` | 🍮 점프하며 건너자! | 🍮 Let's jump across! | **🍮 Let's jump across with a bounce!** | 푹신 소실 · 점프하며 건너자와 어긋남 |
| value | `magic.ep3.obstacle.a.value` | 푹신 점프로 건너기 | jumped across with big jumps | **jumped across with a bounce** | 푹신 소실 · 점프하며 건너자와 어긋남 |
| display | `magic.ep3.obstacle.b.display` | 🍭 데굴데굴 굴러가자! | 🍭 Let's roll across! | **🍭 Let's roll across — rolly polly!** | 데굴데굴 소실 |
| value | `magic.ep3.obstacle.b.value` | 데굴데굴 굴러가기 | rolled across | **rolled across rolly polly** | 데굴데굴 소실 |
| display | `magic.ep3.mid0.a.display` | 🚪 콩콩 두드려 보자! | 🚪 Knock on the door! | **🚪 Knock knock on the door!** | 콩콩 소실 |
| value | `magic.ep3.mid0.a.value` | 콩콩 두드려 보기 | knocked on the door | **knocked knock knock on the door** | 콩콩 소실 |
| display | `magic.ep3.rest1.a.display` | ✋ 손등을 볼에 대 보자! | ✋ Press the stamp to our cheek! | **✋ Press the back of our hand to our cheek!** | 손등은 손의 등쪽 |
| value | `magic.ep3.rest1.a.value` | 손등을 볼에 대 보기 | pressed the stamp to my cheek | **pressed the back of my hand to my cheek** | 손등은 손의 등쪽 |
| display | `magic.ep3.bye1.a.display` | 🌟 별 도장을 반짝 흔들자! | 🌟 Wave the star stamp! | **🌟 Wave the star stamp — sparkle sparkle!** | 반짝 소실 |
| value | `magic.ep3.bye1.a.value` | 별 도장 들어 보이기 | showed the star stamp | **showed the star stamp — sparkle sparkle!** | 반짝 소실 |
| qFrag | `magic.helper.0.qFrag` | 아기 유니콘 등에 타고 갈까 | ride on the baby unicorn's back | **ride on the shiny baby unicorn's back** | 반짝이는 소실 · 등에 타고 가기와 함께 가기 어긋남 |
| display | `magic.helper.0.display` | 🦄 아기 유니콘이랑 같이 가자! | 🦄 Let's go with the baby unicorn! | **🦄 Let's ride the shiny baby unicorn!** | 반짝이는 소실 · 등에 타고 가기와 함께 가기 어긋남 |
| value | `magic.helper.0.value` | 반짝이는 아기 유니콘이랑 함께 가기 | went with the bright baby unicorn | **rode on the shiny baby unicorn's back** | 반짝이는 소실 · 등에 타고 가기와 함께 가기 어긋남 |
| qFrag | `magic.helper.1.qFrag` | 부엉이랑 부엉부엉 노래하며 갈까 | sing with the owl as we go | **hoot-hoo sing with the owl as we go** | 의성어 소실 · 노래하며 가는 동작이 없음 |
| display | `magic.helper.1.display` | 🦉 부엉이랑 같이 가자! | 🦉 Let's go with the owl! | **🦉 Let's hoot-hoo go with the owl!** | 의성어 소실 · 노래하며 가는 동작이 없음 |
| value | `magic.helper.1.value` | 지혜로운 부엉이랑 함께 가기 | went with the wise owl | **hoot-hoo went with the wise owl** | 의성어 소실 · 노래하며 가는 동작이 없음 |
| label | `magic.helper.3.label` | 마법사 할머니 | the magic grandma | **Magic Grandma** | 마법사의 도구는 stick이 아니라 broomstick |
| qFrag | `magic.helper.3.qFrag` | 할머니 빗자루 타고 두둥실 날아갈까 | fly high with grandma on her flying stick | **fly high with grandma on her broomstick** | 마법사의 도구는 stick이 아니라 broomstick |
| display | `magic.cs0.s0.display` | 🪄 지팡이로 바람을 부르자! | 🪄 Call the wind with the stick! | **🪄 Call the wind with the wand!** | 마법 지팡이는 wand |
| value | `magic.cs0.s0.value` | 지팡이를 휘둘러서 바람을 부르기 | called the wind with the stick | **called the wind with the wand** | 마법 지팡이는 wand |
| value | `magic.cs1.s0.value` | 커다란 비눗방울을 타고 둥둥 건너가기 | rode a big bubble across | **rode a big bubble across, floating along** | 둥둥 소실 |
| value | `magic.cs2.s1.value` | 반대 주문을 외워서 원래대로 되돌리기 | said the magic spell to change them back | **said the opposite spell to change them back** | 반대 주문이 magic spell로 바뀜 |
| display | `magic.cs4.s3.display` | 🌬️ 부엉이랑 밤바람에 태우자! | 🌬️ Let's send the baby star with the owl and the night wind! | **🌬️ Let's gather the night wind with the owl!** | display와 value의 동작이 다름 |
| display | `magic.cs6.s1.display` | 🐲 따뜻한 차를 주자! | 🐲 Give warm tea! | **🐲 Let's make warm tea!** | 관사 없는 비문 · display와 value가 어긋남 |
| value | `magic.cs8.s1.value` | 할머니랑 연잎 징검다리 펼치기 | made a lily pad bridge with Grandma | **made a lily pad path with Grandma** | 길과 징검다리가 어긋남 |
| display | `magic.cs9.s0.display` | 🐲 용이랑 영차 밀자! | 🐲 Push with the dragon! | **🐲 Heave-ho, push with the dragon!** | 영차 소실 |
| display | `magic.cs9.s2.display` | ♨️ 용이랑 이끼를 녹이자! | ♨️ Melt the green stuff with the dragon! | **♨️ Melt the moss with the dragon!** | 이끼는 moss |
| value | `magic.cs9.s2.value` | 아기 용이랑 이끼 녹이기 | melted the green stuff with the baby dragon | **melted the moss with the baby dragon** | 이끼는 moss |
| display | `magic.cs9.s3.display` | 🗝️ 할머니랑 주문을 외우자! | 🗝️ Say a spell with the grandma! | **🗝️ Say a spell with Grandma!** | 관사 없는 비문 · the grandma는 할머니가 아님 |
| value | `magic.cs9.s3.value` | 할머니랑 주문 외기 | said a spell with the grandma | **said a spell with Grandma** | 관사 없는 비문 · the grandma는 할머니가 아님 |
| display | `magic.cs11.s0.display` | 🔮 지팡이로 사다리를 만들자! | 🔮 Let's make a ladder with the stick! | **🔮 Let's make a ladder with the wand!** | 마법 지팡이 |
| value | `magic.cs11.s0.value` | 할머니랑 지팡이 사다리 펴기 | made a stick ladder with Granny | **made a wand ladder with Granny** | 마법 지팡이 |
| display | `magic.cs11.s2.display` | 🪶 할머니랑 깃털처럼 날아보자! | 🪶 Let's fly like a feather with Granny! | **🪶 Let's chant the feather spell with Granny!** | display와 value가 어긋남 |
| label | `magic.advance.1.label` | 폴짝폴짝 | Hopping | **Hop-hop** | 폴짝폴짝 소실 |
| qFrag | `magic.advance.1.qFrag` | 폴짝폴짝 뛰어가 볼까 | hop like a frog | **hop-hop like a frog** | 폴짝폴짝 소실 |
| display | `magic.advance.1.display` | 🐸 폴짝폴짝 뛰어가자! | 🐸 Let's hop like a frog! | **🐸 Hop-hop like a frog!** | 폴짝폴짝 소실 |
| value | `magic.advance.1.value` | 폴짝폴짝 뛰어가기 | hopped like a frog | **hopped-hop like a frog** | 폴짝폴짝 소실 |
| qFrag | `magic.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | do some jumping exercises | **do a hop-hop hooray jump** | 기쁨의 동작이 체조가 됐고 label과 나머지가 어긋남 · 폴짝폴짝 소실 |
| display | `magic.celebrate.1.display` | 🙌 만세 점프를 하자! | 🙌 Let's do jumping exercises! | **🙌 Let's do a hooray jump!** | 기쁨의 동작이 체조가 됐고 label과 나머지가 어긋남 · 폴짝폴짝 소실 |
| value | `magic.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | did jumping exercises | **did a hop-hop hooray jump** | 기쁨의 동작이 체조가 됐고 label과 나머지가 어긋남 · 폴짝폴짝 소실 |
| qFrag | `nature.play.0.qFrag` | 귀를 쫑긋 세우고 출발할까 | listen closely and start walking | **listen closely, perk up, and start walking** | 쫑긋 소실 |
| display | `nature.play.0.display` | 👂 귀를 쫑긋! 세우고 출발! | 👂 Listen closely and go! | **👂 Listen closely — perk up and go!** | 쫑긋 소실 |
| value | `nature.play.0.value` | 귀를 쫑긋 세우고 출발하기 | listened closely and started walking | **listened closely, perked up, and started walking** | 쫑긋 소실 |
| qFrag | `nature.play.3.qFrag` | 기지개를 쭉 켜고 출발할까 | stretch and start walking | **stretch out and start walking** | 쭉 소실 |
| display | `nature.play.3.display` | 🙆 기지개 쭉! 켜고 출발! | 🙆 Stretch and go! | **🙆 Stretch out and go!** | 쭉 소실 |
| value | `nature.play.3.value` | 기지개를 쭉 켜고 출발하기 | stretched and started walking | **stretched out and started walking** | 쭉 소실 |
| display | `nature.ep0.obstacle.a.display` | 🦶 맨발로 뽁뽁 걸어가자! | 🦶 Walk with a squish! | **🦶 Walk barefoot with a squish!** | 맨발로 걸어가는 것이 빠짐 |
| value | `nature.ep0.obstacle.a.value` | 맨발로 뽁뽁 걸어가기 | walked with a squish | **walked barefoot with a squish** | 맨발로 걸어가는 것이 빠짐 |
| value | `nature.ep0.rest0.a.value` | 네잎클로버 주머니에 넣기 | put the four-leaf clover into the pocket | **put the four-leaf clover into my pocket** | 관사 없는 비문 |
| display | `nature.ep1.obstacle.a.display` | 🌬️ 후~ 불어서 길을 만들자! | 🌬️ Blow them away! | **🌬️ Whoosh! Blow them away!** | 후 소실 |
| value | `nature.ep1.obstacle.a.value` | 후 불어서 홀씨를 헤치기 | blew away the seeds | **whooshed and blew away the seeds** | 후 소실 |
| display | `nature.ep1.obstacle.b.display` | ✨ 홀씨 톡톡 터뜨리며 가자! | ✨ Pop the seeds as we go! | **✨ Pop the seeds with a tap-tap as we go!** | 톡톡 소실 · display와 value 불일치 |
| value | `nature.ep1.obstacle.b.value` | 홀씨를 톡톡 터뜨리며 가기 | popped the seeds | **popped the seeds with a tap-tap** | 톡톡 소실 · display와 value 불일치 |
| display | `nature.ep1.mid0.a.display` | 💧 이슬을 톡! 떨어뜨리자 | 💧 Drop a dew drop! | **💧 Drop a dew drop — plop!** | 톡 소실 |
| value | `nature.ep1.mid0.a.value` | 이슬 한 방울을 톡 떨어뜨리기 | dropped a dew drop | **dropped a dew drop — plop!** | 톡 소실 |
| display | `nature.ep1.rest0.a.display` | 👃 향기를 킁킁 맡아 보자! | 👃 Sniff the smell! | **👃 Sniff sniff the scent!** | 킁킁 소실 · 향기와 꽃이 어긋남 |
| value | `nature.ep1.rest0.a.value` | 소원 꽃 향기 맡기 | smelled the wish flower | **sniffed the scent** | 킁킁 소실 · 향기와 꽃이 어긋남 |
| display | `nature.ep1.bye0.a.display` | 🌸 또 만나자고 소곤소곤 말하자! | 🌸 Whisper 'See you again!' | **🌸 Whisper 'See you again' softly!** | 소곤소곤 소실 |
| value | `nature.ep1.bye0.a.value` | 또 만나자고 소곤소곤 말하기 | whispered 'See you again' | **whispered 'See you again' softly** | 소곤소곤 소실 |
| display | `nature.ep2.obstacle.a.display` | 🍂 낙엽을 쓸어 모으자! | 🍂 Let's gather the leaves! | **🍂 Let's gather the leaves — rustle rustle!** | 낙엽 소리 소실 |
| value | `nature.ep2.obstacle.a.value` | 낙엽을 쓸어 모아 낙엽 산 쌓기 | gathered the leaves into a big pile | **gathered the leaves into a big pile — rustle rustle!** | 낙엽 소리 소실 |
| value | `nature.ep2.obstacle.b.value` | 낙엽에 풍덩 뛰어들기 | jumped into the leaf pile | **jumped into the leaves with a splash** | 의성어 소실 및 낙엽과 leaf pile의 불일치 |
| value | `nature.ep2.mid0.a.value` | 풀줄기로 엮기 | made them with grass | **tied them with grass** | 엮다의 의미가 누락됨 |
| display | `nature.ep2.mid0.b.display` | 🕸️ 거미줄을 빌리자! | 🕸️ Let's borrow a spider's web! | **🕸️ Let's borrow a spider web!** | 빌리자와 엮기가 어긋남 |
| value | `nature.ep2.mid0.b.value` | 거미줄을 빌려 엮기 | used a spider's web to make | **borrowed a spider web** | 빌리자와 엮기가 어긋남 |
| display | `nature.ep2.mid1.a.display` | 🔦 손전등을 비추자! | 🔦 Let's use a light! | **🔦 Let's use a flashlight!** | 손전등은 flashlight |
| value | `nature.ep2.mid1.a.value` | 손전등을 비추기 | used a light | **used a flashlight** | 손전등은 flashlight |
| display | `nature.ep2.rest0.a.display` | 👑 한 바퀴 빙 돌아 보자! | 👑 Let's twirl around! | **👑 Let's twirl around with the crown!** | 왕관이 언급되지 않음 |
| value | `nature.ep2.rest0.a.value` | 왕관 쓰고 한 바퀴 돌기 | turned around with the crown on | **twirled around with the crown on** | 왕관이 언급되지 않음 |
| display | `nature.ep2.rest0.b.display` | 🍁 우리가 써보자! | 🍁 Let's try it on! | **🍁 Let's try on the leaf crown!** | label과 나머지가 어긋남 |
| display | `nature.ep3.obstacle.b.display` | 🍁 낙엽에 풍덩 뛰어들자! | 🍁 Let's jump into the leaves! | **🍁 Let's jump into the leaves with a splash!** | 의성어 소실 |
| value | `nature.ep3.obstacle.b.value` | 낙엽에 풍덩 뛰어들기 | jumped into the leaves | **jumped into the leaves with a splash** | 의성어 소실 |
| display | `nature.ep3.rest1.b.display` | ✋ 손바닥에 올려 두고 보자! | ✋ Let's place it on our hand! | **✋ Let's place it on our hands!** | 관사 없는 비문 |
| display | `nature.ep3.bye1.b.display` | 👋 활짝 손 흔들자! | 👋 Let's wave big! | **👋 Let's wave our hands big!** | 관사 없는 비문 |
| value | `nature.ep3.bye1.b.value` | 활짝 손 흔들기 | waved big | **waved our hands big** | 관사 없는 비문 |
| label | `nature.goal.0.label` | 네잎클로버 찾기 | Finding a Four-Leaf Clover | **Finding a Lucky Four-Leaf Clover** | 행운의 네잎클로버가 일반 네잎클로버가 됨 |
| qFrag | `nature.goal.0.qFrag` | 행운의 네잎클로버를 찾아볼까 | look for a four-leaf clover | **look for a lucky four-leaf clover** | 행운의 네잎클로버가 일반 네잎클로버가 됨 |
| display | `nature.goal.0.display` | 🍀 네잎클로버를 찾자! | 🍀 Let's find a four-leaf clover! | **🍀 Let's find a lucky four-leaf clover!** | 행운의 네잎클로버가 일반 네잎클로버가 됨 |
| value | `nature.goal.0.value` | 행운의 네잎클로버를 찾기 | found a four-leaf clover | **found a lucky four-leaf clover** | 행운의 네잎클로버가 일반 네잎클로버가 됨 |
| display | `nature.goal.1.display` | 🐣 둥지를 살펴 보자! | 🐣 Let's check out the nest! | **🐣 Let's help the baby bird find its nest!** | display만 둥지 살펴보기 |
| display | `nature.goal.3.display` | 🍁 단풍잎으로 왕관을 만들자! | 🍁 Let's make a crown with leaves! | **🍁 Let's make a leaf crown!** | 단풍잎 왕관이 crown with leaves로 어긋남 |
| label | `nature.goal.6.label` | 고슴도치 구하기 | Saving a Hedgehog | **Looking Through Leaves** | label과 나머지가 어긋남 |
| display | `nature.goal.6.display` | 🍁 낙엽 속 친구를 만나자! | 🍁 Let's meet the friend in the leaves! | **🍁 Let's look through the leaves!** | label과 나머지가 어긋남 |
| label | `nature.goal.7.label` | 황금빛 나무 찾아가기 | Finding the Bright Tree | **Finding the Golden Tree** | golden tree와 bright tree가 어긋남 |
| qFrag | `nature.goal.7.qFrag` | 황금빛 나무를 찾아가 볼까 | go find the bright tree | **go find the golden tree** | golden tree와 bright tree가 어긋남 |
| display | `nature.goal.7.display` | 🌳 황금빛 나무를 찾아가자! | 🌳 Let's go find the bright tree! | **🌳 Let's go find the golden tree!** | golden tree와 bright tree가 어긋남 |
| label | `nature.helper.1.label` | 호랑나비 | the tiger butterfly | **Tiger Butterfly** | 호랑나비를 butterfly로 오역 |
| qFrag | `nature.helper.1.qFrag` | 호랑나비랑 팔랑팔랑 같이 갈까 | go with the fluttering butterfly | **go with the fluttering tiger butterfly** | 호랑나비를 butterfly로 오역 |
| display | `nature.helper.1.display` | 🦋 호랑나비랑 같이 가자! | 🦋 Let's go with the butterfly! | **🦋 Let's go with the tiger butterfly!** | 호랑나비를 butterfly로 오역 |
| value | `nature.helper.1.value` | 팔랑팔랑 호랑나비랑 함께 가기 | went with the fluttering butterfly | **went with the fluttering tiger butterfly** | 호랑나비를 butterfly로 오역 |
| display | `nature.helper.2.display` | 🐸 개구리랑 같이 가자! | 🐸 Let's go with the frog! | **🐸 Let's go with the hopping frog!** | 폴짝폴짝 소실 |
| qFrag | `nature.helper.3.qFrag` | 토끼랑 깡총깡총 같이 갈까 | go with the hopping rabbit | **go with the hop-hop rabbit** | 깡총깡총 소실 |
| display | `nature.helper.3.display` | 🐇 토끼랑 같이 가자! | 🐇 Let's go with the rabbit! | **🐇 Let's go with the hop-hop rabbit!** | 깡총깡총 소실 |
| value | `nature.helper.3.value` | 깡총깡총 토끼랑 함께 가기 | went with the hopping rabbit | **went with the hop-hop rabbit** | 깡총깡총 소실 |
| display | `nature.cs0.s1.display` | 🌳 큰 나무 아래로 뛰어가자! | 🌳 Let's run under the big tree! | **🌳 Let's dash under the big tree!** | 후다닥 소실 |
| value | `nature.cs0.s1.value` | 큰 나무 아래로 후다닥 뛰어가기 | ran under the big tree | **dashed under the big tree** | 후다닥 소실 |
| display | `nature.cs2.s1.display` | 🪨 아까 본 큰 바위를 찾자! | 🪨 Let's find the big rock we saw! | **🪨 Let's go find the big rock we saw!** | value와 display의 동작이 어긋남 |
| display | `nature.cs7.s0.display` | 🦋 호랑나비랑 춤을 추자! | 🦋 Dance with the butterfly! | **🦋 Dance with the swallowtail!** | 호랑나비는 swallowtail · 살랑살랑 소실 |
| value | `nature.cs7.s0.value` | 호랑나비랑 살랑살랑 춤추기 | danced with the butterfly | **danced with the swallowtail, swish swish** | 호랑나비는 swallowtail · 살랑살랑 소실 |
| display | `nature.cs8.s1.display` | 🐇 토끼랑 후다닥 줍자! | 🐇 Pick them up quickly with the rabbit! | **🐇 Quick quick, pick them up with the rabbit!** | 후다닥 소실 |
| value | `nature.cs8.s2.value` | 개구리랑 폴짝폴짝 뛰어 낙엽 한곳에 모으기 | hopped with the frog to gather leaves in one spot | **hopped hop-hop with the frog to gather leaves in one spot** | 폴짝폴짝 소실 |
| display | `nature.cs8.s3.display` | 🧹 토끼 꼬리로 쓸자! | 🧹 Sweep them with the rabbit's tail! | **🧹 Sweep them with the rabbit's fluffy tail!** | 복슬복슬 소실 |
| value | `nature.cs8.s3.value` | 토끼랑 복슬복슬 꼬리로 낙엽 쓸어 모으기 | swept leaves with the rabbit's soft tail | **swept leaves with the rabbit's fluffy tail** | 복슬복슬 소실 |
| display | `nature.cs9.s0.display` | 🐸 개구리랑 웃겨 주자! | 🐸 Let's make it laugh with the frog! | **🐸 Let's make the frog laugh!** | 비문과 불일치 |
| value | `nature.cs9.s0.value` | 개구리랑 우스꽝스럽게 뛰어 웃겨 주기 | made funny jumps with the frog | **made the frog laugh with funny jumps** | 비문과 불일치 |
| display | `nature.cs10.s1.display` | 🐿️ 다람쥐랑 낙엽으로 가시를 감싸자! | 🐿️ Cover the sharp parts with leaves with the squirrel! | **🐿️ Cover the sharp parts with the leaves with the squirrel!** | 관사 없는 비문 |
| value | `nature.cs10.s1.value` | 다람쥐랑 낙엽으로 가시를 감싸기 | covered the sharp parts with leaves with the squirrel | **covered the sharp parts with the leaves with the squirrel** | 관사 없는 비문 |
| display | `nature.cs10.s3.display` | 🌀 다람쥐랑 낙엽을 살살 굴리자! | 🌀 Roll the leaves with the squirrel! | **🌀 Gently roll the leaves with the squirrel!** | 살살 소실 |
| value | `nature.cs10.s3.value` | 다람쥐랑 살살 굴려서 꺼내기 | rolled the leaves with the squirrel | **gently rolled the leaves with the squirrel** | 살살 소실 |
| display | `nature.cs11.s0.display` | 🐇 토끼랑 폴짝 건너자! | 🐇 Hop across with the rabbit! | **🐇 Hop-hop across with the rabbit!** | 폴짝 소실 |
| value | `nature.cs11.s0.value` | 토끼랑 폴짝 뛰어 건너기 | hopped across with the rabbit | **hopped-hop across with the rabbit** | 폴짝 소실 |
| value | `nature.cs11.s1.value` | 다람쥐랑 나뭇가지 다리 놓기 | made a bridge with the squirrel | **made a bridge with the squirrel using sticks** | 나뭇가지 소실 |
| value | `nature.cs11.s3.value` | 다람쥐랑 덩굴 줄을 타고 건너기 | swung across with the squirrel | **grabbed the vine and crossed with the squirrel** | 덩굴을 잡고 건너자 |
| display | `nature.advance.0.display` | 🤫 살금살금 걸어가자! | 🤫 Let's tiptoe! | **🤫 Tiptoe quietly!** | 살금살금 소실 |
| value | `nature.advance.0.value` | 살금살금 걸어가기 | tiptoed | **tiptoed quietly** | 살금살금 소실 |
| qFrag | `nature.advance.2.qFrag` | 콩콩 뛰며 가 볼까 | hop over there | **hop along** | 콩콩 소실 |
| display | `nature.advance.3.display` | 🌼 꽃 내음 맡으며 걷자! | 🌼 Let's smell the flowers! | **🌼 Let's walk and smell the flowers!** | 걷기 동작이 소실됨 |
| value | `nature.advance.3.value` | 꽃 내음을 맡으며 걷기 | smelled the flowers | **walked while smelling the flowers** | 걷기 동작이 소실됨 |
| display | `nature.celebrate.0.display` | 📸 손가락 네모로 찰칵! | 📸 Snap a photo with our fingers! | **📸 Snap a photo with a finger snap!** | 찰칵 소실 · label과 나머지가 어긋남 |
| qFrag | `nature.celebrate.1.qFrag` | 폴짝폴짝 만세 점프를 할까 | do a jump for joy | **do a hop-hop jump for joy** | 폴짝폴짝 소실 |
| display | `nature.celebrate.1.display` | 🙌 만세 점프를 하자! | 🙌 Let's jump for joy! | **🙌 Let's do a hop-hop jump for joy!** | 폴짝폴짝 소실 |
| value | `nature.celebrate.1.value` | 폴짝폴짝 만세 점프하기 | jumped for joy | **did a hop-hop jump for joy** | 폴짝폴짝 소실 |
| value | `nature.celebrate.2.value` | 손잡고 빙글빙글 돌기 | turned around holding hands | **spun around holding hands** | 빙글빙글 소실 |

## ⚠️ 낱말이 통째로 갈린 것 7건 (**적용됨** — 여기만 집중해서 보면 된다)

전·후에 겹치는 내용어가 없다. 대개 정당한 낱말 교체(`bag`→`backpack`)지만,
사건 자체가 바뀐 것도 이 모양이라 사람 눈이 갈 자리로 분리했다.

| 종류 | 키 | 한국어 | 전 | 후 |
|---|---|---|---|---|
| label | `adventure.play.1.label` | 배낭 메기 | Wearing a bag | **Backpack on** |
| qFrag | `adventure.play.1.qFrag` | 배낭을 메고 씩씩하게 출발할까 | wear our bag and start off | **put on our backpacks and set off** |
| display | `adventure.play.1.display` | 🎒 배낭 메고 씩씩하게 출발! | 🎒 Wear bag and start off! | **🎒 Backpack on — let's go!** |
| value | `adventure.play.1.value` | 배낭을 메고 씩씩하게 출발하기 | wore my bag and set off | **put on my backpack and set off** |
| qFrag | `growth.play.3.qFrag` | 제자리 폴짝 뛰고 시작할까 | jump up and down and start | **hop hop in place and start** |
| display | `growth.play.3.display` | 🐸 제자리에서 폴짝! | 🐸 Jump up and down! | **🐸 Hop hop in place!** |
| value | `growth.play.3.value` | 제자리에서 폴짝 뛰고 시작하기 | jumped up and down and started | **hopped in place and started** |

## 🔴 다른 카드와 답이 겹쳐 **되돌린** 것 13건 (적용 안 함)

두 카드가 같은 답을 받았다 = 번역이 아니라 **복사**다(2026-09-01 실사고의 서명).
어느 쪽이 주인인지 알 수 없어 둘 다 현행으로 되돌렸다. 그 카드들은 아직 안 고쳐진 상태다.

| 종류 | 키 | 한국어 | 현행(유지) | 모델이 낸 것(버림) |
|---|---|---|---|---|
| qFrag | `adventure.rest.1.qFrag` | 풀밭에 벌러덩 누울까 | lie down on the grass | ~~flop down on the grass~~ |
| display | `adventure.rest.1.display` | 🍃 풀밭에 벌러덩 눕자! | 🍃 Let's lie down on the grass! | ~~🍃 Let's flop down on the grass!~~ |
| value | `adventure.rest.1.value` | 풀밭에 벌러덩 누워 쉬기 | laid down on the grass | ~~flopped down on the grass~~ |
| qFrag | `nature.rest.1.qFrag` | 풀밭에 벌러덩 누울까 | lie down on the grass | ~~flop down on the grass~~ |
| display | `nature.rest.1.display` | 🍃 풀밭에 벌러덩 눕자! | 🍃 Let's lie on the grass! | ~~🍃 Let's flop onto the grass!~~ |
| value | `nature.rest.1.value` | 풀밭에 벌러덩 누워 쉬기 | laid down on the grass and rested | ~~flopped down on the grass and rested~~ |
| qFrag | `friendship.rest.0.qFrag` | 잔디에 벌러덩 누울까 | lie down on the grass | ~~flop down on the grass~~ |
| display | `friendship.rest.0.display` | 🍃 잔디에 벌러덩 눕자! | 🍃 Let's lie on the grass! | ~~🍃 Let's flop down on the grass!~~ |
| value | `friendship.rest.0.value` | 잔디에 벌러덩 누워 쉬기 | laid down on the grass to rest | ~~flopped down on the grass to rest~~ |
| qFrag | `growth.celebrate.3.qFrag` | 짝 하이파이브를 할까 | give a high five | ~~give a loud high five~~ |
| display | `growth.celebrate.3.display` | 🖐️ 하이파이브를 하자! | 🖐️ Let's give a high five! | ~~🖐️ Let's give a loud high five!~~ |
| qFrag | `magic.celebrate.3.qFrag` | 짝! 하이파이브를 할까 | give a high five | ~~give a loud high five~~ |
| display | `magic.celebrate.3.display` | 🖐️ 하이파이브를 하자! | 🖐️ Let's give a high five! | ~~🖐️ Let's give a loud high five!~~ |

---

## ✅ 최종 — 낱말이 통째로 갈린 카드 (정본)

🔴 **위 표의 «낱말이 통째로 갈린 것» 분류는 믿지 말 것.** 그 판정을 하던 `STOP` 목록에
`let's`가 빠져 있어(정규식이 아포스트로피를 남긴다) 거의 모든 `display`가 전·후 다
「Let's …!」로 시작한다는 이유로 **겹침=정상**으로 판정됐다(검수 지적 2026-09-01).
그래서 「하이파이브 → fighting spirit」 회귀가 이 자리에 안 실리고 본 표에 묻혔다.

아래가 STOP을 고친 뒤 **전 범위를 다시 판정한** 결과다. 사람이 볼 자리는 여기다.

```

adventure.play.1
  [label] 배낭 메기
     Wearing a bag
  →  Backpack on
  [qFrag] 배낭을 메고 씩씩하게 출발할까
     wear our bag and start off
  →  put on our backpacks and set off
  [display] 🎒 배낭 메고 씩씩하게 출발!
     🎒 Wear bag and start off!
  →  🎒 Backpack on — let's go!
  [value] 배낭을 메고 씩씩하게 출발하기
     wore my bag and set off
  →  put on my backpack and set off

growth.play.3
  [qFrag] 제자리 폴짝 뛰고 시작할까
     jump up and down and start
  →  hop hop in place and start
  [display] 🐸 제자리에서 폴짝!
     🐸 Jump up and down!
  →  🐸 Hop hop in place!
  [value] 제자리에서 폴짝 뛰고 시작하기
     jumped up and down and started
  →  hopped in place and started

growth.advance.3
  [label] 노래하며
     With a song
  →  Singing

magic.advance.0
  [label] 살금살금
     Tiptoeing
  →  Tiptoe

magic.celebrate.1
  [qFrag] 폴짝폴짝 만세 점프를 할까
     do some jumping exercises
  →  do a hop-hop hooray jump
  [display] 🙌 만세 점프를 하자!
     🙌 Let's do jumping exercises!
  →  🙌 Let's do a hooray jump!
  [value] 폴짝폴짝 만세 점프하기
     did jumping exercises
  →  did a hop-hop hooray jump

바뀐 카드 327장 · 낱말이 통째로 갈린 카드 5장
```
