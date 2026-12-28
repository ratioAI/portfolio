// Nur für die Vorschau: Beispieldaten statt Server, dazu die Mails zum Ausprobieren.
(function () {
  const now = new Date();
  const day = (offset) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset)).toISOString().slice(0, 10);
  const nightsBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const readable = (iso) => new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
  const euro = (n) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

  const ranges = [
    { start: day(3), end: day(7), state: 'booked' },
    { start: day(18), end: day(21), state: 'pending' },
    { start: day(21), end: day(26), state: 'booked' },
    { start: day(46), end: day(53), state: 'booked' },
    { start: day(95), end: day(102), state: 'booked' },
    { start: day(128), end: day(132), state: 'booked' },
  ];
  const bungalow = {
    slug: 'bungalow-1', name: 'Ferienbungalow', maxGuests: 4, bedrooms: 2, pricePerNight: 75, cleaningFee: 40,
    minNights: 2, maxNights: 28, checkInFrom: '15:00', checkOutUntil: '10:00', sample: true,
  };
  let number = 7;

  window.FB_DEMO_API = {
    site: async () => ({ postalCode: '04774', city: 'Dahlen, Ortsteil Schmannewitz' }),
    bungalow: async () => bungalow,
    availability: async () => ({ today: day(0), firstArrival: day(1), lastDeparture: day(548), minNights: 2, maxNights: 28, ranges: [...ranges] }),
    request: async (slug, values) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const range = { start: values.arrival, end: values.departure, state: 'pending' };
      ranges.push(range);
      const reference = `${now.getFullYear()}-${String(number++).padStart(4, '0')}`;
      setTimeout(() => showHostMail(values, range, reference), 900);
      return { reference };
    },
  };

  const dialog = document.createElement('dialog');
  dialog.className = 'mail';
  dialog.innerHTML = '<p class="mail__hint"></p><div class="mail__sheet"><p class="mail__head"></p><h2></h2><div class="mail__body"></div></div><div class="mail__actions"></div>';
  document.body.append(dialog);
  const part = (name) => dialog.querySelector(name);

  function fill({ hint, head, title, lines, actions }) {
    part('.mail__hint').textContent = hint;
    part('.mail__head').textContent = head;
    part('h2').textContent = title;
    part('.mail__body').replaceChildren(...lines.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
    part('.mail__actions').replaceChildren(...actions.map(([label, style, run]) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: `btn ${style}`, textContent: label });
      button.addEventListener('click', run);
      return button;
    }));
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
  }

  function showHostMail(values, range, reference) {
    const nights = nightsBetween(values.arrival, values.departure);
    fill({
      hint: 'Vorschau: Diese Mail bekommen die Vermieter. Probieren Sie die Buttons aus.',
      head: `An: Vermieter. Betreff: Neue Anfrage ${reference}`,
      title: `${values.name} möchte ${nights} Nächte bleiben`,
      lines: [
        `Anreise: ${readable(values.arrival)}`, `Abreise: ${readable(values.departure)}`,
        `Personen: ${values.adults} Erwachsene, ${values.children} Kinder`,
        `Voraussichtlicher Preis: ${euro(nights * bungalow.pricePerNight + bungalow.cleaningFee)}`,
        `E-Mail: ${values.email}`, values.phone && `Telefon: ${values.phone}`, values.message && `Nachricht: ${values.message}`,
      ].filter(Boolean),
      actions: [
        ['Anfrage bestätigen', '', () => decide(true, values, range, reference)],
        ['Anfrage ablehnen', 'btn--line', () => decide(false, values, range, reference)],
      ],
    });
  }

  function decide(isConfirmed, values, range, reference) {
    if (isConfirmed) range.state = 'booked';
    else ranges.splice(ranges.indexOf(range), 1);
    document.dispatchEvent(new Event('availability-changed'));
    fill({
      hint: `Vorschau: Diese Mail bekommt der Gast automatisch. Im Kalender ist der Zeitraum jetzt ${isConfirmed ? 'belegt' : 'wieder frei'}.`,
      head: `An: ${values.email}. Betreff: ${isConfirmed ? 'Zusage' : 'Absage'} zu Ihrer Anfrage ${reference}`,
      title: isConfirmed ? 'Ihr Aufenthalt ist bestätigt' : 'Leider klappt es diesmal nicht',
      lines: [
        `Guten Tag ${values.name},`,
        isConfirmed
          ? `wir freuen uns auf Sie. Der Bungalow ist vom ${readable(values.arrival)} bis zum ${readable(values.departure)} für Sie gebucht.`
          : `vom ${readable(values.arrival)} bis zum ${readable(values.departure)} können wir Ihnen den Bungalow leider nicht geben. Andere freie Zeiträume finden Sie im Kalender auf unserer Website.`,
        'Viele Grüße aus Schmannewitz',
      ],
      actions: [['Schließen', '', () => dialog.close()]],
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.planner__fine')?.replaceChildren('Entwurf: Die Belegung ist erfunden, und es wird keine Anfrage verschickt.');
  });
})();
