// supabase/functions/_shared/koreanJosa.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { josa, endsWithHangul, endingToLkka, kiToNikka } from "./koreanJosa.ts";

test("받침 있는 말: 이/을/은/과/이랑", () => {
  assert.equal(josa("버섯", "이/가"), "버섯이");
  assert.equal(josa("버섯", "을/를"), "버섯을");
  assert.equal(josa("버섯", "은/는"), "버섯은");
  assert.equal(josa("버섯", "과/와"), "버섯과");
  assert.equal(josa("버섯", "이랑/랑"), "버섯이랑");
});
test("josa 을/를 — [북 연동 2026-07-08] 받침 유무", () => {
  assert.equal(josa("보물", "을/를"), "보물을"); // ㄹ받침
  assert.equal(josa("나비", "을/를"), "나비를"); // 무받침
});
test("받침 없는 말: 가/를/는/와/랑", () => {
  assert.equal(josa("벌레", "이/가"), "벌레가");
  assert.equal(josa("벌레", "이랑/랑"), "벌레랑");
});
test("으로/로 — ㄹ받침은 '로'", () => {
  assert.equal(josa("막대기", "으로/로"), "막대기로"); // 무받침
  assert.equal(josa("연필", "으로/로"), "연필로");     // ㄹ받침 예외
  assert.equal(josa("장갑", "으로/로"), "장갑으로");   // 일반 받침
});
test("아/야 호격", () => {
  assert.equal(josa("지은", "아/야"), "지은아");
  assert.equal(josa("코코", "아/야"), "코코야");
});
test("endsWithHangul", () => {
  assert.equal(endsWithHangul("보물"), true);
  assert.equal(endsWithHangul("map3"), false);
  assert.equal(endsWithHangul(""), false);
});

// ── [완전저작 spec 2026-07-07] 어미 변환 유틸 ──

test("josa 이네/네 — 받침 유무", () => {
  assert.equal(josa("빛나는 보석", "이네/네"), "빛나는 보석이네"); // ㄱ받침
  assert.equal(josa("하얀 나비", "이네/네"), "하얀 나비네");       // 무받침
});

test("josa 이야/야 — 받침 유무", () => {
  assert.equal(josa("마법 숲", "이야/야"), "마법 숲이야");
  assert.equal(josa("시냇가", "이야/야"), "시냇가야");
});

test("endingToLkka — 기/자 종결 → ㄹ까", () => {
  assert.equal(endingToLkka("영차 빠져나오기"), "영차 빠져나올까"); // 무받침 → +ㄹ+까
  assert.equal(endingToLkka("밧줄을 꽉 잡기"), "밧줄을 꽉 잡을까"); // 받침 → +을까
  assert.equal(endingToLkka("커다란 문을 열기"), "커다란 문을 열까"); // ㄹ받침 → +까
  assert.equal(endingToLkka("숨바꼭질하자"), "숨바꼭질할까");        // -자도 처리
  assert.equal(endingToLkka("보석"), null);                          // 비해당 → null
});

test("kiToNikka — 기 종결 → 니까 (구 tier-C 비문 케이스)", () => {
  assert.equal(kiToNikka("날개 달린 꼬마 요정이랑 함께 가기"), "날개 달린 꼬마 요정이랑 함께 가니까");
  assert.equal(kiToNikka("발을 쿵쿵 구르기"), "발을 쿵쿵 구르니까");
  assert.equal(kiToNikka("보석"), null);
});

test("kiToNikka — 받침 어간 (2026-07-23 비문 수정: 흔들니까→흔드니까)", () => {
  assert.equal(kiToNikka("손 흔들기"), "손 흔드니까");             // ㄹ탈락
  assert.equal(kiToNikka("밧줄을 꽉 잡기"), "밧줄을 꽉 잡으니까"); // 받침 → +으니까
  assert.equal(kiToNikka("두 손에 모아 안기"), "두 손에 모아 안으니까");
  assert.equal(kiToNikka("제자리에 꽂기"), "제자리에 꽂으니까");
  assert.equal(kiToNikka("꽃잎 살살 쓰다듬기"), "꽃잎 살살 쓰다듬으니까");
});

test("kiToNikka·endingToLkka — 불규칙 어간(걷·듣·짓·굽·줍)", () => {
  assert.equal(kiToNikka("손잡고 천천히 걷기"), "손잡고 천천히 걸으니까"); // ㄷ불규칙
  assert.equal(kiToNikka("물소리 듣기"), "물소리 들으니까");
  assert.equal(kiToNikka("웃긴 표정 짓기"), "웃긴 표정 지으니까");         // ㅅ불규칙
  assert.equal(kiToNikka("별 모양 쿠키를 굽기"), "별 모양 쿠키를 구우니까"); // ㅂ불규칙
  assert.equal(kiToNikka("낙엽 줍기"), "낙엽 주우니까");
  assert.equal(endingToLkka("손잡고 천천히 걷기"), "손잡고 천천히 걸을까");
  assert.equal(endingToLkka("물소리 듣기"), "물소리 들을까");
  assert.equal(endingToLkka("별 모양 쿠키를 굽기"), "별 모양 쿠키를 구울까");
});
