const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const SKY = `
precision highp float;
uniform vec2  u_res;      // Größe des Canvas in Pixeln
uniform float u_time;     // Sekunden seit Start
uniform vec2  u_cursor;
const float LENS = 0.0011;

// ---------- Zufall und Rauschen ----------
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

vec3 starLayer(vec2 q, float scale, float seed) {
  vec2 g = q * scale, id = floor(g), f = fract(g) - 0.5;
  float h = hash(id + seed);
  if (h < 0.72) return vec3(0.0);
  vec2 pos = vec2(hash(id + seed + 3.1), hash(id + seed + 7.7)) - 0.5;
  float d = length(f - pos * 0.8);
  float size = 0.04 + 0.08 * hash(id + seed + 1.3);
  float tw = 0.75 + 0.25 * sin(u_time * (1.0 + 3.0 * h) + h * 40.0);   // Funkeln
  vec3 tint = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.85, 0.65), hash(id + seed + 9.2));
  return tint * smoothstep(size, 0.0, d) * tw * (h - 0.72) * 4.0;
}
vec3 sky(vec2 q) {
  vec3 c = starLayer(q, 18.0, 0.0) + starLayer(q, 34.0, 11.0) * 0.8 + starLayer(q, 70.0, 23.0) * 0.6;
  // schwacher Nebel, damit der Himmel nicht flach wirkt
  c += vec3(0.06, 0.07, 0.18) * pow(fbm(q * 1.6 + vec2(4.0, 1.0)), 3.0) + vec3(0.18, 0.09, 0.04) * pow(fbm(q * 2.3 - 7.0), 4.0) * 0.6;
  return c;
}

vec2 bend(vec2 uv) {
  vec2 pc = uv - u_cursor; float rc = max(length(pc), 1e-4);
  return pc / rc * (LENS / rc);
}
`;

const HOLE = SKY + `
uniform float u_fall;
uniform vec2  u_center;
uniform float u_white;

vec3 diskShade(float R, float side, float ang, float rs) {
  float rin = rs * 1.6, rout = rs * 4.4;
  float edge = smoothstep(rin * 0.92, rin * 1.05, R) * smoothstep(rout, rout * 0.45, R);
  if (edge <= 0.0) return vec3(0.0);
  // Innen schneller als außen (Kepler): Winkelgeschwindigkeit ~ R^-1.5
  float spin = u_time * 0.7 * pow(rin / R, 1.5) * (1.0 - 2.0 * u_white);
  float w = ang - spin;
  float streaks = fbm(vec2(R / rs * 3.0, 0.0) + vec2(cos(w), sin(w)) * 2.2) * 0.95 + 0.3;
  float heat = pow(rin / R, 1.7);                   // innen heißer
  float doppler = 1.0 - 0.7 * side;
  float I = edge * heat * streaks * doppler * 1.7;
  vec3 hot = vec3(1.0, 0.95, 0.86), warm = vec3(1.0, 0.6, 0.24), cool = vec3(0.6, 0.2, 0.07);
  return mix(cool, mix(warm, hot, clamp(heat * 1.3 - 0.2, 0.0, 1.0)), clamp(I, 0.0, 1.0)) * I;
}
vec3 diskDirect(vec2 p, float rs) {
  vec2 d = vec2(p.x, p.y / 0.16);
  float R = length(d);
  return diskShade(R, d.x / max(R, 1e-4), atan(d.y, d.x), rs);
}
vec3 diskHalo(vec2 p, float r, float rs) {
  float up = p.y / r;                                // +1 oben, -1 unten
  float width = up > 0.0 ? mix(1.0, 0.55, up) : mix(1.0, 0.22, -up);
  float R = rs * 1.6 + (r - rs * 1.06) / (rs * 1.15 * width) * rs * 2.8;
  float w = mix(0.45, 1.0, smoothstep(-0.2, 0.2, up));
  return diskShade(R, p.x / r, atan(p.y, p.x), rs) * w * smoothstep(rs * 1.0, rs * 1.08, r);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float fall = u_fall;
  // Horizont wächst beim Fallen, bis er den Bildschirm füllt
  float rs = mix(0.095, 1.25, pow(fall, 2.4));
  float tilt = -0.14;
  mat2 rot = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt));
  vec2 p = rot * (uv - u_center);
  float r = max(length(p), 1e-4);

  // Lichtablenkung durch das Loch
  float rE = rs * 1.85;
  vec2 q = p - p / r * (rE * rE * (1.0 - 2.0 * u_white) / r);
  q -= bend(uv) * (1.0 - fall);

  float t = u_time * 0.006 + fall * 0.6;
  vec2 qs = mat2(cos(t), -sin(t), sin(t), cos(t)) * q;
  vec3 col = sky(qs * 1.3) * mix(1.0, 2.2, fall);
  col *= mix(vec3(1.0), vec3(0.7, 0.85, 1.4), fall);

  // Verstärkung am Einsteinring: dort wird Licht gebündelt
  float amp = 1.0 / max(abs(1.0 - pow(rE / r, 4.0)), 0.25);
  col *= clamp(amp, 1.0, 2.0);

  // Ereignishorizont schwarz ...
  float hole = smoothstep(rs * 1.0, rs * 0.95, r);
  col *= 1.0 - hole;
  // ... gelinster Bogen der Scheibenrückseite ...
  col += diskHalo(p, r, rs);
  // ... Photonenring: dünner heller Rand knapp außerhalb ...
  col += vec3(1.0, 0.86, 0.66) * exp(-pow((r - rs * 1.04) / (rs * 0.03), 2.0)) * 0.8;
  float front = mix(1.0 - hole, 1.0, smoothstep(rs * 0.03, -rs * 0.03, p.y));
  col += diskDirect(p, rs) * front;

  // Weiches Glühen um das Loch
  col += vec3(1.0, 0.55, 0.2) * 0.05 * rs / (r * r + rs * 0.4) * (1.0 - fall);

  // Weißes Loch: wo sonst der schwarze Horizont ist, strahlt es
  vec3 glare = vec3(0.85, 0.92, 1.0) * (hole * 1.6 + 0.35 * rs / (r * r * 3.0 + rs * 0.2));
  col = mix(col, col * 0.6 + glare, u_white);

  // Vignette und am Ende alles schwarz: man ist drin
  col *= 1.0 - 0.35 * dot(uv, uv);
  col *= 1.0 - smoothstep(0.9, 1.0, fall);
  col = 1.0 - exp(-col * 1.25);
  gl_FragColor = vec4(col, 1.0);
}`;

const STARS = SKY + `
uniform float u_shift;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  vec2 q = uv - bend(uv);
  float rc = length(uv - u_cursor);
  vec3 col = sky((q + vec2(u_time * 0.002, 7.0 - u_shift)) * 1.3);
  // Verstärkung am Einsteinring des Cursors
  col *= clamp(1.0 / max(abs(1.0 - pow(LENS / max(rc * rc, 1e-6), 2.0)), 0.25), 1.0, 2.0);
  col *= 1.0 - 0.3 * dot(uv, uv);
  gl_FragColor = vec4(vec3(0.012, 0.016, 0.04) + 1.0 - exp(-col * 1.25), 1.0);
}`;

function createScene(canvas, frag, names, quality, update) {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
  } catch (e) { console.warn("Shader:", e.message); return null; }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  // Zwei Dreiecke, die zusammen den ganzen Bildschirm abdecken
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(["res", "time", "cursor", ...names].map(n => [n, gl.getUniformLocation(prog, "u_" + n)]));
  const pointer = { x: -9, y: -9, sx: -9, sy: -9 };
  const scale = Math.min(devicePixelRatio || 1, 1.5) * quality;
  const t0 = performance.now();
  let running = false, raf = 0;

  function resize() {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function frame(now) {
    pointer.sx += (pointer.x - pointer.sx) * 0.06;
    pointer.sy += (pointer.y - pointer.sy) * 0.06;
    const m = Math.min(canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.time, (now - t0) / 1000);
    // Mausposition (-1..1) in Shader-Koordinaten
    gl.uniform2f(u.cursor, pointer.sx * canvas.width / 2 / m, pointer.sy * canvas.height / 2 / m);
    update(gl, u, pointer, m);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (running) raf = requestAnimationFrame(frame);
  }
  resize();
  addEventListener("resize", () => { resize(); if (!running) frame(performance.now()); });

  return {
    pointer,
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    renderOnce() { frame(performance.now()); },
    start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
}

export function createBlackHole(canvas) {
  const state = { fall: 0, white: 0 };
  // Das Loch weicht dem Cursor leicht aus
  const center = (p, size) => p * size * .025;
  const scene = createScene(canvas, HOLE, ["fall", "center", "white"], innerWidth < 700 ? 0.6 : 0.75, (gl, u, p, m) => {
    gl.uniform1f(u.fall, state.fall);
    gl.uniform1f(u.white, state.white);
    gl.uniform2f(u.center, -center(p.sx, canvas.width) / m, -center(p.sy, canvas.height) / m);
  });
  if (!scene) return null;
  Object.assign(scene.pointer, { x: 0, y: 0, sx: 0, sy: 0 });
  return {
    ...scene,
    setFall(v) { state.fall = v; },
    setWhite(v) { state.white = v; },
    offset() { return { x: -center(scene.pointer.sx, canvas.clientWidth), y: center(scene.pointer.sy, canvas.clientHeight) }; }
  };
}

export function createSky(canvas) {
  let shift = 0;
  const scene = createScene(canvas, STARS, ["shift"], 1, (gl, u) => gl.uniform1f(u.shift, shift));
  return scene && { ...scene, setShift(v) { shift = v; } };
}
