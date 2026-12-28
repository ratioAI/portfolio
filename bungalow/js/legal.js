// Trägt die Angaben der Vermieter ein. Was noch fehlt, bleibt gelb markiert.
import { api } from './api.js';

const site = await api.site();
const values = { ...site, place: `${site.postalCode} ${site.city}` };
for (const node of document.querySelectorAll('[data-site]')) {
  const value = values[node.dataset.site];
  if (value) node.textContent = value;
  else node.classList.add('missing');
}
