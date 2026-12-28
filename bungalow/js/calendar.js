import { Availability } from './availability.js';
import { PageTurn } from './page-turn.js';
import { photoForMonth } from './month-photos.js';
import { onSwipe, tick } from './touch.js';
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, addMonths, diffDays, monthKey, nightsText, parseIso, prefersReducedMotion } from './util.js';

const ARROW_KEYS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** Belegungskalender mit Auswahl von An- und Abreise. */
export class Calendar {
  constructor(root, { onChange }) {
    this.root = root;
    this.monthsEl = root.querySelector('[data-cal-months]');
    this.statusEl = root.querySelector('[data-cal-status]');
    this.previousButton = root.querySelector('[data-cal-prev]');
    this.nextButton = root.querySelector('[data-cal-next]');
    this.strip = root.querySelector('[data-cal-strip]');
    this.onChange = onChange;

    this.availability = null;
    this.arrival = null;
    this.departure = null;
    this.mode = 'arrival';
    this.hoveredDay = null;
    this.focusedDay = null;
    this.message = null;

    this.listenToClicks();
    this.listenToHover();
    this.listenToSwipes();
    this.monthsEl.addEventListener('keydown', (event) => this.moveFocus(event));
    this.followScreenWidth();
  }

  setData(data) {
    this.availability = new Availability(data);
    this.start ??= this.availability.firstUsefulMonth();
    if (this.arrival && !this.availability.isFree(this.arrival, this.departure ?? addDays(this.arrival, 1))) {
      this.arrival = null;
      this.departure = null;
      this.mode = 'arrival';
    }
    this.start = this.clampMonth(this.start);
    this.renderStrip();
    this.render();
    this.emit();
  }

  // ---------- Bedienung

  listenToClicks() {
    this.previousButton.addEventListener('click', () => this.turnPage(-1));
    this.nextButton.addEventListener('click', () => this.turnPage(1));
    this.monthsEl.addEventListener('click', (event) => {
      const day = event.target.closest('[data-iso]');
      if (day && !this.ignoreNextClick) this.pick(day.dataset.iso);
    });
    this.strip.addEventListener('click', (event) => {
      const button = event.target.closest('[data-month]');
      if (button) this.goToMonth(button.dataset.month);
    });
    this.root.querySelector('[data-cal-weekend]').addEventListener('click', () => this.selectStay(this.availability?.findWeekend()));
    this.root.querySelector('[data-cal-week]').addEventListener('click', () => this.selectStay(this.availability?.findWeek()));
  }

  listenToHover() {
    this.monthsEl.addEventListener('pointerover', (event) => {
      const day = event.target.closest('[data-iso]');
      if (day && event.pointerType === 'mouse') this.setHoveredDay(day.dataset.iso);
    });
    this.monthsEl.addEventListener('pointerleave', () => this.setHoveredDay(null));
  }

  setHoveredDay(day) {
    if (day === this.hoveredDay) return;
    this.hoveredDay = day;
    this.paint();
  }

  listenToSwipes() {
    const CLICK_AFTER_SWIPE_MS = 600;
    onSwipe(this.monthsEl, {
      onStart: (direction) => {
        this.ignoreNextClick = true;
        setTimeout(() => (this.ignoreNextClick = false), CLICK_AFTER_SWIPE_MS);
        return !prefersReducedMotion() && this.beginTurn(addMonths(this.start, direction * this.visibleMonths));
      },
      onMove: (progress) => this.turn?.moveTo(progress),
      onEnd: (isDone) => {
        if (!isDone) return this.undoTurn();
        tick();
        this.playTurn();
      },
    });
  }

  followScreenWidth() {
    const wideScreen = window.matchMedia('(min-width: 760px)');
    const update = () => {
      this.visibleMonths = wideScreen.matches ? 2 : 1;
      if (!this.availability) return;
      this.start = this.clampMonth(this.start);
      this.render();
    };
    wideScreen.addEventListener('change', update);
    update();
  }

  moveFocus(event) {
    const day = event.target.closest('[data-iso]')?.dataset.iso;
    if (!day || !(event.key in ARROW_KEYS)) return;
    event.preventDefault();
    this.focusedDay = addDays(day, ARROW_KEYS[event.key]);
    if (!this.isMonthVisible(monthKey(this.focusedDay))) this.turnPage(ARROW_KEYS[event.key]);
    else this.paint();
    this.dayButton(this.focusedDay)?.focus();
  }

  // ---------- Auswahl

  setMode(mode) {
    this.mode = mode === 'departure' && this.arrival ? 'departure' : 'arrival';
    this.message = null;
    this.paint();
    this.emit();
  }

  clear() {
    this.arrival = null;
    this.departure = null;
    this.setMode('arrival');
  }

  selectStay(stay) {
    if (!stay) {
      this.message = 'Dafür ist gerade nichts frei.';
      return this.emit();
    }
    tick();
    this.arrival = stay.arrival;
    this.departure = stay.departure;
    this.mode = 'arrival';
    this.message = null;
    this.goToMonth(monthKey(stay.arrival));
    this.paint();
    this.emit();
  }

  pick(day) {
    this.message = null;
    const isChoosingDeparture = this.arrival && (this.mode === 'departure' || !this.departure);
    if (isChoosingDeparture && this.availability.canDepart(this.arrival, day)) this.pickDeparture(day);
    else if (this.availability.canArrive(day)) this.pickArrival(day);
    else this.message = this.explainBlockedDay(day);

    if (!this.message) tick();
    this.focusedDay = day;
    this.paint();
    this.emit();
  }

  pickDeparture(day) {
    const { minNights } = this.availability;
    if (diffDays(this.arrival, day) < minNights) {
      this.message = `Mindestens ${nightsText(minNights)}`;
      return;
    }
    this.departure = day;
    this.mode = 'arrival';
  }

  pickArrival(day) {
    const canKeepDeparture = this.mode === 'departure' && this.departure && this.availability.canStay(day, this.departure);
    this.arrival = day;
    if (canKeepDeparture) return;
    this.departure = null;
    this.mode = 'departure';
  }

  explainBlockedDay(day) {
    const state = this.availability.stateOfNight(day);
    if (state === 'booked') return 'Dieser Tag ist belegt';
    if (state === 'pending') return 'Dieser Tag ist schon angefragt';
    return 'Dieser Tag ist nicht wählbar';
  }

  emit() {
    const nights = this.departure ? diffDays(this.arrival, this.departure) : 0;
    this.statusEl.textContent = this.message ?? (nights ? nightsText(nights) : this.arrival ? 'Abreisetag wählen' : 'Anreisetag wählen');
    this.statusEl.classList.toggle('is-warning', Boolean(this.message));
    this.onChange({ arrival: this.arrival, departure: this.departure, nights, mode: this.mode });
  }

  // ---------- Blättern

  clampMonth(month) {
    const months = this.availability.months();
    const last = months[Math.max(months.length - this.visibleMonths, 0)];
    return month < months[0] ? months[0] : month > last ? last : month;
  }

  isMonthVisible(month) {
    return month >= this.start && month < addMonths(this.start, this.visibleMonths);
  }

  turnPage(direction) {
    this.moveTo(addMonths(this.start, Math.sign(direction) * this.visibleMonths));
  }

  goToMonth(month) {
    if (!this.isMonthVisible(month)) this.moveTo(month);
  }

  moveTo(month) {
    if (!this.beginTurn(month)) return;
    if (prefersReducedMotion()) this.endTurn();
    else this.playTurn();
  }

  /** Bereitet das Umblättern vor. Gibt false zurück, wenn es dort nicht weitergeht. */
  beginTurn(month) {
    if (!this.availability) return false;
    this.endTurn();
    const target = this.clampMonth(month);
    if (target === this.start) return false;
    this.previousStart = this.start;
    this.start = target;
    this.turn = new PageTurn(this.monthsEl, this.renderSheets(), target > this.previousStart ? 1 : -1);
    this.updateNavigation();
    this.paint();
    return true;
  }

  async playTurn() {
    const { turn } = this;
    if ((await turn?.play()) && turn === this.turn) this.endTurn();
  }

  async undoTurn() {
    const { turn } = this;
    if (!(await turn?.undo()) || turn !== this.turn) return;
    this.start = this.previousStart;
    this.render();
  }

  endTurn() {
    this.turn?.remove();
    this.turn = null;
  }

  // ---------- Darstellung

  render() {
    this.endTurn();
    this.root.style.setProperty('--months', this.visibleMonths);
    this.monthsEl.replaceChildren(...this.renderSheets());
    this.updateNavigation();
    this.paint();
  }

  renderSheets() {
    return Array.from({ length: this.visibleMonths }, (_, i) => createMonthSheet(addMonths(this.start, i)));
  }

  renderStrip() {
    this.strip.replaceChildren(...this.availability.months().map((month) => createStripButton(month, this.availability.countArrivalDays(month))));
  }

  updateNavigation() {
    this.previousButton.disabled = this.clampMonth(addMonths(this.start, -1)) === this.start;
    this.nextButton.disabled = this.clampMonth(addMonths(this.start, 1)) === this.start;
    for (const button of this.strip.children) {
      button.setAttribute('aria-pressed', String(this.isMonthVisible(button.dataset.month)));
    }
    const current = this.strip.querySelector('[aria-pressed="true"]');
    const left = current.offsetLeft - (this.strip.clientWidth - current.offsetWidth * this.visibleMonths) / 2;
    this.strip.scrollTo({ left, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }

  currentSheets() {
    return [...this.monthsEl.querySelectorAll('.month:not(.is-leaving)')];
  }

  dayButton(day) {
    return this.monthsEl.querySelector(`.month:not(.is-leaving) [data-iso="${day}"]`);
  }

  /** Aktualisiert Farben und Beschriftungen der sichtbaren Tage. */
  paint() {
    if (!this.availability) return;
    const buttons = this.currentSheets().flatMap((sheet) => [...sheet.querySelectorAll('[data-iso]')]);
    for (const button of buttons) {
      const day = button.dataset.iso;
      button.className = this.describeLook(day).join(' ');
      button.setAttribute('aria-disabled', String(!this.isSelectable(day)));
      button.setAttribute('aria-pressed', String(day === this.arrival || day === this.departure));
      button.setAttribute('aria-label', this.describeDay(day));
      button.style.setProperty('--n', this.departure && day >= this.arrival ? diffDays(this.arrival, day) : 0);
      button.tabIndex = -1;
    }

    // Per Tab ist immer genau ein Tag erreichbar, von dort geht es mit den Pfeiltasten weiter.
    const entry = this.dayButton(this.focusedDay) ?? this.dayButton(this.arrival) ?? buttons.find((button) => button.ariaDisabled === 'false') ?? buttons[0];
    entry.tabIndex = 0;
  }

  isSelectable(day) {
    const isPossibleDeparture = this.arrival && this.mode === 'departure' && this.availability.canDepart(this.arrival, day);
    return Boolean(isPossibleDeparture) || this.availability.canArrive(day);
  }

  /** Ende der Auswahl oder, solange noch gewählt wird, der Tag unter dem Mauszeiger. */
  selectionEnd() {
    if (this.departure || !this.arrival || !this.hoveredDay) return this.departure;
    return this.availability.canDepart(this.arrival, this.hoveredDay) ? this.hoveredDay : null;
  }

  describeLook(day) {
    const tonight = this.availability.stateOfNight(day);
    const lastNight = this.availability.stateOfNight(addDays(day, -1));
    const end = this.selectionEnd();
    const look = ['day'];
    if (day === this.availability.today) look.push('is-today');
    if (tonight || lastNight) look.push(`st-${tonight ?? lastNight}`, tonight && lastNight ? 'fill-full' : tonight ? 'fill-in' : 'fill-out');
    if (day === this.arrival) look.push('is-start');
    if (end && day === end) look.push('is-end');
    if (end && day >= this.arrival && day <= end) look.push(this.departure ? 'in-range' : 'in-preview');
    return look;
  }

  describeDay(day) {
    const date = parseIso(day);
    const name = `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()}. ${MONTHS[date.getUTCMonth()]}`;
    if (day === this.arrival) return `${name}, Ihre Anreise`;
    if (day === this.departure) return `${name}, Ihre Abreise`;
    const state = { booked: 'belegt', pending: 'angefragt' }[this.availability.stateOfNight(day)];
    return `${name}, ${state ?? (this.isSelectable(day) ? 'frei' : 'nicht wählbar')}`;
  }
}

function createMonthSheet(month) {
  const [year, number] = month.split('-').map(Number);
  const title = `${MONTHS[number - 1]} ${year}`;
  const { name, focus } = photoForMonth(number);
  const emptyDays = (parseIso(`${month}-01`).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, number, 0)).getUTCDate();

  const sheet = document.createElement('div');
  sheet.className = 'month';
  sheet.setAttribute('role', 'group');
  sheet.setAttribute('aria-label', title);
  sheet.innerHTML = `
    <img class="month__photo" src="img/${name}-800.webp" alt="" style="object-position: ${focus}" loading="lazy" draggable="false">
    <h3 class="month__title">${title}</h3>
    <div class="month__grid">
      ${WEEKDAYS_SHORT.map((weekday) => `<span class="month__dow" aria-hidden="true">${weekday}</span>`).join('')}
      ${'<span></span>'.repeat(emptyDays)}
      ${Array.from({ length: daysInMonth }, (_, i) => `<button type="button" data-iso="${month}-${String(i + 1).padStart(2, '0')}"><span>${i + 1}</span></button>`).join('')}
    </div>`;
  return sheet;
}

function createStripButton(month, freeDays) {
  const [year, number] = month.split('-').map(Number);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.month = month;
  button.disabled = freeDays === 0;
  button.innerHTML = `
    <span class="visually-hidden">${MONTHS[number - 1]} ${year}</span>
    <b aria-hidden="true">${MONTHS[number - 1].slice(0, 3)}</b>
    <small aria-hidden="true">${number === 1 ? year : ''}</small>`;
  return button;
}
