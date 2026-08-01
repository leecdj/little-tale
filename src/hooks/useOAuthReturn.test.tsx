/**
 * useOAuthReturn.test.tsx — "소셜 복귀 실패를 잡는 유일한 지점"의 분기 전수.
 *
 * 순수 함수(`socialAuthFlow.ts`)는 `node --test`가 덮지만, **그것들을 엮는 오케스트레이션**
 * (에러 유무 판정 → 표식 병합 → 주소 정리 → 이동)은 `window.location`·`history`를 만지므로
 * jsdom이 필요하다. 이 훅이 잘못 돌면 사고가 그대로 재발한다(침묵) 또는 **정상 로그인이
 * 로그인 화면으로 튕긴다**(오탐) — 양방향으로 위험해서 분기별로 잠근다.
 *
 * ⚠️ jsdom의 `location.replace`는 "Not implemented"로 던진다. 그래서 `window.location`을
 * 통째로 대체해 호출을 관찰한다(주소 파싱도 이 스텁이 제공한다).
 */
import { describe, test, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useOAuthReturn } from "./useOAuthReturn";
import {
  SOCIAL_MARK_KEY,
  readSocialLoginMark,
  writeSocialLoginMark,
} from "@/lib/socialAuthFlow";

const ERR_QS =
  "?error=server_error&error_code=identity_already_exists" +
  "&error_description=Identity+is+already+linked+to+another+user";

const replaced: string[] = [];
const replacedState: string[] = [];
let origLocation: Location;

function setLocation(pathname: string, search: string, hash = "") {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      pathname, search, hash,
      href: `http://localhost${pathname}${search}${hash}`,
      origin: "http://localhost",
      replace: (u: string) => { replaced.push(u); },
    },
  });
}

beforeEach(() => {
  origLocation = window.location;
  replaced.length = 0;
  replacedState.length = 0;
  sessionStorage.clear();
  vi.spyOn(window.history, "replaceState").mockImplementation(
    (_s: unknown, _t: string, url?: string | URL | null) => { replacedState.push(String(url)); },
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  Object.defineProperty(window, "location", { configurable: true, value: origLocation });
  vi.restoreAllMocks();
});

describe("useOAuthReturn", () => {
  test("에러가 없으면 아무 데도 보내지 않는다 — 오탐은 멀쩡한 로그인을 막는다", () => {
    setLocation("/", "?code=abc123", "#sb=");
    renderHook(() => useOAuthReturn());
    expect(replaced).toEqual([]);
    expect(replacedState).toEqual([]);
  });

  test("성공 왕복이면 남은 표식을 거둔다 — 안 거두면 다음 로그인이 옛 목적지로 끌려간다", () => {
    writeSocialLoginMark(sessionStorage, {
      provider: "kakao", returnTo: "/story-studio/preview", at: Date.now(),
    });
    setLocation("/my-library", "", "");
    renderHook(() => useOAuthReturn());
    expect(sessionStorage.getItem(SOCIAL_MARK_KEY)).toBeNull();
    expect(replaced).toEqual([]);
  });

  test("실패 표식은 성공 복귀 정리에서 살아남는다 — 로그인 화면이 소비할 몫이다", () => {
    writeSocialLoginMark(sessionStorage, {
      provider: "kakao", returnTo: null, at: Date.now(), failure: "identity_already_exists",
    });
    setLocation("/my-library", "", "");
    renderHook(() => useOAuthReturn());
    expect(readSocialLoginMark(sessionStorage, Date.now())?.failure).toBe("identity_already_exists");
  });

  test("실패 + 표식 있음 → returnTo를 살려 로그인 화면으로", () => {
    writeSocialLoginMark(sessionStorage, {
      provider: "kakao", returnTo: "/story-studio/preview", at: Date.now(),
    });
    setLocation("/story-studio/preview", ERR_QS, `#${ERR_QS.slice(1)}&sb=`);
    renderHook(() => useOAuthReturn());

    expect(replaced).toEqual(["/login?returnTo=%2Fstory-studio%2Fpreview"]);
    const mark = readSocialLoginMark(sessionStorage, Date.now());
    expect(mark?.failure).toBe("identity_already_exists");
    expect(mark?.provider).toBe("kakao");
  });

  test("실패 + 표식 유실 → provider는 몰라도 **실패 사실은 전한다**(침묵 금지)", () => {
    setLocation("/", ERR_QS, "");
    renderHook(() => useOAuthReturn());

    expect(replaced).toEqual(["/login"]);
    const mark = readSocialLoginMark(sessionStorage, Date.now());
    expect(mark?.failure).toBe("identity_already_exists");
    expect(mark?.provider).toBeNull();
  });

  test("프래그먼트에만 실린 실패도 잡는다 — GoTrue는 양쪽에 싣는다", () => {
    setLocation("/", "", "#error=access_denied&sb=");
    renderHook(() => useOAuthReturn());
    expect(replaced).toEqual(["/login"]);
    expect(readSocialLoginMark(sessionStorage, Date.now())?.failure).toBe("cancelled");
  });

  test("이미 /login이면 이동하지 않고 주소만 씻는다 — 자기 자신으로 replace = 루프 위험", () => {
    setLocation("/login", `${ERR_QS}&returnTo=%2Fmy-library`, `#${ERR_QS.slice(1)}&sb=`);
    renderHook(() => useOAuthReturn());

    expect(replaced).toEqual([]);
    expect(replacedState).toHaveLength(1);
    // 에러 4종은 사라지고 returnTo는 남는다. 프래그먼트도 함께 제거된다.
    expect(replacedState[0]).toBe("/login?returnTo=%2Fmy-library");
    expect(replacedState[0]).not.toContain("error");
    expect(replacedState[0]).not.toContain("#");
  });

  test("/login에 남길 쿼리가 없으면 맨 경로로 씻는다", () => {
    setLocation("/login", ERR_QS, "");
    renderHook(() => useOAuthReturn());
    expect(replacedState[0]).toBe("/login");
  });

  test("표식의 returnTo가 외부 주소면 버린다 — 오픈 리다이렉트 방지", () => {
    sessionStorage.setItem(
      SOCIAL_MARK_KEY,
      JSON.stringify({ provider: "kakao", returnTo: "//evil.com", at: Date.now() }),
    );
    setLocation("/", ERR_QS, "");
    renderHook(() => useOAuthReturn());
    expect(replaced).toEqual(["/login"]);
  });
});
