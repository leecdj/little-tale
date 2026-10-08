import { useEffect, useRef } from 'react';

/**
 * 랜딩 «동화 속 밤하늘 탐험» 배경 — [2026-10-08 편집장 확정, 랜딩 기본 · `?night=0`이면 끔].
 *
 * 화면 뒤에 고정된 하늘 한 장: 스크롤할수록 해 질 녘 보라 → 깊은 남색으로 짙어지고, 별이 늘어나며 반짝인다.
 * 가끔 별똥별이 지나간다. 캔버스 하나라 가볍다(별 ≤ 260개, 30fps 상한, 탭이 안 보이면 멈춤).
 * `prefers-reduced-motion`이면 반짝임·별똥별 없이 정지 그림으로 그린다.
 *
 * 스크롤 진행도(0~1)는 루트에 `--night-p`로도 흘려, CSS(달·안개)가 같은 축을 쓴다.
 */
type Star = { nx: number; ny: number; r: number; base: number; speed: number; phase: number; depth: number; warm: boolean };

const TOP = [258, 38, 24];    // 해 질 녘 보라 (hsl)
const BOTTOM = [228, 52, 7];  // 깊은 밤 남색

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

export const NightSky = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    /* html 바탕도 밤으로(index.html이 첫 페인트 전에 이미 붙여 둔다). 다른 화면으로 나가면 떼어 낸다 —
       안 떼면 책장 등 밝은 화면 뒤에 남색이 남는다. */
    const root = document.documentElement;
    root.classList.add('lt-night');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevTheme = themeMeta?.getAttribute('content') ?? null;
    themeMeta?.setAttribute('content', '#141a33');

    let w = 0, h = 0, dpr = 1;
    let stars: Star[] = [];
    const seedStars = () => {
      const count = Math.round(Math.min(260, (w * h) / 5200));
      stars = Array.from({ length: count }, () => ({
        nx: Math.random(),
        ny: Math.random(),
        r: Math.random() < 0.08 ? 1.4 + Math.random() * 0.9 : 0.5 + Math.random() * 0.8,
        base: 0.35 + Math.random() * 0.55,
        speed: 0.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        depth: Math.random(),          // 이 별이 나타나기 시작하는 스크롤 진행도
        warm: Math.random() < 0.18,
      }));
    };
    /* 별 자리는 0~1 비율로 들고 있다가 그릴 때 화면 크기를 곱한다 — 폰 주소창이 들락거리며 resize가
       계속 나도 별이 다시 뿌려지지 않는다(reviewer 2026-10-08). 개수는 폭이 바뀔 때만 다시 정한다. */
    let seededW = 0;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = window.innerWidth, nh = window.innerHeight;
      /* 🔴 폰 주소창이 들락거릴 때마다(높이만 수십 px 변화) 캔버스를 다시 잡으면 그 순간 화면이 비어
         깜빡인다. 폭이 같고 높이가 줄거나 조금 늘 때는 그대로 둔다 — 캔버스는 이미 그보다 크거나 같다. */
      if (nw === w && nh <= h + 2) return;
      w = nw; h = Math.max(nh, w === seededW ? h : 0);
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (w !== seededW) { seededW = w; seedStars(); }
      draw(performance.now(), true); // 크기를 바꾼 그 프레임에 바로 다시 그린다 — 빈 프레임이 안 보이게
    };

    let progress = 0;
    const readScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progress = Math.min(1, Math.max(0, window.scrollY / max));
      document.documentElement.style.setProperty('--night-p', progress.toFixed(3));
    };

    let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextShoot = performance.now() + 4000;

    let raf = 0, last = 0, running = true;
    /** `once` = 움직임 줄이기 모드의 1회 그리기(루프 없음 — 스크롤·크기 변경 때만 다시 그린다). */
    function draw(t: number, once = false) {
      if (!once) {
        if (!running) return;
        raf = requestAnimationFrame((tt) => draw(tt));
        if (t - last < 33) return; // ~30fps
        last = t;
      }

      // 하늘 — 스크롤할수록 위·아래 색이 함께 깊어진다
      const top = mix(TOP, BOTTOM, Math.min(1, progress * 1.4));
      const bottom = mix([238, 44, 14], [226, 58, 4], progress);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `hsl(${top[0]} ${top[1]}% ${top[2]}%)`);
      g.addColorStop(1, `hsl(${bottom[0]} ${bottom[1]}% ${bottom[2]}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // 별 — 진행도만큼 더 많이 보인다(밤이 깊어질수록 별이 늘어난다)
      const visible = 0.45 + progress * 0.55;
      for (const s of stars) {
        if (s.depth > visible) continue;
        const tw = reduce ? 1 : 0.55 + 0.45 * Math.sin(t / 1000 * s.speed + s.phase);
        const a = s.base * tw;
        ctx.beginPath();
        const x = s.nx * w, y = s.ny * h;
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.warm ? `rgba(255,226,170,${a})` : `rgba(255,255,255,${a})`;
        ctx.fill();
        if (s.r > 1.3) { // 큰 별엔 빛 번짐
          ctx.beginPath();
          ctx.arc(x, y, s.r * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = s.warm ? `rgba(255,214,150,${a * 0.12})` : `rgba(200,215,255,${a * 0.12})`;
          ctx.fill();
        }
      }

      // 별똥별 — 가끔 하나
      if (!reduce) {
        if (!shoot && t > nextShoot) {
          shoot = { x: Math.random() * w * 0.7 + w * 0.2, y: Math.random() * h * 0.35, vx: -9, vy: 4.2, life: 1 };
        }
        if (shoot) {
          const tail = 90;
          const grad = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * tail / 9, shoot.y - shoot.vy * tail / 9);
          grad.addColorStop(0, `rgba(255,240,210,${0.9 * shoot.life})`);
          grad.addColorStop(1, 'rgba(255,240,210,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(shoot.x, shoot.y);
          ctx.lineTo(shoot.x - shoot.vx * tail / 9, shoot.y - shoot.vy * tail / 9);
          ctx.stroke();
          shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.025;
          if (shoot.life <= 0) { shoot = null; nextShoot = t + 5000 + Math.random() * 6000; }
        }
      }
    }

    const onVis = () => {
      if (reduce) return;
      running = !document.hidden;
      if (running) raf = requestAnimationFrame((tt) => draw(tt)); else cancelAnimationFrame(raf);
    };

    const onScroll = () => { readScroll(); if (reduce) draw(performance.now(), true); };
    resize(); readScroll();
    if (reduce) draw(performance.now(), true); else raf = requestAnimationFrame((tt) => draw(tt));
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
      document.documentElement.style.removeProperty('--night-p');
      root.classList.remove('lt-night');
      if (themeMeta) themeMeta.setAttribute('content', prevTheme && prevTheme !== '#141a33' ? prevTheme : '#FAF8F3');
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <canvas ref={canvasRef} className="block" />
      {/* 달 — 히어로 오른쪽 위. 스크롤하면 천천히 위로 물러난다(--night-p). */}
      <div className="night-moon" />
    </div>
  );
};
