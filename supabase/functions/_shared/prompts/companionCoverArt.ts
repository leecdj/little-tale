/**
 * companionCoverArt.ts — 미리보기 **표지**가 아이가 고른 목표를 그림으로 반영하기 위한 저작 테이블.
 *
 * 배경: 티저 이미지는 곧 미리보기 책의 **표지**다(StoryStudio가 uploadPreviewCover로 올리고
 *   PreviewStory의 CoverPage가 그걸 쓴다). 그런데 표지 장면은 티저 산문의 **첫 문장**
 *   (주인공이 무대에서 논다)만 그려서, 아이가 Q3에서 고른 목표가 그림에 **0% 반영**됐다
 *   (실측 2026-08-01: 목표 A/B 24쌍 전부 sceneSpec 바이트 동일).
 *
 * 두 경로 — 목표의 성격이 가른다:
 *   - `prop`   : 목표가 사물·장소·활동 → hero 단독 그대로, 목표 상징물만 FIXED PROPS로 얹는다.
 *                **이미지 순증 0**, 참조 초상 불필요.
 *   - `helpee` : 목표가 **생물 그 자체**(아기 토끼 구출·요정 웃게 하기…) → 조연을 표지에 등장시킨다.
 *                반드시 **참조 초상 첨부로만** 한다 — 텍스트 명세만으로는 시그니처가 통째로 사라진다
 *                (실측: 하늘색 스카프 소실). 표지는 본편 20p와 같은 인물이어야 한다.
 *   - 미등재   : 현행 유지(hero 단독·무소품). 대상이 생물인데 helpee가 미저작인 경우가 여기 온다.
 *
 * prop 저작 3원칙 — 실측으로 얻었다(어긴 4건이 표지에서 안 보였다):
 *   1. **크게** — 표지는 1:1이고 주인공이 화면 절반이다. 깃털·접힌 조끼는 픽셀이 안 남는다.
 *   2. **대비되게** — 무대 색의 반대. 초록 언덕의 초록 클로버는 묻힌다.
 *   3. **무대에 없는 것** — 소풍 언덕 scenery엔 이미 돗자리가 깔려 있어 "빈 돗자리"가 구별되지
 *      않았다(→ 밀짚모자로 교체 후 PASS).
 *
 * ⚠️ **장소 표현 금지** — 같은 목표가 시드에 따라 다른 무대에 뜬다(adventure.goal.1 =
 *    숲속 산책길/시냇가, magic 4건 전부). FIXED SCENERY가 장소를 확정하므로 여기선 **사물 자체만**.
 * ⚠️ 6테마 재저작으로 **목표 카드가 갈리면 이 표도 함께** 고친다(카드 문구↔카드 그림과 같은 결합).
 */

/** 목표 optionId → 표지 연출. `prop`과 `helpee`는 배타. */
export type CoverArt = { prop: string; helpee?: never } | { helpee: true; prop?: never };

export const COVER_ART_BY_GOAL: Record<string, CoverArt> = {
  // ── adventure ──
  "adventure.goal.0": { prop: "the treasure chest — a small wooden chest with brass corners and a domed lid, resting half-open, warm golden light spilling from inside" },  // 보물 찾기 · 숲속 산책길
  "adventure.goal.1": { helpee: true },  // 아기 토끼 구출 · 숲속 산책길/시냇가
  "adventure.goal.2": { prop: "the rainbow waterfall — a slender waterfall visible in the distance, its spray catching the light in a soft rainbow arc" },  // 무지개 폭포 · 시냇가
  "adventure.goal.3": { prop: "the treasure map — one large weathered treasure map, cream-colored with curling torn edges and bold dark ink lines, spread open and prominent in the foreground" },  // 지도 조각 모으기 · 초록 언덕
  "adventure.goal.4": { prop: "the red kite — a bright red diamond kite with a yellow tail ribbon, tangled up out of reach with its string dangling loose" },  // 연 되찾기 · 초록 언덕
  "adventure.goal.5": { prop: "the crystal glow — a cluster of pale blue-violet crystals glowing softly in the distance" },  // 수정 방 찾기 · 깜깜 동굴
  "adventure.goal.6": { prop: "the sparkle stone — one smooth palm-sized stone glowing soft pearly white, resting apart from the ordinary stones" },  // 반짝돌 찾기 · 깜깜 동굴

  // ── magic ──
  "magic.goal.0": { helpee: true },  // 아기 별 켜기 · 마법 숲/하늘 사탕성
  "magic.goal.1": { helpee: true },  // 요정 웃게 하기 · 마법 숲/마법사 탑
  "magic.goal.2": { helpee: true },  // 소원 꽃 피우기 · 마법사 탑/반짝 연못
  "magic.goal.3": { prop: "the great door — a tall arched door of pale carved stone, its edges traced with faintly glowing golden runes, standing firmly shut" },  // 커다란 문 열기 · 반짝 연못/하늘 사탕성

  // ── nature ──
  "nature.goal.0": { prop: "the lucky clover — one four-leaf clover standing alone and prominent in the foreground, far larger than the grass around it, its leaves rimmed with a soft golden shimmer" },  // 네잎클로버 찾기 · 시냇가
  "nature.goal.1": { helpee: true },  // 아기 새 둥지 찾아주기 · 시냇가
  "nature.goal.2": { helpee: true },  // 반딧불이 만나기 · 꽃밭
  "nature.goal.3": { prop: "the autumn leaves — a small gathered pile of red, orange, and yellow maple leaves, with two already threaded together into the start of a crown" },  // 단풍잎 왕관 만들기 · 큰 나무
  "nature.goal.4": { prop: "the wish flower — one single flower far larger than every other bloom around it, a tall tightly-closed bud of deep violet with a bright inner glow, unmistakably different from the small open flowers filling the field" },  // 소원 꽃 깨우기 · 꽃밭
  "nature.goal.5": { helpee: true },  // 아기 부엉이 도와주기 · 큰 나무
  "nature.goal.6": { helpee: true },  // 고슴도치 구하기 · 단풍 언덕
  "nature.goal.7": { prop: "the golden tree — one tall tree whose leaves are solid metallic gold and visibly glowing, standing alone and unmistakably brighter than the red and orange autumn trees around it" },  // 황금빛 나무 찾아가기 · 단풍 언덕

  // ── family ──
  "family.goal.0": { prop: "the party things — a small bundle of party supplies tucked out of sight: three pastel balloons not yet inflated, a folded paper garland, and a tiny party hat" },  // 깜짝 파티 · 거실 소파
  "family.goal.1": { helpee: true },  // 곰인형 구하기 · 거실 소파
  "family.goal.2": { helpee: true },  // 호랑이 인형 구출 · 고소한 부엌
  "family.goal.3": { prop: "the snack plate — a round white plate holding three golden cookies and a small cup, set ready to be carried" },  // 간식 배달 · 마당 그네
  "family.goal.4": { prop: "the star cookies — a baking tray of star-shaped cookie dough cut and laid out ready for the oven, a small star cookie cutter resting beside it" },  // 별 쿠키 굽기 · 고소한 부엌
  "family.goal.5": { helpee: true },  // 무당벌레 구하기 · 마당 그네
  "family.goal.6": { prop: "the wish star — one large brilliant star hanging low and close in the night sky beyond the window, many times brighter than the rest, throwing a visible beam of soft light into the room" },  // 별님 소원 빌기 · 포근한 침대
  "family.goal.7": { prop: "the star shard — a small palm-sized shard of pale crystal shaped like a broken star point, giving off a soft silver light where it fell" },  // 별 조각 비밀 찾기 · 포근한 침대

  // ── friendship ──
  "friendship.goal.0": { helpee: true },  // 새 친구랑 손잡기 · 놀이터
  "friendship.goal.1": { helpee: true },  // 속상한 친구 웃게 하기 · 놀이터
  "friendship.goal.2": { prop: "the sand bucket and spade — a small yellow bucket turned over with a red plastic spade stuck upright beside it, ready for building" },  // 모래성 쌓기 · 나무 아지트
  "friendship.goal.3": { prop: "the shared snack — an open lunchbox holding two halves of a sandwich and a small bunch of grapes, set out ready to share" },  // 간식 나누기 · 잔디 운동장
  "friendship.goal.4": { prop: "the empty third seat — three small wooden stools set in a circle with one of them empty, a blue cap left behind on the empty one" },  // 세 번째 친구 찾기 · 나무 아지트
  "friendship.goal.5": { prop: "the spare team bib — one bright orange numbered team bib lying spread open and flat on the green grass in the foreground, large and clearly shaped like a sleeveless vest, the only one left unclaimed" },  // 팀에 껴 주기 · 잔디 운동장
  // "friendship.goal.6" — 다친 새 도와주기 · 소풍 언덕 · 미반영: 대상이 생물인데 helpee 미저작 → hero 단독 유지
  "friendship.goal.7": { prop: "the left-behind straw hat — one large straw sun hat with a red ribbon band, lying alone and prominent on the grass in the foreground, clearly forgotten by someone" },  // 돗자리 주인 찾기 · 소풍 언덕

  // ── growth ──
  "growth.goal.0": { prop: "the picture book — one thick picture book lying open face-up, colorful illustrations on its pages and a ribbon bookmark trailing from the spine" },  // 책 읽기 · 도서관
  "growth.goal.1": { prop: "the story notebook — an open blank notebook with a stubby pencil resting in the crease and a few loose character sketches beside it" },  // 이야기 만들기 · 도서관
  "growth.goal.2": { prop: "the little microphone — a small toy microphone on a short stand, waiting alone in a pool of warm light" },  // 노래하기 · 작은 무대
  "growth.goal.3": { prop: "the dance ribbon — a long swirling ribbon wand in bright pink and yellow, lying ready on the floor" },  // 춤추기 · 작은 무대
  "growth.goal.4": { prop: "the clay lump — a soft lump of terracotta clay on a wooden board with a small sculpting stick beside it, one thumbprint pressed into its side" },  // 찰흙 인형 만들기 · 미술 교실
  "growth.goal.5": { prop: "the drawing set — a large sheet of blank white paper with an open box of chunky crayons beside it, three crayons rolled onto the paper" },  // 그림 그리기 · 미술 교실
  "growth.goal.6": { prop: "the two-wheeled bicycle — a small bicycle with a mint-green frame and a woven front basket, parked upright and waiting, training wheels removed" },  // 두발자전거 타기 · 자전거 동산
  "growth.goal.7": { prop: "the summit flag — one bright red triangular flag on a slim pole planted at the very top of the slope, clearly marking the goal" },  // 언덕 끝까지 오르기 · 자전거 동산
};

/** 표지 연출 조회 — 미등재면 null(현행 hero 단독 유지). */
export function coverArtFor(goalOptionId: string | undefined): CoverArt | null {
  if (!goalOptionId) return null;
  return COVER_ART_BY_GOAL[goalOptionId] ?? null;
}
