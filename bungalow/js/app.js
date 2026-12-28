import { api } from './api.js';
import { initBooking } from './booking.js';
import { initDock } from './dock.js';
import { initGallery } from './gallery.js';
import { initLightbox } from './lightbox.js';
import { initSeasons } from './seasons.js';
import { escapeHtml, formatMoney, nightsText } from './util.js';

const slug = document.querySelector('main').dataset.bungalow;

initSeasons();
initGallery();
const dock = initDock();
initLightbox();
loadContent();

async function loadContent() {
  try {
    const [site, bungalow] = await Promise.all([api.site(), api.bungalow(slug)]);
    showContact(site);
    showFacts(bungalow);
    await initBooking({ slug, bungalow, onSelection: dock.showSelection });
  } catch (error) {
    console.error(error);
    document.querySelector('[data-cal-status]').textContent = 'Der Kalender ist gerade nicht erreichbar. Bitte laden Sie die Seite neu.';
  }
}

/** Angaben ohne Wert werden weggelassen, damit nichts Falsches auf der Seite steht. */
function showFacts(b) {
  const rows = [
    ['Gäste', b.maxGuests && `bis zu ${b.maxGuests}`],
    ['Schlafzimmer', b.bedrooms],
    ['Wohnfläche', b.sizeSqm && `${b.sizeSqm} m²`],
    ['Preis pro Nacht', b.pricePerNight && formatMoney(b.pricePerNight)],
    ['Endreinigung, einmalig', b.cleaningFee && formatMoney(b.cleaningFee)],
    ['Mindestaufenthalt', b.minNights && nightsText(b.minNights)],
    ['Anreise', b.checkInFrom && `ab ${b.checkInFrom} Uhr`],
    ['Abreise', b.checkOutUntil && `bis ${b.checkOutUntil} Uhr`],
    ['Haustiere', b.petsAllowed == null ? null : b.petsAllowed ? 'nach Absprache' : 'nicht erlaubt'],
  ];
  document.querySelector('[data-facts]').innerHTML = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');
  document.querySelector('[data-sample]').hidden = !b.sample;
}

function showContact(site) {
  const place = `${site.postalCode} ${site.city}`;
  const address = [site.street, place].filter(Boolean).join(', ');
  document.querySelector('[data-address]').textContent = address;
  document.querySelector('[data-map-link]').href = `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;

  const lines = [site.hostNames].filter(Boolean).map(escapeHtml);
  if (site.phone) lines.push(`<a href="tel:${escapeHtml(site.phone.replace(/[^\d+]/g, ''))}">${escapeHtml(site.phone)}</a>`);
  if (site.email) lines.push(`<a href="mailto:${escapeHtml(site.email)}">${escapeHtml(site.email)}</a>`);
  document.querySelector('[data-contact]').innerHTML = lines.join('<br>');
}
