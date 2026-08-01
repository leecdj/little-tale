/**
 * anonymousLossWarning.ts — "지금 로그인하면 이 기기의 책을 잃는다"의 **순수 판정과 문구**.
 *
 * 왜 있나 (감사 2026-07-30 §B P0-2): 익명으로 만든 책은 `child_profiles`가 익명 uid에 묶여
 * 있는데, 기존 계정으로 로그인하면 ⑴ uid가 교체되고 ⑵ `ensureChildProfileForCurrentUser`가
 * `anon_child_profile_id`를 새 계정 프로필로 **덮어쓴다**. 익명 책장으로 가는 유일한 열쇠가
 * 지워지고, 옛 익명 계정으로 다시 로그인할 방법이 없어 **영구 소실**이다. 결제한 책도 포함된다.
 * 그런데 로그인 화면에는 경고가 **0건**이었고 토스트는 "로그인 완료! 내 책장으로 이동해요"였다.
 *
 * 승계(계정 간 이전)는 인가 증명·storage 고아가 미결이라 아직 만들 수 없다(감사 §E-1·E-2).
 * 그때까지의 방어는 하나뿐이다 — **알리고 멈춰 세운다.**
 *
 * 이 파일이 순수한 이유: 판정과 문구가 곧 계약이라 `node --test` 그물 안에 있어야 한다
 * (supabase 클라이언트를 물면 못 들어온다 — paymentGate.ts·paywallText.ts와 같은 모델).
 */

/**
 * 어떤 행동이 소실을 일으키는가.
 * - `login` — 지금 이 화면에서 로그인. 소실은 **버튼을 누르는 즉시**.
 * - `password-reset` — 재설정 메일 요청. 소실은 **메일 링크를 여는 순간**(그 링크가 세션을
 *   그 계정으로 바꾼다 — `detectSessionInUrl`). 링크를 연 뒤에는 우리 코드가 실행되기 전에
 *   이미 익명 세션이 사라져 있어 **막을 수 없다.** 그래서 메일 요청이 마지막 방어 지점이다.
 */
export type AnonymousLossTrigger = "login" | "password-reset";

export interface AnonymousLossInput {
  /**
   * 현재 세션이 익명인가. **`null` = 판정 불가**(세션 조회 실패 등).
   * 조회 실패를 "익명 아님"으로 읽으면 경고가 사라진다.
   */
  isAnonymous: boolean | null;
  /** 이 기기(localStorage)에 남아 있는 이야기 수. */
  localStoryCount: number;
  /** 기본 `login`. */
  trigger?: AnonymousLossTrigger;
  /**
   * 채팅 진입 로그인 게이트(`isChatLoginGateEnabled`)가 켜져 있는가.
   *
   * 🔴 켜져 있으면 **익명 세션은 이야기를 만들 수 없다**(그게 게이트의 계약이다).
   * 그러면 `localStoryCount > 0`은 더 이상 "익명이 잃을 것이 있다"의 증거가 아니라
   * **로그인해서 만들고 로그아웃한 흔적**이다 — `signOut()`이 `magicmo_saved_stories`를
   * 지우지 않기 때문이다(`auth.ts`는 `CHILD_PROFILE_KEY`만 제거). 그 책들은 계정 DB에
   * 그대로 있고 재로그인하면 책장이 다시 읽어온다. 즉 **잃는 것이 없는데 잃는다고 겁을 준다.**
   */
  gateEnabled?: boolean;
}

export interface AnonymousLossWarning {
  shouldWarn: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
}

/**
 * 로그인을 진행하기 전에 경고를 띄워야 하는가.
 *
 * 🔴 **비대칭이 판정 방향을 정한다.** 오탐(이미 계정이 있는 사람에게 경고)은 버튼 한 번으로
 * 지나가지만, 미탐(경고 없이 소실)은 **되돌릴 방법이 없다**(승계 미구현 + 옛 익명 계정 재로그인 불가).
 * 그래서 익명 여부를 **판정하지 못하면 경고 쪽으로 기운다** — 단, 잃을 것이 실제로 있을 때만
 * (`localStoryCount > 0`). 아무것도 없는 새 방문자에게 경고를 띄우면 그건 그냥 소음이다.
 *
 * ⚠️ **개수를 문구에 쓰지 않는다**(2026-07-31 편집장 지적). `localStoryCount`는 이 기기의 기록 수라
 * **예전에 로그인해서 만든 책까지 센다** — 그것들은 이미 계정에 있어 사라지지 않는데도 손실로
 * 읽힌다. 숫자는 판정에만 쓰고(있냐/없냐), 문구는 사실만 말한다.
 *
 * 🔴 **게이트가 켜지면 그 "예전에 로그인해서 만든 책"이 유일한 경우가 된다**(2026-08-01).
 * 위 ⚠️는 문구에서 숫자만 뺐지만, 게이트 ON에서는 판정 자체가 뒤집힌다 — `gateEnabled` 참조.
 * 대가는 게이트를 켜기 전 익명으로 만든 로컬 책이 경고 없이 사라지는 것인데, 그 코호트는
 * 게이트 시행일로 고정되어 줄어들고, **현재 흐름에서도 결국 `signin`이라 어차피 잃는다**
 * (경고는 3동작을 더 시킬 뿐 막지 못한다). 반대편 비용은 영구적이다 — 로그아웃한 재방문자
 * **전원**이 매번 거짓 경고를 본다.
 */
export function anonymousLossWarning(input: AnonymousLossInput): AnonymousLossWarning {
  const count = Number.isFinite(input.localStoryCount) ? Math.max(0, Math.trunc(input.localStoryCount)) : 0;
  // isAnonymous === false 일 때만 "잃을 게 없다"고 단정한다. null(판정 불가)은 경고 쪽.
  // 게이트 ON이면 익명은 애초에 이야기를 만들 수 없다 → 로컬 기록은 소실 증거가 아니다.
  const shouldWarn = !input.gateEnabled && count > 0 && input.isAnonymous !== false;

  // ⚠️ 문구 규율: **옮겨준다고 말하지 않는다.** 옮기는 기능이 아직 없다.
  // "영구 보관돼요"(구 StoryStudio 문구)는 정확히 반대를 약속했고 그게 P1-1이다.
  if (input.trigger === "password-reset") {
    return {
      shouldWarn,
      title: "이 기기에서 만든 이야기는 함께 옮겨지지 않아요",
      description:
        "재설정 메일의 링크를 열면 그 계정으로 바뀌면서, 이 기기에서 만든 이야기는 " +
        "그 계정에서 보이지 않아요. 계속할까요?",
      confirmLabel: "메일 받기",
      cancelLabel: "돌아가기",
    };
  }

  return {
    shouldWarn,
    title: "이 기기에서 만든 이야기는 함께 옮겨지지 않아요",
    description:
      "다른 계정으로 로그인하면 이 기기에서 만든 이야기는 그 계정에서 보이지 않아요. 계속할까요?",
    confirmLabel: "로그인하기",
    cancelLabel: "돌아가기",
  };
}
