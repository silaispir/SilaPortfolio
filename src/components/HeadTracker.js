import React, { useEffect, useRef, useState } from 'react';
import './HeadTracker.css';

/*
 * Videodaki gibi imleci takip eden 3B kafa.
 * - Kafa: LivePortrait ile tek görselden üretilmiş 9 x 7 açı (yaw x pitch),
 *   Real-ESRGAN ile netleştirildi. İmlecin yönüne göre uygun kare çizilir.
 * - Gözler: her karede optik akışla bulunan göz konturlarının içine göz
 *   bebekleri canlı çizilir; imleci kesintisiz izler ve ara sıra kırpar.
 * Kareler yüklenene kadar düz görsel gösterilir.
 */

const BASE = '/images/head/';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Orijinal görsel koordinatlarında göz bebeği ayarları
const IRIS = {
  L: { rest: [562, 428], r: 27, range: [30, 10] },
  R: { rest: [764, 374], r: 30, range: [32, 10] },
};

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });

const centroid = (pts) => {
  let x = 0;
  let y = 0;
  pts.forEach((p) => {
    x += p[0];
    y += p[1];
  });
  return [x / pts.length, y / pts.length];
};

const bounds = (pts) => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  pts.forEach(([x, y]) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  });
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};

function drawEye(ctx, poly, iris, gaze, blink) {
  const b = bounds(poly);
  ctx.save();
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();

  // göz akı
  const sg = ctx.createLinearGradient(0, b.y0, 0, b.y1);
  sg.addColorStop(0, '#B57A5E');
  sg.addColorStop(0.38, '#E2AA84');
  sg.addColorStop(1, '#EAB893');
  ctx.fillStyle = sg;
  ctx.fillRect(b.x0 - 4, b.y0 - 4, b.w + 8, b.h + 8);

  // iris + göz bebeği
  const cx = iris.cx + gaze.x * iris.rx;
  const cy = iris.cy + gaze.y * iris.ry;
  const r = iris.r;
  const ig = ctx.createRadialGradient(cx, cy + r * 0.25, r * 0.1, cx, cy, r);
  ig.addColorStop(0, '#6B3424');
  ig.addColorStop(0.55, '#3A1D17');
  ig.addColorStop(1, '#170C0B');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = '#120707';
  ctx.stroke();
  ctx.fillStyle = '#0A0404';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // parıltılar
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.49);
  ctx.fillStyle = 'rgba(255, 246, 238, 0.92)';
  const hw = r * 0.62;
  const hh = r * 0.22;
  const hx = -r * 0.72;
  const hy = -r * 0.62;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(hx, hy, hw, hh, hh / 2);
  else ctx.rect(hx, hy, hw, hh);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 246, 238, 0.55)';
  ctx.beginPath();
  ctx.arc(cx + r * 0.34, cy + r * 0.42, r * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // üst kapak gölgesi
  const lg = ctx.createLinearGradient(0, b.y0, 0, b.y1);
  lg.addColorStop(0, 'rgba(26, 11, 10, 0.55)');
  lg.addColorStop(0.35, 'rgba(26, 11, 10, 0)');
  ctx.fillStyle = lg;
  ctx.fillRect(b.x0 - 4, b.y0 - 4, b.w + 8, b.h + 8);

  // göz kırpma: üst kapak, kendi kavsini koruyarak aşağı iner
  if (blink > 0.001) {
    const upper = poly.slice(0, 17); // konturun üst kapak kısmı (soldan sağa)
    const dy = (b.h + 6) * blink;
    const kg = ctx.createLinearGradient(0, b.y0 - 4, 0, b.y0 + dy);
    kg.addColorStop(0, '#C9673F');
    kg.addColorStop(1, '#DC7A4C');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.moveTo(upper[0][0] - 6, b.y0 - 12);
    ctx.lineTo(upper[upper.length - 1][0] + 6, b.y0 - 12);
    for (let i = upper.length - 1; i >= 0; i -= 1) ctx.lineTo(upper[i][0], upper[i][1] + dy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1E0F0E';
    ctx.lineWidth = Math.max(1.5, b.h * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    upper.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy)));
    ctx.stroke();
  }
  ctx.restore();
}

const HeadTracker = ({ fallbackSrc, alt, className = '' }) => {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};

    (async () => {
      let m;
      try {
        m = await (await fetch(`${BASE}manifest.json`)).json();
      } catch (e) {
        return;
      }
      const [base, ...frames] = await Promise.all(
        [m.base, ...m.frames].map((f) => loadImage(BASE + f).catch(() => null))
      );
      if (cancelled || !base || frames.some((f) => !f)) return;

      const stage = stageRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const s = m.scale || 1;
      canvas.width = Math.round(m.width * s);
      canvas.height = Math.round(m.height * s);
      const p = {
        x: Math.round(m.patch.x * s),
        y: Math.round(m.patch.y * s),
        w: frames[0].naturalWidth,
        h: frames[0].naturalHeight,
      };
      const { cols, rows, origin } = m;

      // Her kare için göz geometrisi (tuval koordinatlarında)
      const eyeData = m.eyes
        ? m.eyes.frames.map((fe) =>
            ['L', 'R'].map((k) => {
              const o = m.eyes.orig[k];
              const oc = centroid(o);
              const ob = bounds(o);
              const poly = fe[k].map(([x, y]) => [x * s, y * s]);
              const c = centroid(fe[k]);
              const sf = bounds(fe[k]).w / ob.w;
              const cfg = IRIS[k];
              return {
                poly,
                iris: {
                  cx: (c[0] + (cfg.rest[0] - oc[0]) * sf) * s,
                  cy: (c[1] + (cfg.rest[1] - oc[1]) * sf) * s,
                  r: cfg.r * sf * s,
                  rx: cfg.range[0] * sf * s,
                  ry: cfg.range[1] * sf * s,
                },
              };
            })
          )
        : null;

      const state = { idx: -1, gx: 9, gy: 9, blink: -1 };
      const render = (idx, gaze, blink) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
        ctx.clearRect(p.x, p.y, p.w, p.h);
        ctx.drawImage(frames[idx], p.x, p.y, p.w, p.h);
        if (eyeData) eyeData[idx].forEach((e) => drawEye(ctx, e.poly, e.iris, gaze, blink));
      };

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pointer = { x: 0, y: 0, last: -1e9 };
      const head = { x: 0, y: 0 };
      const gaze = { x: 0, y: 0 };
      let nextBlink = performance.now() + 2500;
      let blinkStart = -1;
      let raf = 0;
      let visible = true;

      const onMove = (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.last = performance.now();
      };

      const tick = (now) => {
        raf = 0;
        if (!visible) return;
        let tx = 0;
        let ty = 0;
        if (now - pointer.last < 5000) {
          const rect = stage.getBoundingClientRect();
          const ox = rect.left + origin.x * rect.width;
          const oy = rect.top + origin.y * rect.height;
          tx = clamp((pointer.x - ox) / Math.max(320, window.innerWidth * 0.4), -1, 1);
          ty = clamp((pointer.y - oy) / Math.max(260, window.innerHeight * 0.42), -1, 1);
        } else if (!reduceMotion) {
          // imleç yokken (dokunmatik ekran / hareketsiz) etrafa bakın
          const t = now / 1000;
          tx = Math.sin(t * 0.45) * 0.75;
          ty = Math.sin(t * 0.7 + 1.3) * 0.5;
        }
        head.x += (tx - head.x) * 0.12;
        head.y += (ty - head.y) * 0.12;
        gaze.x += (tx - gaze.x) * 0.3;
        gaze.y += (ty - gaze.y) * 0.3;

        // negatif yaw kareleri ekranın sağına bakıyor, bu yüzden sütunlar ters
        const c = Math.round(((1 - head.x) / 2) * (cols - 1));
        const r = Math.round(((head.y + 1) / 2) * (rows - 1));
        const idx = r * cols + c;

        let blink = 0;
        if (!reduceMotion && blinkStart < 0 && now > nextBlink) blinkStart = now;
        if (blinkStart >= 0) {
          const k = (now - blinkStart) / 180;
          if (k >= 1) {
            blinkStart = -1;
            nextBlink = now + 2600 + Math.random() * 3800;
          } else {
            blink = Math.sin(k * Math.PI);
          }
        }

        if (
          idx !== state.idx ||
          Math.abs(gaze.x - state.gx) > 0.004 ||
          Math.abs(gaze.y - state.gy) > 0.004 ||
          blink !== state.blink
        ) {
          render(idx, gaze, blink);
          state.idx = idx;
          state.gx = gaze.x;
          state.gy = gaze.y;
          state.blink = blink;
        }
        raf = requestAnimationFrame(tick);
      };

      render(Math.floor(rows / 2) * cols + Math.floor(cols / 2), gaze, 0);
      setReady(true);

      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(tick);
      });
      io.observe(stage);
      window.addEventListener('pointermove', onMove, { passive: true });
      raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        window.removeEventListener('pointermove', onMove);
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return (
    <div className={`head-stage ${ready ? 'is-ready' : ''} ${className}`.trim()} ref={stageRef}>
      <img className="head-fallback" src={fallbackSrc} alt={alt} draggable="false" />
      <canvas className="head-canvas" ref={canvasRef} aria-hidden="true" />
    </div>
  );
};

export default HeadTracker;
