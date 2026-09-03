/**
 * draftPortrait.ts — 로그인 전 주인공 초상이 사는 곳. IndexedDB **한 슬롯**.
 *
 * [ADR-0053 §2.2] 로그인 벽이 페이월 안으로 옮겨가면 Q1~Q3은 서버에 아무것도 만들지 않는
 * 초안이 된다. 대화는 기존 로컬 저장분이 이미 받는데, **초상만 갈 곳이 없다** —
 * Storage RLS가 `{auth.uid()}/` 폴더를 요구하기 때문이다(`uploadPortrait.ts`).
 * 로그인 없이 깨지던 유일한 지점이 여기였고, 이 파일이 그 구멍을 메운다.
 *
 * ## 🔴 왜 localStorage가 아닌가
 * `storyStorage.ts`는 base64를 **일부러 벗겨낸다** — `:61`(character.imageUrl) ·
 * `:70`(customCharacter.avatarImageUrl) · `:83`(storyBible.visualAnchor.selectedImageUrl) ·
 * `:97`(messages[].portraitUrl, 정의는 `sessionHandoff.ts:34`). 그 코드의 주석이 이유를
 * 적어 뒀다: *"초상이 dataURL로 남으면 base64(~2.4M자)가 매 답변 자동저장마다 localStorage
 * 5MB quota를 위협"*(2026-07-08 실사고). **초안 초상을 거기 넣는 것은 그 결정을 되돌리는
 * 것**이고, 되돌리면 같은 사고가 무료 구간 전체에서 난다.
 *
 * ## 🔴 왜 Blob이 아니라 dataURL 문자열인가
 * 소비처 둘이 모두 dataURL을 받는다 — `uploadPortraitToStorage`(`uploadPortrait.ts:26`)와
 * `<img src>`. Blob으로 두면 양쪽에서 변환이 생기고, object URL 수명 관리
 * (`revokeObjectURL` 누락 = 누수 / 조기 해제 = 깨진 이미지) 결함군이 통째로 딸려 온다.
 * IndexedDB는 문자열 크기에 localStorage 같은 벽이 없다.
 *
 * ## 실패는 전부 접는다
 * 프라이빗 모드 등에서 IndexedDB가 막히면 `null`/`false`로 떨어진다. 그때 잃는 것은
 * **새로고침 복원뿐**이고(초상은 메모리에 이미 있다) 챗은 죽지 않는다. 초안은 없어도
 * 제품이 사는 것이라, 여기서 throw하면 잃는 것보다 깨는 것이 크다.
 */

const DB_NAME = "littletale-draft";
const DB_VERSION = 1;
const STORE = "portrait";
/** 슬롯은 하나다 — 로그인 전에 두 이야기를 동시에 만들 수 없다. 대조는 `localStoryId`가 한다. */
const SLOT = "current";

export interface DraftPortrait {
  /**
   * 어느 로컬 저장분의 초상인가.
   * 🔴 슬롯이 하나뿐이라 이 대조가 없으면 **새 이야기에 옛 주인공이 붙는다**(H15).
   */
  localStoryId: string;
  /** `data:image/...;base64,...` — 업로드와 `<img src>`가 그대로 쓴다. */
  dataUrl: string;
  /** 플러시가 업로드 경로를 조립할 때 쓴다(`{uid}/{characterUuid}/portrait-{styleIdx}-...`). */
  characterUuid: string;
  styleIdx: number;
  /** Vision 외모 JSON. 캐릭터 락에 다시 실린다(절대룰 #8). */
  appearance?: unknown;
  savedAt: number;
}

/**
 * 읽어 온 레코드를 이 이야기에 써도 되는가. **순수** — 테스트는 여기만 본다.
 *
 * 빈 `localStoryId`를 거르는 이유: 호출부가 `currentStoryIdRef.current ?? ""`로 부를 수 있고,
 * 그러면 빈 문자열끼리 우연히 일치해 아무 초안이나 붙는다.
 */
export function pickDraftPortrait(
  rec: DraftPortrait | null | undefined,
  localStoryId: string,
): DraftPortrait | null {
  if (!rec || !localStoryId) return null;
  if (rec.localStoryId !== localStoryId) return null;
  if (typeof rec.dataUrl !== "string" || !rec.dataUrl.startsWith("data:")) return null;
  return rec;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      // 다른 탭이 옛 버전을 열고 있으면 upgrade가 막힌다 — 기다리지 않고 접는다.
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** 초안 초상을 저장한다. 성공 여부만 돌려준다 — 실패해도 호출부는 계속 진행한다. */
export async function saveDraftPortrait(v: DraftPortrait): Promise<boolean> {
  if (!v.localStoryId || !v.dataUrl.startsWith("data:")) return false;
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(v, SLOT);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/** 이 이야기의 초안 초상을 읽는다. 없거나 다른 이야기 것이면 `null`. */
export async function loadDraftPortrait(localStoryId: string): Promise<DraftPortrait | null> {
  if (!localStoryId) return null;
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(SLOT);
      req.onsuccess = () =>
        resolve(pickDraftPortrait(req.result as DraftPortrait | undefined, localStoryId));
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * 초안 초상을 지운다.
 * 🔴 **플러시가 끝난 뒤에만 부른다**(ADR-0053 §2.3). 그 앞에서 부르면 실패한 플러시가
 * 되돌아갈 곳을 없앤다 — S7이 막으려는 바로 그 상태다.
 */
export async function clearDraftPortrait(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    db.transaction(STORE, "readwrite").objectStore(STORE).delete(SLOT);
  } catch {
    /* 지우지 못해도 다음 저장이 덮는다 — 조용히 넘어간다 */
  }
}
