/**
 * companionCastIds.ts — 조연(helpee) **정체 단위 식별자**와 저작 문구 드리프트 가드
 *
 * ## 왜 필요한가
 * `deriveCompanionCast`는 조연을 `{ name, role, trait }`로만 돌려준다 — **id가 없다.**
 * 그래서 "이 조연이 팔레트의 어느 캐릭터인가"를 아는 방법이 문자열 비교뿐이고,
 * 문자열로 에셋을 찾으면 팔레트 문구를 한 글자 고치는 순간 **조용히 어긋난다**
 * (힌트 카드에서 이미 난 사고 유형).
 *
 * ## 왜 목표 id가 아니라 정체 id인가
 * 그림 한 장에 대응하는 단위로 id를 준다. `아기 토끼`는 **목표 7건이 공유**하고
 * (`adventure.goal.0~3` 등) 문구도 전부 동일하다 — 목표마다 굽는 대신 **한 장을 공유**한다.
 * 실측: 목표 51건 중 helpee 있는 목표 21건 → **고유 정체 14종 · 에셋 변형 16장**.
 *
 * ## 왜 팔레트가 아니라 여기에 두는가 (설계 판정 2026-08-02)
 * 원안은 팔레트의 helpee 객체마다 `castId`를 넣는 것이었다. 그러면 **21곳을 수정**해야 하고
 * 오타 하나가 조용한 룩업 미스가 된다. 대신 이름→id 맵을 **한 곳에 모으고 CI가 전수 대조**한다:
 * 팔레트에 새 helpee가 생기거나 이름이 바뀌면 `companionCastIds.test.ts`가 **즉시 실패**한다.
 * 즉 "조용히 어긋남"이 "시끄럽게 실패"로 바뀐다 — 원안의 목적은 그대로 달성한다.
 *
 * ## 아직 아무것도 굽지 않았다
 * 이 파일은 **식별자와 가드만** 제공한다. 에셋(`/assets/cast/…`)은 존재하지 않고,
 * 런타임 경로도 바뀌지 않는다. 에셋 저작은 이 가드가 CI에 들어간 **다음** 단계다 —
 * 가드 없이 구운 에셋은 이미 사고가 예약된 상태다.
 */

/** 에셋 스타일 인덱스 — 기존 초상 규약과 동일(0=3D · 1=일본 애니 · 2=페이퍼콜라주). */
export type CastStyleIndex = 0 | 1 | 2;

/** 세계관 2변형을 갖는 정체(우정 테마)는 animal/human으로 갈린다. */
export type CastIdEntry = string | { animal: string; human: string };

/**
 * helpee 이름 → 정체 id.
 *
 * ⚠️ 키는 팔레트에 저작된 **이름 문자열 그대로**다. 팔레트에서 이름이 바뀌면
 *    가드 테스트가 실패하므로 여기도 함께 고쳐야 한다(그게 이 설계의 요점이다).
 */
export const HELPEE_CAST_IDS: Record<string, CastIdEntry> = {
  "아기 토끼": "helpee.baby-rabbit",
  "아기 별": "helpee.baby-star",
  "꼬마 요정": "helpee.little-fairy",
  "소원 꽃": "helpee.wish-flower",
  "댕댕이": "helpee.puppy",
  "곰인형": "helpee.teddy-bear",
  "호랑이 인형": "helpee.tiger-plush",
  "무당벌레": "helpee.ladybug",
  "새 친구": { animal: "helpee.new-friend.animal", human: "helpee.new-friend.human" },
  "속상한 친구": { animal: "helpee.upset-friend.animal", human: "helpee.upset-friend.human" },
  "아기 새": "helpee.baby-bird",
  "반딧불이": "helpee.firefly",
  "아기 부엉이": "helpee.baby-owl",
  "고슴도치": "helpee.hedgehog",
};

/**
 * FNV-1a 32비트 — 저작 문구의 **드리프트 감지용**이다(암호용 아님).
 * Deno·Node 양쪽에서 의존성 없이 동기로 돌아야 해서 crypto를 쓰지 않는다.
 */
export function traitHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * 구울 때 쓴 외형 문장의 해시. **에셋보다 이 가드가 먼저다.**
 * 팔레트 문구가 바뀌면 CI가 막고, 그때 그 정체의 그림을 다시 구워야 한다는 뜻이다.
 * (지금은 에셋이 없으므로 "문구가 언제 바뀌었는지"를 잡는 기준선 역할만 한다.)
 */
export const CAST_TRAIT_HASHES: Record<string, string> = {
  "helpee.baby-rabbit": "33ae4053",        // 아기 토끼 · 목표 7건 공유
  "helpee.baby-star": "e04c04a1",          // 아기 별
  "helpee.little-fairy": "e4cde691",       // 꼬마 요정
  "helpee.wish-flower": "31529b52",        // 소원 꽃
  "helpee.puppy": "9c068ea1",              // 댕댕이
  "helpee.teddy-bear": "284f18bf",         // 곰인형
  "helpee.tiger-plush": "3a21ca9c",        // 호랑이 인형
  "helpee.ladybug": "0c78bdbd",            // 무당벌레 · 목표 2건 공유
  "helpee.new-friend.animal": "f17af357",  // 새 친구(동물 세계)
  "helpee.new-friend.human": "04890c1b",   // 새 친구(사람 세계)
  "helpee.upset-friend.animal": "fd10f392",// 속상한 친구(동물 세계)
  "helpee.upset-friend.human": "e27ef246", // 속상한 친구(사람 세계)
  "helpee.baby-bird": "4d41588b",          // 아기 새
  "helpee.firefly": "210cec5a",            // 반딧불이
  "helpee.baby-owl": "eebe1c85",           // 아기 부엉이
  "helpee.hedgehog": "1424ec05",           // 고슴도치
};

/**
 * 이름(+세계관)으로 정체 id를 찾는다. 못 찾으면 `null` —
 * **호출부는 null이면 반드시 현행 런타임 생성 경로로 폴백해야 한다**(회귀 0이 계약).
 */
export function helpeeCastId(name: string, world?: "animal" | "human"): string | null {
  const e = HELPEE_CAST_IDS[name];
  if (!e) return null;
  if (typeof e === "string") return e;
  return e[world ?? "animal"] ?? null;
}

/**
 * 에셋 경로 규약 — 힌트 카드 823장(`/assets/choice-cards/{id}.webp`)과 같은 패턴.
 *
 * ⚠️ **이 경로를 이미지 생성에 URL로 넘기면 안 된다.** 참조 이미지 URL은 Supabase
 *    스토리지 호스트만 허용(fail-closed)이라 `/assets/…`는 **에러 없이 null**이 되어
 *    참조 없이 그려진다 — 결과는 조연 정체 붕괴다. 프런트가 읽어 **dataURL로 변환**해 보낸다.
 */
export function castAssetPath(castId: string, styleIndex: CastStyleIndex = 0): string {
  return `/assets/cast/${castId}.${styleIndex}.webp`;
}
