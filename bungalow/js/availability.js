import { addDays, addMonths, diffDays, monthKey, parseIso } from './util.js';

const FRIDAY = 5;
const SATURDAY = 6;

/**
 * Regeln für freie Zeiträume, ohne Oberfläche.
 * Eine Nacht gehört zu ihrem Anreisetag: Belegung vom 5. bis 8. heißt Nächte 5, 6 und 7, am 8. kann der nächste Gast anreisen.
 */
export class Availability {
  constructor({ today, firstArrival, lastDeparture, minNights, maxNights, ranges }) {
    Object.assign(this, { today, firstArrival, lastDeparture, minNights, maxNights });
    this.nights = new Map();
    for (const { start, end, state } of ranges) {
      for (let day = start; day < end; day = addDays(day, 1)) {
        if (this.nights.get(day) !== 'booked') this.nights.set(day, state);
      }
    }
  }

  /** „booked“, „pending“ oder null */
  stateOfNight(day) {
    return this.nights.get(day) ?? null;
  }

  isFree(start, end) {
    for (let day = start; day < end; day = addDays(day, 1)) {
      if (this.stateOfNight(day)) return false;
    }
    return true;
  }

  canArrive(day) {
    return day >= this.firstArrival && addDays(day, this.minNights) <= this.lastDeparture && !this.stateOfNight(day);
  }

  /** Späteste Abreise: vor der ersten belegten Nacht, höchstens nach maxNights. */
  latestDeparture(arrival) {
    const limit = addDays(arrival, this.maxNights);
    let day = arrival;
    while (day < limit && day < this.lastDeparture && !this.stateOfNight(day)) day = addDays(day, 1);
    return day;
  }

  canDepart(arrival, day) {
    return day > arrival && day <= this.latestDeparture(arrival);
  }

  canStay(arrival, departure) {
    const nights = diffDays(arrival, departure);
    return this.canArrive(arrival) && nights >= this.minNights && nights <= this.maxNights && departure <= this.lastDeparture && this.isFree(arrival, departure);
  }

  /** Alle Monate, die sich im Kalender ansehen lassen. */
  months() {
    const months = [];
    for (let month = monthKey(this.today); month <= monthKey(this.lastDeparture); month = addMonths(month, 1)) months.push(month);
    return months;
  }

  countArrivalDays(month) {
    let count = 0;
    for (let day = `${month}-01`; monthKey(day) === month; day = addDays(day, 1)) {
      if (this.canArrive(day) && this.canStay(day, addDays(day, this.minNights))) count++;
    }
    return count;
  }

  /** Überspringt Monate, in denen kaum noch etwas frei ist. */
  firstUsefulMonth() {
    const ENOUGH_DAYS = 5;
    return this.months().find((month) => this.countArrivalDays(month) >= ENOUGH_DAYS) ?? monthKey(this.firstArrival);
  }

  findWeekend() {
    return this.findStay(FRIDAY, Math.max(2, this.minNights));
  }

  findWeek() {
    return this.findStay(SATURDAY, 7);
  }

  findStay(weekday, nights) {
    for (let arrival = this.firstArrival; arrival < this.lastDeparture; arrival = addDays(arrival, 1)) {
      if (parseIso(arrival).getUTCDay() !== weekday) continue;
      const departure = addDays(arrival, nights);
      if (this.canStay(arrival, departure)) return { arrival, departure };
    }
    return null;
  }
}
