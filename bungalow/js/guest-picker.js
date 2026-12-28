/** Plus- und Minus-Knöpfe für Erwachsene und Kinder. Gibt das Objekt mit den aktuellen Zahlen zurück. */
export function initGuestPicker(form, maxGuests) {
  const guests = { adults: Math.min(2, maxGuests), children: 0 };
  const steppers = [...form.querySelectorAll('[data-stepper]')];

  function show() {
    const isFull = guests.adults + guests.children >= maxGuests;
    for (const stepper of steppers) {
      const count = guests[stepper.dataset.stepper];
      stepper.querySelector('[data-value]').textContent = count;
      stepper.querySelector('[data-step="-1"]').disabled = count <= Number(stepper.dataset.min);
      stepper.querySelector('[data-step="1"]').disabled = isFull;
    }
  }

  for (const stepper of steppers) {
    stepper.addEventListener('click', (event) => {
      const button = event.target.closest('[data-step]');
      if (!button) return;
      guests[stepper.dataset.stepper] += Number(button.dataset.step);
      show();
    });
  }

  show();
  return guests;
}
