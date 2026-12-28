// Gemeinsame Hilfen für Wischgesten.

/** Kurzes Vibrieren als Rückmeldung. Geräte ohne Unterstützung ignorieren es. */
export function tick() {
  navigator.vibrate?.(8);
}

/**
 * Meldet waagerechte Wischbewegungen auf Touchgeräten, senkrechtes Scrollen bleibt unberührt.
 * onStart bekommt die Richtung (1 = nach links gewischt) und gibt false zurück, wenn es dort nicht weitergeht.
 */
export function onSwipe(element, { ignore, onStart, onMove, onEnd }) {
  const START_DISTANCE = 10;
  let gesture = null;

  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    if (ignore && event.target.closest(ignore)) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastTime: event.timeStamp, speed: 0, direction: 0 };
  });

  element.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const distance = gesture.x - event.clientX;
    if (!gesture.direction) {
      if (Math.abs(distance) < START_DISTANCE) return;
      if (Math.abs(distance) < Math.abs(event.clientY - gesture.y)) {
        gesture = null;
        return;
      }
      gesture.direction = Math.sign(distance);
      element.setPointerCapture(event.pointerId);
      if (onStart(gesture.direction) === false) {
        gesture = null;
        return;
      }
    }
    const elapsed = Math.max(event.timeStamp - gesture.lastTime, 1);
    gesture.speed = ((gesture.lastX - event.clientX) / elapsed) * gesture.direction;
    gesture.lastX = event.clientX;
    gesture.lastTime = event.timeStamp;
    onMove(clamp((distance * gesture.direction) / element.clientWidth));
  });

  const finish = (event) => {
    if (gesture?.id !== event.pointerId) return;
    const { direction, speed, x } = gesture;
    gesture = null;
    if (!direction) return;
    const progress = clamp(((x - event.clientX) * direction) / element.clientWidth);
    const isFlick = speed > 0.35;
    onEnd(event.type === 'pointerup' && (isFlick || (progress > 0.35 && speed > -0.2)));
  };
  element.addEventListener('pointerup', finish);
  element.addEventListener('pointercancel', finish);
}

const clamp = (value) => Math.min(Math.max(value, 0), 1);
