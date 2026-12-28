const DURATION = 560;
const FLAT = { transform: 'rotateX(0deg)', filter: 'brightness(1)' };
const LIFTED = { transform: 'rotateX(96deg)', filter: 'brightness(0.6)' };

/**
 * Blättert Monatsblätter wie bei einem Wandkalender um: nach vorn klappt das alte Blatt hoch, zurück klappt das neue herunter.
 * Die Animation steht zunächst still, damit eine Wischgeste sie mit moveTo() führen kann.
 */
export class PageTurn {
  constructor(container, newSheets, direction) {
    const oldSheets = [...container.children];
    const places = oldSheets.map(({ offsetLeft, offsetTop, offsetWidth, offsetHeight }) => ({ offsetLeft, offsetTop, offsetWidth, offsetHeight }));
    container.replaceChildren(...newSheets, ...oldSheets);
    oldSheets.forEach((sheet, i) => pinSheet(sheet, places[i], direction > 0 ? 3 : 1));
    if (direction < 0) newSheets.forEach((sheet) => (sheet.style.zIndex = 2));

    this.oldSheets = oldSheets;
    this.newSheets = newSheets;
    const [movingSheets, keyframes] = direction > 0 ? [oldSheets, [FLAT, LIFTED]] : [newSheets, [LIFTED, FLAT]];
    this.animations = movingSheets.map((sheet) => sheet.animate(keyframes, { duration: DURATION, easing: 'ease-in-out', fill: 'both' }));
    this.animations.forEach((animation) => animation.pause());
  }

  moveTo(progress) {
    this.animations.forEach((animation) => (animation.currentTime = progress * DURATION));
  }

  play() {
    this.animations.forEach((animation) => animation.play());
    return this.whenDone();
  }

  undo() {
    this.animations.forEach((animation) => animation.reverse());
    return this.whenDone();
  }

  /** Löst mit false auf, wenn das Blättern vorher abgebrochen wurde. */
  whenDone() {
    return Promise.all(this.animations.map((animation) => animation.finished)).then(() => true, () => false);
  }

  remove() {
    this.animations.forEach((animation) => animation.cancel());
    this.oldSheets.forEach((sheet) => sheet.remove());
    this.newSheets.forEach((sheet) => (sheet.style.zIndex = ''));
  }
}

function pinSheet(sheet, { offsetLeft, offsetTop, offsetWidth, offsetHeight }, zIndex) {
  sheet.classList.add('is-leaving');
  sheet.inert = true;
  Object.assign(sheet.style, { position: 'absolute', zIndex, left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px` });
}
