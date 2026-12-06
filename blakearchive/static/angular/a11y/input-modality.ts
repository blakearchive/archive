/**
 * Which kind of input the visitor used last: a real pointer press (mouse,
 * touch, pen) or a key. The accessibility pieces use it for one rule of the
 * site's owner: for people who use a mouse nothing may change. Focus that is
 * moved only for keyboard and screen-reader users (back to the opener of a
 * dialog after it closes, to the main content after a new page, to the target
 * of an in-page link) is not moved when the action came from a pointer press,
 * because a moved focus can change what is drawn (a:focus underlines a link,
 * .btn-gr-selection:focus greys the "?" button).
 *
 * The listeners are on window in the capture phase and only read the events:
 * nothing is prevented or stopped. They must be on before the first input of
 * the page: RouteFocusService (created with AppComponent) and AppComponent
 * install them at start. Installed only on first use, the key or click that
 * started the first navigation was never seen.
 */

let installed = false;
let lastPointer = -1;
let lastKey = -1;
let lastKeyTime = -1;
let pointerTarget: Element | null = null;
let pointerTargetTime = -1;
let pointerIsDown = false;
let counter = 0;

function stamp(): number {
  // A counter, not a clock: two events in the same millisecond keep their order.
  return ++counter;
}

export function installInputModality(): void {
  if (installed || typeof window === 'undefined') {
    return;
  }
  installed = true;
  const onPointer = (event: Event) => {
    if (!event.isTrusted) {
      return;
    }
    lastPointer = stamp();
    pointerIsDown = true;
    pointerTarget = event.target instanceof Element ? event.target : null;
    pointerTargetTime = Date.now();
  };
  const onRelease = () => {
    pointerIsDown = false;
  };
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('mousedown', onPointer, true);
  window.addEventListener('touchstart', onPointer, { capture: true, passive: true });
  window.addEventListener('pointerup', onRelease, true);
  window.addEventListener('mouseup', onRelease, true);
  window.addEventListener('touchend', onRelease, true);
  window.addEventListener('pointercancel', onRelease, true);
  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.isTrusted) {
      lastKey = stamp();
      lastKeyTime = Date.now();
    }
  }, true);
}

/** The listeners are on (installInputModality() has run). */
export function isInputModalityInstalled(): boolean {
  return installed;
}

/** True when the last input was a real pointer press (not a key). */
export function lastInputWasPointer(): boolean {
  installInputModality();
  return lastPointer > lastKey;
}

/** Milliseconds since the last real key press (Infinity when there has been none). */
export function msSinceLastKey(): number {
  installInputModality();
  return lastKeyTime < 0 ? Infinity : Date.now() - lastKeyTime;
}

/** True while a mouse button or a finger is down (between press and release). */
export function pointerIsPressed(): boolean {
  installInputModality();
  return pointerIsDown;
}

/** The element the last pointer press landed on, if that was at most `withinMs` ago. */
export function lastPointerTarget(withinMs = 1500): Element | null {
  installInputModality();
  return pointerTarget && Date.now() - pointerTargetTime <= withinMs ? pointerTarget : null;
}

/** For unit tests: forget everything. */
export function resetInputModalityForTests(): void {
  lastPointer = -1;
  lastKey = -1;
  lastKeyTime = -1;
  pointerTarget = null;
  pointerTargetTime = -1;
  pointerIsDown = false;
}

/** For unit tests: pretend the last input was a pointer press (on target) or a key. */
export function simulateInputForTests(kind: 'pointer' | 'key', target: Element | null = null): void {
  if (kind === 'pointer') {
    lastPointer = stamp();
    pointerTarget = target;
    pointerTargetTime = Date.now();
  } else {
    lastKey = stamp();
    lastKeyTime = Date.now();
  }
}
