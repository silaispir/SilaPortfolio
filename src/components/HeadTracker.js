import React, { useEffect, useRef, useState } from 'react';
import './HeadTracker.css';
import createHeadGL from './headGL';

/*
 * Videodaki gibi imleci takip eden 3B kafa.
 * - Kafa: LivePortrait ile tek görselden üretilmiş 17 x 9 açı (yaw x pitch).
 *   Her pozda yüz hatları, orijinal çizimin RAFT optik akışıyla o poza
 *   esnetilmesiyle oluşturuldu; böylece dönen kafa da orijinal kadar net.
 *   İmlecin konumuna en yakın dört kare yumuşakça karıştırılır.
 * - Netlik: kareler ekrandaki gerçek piksel boyutuna bir kez, yüksek kaliteyle
 *   küçültülür; tuval her zaman bire bir piksel çizer.
 * - Akıcılık: pozlar arası geçiş WebGL ile hareket telafili yapılır (headGL.js):
 *   kafa kesintisiz döner, ara anlarda da çift görüntü / bulanıklık olmaz.
 *   WebGL yoksa kafa her an tek, net bir poza oturtulur.
 * - Performans: gövde sabit bir <img>; yalnızca kafa bölgesi küçük bir
 *   tuvalde, sadece bir şey değiştiğinde yeniden çizilir.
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

const fetchBlob = (src) =>
  fetch(src).then((r) => {
    if (!r.ok) throw new Error(src);
    return r.blob();
  });

// Sıkıştırılmış görseli istenen piksel boyutunda, yüksek kaliteyle aç
const decodeAt = async (blob, w, h) => {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(blob, {
        resizeWidth: w,
        resizeHeight: h,
        resizeQuality: 'high',
        premultiplyAlpha: 'premultiply',
      });
    } catch (e) {
      /* aşağıdaki yönteme düş */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
};

const release = (im) => {
  if (im && typeof im.close === 'function') im.close();
};

const lerp = (a, b, t) => a + (b - a) * t;

// Sürekli f konumu için listedeki iki komşu indeks ve aradaki oran
const pickAxis = (f, list) => {
  let i = 0;
  while (i < list.length - 2 && list[i + 1] <= f) i += 1;
  const a = list[i];
  const b = list[i + 1];
  return [a, b, clamp((f - a) / (b - a), 0, 1)];
};

// Önce yüklenecek seyrek ızgara: her ikinci satır/sütun (+ sonuncusu)
const sparse = (n) => {
  const out = [];
  for (let i = 0; i < n; i += 2) out.push(i);
  if (out[out.length - 1] !== n - 1) out.push(n - 1);
  return out;
};
const full = (n) => Array.from({ length: n }, (_, i) => i);

const nearestOf = (list, f) => list.reduce((best, v) => (Math.abs(v - f) < Math.abs(best - f) ? v : best), list[0]);

// Karışım oranını keskinleştir: pozlar arasında yalnızca kısa bir an
// karıştır, geri kalan her an tek ve net bir poz göster
const crisp = (t, a = 0.34) => {
  if (t <= a) return 0;
  if (t >= 1 - a) return 1;
  const u = (t - a) / (1 - 2 * a);
  return u * u * (3 - 2 * u);
};

// Konturun sağ ucu (17–20. noktalar) dik bir kenar: göz akı köşeli kutu gibi
// görünüyordu. O ucu üst kapaktan alt köşeye inen yumuşak bir badem ucuna çevir.
const almond = (pts) => {
  if (pts.length < 22) return pts;
  const a = pts[14];
  const b = pts[21];
  return pts.map((p, i) => {
    if (i < 15 || i > 20) return p;
    const t = (i - 14) / 7;
    const cx = a[0] + (b[0] - a[0]) * t;
    const cy = a[1] + (b[1] - a[1]) * t;
    // kirişe doğru çek, ama hafif dışbükey kalsın
    const k = 0.62 - 0.25 * Math.sin(t * Math.PI) * 0.5;
    return [p[0] + (cx - p[0]) * k, p[1] + (cy - p[1]) * k];
  });
};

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
  const eyesRef = useRef(null);
  const [layout, setLayout] = useState(null);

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
      const stage = stageRef.current;
      const { cols, rows, origin } = m;
      const s = m.scale || 1;
      const P = m.patch;
      const nw = Math.round(P.w * s); // karelerin dosyadaki boyutu
      const nh = Math.round(P.h * s);

      // Kafa bölgesinin ekrandaki gerçek piksel boyutu (dosyadan büyük olamaz)
      const targetSize = () => {
        const r = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        let w = Math.round(((r.width * P.w) / m.width) * dpr);
        if (!w) w = nw;
        w = clamp(w, 96, nw);
        return { w, h: Math.round((w * nh) / nw), k: w / nw };
      };
      let size = targetSize();

      const blobs = new Array(m.frames.length).fill(null);
      let frames = new Array(m.frames.length).fill(null);
      const grid = { c: sparse(cols), r: sparse(rows) };
      const first = [];
      grid.r.forEach((r) => grid.c.forEach((c) => first.push(r * cols + c)));
      const firstSet = new Set(first);
      const loadInto = async (i) => {
        try {
          blobs[i] = await fetchBlob(BASE + m.frames[i]);
          const sz = size;
          const im = await decodeAt(blobs[i], sz.w, sz.h);
          if (sz === size) frames[i] = im;
          else release(im); // bu arada boyut değişti; yeniden ölçekleme halleder
        } catch (e) {
          /* yüklenemeyen kare */
        }
      };

      const loadAtlas = async () => {
        if (!m.flow || !window.createImageBitmap) return null;
        try {
          const b = await fetchBlob(BASE + m.flow.file);
          return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        } catch (e) {
          return null;
        }
      };
      const [body, atlas] = await Promise.all([
        fetchBlob(BASE + m.body).catch(() => null),
        loadAtlas(),
        ...first.map(loadInto),
      ]);
      if (cancelled || !body || first.some((i) => !frames[i])) return;

      // Göz geometrisi, tuval (ekran pikseli) koordinatlarında
      const buildEyes = (k) => {
        if (!m.eyes) return null;
        const f = s * k;
        const toCanvas = ([x, y]) => [(x - P.x) * f, (y - P.y) * f];
        return m.eyes.frames.map((fe) =>
          ['L', 'R'].map((key) => {
            const o = m.eyes.orig[key];
            const oc = centroid(o);
            const ob = bounds(o);
            const c = centroid(fe[key]);
            const sf = bounds(fe[key]).w / ob.w;
            const cfg = IRIS[key];
            const [icx, icy] = toCanvas([c[0] + (cfg.rest[0] - oc[0]) * sf, c[1] + (cfg.rest[1] - oc[1]) * sf]);
            return {
              poly: almond(fe[key]).map(toCanvas),
              iris: { cx: icx, cy: icy, r: cfg.r * sf * f, rx: cfg.range[0] * sf * f, ry: cfg.range[1] * sf * f },
            };
          })
        );
      };
      let eyeData = buildEyes(size.k);

      setLayout({
        body: BASE + m.body,
        left: `${(P.x / m.width) * 100}%`,
        top: `${(P.y / m.height) * 100}%`,
        width: `${(P.w / m.width) * 100}%`,
        height: `${(P.h / m.height) * 100}%`,
      });

      const canvas = canvasRef.current;
      const eyesCanvas = eyesRef.current;
      const ectx = eyesCanvas.getContext('2d');
      let drawn = null; // aşağıda tanımlanır; bağlam geri gelince yeniden çizim için
      // Önce WebGL (hareket telafili); olmazsa 2B tuvalde net poz yöntemi
      const gl = atlas
        ? createHeadGL(canvas, {
            atlas,
            flow: m.flow,
            patch: P,
            onRestore: () => {
              if (drawn) drawn.hx = 9;
            },
          })
        : null;
      // Hareket haritalarını işlemcide de oku: göz katmanı, alttaki çizimle
      // birebir aynı esnemeyi izlesin (ara pozlarda kaymasın)
      let flowData = null;
      if (gl) {
        try {
          const { gw, gh, tileCols } = m.flow;
          const fcv = document.createElement('canvas');
          fcv.width = atlas.width;
          fcv.height = atlas.height;
          const fg = fcv.getContext('2d', { willReadFrequently: true });
          fg.drawImage(atlas, 0, 0);
          const px = fg.getImageData(0, 0, atlas.width, atlas.height).data;
          flowData = new Uint8Array(m.frames.length * gw * gh * 2);
          for (let i = 0; i < m.frames.length; i += 1) {
            const ox = (i % tileCols) * gw;
            const oy = Math.floor(i / tileCols) * gh;
            for (let y = 0; y < gh; y += 1) {
              for (let x = 0; x < gw; x += 1) {
                const src = ((oy + y) * atlas.width + ox + x) * 4;
                const dst = ((i * gh + y) * gw + x) * 2;
                flowData[dst] = px[src];
                flowData[dst + 1] = px[src + 1];
              }
            }
          }
        } catch (e) {
          flowData = null;
        }
      }
      // i. karenin tuval noktasındaki yer değiştirmesi (tuval pikseli)
      const flowAt = (i, x, y, out) => {
        const { gw, gh, step, quant } = m.flow;
        const f = s * size.k;
        const gx = clamp(x / f / step, 0, gw - 1);
        const gy = clamp(y / f / step, 0, gh - 1);
        const x0 = Math.min(Math.floor(gx), gw - 2);
        const y0 = Math.min(Math.floor(gy), gh - 2);
        const ax = gx - x0;
        const ay = gy - y0;
        const b = (i * gh + y0) * gw + x0;
        for (let c = 0; c < 2; c += 1) {
          const v00 = flowData[b * 2 + c];
          const v01 = flowData[(b + 1) * 2 + c];
          const v10 = flowData[(b + gw) * 2 + c];
          const v11 = flowData[(b + gw + 1) * 2 + c];
          const v = (v00 * (1 - ax) + v01 * ax) * (1 - ay) + (v10 * (1 - ax) + v11 * ax) * ay;
          out[c] = (v - 128) * quant * f;
        }
      };
      const ctx = gl ? null : canvas.getContext('2d');
      const row = gl ? [] : [0, 1].map(() => document.createElement('canvas'));
      const rowCtx = row.map((c) => c.getContext('2d'));
      const applySize = () => {
        [canvas, eyesCanvas, ...row].forEach((c) => {
          c.width = size.w;
          c.height = size.h;
        });
        [ctx, ...rowCtx].filter(Boolean).forEach((g) => {
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = 'high';
        });
      };
      applySize();

      // iki kareyi oranla karıştır
      const blend = (g, a, b, t) => {
        g.globalAlpha = 1;
        g.clearRect(0, 0, size.w, size.h);
        g.drawImage(a, 0, 0, size.w, size.h);
        if (t > 0.01) {
          g.globalAlpha = t;
          g.drawImage(b, 0, 0, size.w, size.h);
          g.globalAlpha = 1;
        }
      };

      const mixEye = (a, b, t) => ({
        poly: a.poly.map((pt, i) => [lerp(pt[0], b.poly[i][0], t), lerp(pt[1], b.poly[i][1], t)]),
        iris: {
          cx: lerp(a.iris.cx, b.iris.cx, t),
          cy: lerp(a.iris.cy, b.iris.cy, t),
          r: lerp(a.iris.r, b.iris.r, t),
          rx: lerp(a.iris.rx, b.iris.rx, t),
          ry: lerp(a.iris.ry, b.iris.ry, t),
        },
      });

      const cell = { c0: 0, r0: 0 };
      const render = (hx, hy, gaze, blink) => {
        // ızgara konumu (negatif yaw kareleri ekranın sağına bakıyor: sütunlar ters)
        const fc = ((1 - hx) / 2) * (cols - 1);
        const fr = ((hy + 1) / 2) * (rows - 1);
        let [c0, c1, tx] = pickAxis(fc, grid.c);
        let [r0, r1, ty] = pickAxis(fr, grid.r);
        if (![r0 * cols + c0, r0 * cols + c1, r1 * cols + c0, r1 * cols + c1].every((i) => frames[i])) {
          // eksik kare varsa her zaman yüklü olan seyrek ızgaraya düş
          [c0, c1, tx] = pickAxis(fc, sparse(cols));
          [r0, r1, ty] = pickAxis(fr, sparse(rows));
        }
        if (!gl) {
          tx = crisp(tx);
          ty = crisp(ty);
        }
        const i00 = r0 * cols + c0;
        const i01 = r0 * cols + c1;
        const i10 = r1 * cols + c0;
        const i11 = r1 * cols + c1;

        if (gl) {
          const ids = [i00, i01, i10, i11];
          const cx = crisp(tx, 0.3);
          const cy = crisp(ty, 0.3);
          gl.draw(
            ids,
            ids.map((i) => frames[i]),
            [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty],
            [(1 - cx) * (1 - cy), cx * (1 - cy), (1 - cx) * cy, cx * cy],
            m.flow.tileCols
          );
          cell.c0 = c0;
          cell.r0 = r0;
        } else {
          blend(rowCtx[0], frames[i00], frames[i01], tx);
          ctx.globalAlpha = 1;
          ctx.clearRect(0, 0, size.w, size.h);
          ctx.drawImage(row[0], 0, 0);
          if (ty > 0.01) {
            blend(rowCtx[1], frames[i10], frames[i11], tx);
            ctx.globalAlpha = ty;
            ctx.drawImage(row[1], 0, 0);
            ctx.globalAlpha = 1;
          }
        }

        ectx.clearRect(0, 0, size.w, size.h);
        if (eyeData && gl && flowData) {
          // Her karenin göz konturunu, o karenin tuvalde esnetildiği yere taşı;
          // sonra renk ağırlıklarıyla birleştir (alttaki çizimle birebir örtüşür)
          const ids = [i00, i01, i10, i11];
          const gw4 = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
          const cx = crisp(tx, 0.3);
          const cy = crisp(ty, 0.3);
          const cw4 = [(1 - cx) * (1 - cy), cx * (1 - cy), (1 - cx) * cy, cx * cy];
          const a = [0, 0];
          const mapPt = (k, x, y) => {
            let px = x;
            let py = y;
            for (let it = 0; it < 2; it += 1) {
              let sx = 0;
              let sy = 0;
              for (let j = 0; j < 4; j += 1) {
                if (gw4[j] > 0) {
                  flowAt(ids[j], px, py, a);
                  sx += gw4[j] * a[0];
                  sy += gw4[j] * a[1];
                }
              }
              flowAt(ids[k], px, py, a);
              px = x - (sx - a[0]);
              py = y - (sy - a[1]);
            }
            return [px, py];
          };
          for (let e = 0; e < 2; e += 1) {
            let acc = null;
            let wsum = 0;
            for (let k = 0; k < 4; k += 1) {
              const w = cw4[k];
              if (w > 0.002) {
                const src = eyeData[ids[k]][e];
                const poly = src.poly.map(([x, y]) => mapPt(k, x, y));
                const [icx, icy] = mapPt(k, src.iris.cx, src.iris.cy);
                if (!acc) {
                  acc = { poly: poly.map(() => [0, 0]), iris: { cx: 0, cy: 0, r: 0, rx: 0, ry: 0 } };
                }
                for (let n = 0; n < poly.length; n += 1) {
                  acc.poly[n][0] += w * poly[n][0];
                  acc.poly[n][1] += w * poly[n][1];
                }
                acc.iris.cx += w * icx;
                acc.iris.cy += w * icy;
                acc.iris.r += w * src.iris.r;
                acc.iris.rx += w * src.iris.rx;
                acc.iris.ry += w * src.iris.ry;
                wsum += w;
              }
            }
            if (acc && wsum > 0) {
              acc.poly.forEach((p) => {
                p[0] /= wsum;
                p[1] /= wsum;
              });
              ['cx', 'cy', 'r', 'rx', 'ry'].forEach((key) => {
                acc.iris[key] /= wsum;
              });
              drawEye(ectx, acc.poly, acc.iris, gaze, blink);
            }
          }
        } else if (eyeData) {
          for (let k = 0; k < 2; k += 1) {
            const top = mixEye(eyeData[i00][k], eyeData[i01][k], tx);
            const bot = mixEye(eyeData[i10][k], eyeData[i11][k], tx);
            const e = mixEye(top, bot, ty);
            drawEye(ectx, e.poly, e.iris, gaze, blink);
          }
        }
      };

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pointer = { x: 0, y: 0, last: -1e9, inside: false, touch: false };
      const head = { x: 0, y: 0 };
      const snap = { c: -1, r: -1 };
      const gaze = { x: 0, y: 0 };
      drawn = { hx: 9, hy: 9, gx: 9, gy: 9, blink: -1 };
      let rect = stage.getBoundingClientRect();
      let nextBlink = performance.now() + 2500;
      let blinkStart = -1;
      let last = performance.now();
      let raf = 0;
      let visible = true;

      // Ekran boyutu belirgin değişince kareleri yeni boyuta yeniden aç
      let rescaleTimer = 0;
      let rescaleGen = 0;
      const rescale = async () => {
        const next = targetSize();
        if (Math.abs(next.w - size.w) / size.w < 0.08) return;
        rescaleGen += 1;
        const gen = rescaleGen;
        const out = new Array(frames.length).fill(null);
        const todo = () => blobs.map((b, i) => (b && !out[i] ? i : -1)).filter((i) => i >= 0);
        // bu sırada inen kareler de dahil olsun diye boşalana kadar tekrarla
        for (let idx = todo(); idx.length; idx = todo()) {
          for (let j = 0; j < idx.length; j += 8) {
            // eslint-disable-next-line no-await-in-loop
            await Promise.all(
              idx.slice(j, j + 8).map(async (i) => {
                out[i] = await decodeAt(blobs[i], next.w, next.h).catch(() => null);
              })
            );
            if (cancelled || gen !== rescaleGen) {
              out.forEach(release);
              return;
            }
          }
          if (idx.some((i) => !out[i])) break;
        }
        if (first.some((i) => !out[i])) {
          out.forEach(release);
          return;
        }
        const old = frames;
        frames = out;
        size = next;
        eyeData = buildEyes(size.k);
        applySize();
        if (gl) gl.reset();
        old.forEach(release);
        drawn.hx = 9;
      };

      const onMove = (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.last = performance.now();
        pointer.inside = true;
        pointer.touch = e.pointerType === 'touch';
      };
      const measure = () => {
        rect = stage.getBoundingClientRect();
      };
      const onResize = () => {
        measure();
        clearTimeout(rescaleTimer);
        rescaleTimer = setTimeout(rescale, 300);
      };
      const tick = (now) => {
        raf = 0;
        if (!visible) return;
        const dt = Math.min(64, now - last);
        last = now;

        let tx = 0;
        let ty = 0;
        // Fare sayfadaysa (dursa bile) her zaman imlece bak. Etrafa bakınma yalnızca
        // fare pencereden çıkınca ya da dokunmatik ekranda bir süre dokunulmayınca.
        const following = pointer.inside && (!pointer.touch || now - pointer.last < 4000);
        if (following) {
          const ox = rect.left + origin.x * rect.width;
          const oy = rect.top + origin.y * rect.height;
          tx = clamp((pointer.x - ox) / Math.max(320, window.innerWidth * 0.4), -1, 1);
          ty = clamp((pointer.y - oy) / Math.max(260, window.innerHeight * 0.42), -1, 1);
        } else if (!reduceMotion) {
          // imleç yokken etrafa yavaşça, doğal bir rotada bakın
          const t = now / 1000;
          tx = Math.sin(t * 0.37) * 0.62 + Math.sin(t * 0.91 + 0.6) * 0.16;
          ty = Math.sin(t * 0.53 + 1.3) * 0.42 + Math.sin(t * 1.17) * 0.08;
        }
        // Kafa hedefini en yakın poza oturt (küçük bir eşikle, sınırda titremesin).
        // Böylece kafa durduğunda her zaman tek, net bir poz görünür.
        const gc = ((1 - tx) / 2) * (cols - 1);
        const gr = ((ty + 1) / 2) * (rows - 1);
        const stepC = grid.c[1] - grid.c[0];
        const stepR = grid.r[1] - grid.r[0];
        if (snap.c < 0 || Math.abs(gc - snap.c) > stepC * 0.62) snap.c = nearestOf(grid.c, gc);
        if (snap.r < 0 || Math.abs(gr - snap.r) > stepR * 0.62) snap.r = nearestOf(grid.r, gr);
        // WebGL'de ara pozlar da net olduğundan oturtma gerekmez: kesintisiz takip
        const hxT = gl ? tx : 1 - (2 * snap.c) / (cols - 1);
        const hyT = gl ? ty : (2 * snap.r) / (rows - 1) - 1;

        // kare hızından bağımsız yumuşak takip
        const kh = 1 - Math.exp(-dt / 110);
        const kg = 1 - Math.exp(-dt / 60);
        head.x += (hxT - head.x) * kh;
        head.y += (hyT - head.y) * kh;
        if (Math.abs(hxT - head.x) < 0.0002) head.x = hxT;
        if (Math.abs(hyT - head.y) < 0.0002) head.y = hyT;
        gaze.x += (tx - gaze.x) * kg;
        gaze.y += (ty - gaze.y) * kg;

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

        // WebGL'de en küçük kayma bile çizilir (alt piksel akıcılık); 2B'de pozlar sabit
        const eps = gl ? 0.0002 : 0.002;
        if (
          Math.abs(head.x - drawn.hx) > eps ||
          Math.abs(head.y - drawn.hy) > eps ||
          Math.abs(gaze.x - drawn.gx) > 0.003 ||
          Math.abs(gaze.y - drawn.gy) > 0.003 ||
          blink !== drawn.blink
        ) {
          render(head.x, head.y, gaze, blink);
          drawn.hx = head.x;
          drawn.hy = head.y;
          drawn.gx = gaze.x;
          drawn.gy = gaze.y;
          drawn.blink = blink;
        } else if (gl) {
          // boştaki karede komşu pozlardan birini ekran kartına önceden yükle
          for (let dr = -1; dr <= 2; dr += 1) {
            for (let dc = -1; dc <= 2; dc += 1) {
              const r = cell.r0 + dr;
              const c = cell.c0 + dc;
              const i = r * cols + c;
              if (r >= 0 && r < rows && c >= 0 && c < cols && frames[i] && !gl.has(i)) {
                gl.warm(i, frames[i]);
                dr = 3;
                break;
              }
            }
          }
        }
        raf = requestAnimationFrame(tick);
      };

      render(0, 0, gaze, 0);

      // Kalan kareleri arka planda yükle; hepsi gelince tam ızgaraya geç
      (async () => {
        const rest = m.frames.map((_, i) => i).filter((i) => !firstSet.has(i));
        let k = 0;
        const worker = async () => {
          while (k < rest.length && !cancelled) {
            const i = rest[k];
            k += 1;
            await loadInto(i);
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
        if (!cancelled && frames.every(Boolean)) {
          grid.c = full(cols);
          grid.r = full(rows);
          drawn.hx = 9; // bir sonraki karede yeniden çiz
        }
      })();

      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) {
          measure();
          last = performance.now();
          if (!raf) raf = requestAnimationFrame(tick);
        }
      });
      io.observe(stage);
      const ro = new ResizeObserver(onResize);
      ro.observe(stage);
      const onOut = (e) => {
        if (!e.relatedTarget) pointer.inside = false; // pencereden çıktı
      };
      const onBlur = () => {
        pointer.inside = false;
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onMove, { passive: true });
      document.addEventListener('pointerout', onOut);
      window.addEventListener('blur', onBlur);
      window.addEventListener('scroll', measure, { passive: true });
      raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        clearTimeout(rescaleTimer);
        if (gl) gl.destroy();
        frames.forEach(release);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onMove);
        document.removeEventListener('pointerout', onOut);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('scroll', measure);
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  const ready = Boolean(layout);
  const box = ready ? { left: layout.left, top: layout.top, width: layout.width, height: layout.height } : undefined;
  return (
    <div className={`head-stage ${ready ? 'is-ready' : ''} ${className}`.trim()} ref={stageRef}>
      <img className="head-fallback" src={fallbackSrc} alt={alt} draggable="false" />
      {ready && <img className="head-body" src={layout.body} alt="" aria-hidden="true" draggable="false" />}
      <canvas className="head-canvas" ref={canvasRef} aria-hidden="true" style={box} />
      <canvas className="head-canvas head-eyes" ref={eyesRef} aria-hidden="true" style={box} />
    </div>
  );
};

export default HeadTracker;
