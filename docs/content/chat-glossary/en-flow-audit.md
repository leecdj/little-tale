# 영어 챗 **흐름** 감사 (en)

아이가 보는 **한 화면**(고른 카드 → 밀리의 말 → 질문 → 다음 카드들)을 888개 판정했다.
줄 단위 감사가 구조적으로 못 보는 **이음매**를 본다.

| 무엇을 봤나 | 걸린 화면 |
|---|---|
| 이어짐 — 고른 카드와 그 결과가 같은 사건인가 | 4 |
| 따라가기 — 4~8세가 한 번 듣고 아는가 | 0 |
| 고르고 싶은가 — 카드 둘이 다른 재미를 약속하는가 | 6 |
| **합계(중복 제외)** | **10 / 888** |

## 이어짐 — 4개

| 테마 | Q | 고른 카드 | 문제가 된 줄 | 왜 |
|---|---|---|---|---|
| adventure | 6 | 🐸 Hop-hop, jump out like a frog! | After jumping out, the rabbit smiled for the first time! | 토끼가 갑자기 등장합니다. |
| friendship | 9 | 🖐️ Let's all high five! | Clap clap, I all high fived! | 선택한 카드와 일치하지 않는 행동을 설명합니다. |
| friendship | 10 | 💨 Push each other on the swing! | I pushed each other and the swing went high up in the sky! | 밀리가 혼자 그네를 밀었다고 말하고 있어요. |
| growth | 7 | 🌬️ Let's take a big breath! | The lights are too bright, and I've forgotten the words! My mind's gone blank! | 화면에 없는 새로운 요소가 도입되었습니다. |


## 고르고 싶은가 — 6개

| 테마 | Q | 고른 카드 | 문제가 된 줄 | 왜 |
|---|---|---|---|---|
| magic | 7 | 🤝 Let's hold the fairy's hand! | Let's play shadow games with the owl! | 두 카드가 거의 동일한 활동을 제안합니다. |
| magic | 7 | 💧 Let's give it some water! | Push the clouds away! | 카드들이 거의 같은 행동을 제안합니다. |
| friendship | 7 | 🤝 Hold their hand tight! | Let's hold hands with the cat! | 두 카드가 거의 같은 행동을 제안합니다. |
| family | 7 | 🦘 Hop up and try pressing it! | Share cookies with Grandma! | 두 카드 모두 강아지를 진정시키는 방법과 관련이 없습니다. |
| nature | 7 | 🔍 Look closely at each leaf! | 🌸 Follow the flowers with the butterfly! | 선택지가 거의 동일한 행동을 제안합니다. |
| nature | 7 | 🐿️ Trust the squirrel's nose! | 🌸 Follow the flowers with the butterfly! | 선택지가 거의 동일한 내용을 제공하고 있습니다. |


---

## 판정 결과 — 걸린 10개를 사람이 다시 본 결론 (2026-09-02)

기계 판정을 그대로 결론으로 쓰지 않았다. 10개를 하나씩 근거와 대조한 결과다.

### 고쳤다 (3화면 · 10줄)

| 화면 | 무엇이 | 근거 |
|---|---|---|
| friendship Q9·Q10 | 「다 같이」·「서로」가 `I all high fived`·`I pushed each other`로 — **혼자 할 수 없는 일에 «I»** | 인칭 재저작(669줄)의 부작용. 같은 부류 **6줄**을 `we`로. 게이트 `chatEnPersonAgreement.test.ts` 추가 |
| family cs9 (Q7) | 「할머니**랑** 쿠키를 주자」가 `Share cookies with Grandma!`로 — **받는 대상(강아지)이 사라졌다** | 질문은 「How should we calm the **puppy**?」인데 카드에 puppy가 없다. `result`는 "the puppy gobbled it up"이라 원문은 강아지에게 주는 것이 맞다. **4줄** 수정 |

### 오탐이었다 (7화면) — 근거를 남긴다

| 화면 | 판정이 말한 것 | 왜 오탐인가 |
|---|---|---|
| adventure Q6 | 「토끼가 갑자기 등장」 | `adventure.episodes.0.situation`이 「The rabbit is crying」으로 **에피소드 도입부에서 이미** 소개한다. 이 감사는 **직전 한 턴만** 컨텍스트로 주므로 그 앞을 못 본다 |
| growth Q7 | 「화면에 없는 새 요소 도입」 | `crisisIntro`는 **6테마 공통 서사 장치**다 — 카드와 무관한 새 위기가 «그런데/갑자기»로 들어오는 것이 설계다(family: 「문이 삐걱 열려!」, 「장난감 탑이 흔들려!」) |
| Q7 카드 5건 | 「두 카드가 거의 같은 행동」 | Q7은 «조력자가 정해진 뒤 **그 조력자와 무엇을 할까**»를 고르는 자리다. 두 카드가 같은 조력자를 부르는 것이 설계이고 **한국어도 그렇다**(「강아지랑 끌어올리자」/「강아지랑 모래 쿠션을 만들자」) |

### 🔴 이 감사 도구의 한계 (다음 사람이 알아야 할 것)

1. **컨텍스트가 직전 한 턴뿐이다.** 에피소드 도입부에서 소개된 인물을 «갑자기 등장»으로 본다.
   넓히려면 그 화면까지의 경로 전체를 실어야 하는데 토큰이 커진다 — 트레이드오프를 알고 쓸 것.
2. **「고르고 싶은가」 항목은 지금 상태로 신뢰할 수 없다.** Q7의 구조(같은 조력자·다른 행동)를
   모르고 판정해 5건을 오탐했다. 이 축을 쓰려면 «무엇이 갈려야 하는가»를 자리별로 알려 줘야 한다.
3. 그럼에도 **줄 단위 감사가 못 보는 것을 봤다** — 인칭 비문 6줄과 수신자 소실 4줄은
   문장 하나만 보면 시제·주어·어휘가 다 옳아서 앞선 어느 게이트에도 안 걸렸다.

**종결**: 위 10화면은 전부 처리됐다(수정 3화면 · 오탐 7화면, 근거 기록). 열린 항목 없음.
