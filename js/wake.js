// Eine Live-Demo schläft ohne Besucher ein und braucht dann etwa eine Minute. Die Seite ruft sie
// deshalb schon beim Laden auf und fragt nach, bis die App selbst antwortet.
const pauseFor = ms => new Promise(done => setTimeout(done, ms));

// Meldet true, sobald die Adresse {"status":"ok"} liefert, und false nach den erlaubten Versuchen
export async function wake(url, { fetch = globalThis.fetch, pause = pauseFor, tries = 18, every = 5000 } = {}) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    if (await isUp(url, fetch)) return true;
    if (attempt < tries) await pause(every);
  }
  return false;
}

async function isUp(url, fetch) {
  try {
    const answer = await fetch(url, { cache: "no-store" });
    return answer.ok && (await answer.json()).status === "ok";
  } catch {
    // Keine Verbindung oder noch die Ladeseite des Hosters: die Demo ist noch nicht wach
    return false;
  }
}
