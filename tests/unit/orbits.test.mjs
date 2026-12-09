import { test } from "node:test";
import assert from "node:assert/strict";
import { geodesic, orbitOf, lens, redshift, SHADOW } from "../../js/orbits.js";
import { PROJECTS } from "../../js/data.js";

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} statt ${b}`);

test("Weit draußen gilt Kepler: Umlaufzeit 2π a^1.5, Periheldrehung 6π/p", () => {
  const o = geodesic(2000, 6000);
  near(o.period, 2 * Math.PI * 4000 ** 1.5, 2e-3, "Umlaufzeit");
  near(o.precession, 6 * Math.PI / o.p, 1e-2, "Periheldrehung");
});

test("Bahn erfüllt die Geodätengleichung der Schwarzschild-Metrik", () => {
  // Feine Tabelle: die Ableitung einer linearen Interpolation ist nur erster Ordnung genau
  const o = geodesic(6.2, 18, 8192);
  for (let t = 0; t < o.period; t += o.period / 37) {
    const s = o.at(t), f = 1 - 2 / s.r;
    // Energie: (dr/dt)² = (f/E)² (E² − f (1 + L²/r²))
    const vr2 = (f / o.E) ** 2 * (o.E ** 2 - f * (1 + o.L ** 2 / s.r ** 2));
    assert.ok(Math.abs(s.vr ** 2 - vr2) < 1e-9, `dr/dt bei t=${t}`);
    // Drehimpuls: r dφ/dt aus der Tabelle passt zu L
    const dt = 1e-3, dphi = (o.at(t + dt).phi - o.at(t - dt).phi) / (2 * dt);
    near(s.r * dphi, s.vt, 1e-3, `r dφ/dt bei t=${t}`);
  }
});

test("Standardtabelle trifft den Ort auf ein Tausendstel", () => {
  const o = geodesic(5, 12), fine = geodesic(5, 12, 8192);
  for (let t = 0; t < 3 * o.period; t += o.period / 41) {
    assert.ok(Math.abs(o.at(t).phi - fine.at(t).phi) < 1e-3, `Winkel bei t=${t}`);
    near(o.at(t).r, fine.at(t).r, 1e-3, `Radius bei t=${t}`);
  }
});

test("Radius pendelt zwischen Perizentrum und Apozentrum", () => {
  const o = geodesic(7, 20), rs = Array.from({ length: 400 }, (_, i) => o.at(i * o.period / 400).r);
  near(Math.min(...rs), 7, 1e-3, "Perizentrum");
  near(Math.max(...rs), 20, 1e-3, "Apozentrum");
});

test("Instabile Bahnen innerhalb der innersten stabilen Bahn werden abgelehnt", () => {
  assert.throws(() => geodesic(4, 6), RangeError);
});

test("Jedes Projekt bekommt eine stabile Bahn, die ins Bild passt", () => {
  for (let i = 0; i < PROJECTS.length; i++) {
    const o = orbitOf(i, PROJECTS.length);
    assert.ok(o.p > 6 + 2 * o.e, `Projekt ${i} stabil`);
    assert.ok(o.ra / SHADOW < 5.5, `Projekt ${i} passt ins Bild`);
  }
});

test("Linse: beide Bilder erfüllen die Linsengleichung, davor wird nichts abgelenkt", () => {
  const d = 15, beta = 2;
  for (const sign of [1, -1]) {
    const [x] = lens(beta, 0, d, sign);
    near(x - 4 * d / x, beta, 1e-9, `Bild ${sign}`);
  }
  assert.ok(lens(beta, 0, d)[0] > Math.sqrt(4 * d), "Hauptbild außerhalb des Einsteinrings");
  assert.deepEqual(lens(3, 4, -2), [3, 4]);
  assert.equal(lens(3, 4, -2, -1), null);
});

test("Rotverschiebung: quer zum Blick nur Gravitation und Zeitdilatation, 1 − 3/(2r)", () => {
  const o = geodesic(500, 500.001), s = o.at(0);
  near(redshift({ ...o, open: .3, roll: 0, peri: Math.PI / 2 }, s), 1 - 1.5 / 500, 1e-5, "quer");
  // Im Perizentrum vom Betrachter weg: deutlich rotverschoben
  const close = orbitOf(0, 1);
  assert.ok(redshift({ ...close, peri: 0 }, close.at(0)) < .8);
});
