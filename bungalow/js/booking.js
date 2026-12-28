import { api } from './api.js';
import { Calendar } from './calendar.js';
import { formatMoney, formatShort, nightsText, prefersReducedMotion, weekday } from './util.js';

/** Verbindet Kalender, Preis und Anfrageformular. */
export function initBooking({ slug, bungalow }) {
  const section = document.querySelector('#belegung');
  const calendarBox = section.querySelector('[data-calendar]');
  const planner = section.querySelector('[data-planner]');
  const form = planner.querySelector('[data-request]');
  const sent = planner.querySelector('[data-sent]');
  const datesBox = planner.querySelector('.planner__dates');
  const priceBox = planner.querySelector('[data-price]');
  const errorBox = form.querySelector('[data-error]');
  const submit = form.querySelector('[data-submit]');
  const dateButtons = [...planner.querySelectorAll('[data-pick]')];
  const out = (name) => planner.querySelector(`[data-out="${name}"]`);

  const guests = { adults: Math.min(2, bungalow.maxGuests), children: 0 };
  let selection = { arrival: null, departure: null, nights: 0 };
  let shownTotal = 0;

  const calendar = new Calendar(calendarBox, {
    onChange(state) {
      selection = state;
      showSelection(state);
    },
  });

  // ---------- Personen

  planner.querySelector('[data-pets]').hidden = !bungalow.petsAllowed;
  const steppers = [...form.querySelectorAll('[data-stepper]')];

  function showGuests() {
    const isFull = guests.adults + guests.children >= bungalow.maxGuests;
    for (const stepper of steppers) {
      const count = guests[stepper.dataset.stepper];
      stepper.querySelector('[data-value]').textContent = count;
      stepper.querySelector('[data-step="-1"]').disabled = count <= Number(stepper.dataset.min);
      stepper.querySelector('[data-step="1"]').disabled = isFull;
    }
  }

  steppers.forEach((stepper) =>
    stepper.addEventListener('click', (event) => {
      const button = event.target.closest('[data-step]');
      if (!button) return;
      guests[stepper.dataset.stepper] += Number(button.dataset.step);
      showGuests();
    }),
  );
  showGuests();

  // ---------- Zeitraum und Preis

  dateButtons.forEach((button) =>
    button.addEventListener('click', () => {
      calendar.setMode(button.dataset.pick);
      const target = selection[button.dataset.pick] ?? selection.arrival;
      if (target) calendar.showMonthOf(target);
      if (window.innerWidth <= 1080) calendarBox.scrollIntoView();
    }),
  );

  function showSelection({ arrival, departure, nights, mode, message }) {
    out('arrival').textContent = arrival ? formatShort(arrival) : 'Tag wählen';
    out('departure').textContent = departure ? formatShort(departure) : 'Tag wählen';
    out('arrivalLabel').textContent = arrival ? `Anreise, ${weekday(arrival)}` : 'Anreise';
    out('departureLabel').textContent = departure ? `Abreise, ${weekday(departure)}` : 'Abreise';
    const waitingFor = arrival && !departure ? 'departure' : mode;
    dateButtons.forEach((button) => button.classList.toggle('is-active', button.dataset.pick === waitingFor));

    const isComplete = Boolean(arrival && departure);
    form.classList.toggle('is-locked', !isComplete);
    form.inert = !isComplete;

    const hint = out('hint');
    hint.classList.toggle('is-warning', Boolean(message));
    if (message) hint.textContent = message;
    else if (!arrival) hint.textContent = `Der Mindestaufenthalt ist ${nightsText(bungalow.minNights)}.`;
    else if (!departure) hint.textContent = 'Jetzt fehlt noch der Abreisetag.';
    else if (!bungalow.pricePerNight) hint.textContent = `${nightsText(nights)}. Den Preis nennen wir Ihnen in unserer Antwort.`;
    else hint.textContent = `Der genaue Preis steht in unserer Zusage.`;

    showPrice(isComplete && bungalow.pricePerNight ? nights : 0);
  }

  function showPrice(nights) {
    priceBox.hidden = nights === 0;
    if (nights === 0) {
      shownTotal = 0;
      return;
    }
    const cleaning = bungalow.cleaningFee ?? 0;
    out('nightsLine').textContent = `${nightsText(nights)} zu ${formatMoney(bungalow.pricePerNight)}`;
    out('nightsTotal').textContent = formatMoney(nights * bungalow.pricePerNight);
    planner.querySelector('[data-cleaning-row]').hidden = !cleaning;
    out('cleaning').textContent = formatMoney(cleaning);
    countTotalTo(nights * bungalow.pricePerNight + cleaning);
  }

  function countTotalTo(total) {
    const from = shownTotal;
    shownTotal = total;
    if (prefersReducedMotion()) {
      out('total').textContent = formatMoney(total);
      return;
    }
    const startedAt = performance.now();
    const step = (now) => {
      if (shownTotal !== total) return;
      const progress = Math.min(Math.max((now - startedAt) / 450, 0), 1);
      const eased = 1 - (1 - progress) ** 3;
      out('total').textContent = formatMoney(progress === 1 ? total : Math.round(from + (total - from) * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Absenden

  function markField(name, isWrong) {
    const input = form.elements[name];
    input?.closest('.field, .check')?.classList.toggle('has-error', isWrong);
    if (isWrong) input?.setAttribute('aria-invalid', 'true');
    else input?.removeAttribute('aria-invalid');
  }

  function showError(message, fieldName) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (form.elements[fieldName]) {
      markField(fieldName, true);
      form.elements[fieldName].focus();
    }
  }

  function findMistake(values) {
    if (values.name.length < 2) return ['Bitte tragen Sie Ihren Namen ein.', 'name'];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return ['Diese E-Mail-Adresse ist nicht vollständig.', 'email'];
    if (!values.privacyAccepted) return ['Bitte bestätigen Sie, dass Sie die Datenschutzerklärung gelesen haben.', 'privacy'];
    return null;
  }

  form.addEventListener('input', (event) => markField(event.target.name, false));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    const values = {
      arrival: selection.arrival,
      departure: selection.departure,
      ...guests,
      pets: form.elements.pets.checked,
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      message: form.elements.message.value.trim(),
      website: form.elements.website.value,
      privacyAccepted: form.elements.privacy.checked,
    };
    const mistake = findMistake(values);
    if (mistake) return showError(...mistake);

    submit.disabled = true;
    submit.textContent = 'Wird gesendet …';
    try {
      const result = await api.request(slug, values);
      out('reference').textContent = result.reference;
      switchToSent(true);
      sent.focus();
      await refresh();
    } catch (error) {
      showError(error.message, error.field);
      if (error.status === 409) await refresh();
    } finally {
      submit.disabled = false;
      submit.textContent = 'Anfrage senden';
    }
  });

  function switchToSent(isSent) {
    sent.hidden = !isSent;
    form.hidden = isSent;
    datesBox.hidden = isSent;
    out('hint').hidden = isSent;
    if (isSent) priceBox.hidden = true;
  }

  planner.querySelector('[data-again]').addEventListener('click', () => {
    form.reset();
    switchToSent(false);
    calendar.clear();
  });

  async function refresh() {
    calendar.setData(await api.availability(slug));
  }

  document.addEventListener('availability-changed', refresh);
  showSelection({ ...selection, mode: 'arrival' });
  return refresh();
}
