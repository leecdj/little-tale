import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PREVIEW_PROGRESS_START,
  PREVIEW_STAGE,
  previewSegmentCeil,
  initialPreviewProgress,
  nextPreviewProgress,
} from './previewProgress.ts';

/**
 * [ADR-0045] 옛 드리프트 가드(파이프라인 `onStage` 호출이 PREVIEW_STAGE 상수를 쓰는가)는
 * **대상이 사라져** 삭제했다 — 단계를 보고하던 티저 파이프라인이 폐지됐고, 지금의 유일한
 * 소비처(리빌 편지)는 `real = 0`만 넘긴다(초상 생성엔 중간 신호가 없다).
 * 그래서 살아 있는 계약은 맨 아래 "착수 전 40 상한" 하나다 — 신호가 없을 때 절반을
 * 주장하지 않는 것. 단계 상수는 신호 있는 파이프라인이 돌아올 때를 위해 남긴다.
 */

test('구간 천장 — 다음 실단계를 앞질러 주장하지 않는다', () => {
  assert.equal(previewSegmentCeil(0), 40); // 첫 실단계(45) 전
  assert.equal(previewSegmentCeil(45), 54); // 이미지 시작(55) 전
  assert.equal(previewSegmentCeil(55), 90); // 완료(95) 전 — 기존 상한 90 유지
  assert.equal(previewSegmentCeil(95), 95);
});

test('시작값 — 선생성이 진행돼 있으면 그 지점에서 시작(20%로 되감지 않음)', () => {
  assert.equal(initialPreviewProgress(0), PREVIEW_PROGRESS_START);
  assert.equal(initialPreviewProgress(55), 55); // 탭 시점에 이미 이미지 단계
  assert.equal(initialPreviewProgress(120), 95); // 방어: 과잉 보고도 95 캡
});

test('실단계 점프 — real이 오르면 즉시 바닥으로 반영(실제보다 뒤처진 표시 금지)', () => {
  assert.equal(nextPreviewProgress(30, 55), 58); // 55 바닥 + step
  assert.ok(nextPreviewProgress(30, 55) >= 55);
});

test('구간 내 크롤은 천장에서 멈춰 다음 실단계 신호를 기다린다', () => {
  let p = initialPreviewProgress(45);
  for (let i = 0; i < 30; i++) p = nextPreviewProgress(p, 45);
  assert.equal(p, 54, '텍스트 구간은 54에서 대기');
  p = nextPreviewProgress(p, 55);
  assert.equal(p, 58, '이미지 시작 신호에 즉시 재개(바닥 55 + step)');
  for (let i = 0; i < 30; i++) p = nextPreviewProgress(p, 55);
  assert.equal(p, 90, '이미지 구간은 90에서 대기');
});

test('단조 증가 — 어떤 real 시퀀스에서도 퇴행하지 않는다', () => {
  const reals = [0, 45, 45, 55, 45, 95, 55, 95]; // 비정상 역행 보고 포함
  let p = initialPreviewProgress(reals[0]);
  for (const r of reals) {
    const n = nextPreviewProgress(p, r);
    assert.ok(n >= p, `퇴행: ${p} -> ${n} (real=${r})`);
    p = n;
  }
});

test('착수 전(초상 대기)엔 40 상한 — 첫 실단계 전에 절반을 주장하지 않는다', () => {
  let p = initialPreviewProgress(0);
  for (let i = 0; i < 30; i++) p = nextPreviewProgress(p, 0);
  assert.equal(p, 40);
});
