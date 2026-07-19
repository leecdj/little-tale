/**
 * portraitPrefetch.ts — 조연 초상 **선생성** 저장소 (인메모리).
 *
 * 왜: 미리보기에서 조연이 등장하는 페이지는 조연 초상이 끝나야 자기 이미지를 요청한다
 * (`PreviewStory.tsx`). 그래서 이미지 생성이 2번 직렬로 이어져 체감 ~36초가 된다.
 * 채팅 중(Q8)에 미리 그려두면 미리보기 진입 시 이미 준비돼 있어 전부 동시 출발한다.
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §4-A
 *
 * 왜 sessionStorage가 아닌 인메모리인가:
 *   StoryStudio → PreviewStory는 클라이언트 라우팅(`navigate()`)이라 JS 컨텍스트가 유지된다.
 *   직렬화가 아예 없으므로 과거 quota 사고(base64 핸드오프) 경로를 건드리지 않는다.
 *   하드 리로드로 유실되면 소비처가 직접 생성한다 — **폴백이 곧 현행 동작**이다.
 *
 * 생성 함수를 주입받는 이유: supabase 클라이언트를 임포트하지 않아야 이 모듈이
 * 테스트 가능하다(이 리포는 node --test가 `@/` 별칭을 풀지 못한다).
 */

export type PortraitRole = "helper" | "helpee";

/** 초상 생성 입력 — 하나라도 다르면 다른 그림이 나오므로 전부 일치해야 재사용 가능. */
export interface PortraitInputs {
  name: string;
  trait: string;
  artStyle?: string;
  world?: string;
  heroSpeciesKo?: string;
  humanForm?: string;
}

interface Entry<T> {
  inputs: PortraitInputs;
  promise: Promise<T | null>;
}

const store = new Map<PortraitRole, Entry<unknown>>();

/** 입력 동일성 — 필드 하나라도 다르면 다른 초상이므로 재사용 불가. */
export function samePortraitInputs(a: PortraitInputs, b: PortraitInputs): boolean {
  return (
    a.name === b.name &&
    a.trait === b.trait &&
    a.artStyle === b.artStyle &&
    a.world === b.world &&
    a.heroSpeciesKo === b.heroSpeciesKo &&
    a.humanForm === b.humanForm
  );
}

/**
 * 초상 생성을 미리 착수한다. 같은 입력으로 이미 착수했으면 **다시 부르지 않는다**
 * (중복 생성 = 이미지 비용 낭비). 입력이 달라졌으면 새로 착수한다.
 */
export function prefetchPortrait<T>(
  role: PortraitRole,
  inputs: PortraitInputs,
  generate: (inputs: PortraitInputs) => Promise<T | null>,
): void {
  const existing = store.get(role);
  if (existing && samePortraitInputs(existing.inputs, inputs)) return;
  store.set(role, { inputs, promise: generate(inputs) as Promise<unknown | null> });
}

/**
 * 선생성된 초상을 꺼낸다. **입력이 정확히 일치할 때만** 돌려준다 —
 * 어긋나면 null을 주어 소비처가 직접 생성하게 한다(잘못 그려둔 조연을 쓰는 것보다 안전).
 */
export function takePrefetchedPortrait<T>(
  role: PortraitRole,
  inputs: PortraitInputs,
): Promise<T | null> | null {
  const entry = store.get(role);
  if (!entry || !samePortraitInputs(entry.inputs, inputs)) return null;
  return entry.promise as Promise<T | null>;
}

/**
 * 저장소를 비운다. **현재 소비처는 테스트(케이스 간 격리)뿐이며, 앱은 호출하지 않는다.**
 *
 * 앱에서 굳이 부를 필요가 없는 이유: 재사용은 `takePrefetchedPortrait`의 입력 일치 검사가
 * 통제하므로, 다른 이야기의 초상이 남아 있어도 입력이 달라 절대 재사용되지 않는다.
 * 저장소도 역할당 1개(최대 2개)로 새 입력이 덮어써 무한히 자라지 않는다.
 * 즉 정확성은 이 함수에 의존하지 않는다 — 있으면 편한 정리 수단일 뿐.
 */
export function clearPortraitPrefetch(): void {
  store.clear();
}
