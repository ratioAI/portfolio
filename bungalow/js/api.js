// Anfragen an den Server. In der Vorschau ersetzt demo.js die Antworten.

export async function call(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    ...options,
  });
  const text = await response.text();
  const body = text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(body?.error ?? 'Die Verbindung hat nicht geklappt. Bitte versuchen Sie es gleich noch einmal.');
    error.status = response.status;
    error.field = body?.field;
    throw error;
  }
  return body;
}

const server = {
  site: () => call('api/site'),
  bungalow: (slug) => call(`api/bungalows/${encodeURIComponent(slug)}`),
  availability: (slug) => call(`api/bungalows/${encodeURIComponent(slug)}/availability`),
  request: (slug, payload) =>
    post(`api/bungalows/${encodeURIComponent(slug)}/requests`, payload),
};

export const api = window.FB_DEMO_API ?? server;

export const post = (url, data) => call(url, { method: 'POST', body: JSON.stringify(data ?? {}) });
