import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PROJECTS } from "../../js/data.js";

const read = f => readFile(new URL(`../../${f}`, import.meta.url), "utf8");
const IDS = ["ratioai-league", "rec", "ratiovpn", "rascio", "ratiosky", "ratiobackup",
             "ratiovoice", "partyspiel", "poker-solver", "cafe-lottchen", "minecraft-mods"];

test("IDs bleiben erhalten", () =>
  assert.deepEqual(PROJECTS.map(p => p.id).sort(), [...IDS].sort()));
