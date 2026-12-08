import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PROJECTS } from "../../js/data.js";

const read = f => readFile(new URL(`../../${f}`, import.meta.url), "utf8");
const IDS = ["ratioai-league", "rec", "ratiovpn", "rascio", "ratiosky", "ratiobackup",
             "ratiovoice", "partyspiel", "poker-solver", "cafe-lottchen", "minecraft-mods"];

test("IDs bleiben erhalten", () =>
  assert.deepEqual(PROJECTS.map(p => p.id).sort(), [...IDS].sort()));

test("Einzeiler auf Deutsch und Englisch, höchstens 60 Zeichen", () => {
  for (const p of PROJECTS) for (const l of ["de", "en"]) {
    assert.ok(p.line?.[l], `${p.id} ${l}`);
    assert.ok(p.line[l].length <= 60, `${p.id} ${l}`);
  }
});

test("Sechs Highlights, alle vorne", () => {
  assert.equal(PROJECTS.filter(p => p.featured).length, 6);
  assert.ok(PROJECTS.slice(0, 6).every(p => p.featured));
});

test("Ohne Link gibt es einen Hinweis", () => {
  for (const p of PROJECTS) assert.ok(p.links.length || (p.note?.de && p.note?.en), p.id);
});

test("noscript nennt alle Projekte in derselben Reihenfolge", async () => {
  const block = (await read("index.html")).match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  const names = [...block.matchAll(/<strong>(.*?)<\/strong>/g)].map(m => m[1]);
  assert.deepEqual(names, PROJECTS.map(p => typeof p.name === "string" ? p.name : p.name.de));
});
