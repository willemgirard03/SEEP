// The landing page's air (import.html #landing): a 2D fluid behind it on the GPU (WebGL2), still until
// the pointer moves through it, which pushes the air and leaves smoke; the swirls it makes curl round
// the drop tile (a solid the air cannot enter) and die away. Stable fluids (Stam 1999):
// each frame the velocity is advected along itself (semi-Lagrangian), its swirls kept up by vorticity
// confinement (Fedkiw, Stam & Jensen 2001), made divergence-free by a pressure solve (Jacobi
// iterations), and the smoke advected through it. The tile is a rounded rectangle worked out in the
// shaders from where it stands on the page, so it follows scrolling and resizing; at its edge the
// velocity is held at zero and the pressure mirrored (no flow into it); the page's edges are walls the
// air slips along.
//
// landFluid(landingEl, tileEl or null: nothing solid) -> { start(), stop() }; nothing is drawn where WebGL2 with float render
// targets is missing, or where the reader asks for reduced motion.

const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// shared: the target grid's texel, the page size (CSS px) and the tile as a rounded rectangle
const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform vec2 uTex; uniform vec2 uView; uniform vec4 uRect; uniform float uRad;
float solid(vec2 uv) {
  vec2 p = uv * uView - uRect.xy, q = abs(p) - uRect.zw + uRad;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad < 0.0 ? 1.0 : 0.0;
}
`;

const ADVECT = HEAD + `
uniform sampler2D uVel, uSrc; uniform float uDt, uDecay;
void main() {
  if (solid(vUv) > 0.0) { o = vec4(0.0); return; }
  vec2 v = texture(uVel, vUv).xy;
  o = texture(uSrc, vUv - uDt * v / uView) * max(0.0, 1.0 - uDecay * uDt);
}`;

const CURL = HEAD + `
uniform sampler2D uVel;
void main() {
  float h = uView.x * uTex.x;
  float l = texture(uVel, vUv - vec2(uTex.x, 0)).y, r = texture(uVel, vUv + vec2(uTex.x, 0)).y;
  float b = texture(uVel, vUv - vec2(0, uTex.y)).x, t = texture(uVel, vUv + vec2(0, uTex.y)).x;
  o = vec4((r - l - t + b) / (2.0 * h), 0.0, 0.0, 1.0);
}`;

const VORTICITY = HEAD + `
uniform sampler2D uVel, uCurl; uniform float uDt, uStrength;
void main() {
  if (solid(vUv) > 0.0) { o = vec4(0.0); return; }
  float h = uView.x * uTex.x;
  float l = abs(texture(uCurl, vUv - vec2(uTex.x, 0)).x), r = abs(texture(uCurl, vUv + vec2(uTex.x, 0)).x);
  float b = abs(texture(uCurl, vUv - vec2(0, uTex.y)).x), t = abs(texture(uCurl, vUv + vec2(0, uTex.y)).x);
  float c = texture(uCurl, vUv).x;
  vec2 n = vec2(r - l, t - b); n /= length(n) + 1e-5;
  vec2 v = texture(uVel, vUv).xy + uDt * uStrength * h * c * vec2(n.y, -n.x);
  o = vec4(clamp(v, -900.0, 900.0), 0.0, 1.0);
}`;

// a neighbour in the tile counts as still air
const DIVERGENCE = HEAD + `
uniform sampler2D uVel;
vec2 at(vec2 uv) { return solid(uv) > 0.0 ? vec2(0.0) : texture(uVel, uv).xy; }
void main() {
  float h = uView.x * uTex.x;
  float l = at(vUv - vec2(uTex.x, 0)).x, r = at(vUv + vec2(uTex.x, 0)).x;
  float b = at(vUv - vec2(0, uTex.y)).y, t = at(vUv + vec2(0, uTex.y)).y;
  o = vec4((r - l + t - b) / (2.0 * h), 0.0, 0.0, 1.0);
}`;

// a neighbour in the tile takes this cell's pressure (no flow through its edge)
const PRESSURE = HEAD + `
uniform sampler2D uP, uDiv;
float at(vec2 uv, float c) { return solid(uv) > 0.0 ? c : texture(uP, uv).x; }
void main() {
  float h = uView.x * uTex.x, c = texture(uP, vUv).x;
  float s = at(vUv - vec2(uTex.x, 0), c) + at(vUv + vec2(uTex.x, 0), c) + at(vUv - vec2(0, uTex.y), c) + at(vUv + vec2(0, uTex.y), c);
  o = vec4((s - texture(uDiv, vUv).x * h * h) * 0.25, 0.0, 0.0, 1.0);
}`;

const GRADIENT = HEAD + `
uniform sampler2D uP, uVel;
float at(vec2 uv, float c) { return solid(uv) > 0.0 ? c : texture(uP, uv).x; }
void main() {
  if (solid(vUv) > 0.0) { o = vec4(0.0); return; }
  float h = uView.x * uTex.x, c = texture(uP, vUv).x;
  vec2 g = vec2(at(vUv + vec2(uTex.x, 0), c) - at(vUv - vec2(uTex.x, 0), c), at(vUv + vec2(0, uTex.y), c) - at(vUv - vec2(0, uTex.y), c)) / (2.0 * h);
  o = vec4(texture(uVel, vUv).xy - g, 0.0, 1.0);
}`;

// the pointer's stir: a soft blob of velocity (or smoke) added where it passed
const SPLAT = HEAD + `
uniform sampler2D uSrc; uniform vec2 uPoint; uniform vec3 uValue; uniform float uRadius;
void main() {
  if (solid(vUv) > 0.0) { o = vec4(0.0); return; }
  vec2 d = (vUv - uPoint) * uView;
  o = texture(uSrc, vUv) + vec4(uValue * exp(-dot(d, d) / (uRadius * uRadius)), 0.0);
}`;

// shown: the paper, the pointer's smoke in teal
const SHOW = HEAD + `
uniform sampler2D uDye; uniform vec3 uPaper, uInk;
void main() {
  vec4 d = texture(uDye, vUv);
  o = vec4(mix(uPaper, uInk, 0.3 * (1.0 - exp(-1.6 * max(d.g, 0.0)))), 1.0);
}`;

const rgb = (css) => {
  const m = /#([0-9a-f]{6})/i.exec(css || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export function landFluid(land, tile) {
  const none = { start() {}, stop() {} };
  if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return none;
  const canvas = document.createElement('canvas');
  canvas.className = 'landfluid';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return none;
  gl.getExtension('OES_texture_float_linear');
  land.prepend(canvas);

  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const program = (src) => {
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  let P;
  try { P = { advect: program(ADVECT), curl: program(CURL), vort: program(VORTICITY), div: program(DIVERGENCE), pres: program(PRESSURE), grad: program(GRADIENT), splat: program(SPLAT), show: program(SHOW) }; } catch (err) { canvas.remove(); console.warn('Landing air off:', err.message); return none; }
  // one triangle over the whole target
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const target = (w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); } };
  };
  const pair = (w, h) => { const a = target(w, h), b = target(w, h); return { read: a, write: b, swap() { [this.read, this.write] = [this.write, this.read]; }, free() { a.free(); b.free(); } }; };

  const css = getComputedStyle(document.documentElement);
  const paper = rgb(css.getPropertyValue('--paper')) || [0.93, 0.94, 0.93], ink = rgb(css.getPropertyValue('--glass')) || [0.18, 0.43, 0.41];
  let F = null, view = [1, 1], raf = 0, last = 0, rect = [0, 0, 0, 0], rad = 14;
  const pointer = { x: 0, y: 0, dx: 0, dy: 0, moved: false };

  // the grids for the page's size: the air about 140 cells high, the smoke finer
  function size() {
    const w = land.clientWidth, h = land.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (F && view[0] === w && view[1] === h) return;
    view = [w, h];
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    F?.free();
    const sh = 140, sw = Math.max(16, Math.round((sh * w) / h)), dh = Math.min(1000, Math.round(h * dpr * 0.85)), dw = Math.max(16, Math.round((dh * w) / h));
    const vel = pair(sw, sh), pres = pair(sw, sh), dye = pair(dw, dh), div = target(sw, sh), curl = target(sw, sh);
    F = { vel, pres, dye, div, curl, free() { vel.free(); pres.free(); dye.free(); div.free(); curl.free(); } };
  }
  // the tile where it stands now, in the canvas's frame (y up), and its corner radius
  function locate() {
    if (!tile) { rect = [-1e5, -1e5, 0, 0]; rad = 0; return; } // nothing solid: the air flows under everything
    const c = land.getBoundingClientRect(), r = tile.getBoundingClientRect();
    rect = [r.left - c.left + r.width / 2, c.bottom - (r.top + r.height / 2), r.width / 2, r.height / 2];
    rad = parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 14;
  }
  // a pass drawn into a target (null: the screen) with its uniforms; textures bound in order
  function pass(prog, out, set = {}, texs = {}) {
    gl.useProgram(prog.p);
    const g = out || { w: F.vel.read.w, h: F.vel.read.h };
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
    gl.viewport(0, 0, out ? out.w : canvas.width, out ? out.h : canvas.height);
    const u = prog.u;
    if (u.uTex) gl.uniform2f(u.uTex, 1 / g.w, 1 / g.h);
    if (u.uView) gl.uniform2f(u.uView, view[0], view[1]);
    if (u.uRect) gl.uniform4f(u.uRect, ...rect);
    if (u.uRad) gl.uniform1f(u.uRad, rad);
    let unit = 0;
    for (const [k, t] of Object.entries(texs)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u[k], unit++); }
    for (const [k, v] of Object.entries(set)) {
      if (!u[k]) continue;
      if (typeof v === 'number') gl.uniform1f(u[k], v);
      else if (v.length === 2) gl.uniform2f(u[k], ...v);
      else gl.uniform3f(u[k], ...v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function step(dt) {
    const { vel, pres, dye, div, curl } = F;
    // the pointer's stir: its movement as velocity, and a puff of smoke
    if (pointer.moved) {
      const pt = [pointer.x / view[0], 1 - pointer.y / view[1]], k = 1 / Math.max(dt, 1 / 120);
      const v = [Math.max(-700, Math.min(700, pointer.dx * k * 0.6)), Math.max(-700, Math.min(700, -pointer.dy * k * 0.6))];
      pass(P.splat, vel.write, { uPoint: pt, uValue: [v[0], v[1], 0], uRadius: 34 }, { uSrc: vel.read }); vel.swap();
      pass(P.splat, dye.write, { uPoint: pt, uValue: [0, Math.min(0.5, Math.hypot(pointer.dx, pointer.dy) / 40), 0], uRadius: 26 }, { uSrc: dye.read }); dye.swap();
      pointer.dx = pointer.dy = 0; pointer.moved = false;
    }
    pass(P.curl, curl, {}, { uVel: vel.read });
    pass(P.vort, vel.write, { uDt: dt, uStrength: 20 }, { uVel: vel.read, uCurl: curl }); vel.swap();
    pass(P.div, div, {}, { uVel: vel.read });
    for (let i = 0; i < 24; i++) { pass(P.pres, pres.write, {}, { uP: pres.read, uDiv: div }); pres.swap(); }
    pass(P.grad, vel.write, {}, { uP: pres.read, uVel: vel.read }); vel.swap();
    pass(P.advect, vel.write, { uDt: dt, uDecay: 0.3 }, { uVel: vel.read, uSrc: vel.read }); vel.swap();
    pass(P.advect, dye.write, { uDt: dt, uDecay: 0.55 }, { uVel: vel.read, uSrc: dye.read }); dye.swap();
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60);
    last = now;
    size(); locate();
    step(dt);
    pass(P.show, null, { uPaper: paper, uInk: ink }, { uDye: F.dye.read });
  }
  const move = (e) => {
    const c = land.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    if (pointer.seen) { pointer.dx += x - pointer.x; pointer.dy += y - pointer.y; pointer.moved = true; }
    pointer.x = x; pointer.y = y; pointer.seen = true;
  };
  const lost = () => { pointer.seen = false; };
  return {
    start() {
      if (raf) return;
      land.addEventListener('pointermove', move); land.addEventListener('pointerleave', lost);
      last = performance.now(); raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf); raf = 0;
      land.removeEventListener('pointermove', move); land.removeEventListener('pointerleave', lost);
      F?.free(); F = null;
    },
  };
}
