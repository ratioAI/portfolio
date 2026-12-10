import { test } from "node:test";
import assert from "node:assert/strict";
import { wake } from "../../js/wake.js";

const up = () => ({ ok: true, json: async () => ({ status: "ok" }) });
// Solange Render den Dienst startet, kommt statt der App eine Ladeseite oder gar nichts
const loadingPage = () => ({ ok: true, json: async () => { throw new SyntaxError("kein JSON"); } });
const blocked = () => { throw new TypeError("Failed to fetch"); };
const noPause = () => Promise.resolve();

// Liefert die Antworten der Reihe nach, die letzte immer wieder, und zählt die Aufrufe
function server(...answers) {
  const calls = [];
  const fetch = async url => { calls.push(url); return answers[Math.min(calls.length, answers.length) - 1](); };
  return { fetch, calls };
}

test("Antwortet die Demo sofort, ist sie wach", async () => {
  const s = server(up);
  assert.equal(await wake("https://demo.example/api/health", { fetch: s.fetch, pause: noPause }), true);
  assert.deepEqual(s.calls, ["https://demo.example/api/health"]);
});

test("Solange der Dienst startet, fragt die Seite weiter", async () => {
  const s = server(blocked, loadingPage, up);
  assert.equal(await wake("https://demo.example/api/health", { fetch: s.fetch, pause: noPause }), true);
  assert.equal(s.calls.length, 3);
});

test("Ein Fehlerstatus zählt nicht als wach", async () => {
  const s = server(() => ({ ok: false, json: async () => ({ status: "ok" }) }));
  assert.equal(await wake("https://demo.example/api/health", { fetch: s.fetch, pause: noPause, tries: 2 }), false);
});

test("Nach den erlaubten Versuchen gibt die Seite auf", async () => {
  const s = server(blocked);
  assert.equal(await wake("https://demo.example/api/health", { fetch: s.fetch, pause: noPause, tries: 4 }), false);
  assert.equal(s.calls.length, 4);
});

test("Zwischen zwei Versuchen liegt eine Pause, nach dem letzten keine", async () => {
  const pauses = [];
  const s = server(blocked);
  await wake("https://demo.example/api/health", { fetch: s.fetch, pause: async ms => { pauses.push(ms); }, tries: 3, every: 5000 });
  assert.deepEqual(pauses, [5000, 5000]);
});
