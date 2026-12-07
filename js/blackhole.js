/* =========================================================
   Schwarzes Loch in WebGL, ohne Bibliothek.
   Ein einziges Rechteck füllt den Bildschirm. Der Fragment-Shader rechnet für jeden Pixel aus,
   welches Licht dort ankommt: Sterne hinter dem Loch (durch die Gravitation abgelenkt),
   die Akkretionsscheibe und der Ereignishorizont.

   Das Modell ist eine bewusste Vereinfachung, kein Raytracer:
   - Sterne: Lichtablenkung wie bei einer Punktlinse. Ein Pixel im Abstand r vom Zentrum "sieht"
       q = p - p/r * (rE² / r)          rE = Einstein-Radius
     Innerhalb von rE kippt q auf die Gegenseite, so entsteht der Einsteinring.
   - Scheibe: direkt gesehen als flaches Band, dazu ein gelinster Bogen über und unter dem
     Horizont (das Bild der Scheibenrückseite, bekannt aus "Interstellar").
   ========================================================= */

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2  u_res;      // Größe des Canvas in Pixeln
uniform float u_time;     // Sekunden seit Start
uniform float u_fall;     // 0 = weit weg, 1 = hinter dem Horizont (kommt vom Scrollen)
uniform vec2  u_center;   // Position des Lochs (leichte Parallaxe zur Maus)
uniform vec2  u_cursor;   // Cursor in denselben Koordinaten: eine kleine zweite Linse
uniform float u_white;    // Easter Egg: 0 = schwarzes Loch, 1 = weißes Loch (Zeit rückwärts, Licht wird abgestoßen)

// ---------- Zufall und Rauschen ----------
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {                       // Value Noise: Zufallswerte an Gitterpunkten, weich interpoliert
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {                         // mehrere Rausch-Schichten übereinander: wolkig
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

// ---------- Sternenhimmel ----------
// Raum in Zellen teilen, pro Zelle höchstens ein Stern an zufälliger Stelle. Drei Ebenen, drei Dichten.
vec3 starLayer(vec2 q, float scale, float seed) {
  vec2 g = q * scale, id = floor(g), f = fract(g) - 0.5;
  float h = hash(id + seed);
  if (h < 0.72) return vec3(0.0);           // die meisten Zellen bleiben leer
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

// ---------- Akkretionsscheibe ----------
// Helligkeit eines Scheibenpunkts mit Abstand R vom Zentrum. side: -1 links, +1 rechts.
vec3 diskShade(float R, float side, float ang, float rs) {
  float rin = rs * 1.6, rout = rs * 4.4;
  float edge = smoothstep(rin * 0.92, rin * 1.05, R) * smoothstep(rout, rout * 0.45, R);
  if (edge <= 0.0) return vec3(0.0);
  // Innen schneller als außen (Kepler): Winkelgeschwindigkeit ~ R^-1.5
  float spin = u_time * 0.7 * pow(rin / R, 1.5) * (1.0 - 2.0 * u_white);   // weißes Loch: Scheibe dreht rückwärts
  // Rauschen auf einem Kreis abtasten: der Winkel läuft einmal herum, ohne Sprung bei ±180°
  float w = ang - spin;
  float streaks = fbm(vec2(R / rs * 3.0, 0.0) + vec2(cos(w), sin(w)) * 2.2) * 0.95 + 0.3;
  float heat = pow(rin / R, 1.7);                   // innen heißer
  float doppler = 1.0 - 0.7 * side;                 // die auf uns zukommende Seite (links) leuchtet heller
  float I = edge * heat * streaks * doppler * 1.7;
  vec3 hot = vec3(1.0, 0.95, 0.86), warm = vec3(1.0, 0.6, 0.24), cool = vec3(0.6, 0.2, 0.07);
  return mix(cool, mix(warm, hot, clamp(heat * 1.3 - 0.2, 0.0, 1.0)), clamp(I, 0.0, 1.0)) * I;
}
// Direkt gesehene Scheibe: fast von der Kante, y wird mit 1/cos(i) gestreckt
vec3 diskDirect(vec2 p, float rs) {
  vec2 d = vec2(p.x, p.y / 0.16);
  float R = length(d);
  return diskShade(R, d.x / max(R, 1e-4), atan(d.y, d.x), rs);
}
// Gelinstes Bild der Rückseite: das Licht läuft über den Horizont hinweg und erscheint als Bogen
// rund um das Loch. Bildradius r wird auf Scheibenradius R abgebildet; oben breit, unten schmal.
vec3 diskHalo(vec2 p, float r, float rs) {
  float up = p.y / r;                                // +1 oben, -1 unten
  float width = up > 0.0 ? mix(1.0, 0.55, up) : mix(1.0, 0.22, -up);
  float R = rs * 1.6 + (r - rs * 1.06) / (rs * 1.15 * width) * rs * 2.8;
  float w = mix(0.45, 1.0, smoothstep(-0.2, 0.2, up));   // weich, sonst entsteht eine harte Kante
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
  // Beim weißen Loch kehrt sich das Vorzeichen um: Licht wird nach außen gedrückt statt gebündelt
  vec2 q = p - p / r * (rE * rE * (1.0 - 2.0 * u_white) / r);
  // Kleine zweite Linse am Cursor: der Mauszeiger verbiegt die Sterne ein wenig
  vec2 pc = uv - u_cursor; float rc = max(length(pc), 1e-4);
  q -= pc / rc * (0.0011 / rc) * (1.0 - fall);

  // Himmel dreht sich ganz langsam, beim Fallen schneller (Blauverschiebung macht ihn heller und bläulicher)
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
  // ... und die direkt gesehene Scheibe: hinter dem Horizont verdeckt, davor (unten) sichtbar
  float front = mix(1.0 - hole, 1.0, smoothstep(rs * 0.03, -rs * 0.03, p.y));   // weicher Übergang statt harter Kante
  col += diskDirect(p, rs) * front;

  // Weiches Glühen um das Loch
  col += vec3(1.0, 0.55, 0.2) * 0.05 * rs / (r * r + rs * 0.4) * (1.0 - fall);

  // Weißes Loch: wo sonst der schwarze Horizont ist, strahlt es
  vec3 glare = vec3(0.85, 0.92, 1.0) * (hole * 1.6 + 0.35 * rs / (r * r * 3.0 + rs * 0.2));
  col = mix(col, col * 0.6 + glare, u_white);

  // Vignette und am Ende alles schwarz: man ist drin
  col *= 1.0 - 0.35 * dot(uv, uv);
  col *= 1.0 - smoothstep(0.9, 1.0, fall);   // erst ganz am Ende schwarz, damit die dunkle Phase kurz bleibt
  col = 1.0 - exp(-col * 1.25);              // Tone-Mapping: helle Stellen sanft begrenzen
  gl_FragColor = vec4(col, 1.0);
}`;

export function createBlackHole(canvas) {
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
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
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

  const U = name => gl.getUniformLocation(prog, name);
  const u = { res: U("u_res"), time: U("u_time"), fall: U("u_fall"), center: U("u_center"), cursor: U("u_cursor"), white: U("u_white") };

  // Zustand, den die Seite von außen setzt. Mausposition wird geglättet (Lerp), damit nichts ruckelt.
  const state = { fall: 0, white: 0, mx: 0, my: 0, sx: 0, sy: 0, running: false, raf: 0, t0: performance.now() };
  // Auflösung bewusst unter der vollen Pixeldichte: der Shader ist teuer, das Bild ist weich genug
  const scale = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth < 700 ? 0.6 : 0.75);

  function resize() {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function frame(now) {
    state.sx += (state.mx - state.sx) * 0.06;
    state.sy += (state.my - state.sy) * 0.06;
    const m = Math.min(canvas.width, canvas.height);
    // Mausposition (-1..1) in Shader-Koordinaten umrechnen
    const cx = state.sx * canvas.width / 2 / m, cy = state.sy * canvas.height / 2 / m;
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.time, (now - state.t0) / 1000);
    gl.uniform1f(u.fall, state.fall);
    gl.uniform1f(u.white, state.white);
    gl.uniform2f(u.center, -cx * 0.05, -cy * 0.05);
    gl.uniform2f(u.cursor, cx, cy);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (state.running) state.raf = requestAnimationFrame(frame);
  }
  resize();
  addEventListener("resize", resize);

  return {
    setFall(v) { state.fall = v; },
    setWhite(v) { state.white = v; },
    setPointer(x, y) { state.mx = x; state.my = y; },   // x, y von -1 bis 1, y nach oben
    renderOnce() { frame(performance.now()); },
    start() { if (!state.running) { state.running = true; state.raf = requestAnimationFrame(frame); } },
    stop() { state.running = false; cancelAnimationFrame(state.raf); }
  };
}
