#!/usr/bin/env python3
"""
bgm_loop.py — 생성 원본(약 177초 «곡») → 이음매 없는 루프 에셋.

왜 필요한가: Lyria는 «곡»을 준다. 앞뒤에 페이드가 붙고 끝이 닫힌다(프롬프트로 못 막는다 —
    「no fade-out, no final chord」를 넣어도 꼬리가 −63.5dB로 사라진다). 그대로 루프하면
    매 바퀴마다 음악에 구멍이 생긴다. 그래서 여기서 셋을 한다:
      ① 페이드 구간을 버리고 «제 레벨로 도는» 본문만 남긴다
      ② 본문 안에서 Q(끝)가 P(시작)로 자연스럽게 이어지는 자리를 찾는다
      ③ useBgm의 재생 방식에 맞춰 굽는다

③이 비직관적이라 적어 둔다. 파일 = src[P−x, Q] (시작 x초를 **일부러 더 넣는다**).
재생 시 buffer[L−x, L](= src[Q−x, Q])가 buffer[0, x](= src[P−x, P])와 겹쳐 섞이고, 그다음
src[P]부터 이어진다. 두 구간은 둘 다 «같은 다운비트 직전 x초»라 서로 닮았고, 그래서 섞여도
탁해지지 않는다. x는 `src/lib/bgmCore.ts`의 BGM_LOOP_CROSSFADE_S와 **반드시 같아야 한다.**

⚠️ 선택 기준이 두 번 바뀌었다. 남겨 두는 이유는 같은 함정을 다시 밟지 않기 위해서다.
   1차 — 스펙트럼 상관도로 골랐다. 상관 1.004인데 렌더 실측 −6.9dB인 후보가 나왔다.
        «닮았나»(프록시)와 «꺼지나»(계약)는 다른 값이다.
   2차 — 낙차를 크로스페이드 구간에서만 쟀다. 예측 +0.03, 실측 −9.7dB. 빠진 건 **루프 시작
        직후 x초**였고, 그 창은 src[P, P+x]라 **Q가 아예 안 들어간다.** P를 고정해 두면
        그 자리가 조용한 곡은 어떤 Q를 골라도 실패한다 — 그래서 P도 같이 탐색한다.

사용: python3 scripts/bgm_loop.py <원본.mp3> <출력.mp3> [--demo 이음매데모.mp3]
필요: numpy, ffmpeg/ffprobe.
"""
from __future__ import annotations
import argparse, json, math, subprocess, sys
import numpy as np

SR, HOP, NFFT = 22050, 256, 1024      # 분석 전용 — 출력 품질과 무관


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR),
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def features(x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """프레임별 24밴드 로그 스펙트럼(L2 정규화) + RMS. 화성의 «모양»만 남기고 세부는 버린다."""
    n = 1 + (len(x) - NFFT) // HOP
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(n)[:, None]
    frames = x[idx] * np.hanning(NFFT)[None, :]
    mag = np.abs(np.fft.rfft(frames, axis=1))
    e = np.geomspace(20, SR / 2, 25) / (SR / 2) * (NFFT // 2)
    bands = np.stack([mag[:, int(e[i]):max(int(e[i + 1]), int(e[i]) + 1)].sum(1) for i in range(24)], 1)
    f = np.log1p(bands)
    f /= (np.linalg.norm(f, axis=1, keepdims=True) + 1e-9)
    return f, np.sqrt((frames ** 2).mean(1))


def good_region(rms: np.ndarray) -> tuple[int, int]:
    """페이드 인이 끝나고 페이드 아웃이 시작되기 전 = 제 레벨 구간."""
    ref = np.median(rms[len(rms) // 4: 3 * len(rms) // 4])
    on = rms > ref * 0.55
    return int(np.argmax(on)), len(on) - int(np.argmax(on[::-1])) - 1


def find_loop(f, x, g0, g1, xf_fr, win_fr, min_fr, w, n_p=8, top=120, dip_ok=1.2):
    """P와 Q를 «둘 다» 탐색한다 (이유는 파일 상단 ⚠️ 참조)."""
    rms = lambda v: float(np.sqrt((v.astype(np.float64) ** 2).mean()) + 1e-12)
    lo, hi = g0 + xf_fr + win_fr, min(g0 + xf_fr + win_fr + int(25 * SR / HOP), g1 - min_fr - win_fr)
    if hi <= lo:
        return None
    # ① 루프 시작 직후가 «제 레벨로 울리는» P만 남긴다 — 창B는 여기서 결정된다
    cands = np.arange(lo, hi, 4)
    loud = np.array([rms(x[int(c) * HOP:int(c) * HOP + w]) for c in cands])
    t = np.arange(w) / w
    fin, fout = np.sin(np.pi / 2 * t), np.cos(np.pi / 2 * t)      # qsin = 등출력
    best = None
    for p in (int(cands[i]) for i in np.argsort(loud)[::-1][:n_p]):
        K = np.concatenate([f[p - win_fr:p], f[p:p + win_fr]])     # 앞창 + 뒷창
        q0 = p + min_fr
        if q0 + 2 * win_fr > g1:
            continue
        corr = sum(np.correlate(f[q0 - win_fr:g1, b], K[:, b], mode="valid")
                   for b in range(f.shape[1])) / (2 * win_fr)
        P, pre_b = p * HOP, rms(x[p * HOP:p * HOP + w])            # 창B — P만으로 정해진다
        rows = []
        for i in np.argsort(corr)[::-1][:top]:
            q = q0 + int(i)
            Q = q * HOP
            if Q - w < P or Q > g1 * HOP:
                continue
            a = rms(x[Q - w:Q] * fout + x[P - w:P] * fin)          # 창A — 겹치는 자리
            rows.append((q, float(corr[i]), 20 * math.log10(min(a, pre_b) / rms(x[P - w:Q]))))
        if not rows:
            continue
        keep = [r for r in rows if abs(r[2]) <= dip_ok] or rows
        q, c, d = max(keep, key=lambda r: (abs(r[2]) <= dip_ok, r[1] + 0.05 * (r[0] - p) / len(f)))
        score = (abs(d) <= dip_ok, -abs(d) * 0.3 + c + 0.05 * (q - p) / len(f))
        if best is None or score > best[0]:
            best = (score, p, q, c, d)
    return None if best is None else best[1:]


def bake(src, out, start, dur, xfade, curve, mono, bitrate):
    """2-pass loudnorm + 양끝 페이드. 1-pass는 동적 정규화라 구간마다 게인이 흔들린다."""
    trim = ["-ss", f"{start:.4f}", "-t", f"{dur:.4f}", "-i", src]
    # 1패스는 «잘라낸 그 구간»을 잰다. 원곡 전체를 재면 버릴 페이드까지 섞여 값이 틀어진다.
    err = subprocess.run(["ffmpeg", "-v", "info", "-y"] + trim +
                         ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    m = json.loads(err[err.rindex("{"):err.rindex("}") + 1])
    ln = (f"loudnorm=I=-16:TP=-1.5:LRA=11:linear=true:measured_I={m['input_i']}"
          f":measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
    subprocess.run(["ffmpeg", "-v", "error", "-y"] + trim + ["-af",
                    f"{ln},afade=t=in:st=0:d={xfade}:curve={curve},"
                    f"afade=t=out:st={dur - xfade:.4f}:d={xfade}:curve={curve}",
                    "-ac", "1" if mono else "2", "-codec:a", "libmp3lame", "-b:a", bitrate, out],
                   check=True)


def render_demo(loop_path, demo_path, xfade, bitrate):
    """useBgm의 재생 방식 그대로 두 번 겹쳐 틀고 이음매 앞뒤 15초를 잘라낸다(사람 검수용)."""
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "csv=p=0", loop_path], capture_output=True, text=True).stdout)
    delay = int(round((d - xfade) * 1000))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", loop_path, "-i", loop_path, "-filter_complex",
                    f"[1:a]adelay={delay}:all=1[b];[0:a][b]amix=inputs=2:normalize=0:duration=longest[m]",
                    "-map", "[m]", "-ss", f"{max(0, d - 15):.3f}", "-t", "30",
                    "-codec:a", "libmp3lame", "-b:a", bitrate, demo_path], check=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("src"); ap.add_argument("out")
    ap.add_argument("--xfade", type=float, default=1.5, help="BGM_LOOP_CROSSFADE_S 와 같아야 한다")
    ap.add_argument("--min-loop", type=float, default=60.0)
    ap.add_argument("--win", type=float, default=3.0, help="상관 비교 창(초)")
    ap.add_argument("--curve", default="qsin", help="qsin=등출력(기본) · tri=선형")
    ap.add_argument("--stereo", action="store_true", help="기본은 모노 — 디코드 RAM이 두 배가 된다")
    ap.add_argument("--bitrate", default="96k")
    ap.add_argument("--demo")
    a = ap.parse_args()

    x = decode(a.src)
    f, rms = features(x)
    g0, g1 = good_region(rms)
    fr = lambda s: max(1, int(round(s * SR / HOP)))
    r = find_loop(f, x, g0, g1, fr(a.xfade), fr(a.win), fr(a.min_loop), int(round(a.xfade * SR)))
    if r is None:
        sys.exit(f"{a.src}: 루프 후보 없음 — 원본을 다시 뽑는 편이 빠르다")
    p, q, corr, dip = r
    P, Q = p * HOP / SR, q * HOP / SR
    bake(a.src, a.out, P - a.xfade, Q - (P - a.xfade), a.xfade, a.curve, not a.stereo, a.bitrate)
    if a.demo:
        render_demo(a.out, a.demo, a.xfade, a.bitrate)
    print(f"{a.src.split('/')[-1]:<20} 본문 {g0 * HOP / SR:5.1f}–{g1 * HOP / SR:5.1f}s  "
          f"루프 {Q - P:6.1f}s  상관 {corr:.3f}  예측낙차 {dip:+.2f}dB")


if __name__ == "__main__":
    main()
