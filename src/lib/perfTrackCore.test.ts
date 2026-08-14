/**
 * perfTrackCore.test.ts — 지연 SLI 규칙 잠금.
 *
 * 잠그는 계약 4개:
 * 1. **단계 이름이 서버 정규식을 통과한다** — `^[a-z0-9_]{1,40}$` 밖이면 RPC가 예외 없이
 *    0을 돌려주고 카운터가 조용히 죽는다(배포 후에야 발견되는 종류의 실패).
 * 2. **경계값이 아래 버킷에 속한다** — `<=`가 `<`로 바뀌면 임계에 정확히 걸린 세션이
 *    한 칸씩 나쁜 쪽으로 밀려 기준선이 소리 없이 이동한다.
 * 3. **측정 실패는 발화하지 않는다** — NaN·음수를 `fast`로 접으면 고장난 시계가 지표를 좋게 만든다.
 * 4. **중복 제거 키는 다리 단위** — 버킷 단위로 잠그면 한 세션이 두 버킷에 들어가 비율이 깨진다.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERF_THRESHOLDS,
  ALL_LATENCY_STAGES,
  latencyBucket,
  latencyStage,
  latencyDedupKey,
  type PerfLeg,
} from './perfTrackCore.ts';

/** 서버 RPC가 실제로 쓰는 정규식 (20260804020000_funnel_dimensions.sql:84). */
const SERVER_STAGE_RE = /^[a-z0-9_]{1,40}$/;

test('모든 단계 이름이 서버 정규식을 통과한다', () => {
  assert.ok(ALL_LATENCY_STAGES.length > 0, '단계 목록이 비었다');
  for (const stage of ALL_LATENCY_STAGES) {
    assert.match(stage, SERVER_STAGE_RE, `${stage}는 서버가 조용히 버린다`);
  }
});

test('임계 경계는 아래 버킷에 속한다(<=)', () => {
  for (const leg of ['library', 'preview'] as PerfLeg[]) {
    const { fast, slow } = PERF_THRESHOLDS[leg];
    assert.equal(latencyBucket(leg, fast), 'fast', `${leg}: fast 경계가 밀렸다`);
    assert.equal(latencyBucket(leg, fast + 1), 'slow', `${leg}: fast 초과가 slow가 아니다`);
    assert.equal(latencyBucket(leg, slow), 'slow', `${leg}: slow 경계가 밀렸다`);
    assert.equal(latencyBucket(leg, slow + 1), 'vslow', `${leg}: slow 초과가 vslow가 아니다`);
    assert.equal(latencyBucket(leg, 0), 'fast', `${leg}: 0ms가 fast가 아니다`);
  }
});

test('측정 실패는 발화하지 않는다', () => {
  for (const bad of [NaN, Infinity, -1, -0.5]) {
    assert.equal(latencyBucket('library', bad), null, `${bad}가 버킷을 얻었다`);
    assert.equal(latencyStage('library', bad), null, `${bad}가 단계를 얻었다`);
  }
});

test('중복 제거 키는 버킷이 아니라 다리 단위다', () => {
  // 같은 다리의 다른 버킷이 같은 키를 써야 한 세션이 한 번만 센다.
  assert.equal(latencyDedupKey('library'), latencyDedupKey('library'));
  assert.notEqual(latencyDedupKey('library'), latencyDedupKey('preview'));
  // 키에 버킷 이름이 섞이면 계약이 깨진 것이다.
  for (const b of ['fast', 'slow', 'vslow']) {
    assert.ok(!latencyDedupKey('library').includes(b), `키에 버킷(${b})이 섞였다`);
  }
});

test('단계 이름이 다리·버킷을 그대로 담는다', () => {
  assert.equal(latencyStage('library', 500), 'lat_library_fast');
  assert.equal(latencyStage('library', 2_000), 'lat_library_slow');
  assert.equal(latencyStage('library', 9_999), 'lat_library_vslow');
  // preview는 **잔여 대기**를 잰다(원시 생성 18~23초가 아니다 — core 주석 참조).
  // 흡수가 통한 판은 수십 ms라 fast에, 실패·재진입은 초 단위라 slow/vslow에 떨어져야 한다.
  assert.equal(latencyStage('preview', 50), 'lat_preview_fast');
  assert.equal(latencyStage('preview', 6_000), 'lat_preview_slow');
  assert.equal(latencyStage('preview', 20_000), 'lat_preview_vslow');
});

test('ALL_LATENCY_STAGES가 실제 생성 결과와 일치한다', () => {
  // 목록을 손으로 늘리다 빠뜨리면 화이트리스트·대시보드가 어긋난다.
  const generated = new Set(ALL_LATENCY_STAGES);
  for (const leg of ['library', 'preview'] as PerfLeg[]) {
    for (const ms of [0, PERF_THRESHOLDS[leg].fast + 1, PERF_THRESHOLDS[leg].slow + 1]) {
      const stage = latencyStage(leg, ms);
      assert.ok(stage && generated.has(stage), `${stage}가 목록에 없다`);
    }
  }
});
