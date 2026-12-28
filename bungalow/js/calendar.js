import { photoForMonth } from './seasons.js';
import { onSwipe, tick } from './touch.js';
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, addMonths, diffDays, monthKey, nightsText, parseIso, prefersReducedMotion } from './util.js';

const TURN_DURATION = 560;

/**
 * Belegungskalender mit Zeitraumauswahl.
 * Eine "Nacht" gehört zu ihrem Anreisetag: Belegung 5.–8. heißt Nächte 5., 6., 7.
 * Am Abreisetag (8.) kann der nächste Gast anreisen.
 */
export class Calendar {
  constructor(root, { onChange } = {}) {
    this.root = root;
    this.monthsEl = root.querySelector('[data-cal-months]');
    this.statusEl = root.querySelector('[data-cal-status]');
    this.prevBtn = root.querySelector('[data-cal-prev]');
    this.nextBtn = root.querySelector('[data-cal-next]');
    this.onChange = onChange ?? (() => {});

    this.nights = new Map();
    this.arrival = null;
    this.departure = null;
    this.mode = 'arrival';
    this.hover = null;
    this.focusIso = null;
    this.message = null;
    this.loaded = false;

    this.prevBtn.addEventListener('click', () => this.shift(-1));
    this.nextBtn.addEventListener('click', () => this.shift(1));
    this.monthsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.day[data-iso]');
      if (btn && !this.ignoreNextClick) this.pick(btn.dataset.iso);
    });
    this.monthsEl.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('.day[data-iso]');
      if (btn && e.pointerType === 'mouse' && btn.dataset.iso !== this.hover) {
        this.hover = btn.dataset.iso;
        this.paint();
      }
    });
    this.monthsEl.addEventListener('pointerleave', () => {
      this.hover = null;
      this.paint();
    });
    this.enableSwipe();
    this.monthsEl.addEventListener('keydown', (e) => this.keydown(e));

    const mq = window.matchMedia('(min-width: 760px)');
    this.visible = mq.matches ? 2 : 1;
    mq.addEventListener('change', (ev) => {
      this.visible = ev.matches ? 2 : 1;
      this.clampStart();
      this.render();
    });
  }

  setData(data) {
    this.today = data.today;
    this.firstArrival = data.firstArrival;
    this.lastDeparture = data.lastDeparture;
    this.minNights = data.minNights;
    this.maxNights = data.maxNights;
    this.nights.clear();
    for (const range of data.ranges) {
      for (let d = range.start; d < range.end; d = addDays(d, 1)) {
        // "booked" gewinnt vor "pending"
        if (this.nights.get(d) !== 'booked') this.nights.set(d, range.state);
      }
    }
    if (!this.start) this.start = monthKey(this.firstArrival);
    if (this.arrival && !this.isRangeFree(this.arrival, this.departure ?? addDays(this.arrival, 1))) {
      this.arrival = null;
      this.departure = null;
      this.mode = 'arrival';
    }
    this.loaded = true;
    this.clampStart();
    this.render();
    this.emit();
  }

  // ---------------------------------------------------------------- Regeln

  night(iso) {
    return this.nights.get(iso) ?? null;
  }

  canArrive(iso) {
    return iso >= this.firstArrival && addDays(iso, this.minNights) <= this.lastDeparture && !this.night(iso);
  }

  /** Spätester möglicher Abreisetag ab einer Anreise: erste belegte Nacht oder Höchstdauer */
  maxDepartureFor(arrival) {
    let d = arrival;
    const cap = addDays(arrival, this.maxNights);
    while (d < cap && d < this.lastDeparture && !this.night(d)) d = addDays(d, 1);
    return d;
  }

  canDepart(iso) {
    if (!this.arrival || iso <= this.arrival) return false;
    return iso <= this.maxDepartureFor(this.arrival);
  }

  isRangeFree(a, b) {
    for (let d = a; d < b; d = addDays(d, 1)) if (this.night(d)) return false;
    return true;
  }

  // ---------------------------------------------------------------- Auswahl

  setMode(mode) {
    if (mode === 'departure' && !this.arrival) mode = 'arrival';
    this.mode = mode;
    this.message = null;
    this.paint();
    this.emit();
  }

  clear() {
    this.arrival = null;
    this.departure = null;
    this.mode = 'arrival';
    this.message = null;
    this.render();
    this.emit();
  }

  pick(iso) {
    this.message = null;
    const choosingDeparture = this.arrival && (this.mode === 'departure' || !this.departure);

    if (choosingDeparture && iso > this.arrival && this.canDepart(iso)) {
      const nights = diffDays(this.arrival, iso);
      if (nights < this.minNights) {
        this.message = `Mindestens ${nightsText(this.minNights)}. Bitte wählen Sie einen späteren Abreisetag.`;
      } else {
        this.departure = iso;
        this.mode = 'arrival';
      }
    } else if (this.canArrive(iso)) {
      if (this.mode === 'departure' && this.arrival && iso < this.arrival && this.departure && this.canDepartFrom(iso, this.departure)) {
        this.arrival = iso; // Anreise nach vorn verschieben, Abreise behalten
      } else {
        this.arrival = iso;
        this.departure = null;
        this.mode = 'departure';
      }
    } else if (this.night(iso)) {
      this.message = this.night(iso) === 'booked'
        ? 'Dieser Tag ist schon belegt.'
        : 'Für diesen Tag liegt schon eine Anfrage vor.';
    } else if (iso < this.firstArrival) {
      this.message = 'Dieser Tag liegt zu nah, bitte wählen Sie einen späteren.';
    } else {
      this.message = 'Dieser Tag lässt sich nicht wählen.';
    }

    if (!this.message) tick();
    this.focusIso = iso;
    this.paint();
    this.emit();
  }

  canDepartFrom(arrival, departure) {
    const n = diffDays(arrival, departure);
    return n >= this.minNights && n <= this.maxNights && this.isRangeFree(arrival, departure);
  }

  emit() {
    this.onChange({
      arrival: this.arrival,
      departure: this.departure,
      nights: this.arrival && this.departure ? diffDays(this.arrival, this.departure) : 0,
      mode: this.mode,
      message: this.message,
    });
    this.updateStatus();
  }

  updateStatus() {
    if (!this.loaded) return;
    if (this.message) this.statusEl.textContent = this.message;
    else if (this.arrival && this.departure) this.statusEl.textContent = `${nightsText(diffDays(this.arrival, this.departure))} ausgewählt`;
    else if (this.arrival) this.statusEl.textContent = 'Jetzt den Abreisetag wählen';
    else this.statusEl.textContent = 'Anreisetag wählen';
  }

  // ---------------------------------------------------------------- Darstellung

  clampStart() {
    if (!this.firstArrival) return;
    const first = monthKey(this.today ?? this.firstArrival);
    const last = addMonths(monthKey(this.lastDeparture), 1 - this.visible);
    if (this.start < first) this.start = first;
    if (this.start > last) this.start = last < first ? first : last;
  }

  shift(dir) {
    const turn = this.beginTurn(dir);
    if (!turn) return;
    if (prefersReducedMotion()) this.finishTurn();
    else turn.play();
  }

  render() {
    if (!this.loaded) return;
    this.turn = null;
    this.root.style.setProperty('--months', this.visible);
    this.monthsEl.replaceChildren(...this.renderSheets());
    this.updateNavigation();
    this.paint();
  }

  renderSheets() {
    return Array.from({ length: this.visible }, (_, i) => this.renderMonth(addMonths(this.start, i)));
  }

  updateNavigation() {
    this.prevBtn.disabled = this.start <= monthKey(this.today ?? this.firstArrival);
    this.nextBtn.disabled = addMonths(this.start, this.visible) > monthKey(this.lastDeparture);
  }

  // ---------------------------------------------------------------- Umblättern

  /**
   * Legt alte und neue Monatsblätter übereinander und bereitet das Umblättern wie bei einem Wandkalender vor.
   * Die Animation steht zunächst still, damit eine Wischgeste sie führen kann.
   */
  beginTurn(dir) {
    if (this.turn) this.finishTurn();
    const previousStart = this.start;
    this.start = addMonths(this.start, dir * this.visible);
    this.clampStart();
    if (this.start === previousStart) return null;

    const oldSheets = [...this.monthsEl.querySelectorAll('.month')];
    const places = oldSheets.map((sheet) => [sheet.offsetLeft, sheet.offsetTop, sheet.offsetWidth, sheet.offsetHeight]);
    const newSheets = this.renderSheets();
    this.monthsEl.replaceChildren(...newSheets);
    oldSheets.forEach((sheet, i) => {
      const [left, top, width, height] = places[i];
      sheet.classList.add('is-leaving');
      sheet.inert = true;
      Object.assign(sheet.style, { position: 'absolute', zIndex: dir > 0 ? 3 : 1, left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      this.monthsEl.append(sheet);
    });
    if (dir < 0) newSheets.forEach((sheet) => (sheet.style.zIndex = 2));
    this.updateNavigation();
    this.paint();

    const flat = { transform: 'rotateX(0deg)', filter: 'brightness(1)' };
    const lifted = { transform: 'rotateX(96deg)', filter: 'brightness(0.6)' };
    const animations = (dir > 0 ? oldSheets : newSheets).map((sheet) => {
      const animation = sheet.animate(dir > 0 ? [flat, lifted] : [lifted, flat], { duration: TURN_DURATION, easing: 'ease-in-out', fill: 'both' });
      animation.pause();
      return animation;
    });

    const turn = {
      moveTo: (progress) => animations.forEach((animation) => (animation.currentTime = progress * TURN_DURATION)),
      play: () => {
        animations.forEach((animation) => animation.play());
        animations[0].finished.then(() => this.turn === turn && this.finishTurn(), () => {});
      },
      undo: () => {
        animations.forEach((animation) => animation.reverse());
        animations[0].finished.then(() => {
          if (this.turn !== turn) return;
          this.start = previousStart;
          this.render();
        }, () => {});
      },
      end: () => animations.forEach((animation) => animation.cancel()),
    };
    this.turn = turn;
    return turn;
  }

  finishTurn() {
    this.turn.end();
    this.turn = null;
    this.monthsEl.querySelectorAll('.is-leaving').forEach((sheet) => sheet.remove());
    this.monthsEl.querySelectorAll('.month').forEach((sheet) => (sheet.style.zIndex = ''));
  }

  enableSwipe() {
    onSwipe(this.monthsEl, {
      onStart: (dir) => {
        this.ignoreNextClick = true;
        setTimeout(() => (this.ignoreNextClick = false), 600);
        return this.loaded && !prefersReducedMotion() && this.beginTurn(dir) !== null;
      },
      onMove: (progress) => this.turn?.moveTo(progress),
      onEnd: (isDone) => {
        if (!isDone) return this.turn?.undo();
        tick();
        this.turn?.play();
      },
    });
  }

  renderMonth(key) {
    const [y, m] = key.split('-').map(Number);
    const wrap = document.createElement('div');
    wrap.className = 'month';
    const photo = document.createElement('img');
    const { name, focus } = photoForMonth(m);
    photo.className = 'month__photo';
    photo.src = `img/${name}-800.webp`;
    photo.style.objectPosition = focus;
    photo.alt = '';
    wrap.appendChild(photo);

    const title = document.createElement('h3');
    title.className = 'month__title';
    title.textContent = `${MONTHS[m - 1]} ${y}`;
    wrap.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'month__grid';
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', `${MONTHS[m - 1]} ${y}`);
    for (const dow of WEEKDAYS_SHORT) {
      const h = document.createElement('div');
      h.className = 'month__dow';
      h.textContent = dow;
      h.setAttribute('aria-hidden', 'true');
      grid.appendChild(h);
    }

    const firstIso = `${key}-01`;
    const offset = (parseIso(firstIso).getUTCDay() + 6) % 7;
    for (let i = 0; i < offset; i++) {
      const empty = document.createElement('span');
      empty.className = 'day is-empty';
      grid.appendChild(empty);
    }
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${key}-${String(d).padStart(2, '0')}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day';
      btn.dataset.iso = iso;
      btn.tabIndex = -1;
      const label = document.createElement('span');
      label.textContent = d;
      btn.appendChild(label);
      grid.appendChild(btn);
    }
    wrap.appendChild(grid);
    return wrap;
  }

  /** Aktualisiert nur Klassen und Beschriftungen, ohne neu aufzubauen */
  paint() {
    if (!this.loaded) return;
    const preview =
      this.arrival && !this.departure && this.hover && this.hover > this.arrival && this.canDepart(this.hover)
        ? this.hover
        : null;
    const rangeEnd = this.departure ?? preview;
    let focusTarget = null;

    for (const btn of this.monthsEl.querySelectorAll('.month:not(.is-leaving) .day[data-iso]')) {
      const iso = btn.dataset.iso;
      const nightState = this.night(iso);
      const morningState = this.night(addDays(iso, -1));
      const past = iso < this.firstArrival;

      const arrivable = this.canArrive(iso);
      const departable = this.arrival && !this.departure && this.mode === 'departure' && this.canDepart(iso);
      const selectable = arrivable || departable || (this.mode === 'departure' && this.arrival && this.departure && this.canDepart(iso));
      const tooShort = departable && diffDays(this.arrival, iso) < this.minNights;

      const cls = ['day'];
      if (iso === this.today) cls.push('is-today');
      if (nightState && morningState) cls.push('fill-full', `st-${nightState}`);
      else if (nightState) cls.push('fill-in', `st-${nightState}`);
      else if (morningState) cls.push('fill-out', `st-${morningState}`);
      if (iso === this.arrival) cls.push('is-start');
      if (rangeEnd && iso === rangeEnd) cls.push('is-end');
      if (this.arrival && rangeEnd && iso >= this.arrival && iso <= rangeEnd) cls.push(this.departure ? 'in-range' : 'in-preview');
      if (tooShort) cls.push('too-short');
      btn.className = cls.join(' ');
      if (this.departure && iso >= this.arrival) btn.style.setProperty('--n', diffDays(this.arrival, iso));

      const disabled = past || !selectable;
      btn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      btn.setAttribute('aria-pressed', iso === this.arrival || iso === this.departure ? 'true' : 'false');

      const d = parseIso(iso);
      let state = 'frei';
      if (nightState === 'booked') state = 'belegt';
      else if (nightState === 'pending') state = 'angefragt';
      else if (morningState) state = 'Abreisetag anderer Gäste, Anreise möglich';
      if (past) state = 'nicht wählbar';
      let role = '';
      if (iso === this.arrival) role = ', Ihre Anreise';
      if (iso === this.departure) role = ', Ihre Abreise';
      btn.setAttribute('aria-label', `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}: ${state}${role}`);

      if (iso === this.focusIso) focusTarget = btn;
      btn.tabIndex = -1;
    }

    // Roving Tabindex: genau ein Tag ist per Tab erreichbar
    if (!focusTarget) {
      focusTarget =
        this.monthsEl.querySelector('.day.is-start') ??
        this.monthsEl.querySelector('.day[aria-disabled="false"]') ??
        this.monthsEl.querySelector('.day[data-iso]');
    }
    if (focusTarget) focusTarget.tabIndex = 0;
  }

  keydown(e) {
    const btn = e.target.closest('.day[data-iso]');
    if (!btn) return;
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const target = addDays(btn.dataset.iso, moves[e.key]);
    const visibleFirst = `${this.start}-01`;
    const visibleEnd = `${addMonths(this.start, this.visible)}-01`;
    this.focusIso = target;
    if (target < visibleFirst && !this.prevBtn.disabled) this.shift(-1);
    else if (target >= visibleEnd && !this.nextBtn.disabled) this.shift(1);
    else this.paint();
    const next = this.monthsEl.querySelector(`.day[data-iso="${target}"]`);
    if (next) next.focus();
  }

  showMonthOf(iso) {
    const key = monthKey(iso);
    if (key < this.start || key >= addMonths(this.start, this.visible)) {
      this.start = key;
      this.clampStart();
      this.render();
    }
  }
}
