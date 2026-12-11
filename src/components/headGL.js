/*
 * Kafa pozlarını WebGL ile hareket telafili olarak karıştırır.
 *
 * Her poz karesi için "kare pikseli -> orijinal çizimdeki yer" yer değiştirme
 * haritası (flows.png atlası) var. İki ya da dört poz arasındaki bir anda her
 * kare önce bu haritalarla ara pozun geometrisine esnetilir, sonra karıştırılır.
 * Böylece çizgiler üst üste oturur: geçiş hem kesintisiz hem de net olur
 * (düz karışımdaki çift görüntü / bulanıklık oluşmaz).
 */

const VS = `attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D f0;
uniform sampler2D f1;
uniform sampler2D f2;
uniform sampler2D f3;
uniform sampler2D fl;
uniform vec4 w;
uniform vec4 wc;
uniform vec4 dom;
uniform vec2 texSize;
uniform vec2 t0;
uniform vec2 t1;
uniform vec2 t2;
uniform vec2 t3;
uniform vec2 grid;
uniform vec2 atlas;
uniform vec2 patchPx;
uniform float stepPx;
uniform float quant;

vec2 flowAt(vec2 tile, vec2 q) {
  vec2 g = clamp(q * patchPx / stepPx, vec2(0.0), grid - 1.0);
  return (texture2D(fl, (tile + g + 0.5) / atlas).rg * 255.0 - 128.0) * quant;
}

// Catmull-Rom (bikübik) örnekleme, 9 doğrusal okumayla: piksel arasından
// okurken doğrusal filtrenin yaptığı yumuşamayı önler, çizgiler keskin kalır.
vec4 cubic(sampler2D tex, vec2 q) {
  vec2 sp = q * texSize;
  vec2 p1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - p1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 a = (p1 - 1.0) / texSize;
  vec2 b = (p1 + w2 / w12) / texSize;
  vec2 c = (p1 + 2.0) / texSize;
  vec4 r = texture2D(tex, vec2(a.x, a.y)) * (w0.x * w0.y)
    + texture2D(tex, vec2(b.x, a.y)) * (w12.x * w0.y)
    + texture2D(tex, vec2(c.x, a.y)) * (w3.x * w0.y)
    + texture2D(tex, vec2(a.x, b.y)) * (w0.x * w12.y)
    + texture2D(tex, vec2(b.x, b.y)) * (w12.x * w12.y)
    + texture2D(tex, vec2(c.x, b.y)) * (w3.x * w12.y)
    + texture2D(tex, vec2(a.x, c.y)) * (w0.x * w3.y)
    + texture2D(tex, vec2(b.x, c.y)) * (w12.x * w3.y)
    + texture2D(tex, vec2(c.x, c.y)) * (w3.x * w3.y);
  return r;
}

vec2 dsAt(vec2 q) {
  return w.x * flowAt(t0, q) + w.y * flowAt(t1, q) + w.z * flowAt(t2, q) + w.w * flowAt(t3, q);
}

// Karenin esnetme miktarı. Harita bir yerde çok dik değişiyorsa (çene / boyun /
// saç sınırı gibi örtülen yerler) esnetme görüntüyü çekip bozar: orada esnetmeyi
// kıs, kare kendi hâliyle kalsın.
vec2 limited(vec2 tile, vec2 o, vec2 ex, vec2 ey, vec2 dsx, vec2 dsy) {
  vec2 ox = dsx - flowAt(tile, uv + ex);
  vec2 oy = dsy - flowAt(tile, uv + ey);
  float st = max(length(ox - o), length(oy - o)) / stepPx;
  return o * (1.0 - smoothstep(0.06, 0.2, st));
}

void main() {
  vec2 d0 = flowAt(t0, uv);
  vec2 d1 = flowAt(t1, uv);
  vec2 d2 = flowAt(t2, uv);
  vec2 d3 = flowAt(t3, uv);
  // geometri: dört pozun yer değiştirmesi kesintisiz karıştırılır (akıcı hareket)
  vec2 ds = w.x * d0 + w.y * d1 + w.z * d2 + w.w * d3;
  vec2 k = 1.0 / patchPx;
  vec2 ex = vec2(stepPx / patchPx.x, 0.0);
  vec2 ey = vec2(0.0, stepPx / patchPx.y);
  vec2 dsx = dsAt(uv + ex);
  vec2 dsy = dsAt(uv + ey);
  vec2 o0 = limited(t0, ds - d0, ex, ey, dsx, dsy);
  vec2 o1 = limited(t1, ds - d1, ex, ey, dsx, dsy);
  vec2 o2 = limited(t2, ds - d2, ex, ey, dsx, dsy);
  vec2 o3 = limited(t3, ds - d3, ex, ey, dsx, dsy);
  // renk: çoğu an en yakın tek pozdan (net); kısa geçişte iki hizalı poz karışır
  vec4 s0 = vec4(0.0);
  vec4 s1 = vec4(0.0);
  vec4 s2 = vec4(0.0);
  vec4 s3 = vec4(0.0);
  if (wc.x > 0.002) s0 = cubic(f0, uv + o0 * k);
  if (wc.y > 0.002) s1 = cubic(f1, uv + o1 * k);
  if (wc.z > 0.002) s2 = cubic(f2, uv + o2 * k);
  if (wc.w > 0.002) s3 = cubic(f3, uv + o3 * k);
  vec4 col = wc.x * s0 + wc.y * s1 + wc.z * s2 + wc.w * s3;
  // Pozların hâlâ uyuşmadığı yerde (ör. çene / saç sınırı) karıştırma: gri
  // gölge yerine o noktada baskın pozu göster.
  vec4 sd = dom.x * s0 + dom.y * s1 + dom.z * s2 + dom.w * s3;
  float dl = 0.0;
  if (wc.x > 0.002) dl = max(dl, length(s0 - sd));
  if (wc.y > 0.002) dl = max(dl, length(s1 - sd));
  if (wc.z > 0.002) dl = max(dl, length(s2 - sd));
  if (wc.w > 0.002) dl = max(dl, length(s3 - sd));
  col = mix(col, sd, smoothstep(0.4, 0.8, dl));
  float al = clamp(col.a, 0.0, 1.0);
  gl_FragColor = vec4(clamp(col.rgb, vec3(0.0), vec3(al)), al);
}`;

const TEXTURE_LIMIT = 64;

export default function createHeadGL(canvas, { atlas, flow, patch, onRestore }) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true, // son kare korunur (sekme geçişinde boş görünmesin)
    });
  } catch (e) {
    gl = null;
  }
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 5) return null;

  const cache = new Map(); // kare indeksi -> { tex, used }
  let clock = 0;
  let lost = false;
  let loc = null;
  let atlasTex = null;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
    return sh;
  };

  const makeTex = (img, { premultiply, raw }) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, raw ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const init = () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);

    const u = (n) => gl.getUniformLocation(prog, n);
    loc = { w: u('w'), wc: u('wc'), dom: u('dom'), texSize: u('texSize'), t: [u('t0'), u('t1'), u('t2'), u('t3')] };
    ['f0', 'f1', 'f2', 'f3', 'fl'].forEach((n, i) => gl.uniform1i(u(n), i));
    gl.uniform2f(u('grid'), flow.gw, flow.gh);
    gl.uniform2f(u('atlas'), atlas.width, atlas.height);
    gl.uniform2f(u('patchPx'), patch.w, patch.h);
    gl.uniform1f(u('stepPx'), flow.step);
    gl.uniform1f(u('quant'), flow.quant);

    atlasTex = makeTex(atlas, { premultiply: false, raw: true });
    cache.clear();
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
  };

  try {
    init();
  } catch (e) {
    return null;
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      init();
      lost = false;
      if (onRestore) onRestore();
    } catch (e) {
      /* çizim durur; 2B yedek görsel görünür kalır */
    }
  });

  const evict = (keep) => {
    if (cache.size <= TEXTURE_LIMIT) return;
    const old = [...cache.entries()].filter(([i]) => !keep.includes(i)).sort((a, b) => a[1].used - b[1].used);
    while (cache.size > TEXTURE_LIMIT && old.length) {
      const [i, e] = old.shift();
      gl.deleteTexture(e.tex);
      cache.delete(i);
    }
  };

  const texFor = (i, img) => {
    let e = cache.get(i);
    if (!e) {
      // Gölgelendirici premultiplied renk ister. ImageBitmap'ler zaten
      // premultiplyAlpha: 'premultiply' ile açılıyor; <img> yedeği için çarp.
      const isBitmap = typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap;
      e = { tex: makeTex(img, { premultiply: !isBitmap, raw: false }), used: 0 };
      cache.set(i, e);
    }
    clock += 1;
    e.used = clock;
    return e.tex;
  };

  return {
    get ok() {
      return !lost && !gl.isContextLost();
    },
    has: (i) => cache.has(i),
    // Komşu kareyi önceden ekran kartına yükle (sonraki geçişte takılma olmasın)
    warm(i, img) {
      if (lost || cache.has(i) || !img) return;
      texFor(i, img);
      evict([i]);
    },
    // ids: 4 kare indeksi, imgs: görseller, ws: geometri ağırlıkları,
    // wcs: renk ağırlıkları, tileCols: atlas sütun sayısı
    draw(ids, imgs, ws, wcs, tileCols) {
      if (lost || gl.isContextLost()) return false;
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (let u = 0; u < 4; u += 1) {
        gl.activeTexture(gl.TEXTURE0 + u);
        gl.bindTexture(gl.TEXTURE_2D, texFor(ids[u], imgs[u]));
        gl.uniform2f(loc.t[u], (ids[u] % tileCols) * flow.gw, Math.floor(ids[u] / tileCols) * flow.gh);
      }
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform4f(loc.w, ws[0], ws[1], ws[2], ws[3]);
      gl.uniform4f(loc.wc, wcs[0], wcs[1], wcs[2], wcs[3]);
      let di = 0;
      for (let u = 1; u < 4; u += 1) if (wcs[u] > wcs[di]) di = u;
      gl.uniform4f(loc.dom, di === 0 ? 1 : 0, di === 1 ? 1 : 0, di === 2 ? 1 : 0, di === 3 ? 1 : 0);
      gl.uniform2f(loc.texSize, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      evict(ids);
      return true;
    },
    // Kareler yeniden ölçeklenince eski dokuları bırak
    reset() {
      cache.forEach((e) => gl.deleteTexture(e.tex));
      cache.clear();
    },
    destroy() {
      cache.forEach((e) => gl.deleteTexture(e.tex));
      cache.clear();
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    },
  };
}
