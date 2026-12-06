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
 * Focus that a pointer press (or a script right after one) put on an element
 * is marked with the attribute data-a11y-pointer-focus until that element loses
 * focus. Chrome lets :focus-visible match the focused element as soon as any
 * key is pressed (PageDown or an arrow to scroll, Escape): css/a11y.css draws
 * no ring and no keyboard look on a marked element, so someone who clicked a
 * button and then scrolled with the keys sees what the AngularJS site showed.
 * Tab moves focus to another element, which is not marked, and shows the ring.
 *
 * Presses made by an assistive technology ("virtual" presses) count as keys.
 * A screen reader in browse mode (NVDA, JAWS), VoiceOver's VO+Space and
 * TalkBack's double tap do not send Enter or Space to the page: they ask the
 * browser to perform the element's default action, and the browser makes
 * trusted mouse events itself. What tells them from a person's press (see
 * reports/a11y-sr-NOTES.md for the sources):
 *  - Chrome (AXObject::OnNativeClickAction -> AccessKeyAction with
 *    SimulatedClickCreationScope::kFromAccessibility -> DispatchSimulatedClick):
 *    focus first (if focusable), then pointerdown, mousedown, pointerup,
 *    mouseup, click. The mousedown has detail 0 (a real one carries the click
 *    count, 1 or more); the click has detail 1 but no sourceCapabilities
 *    (null; a real click has an InputDeviceCapabilities object).
 *  - Firefox (LocalAccessible::DispatchClickEvent): touchstart, mousedown,
 *    touchend, mouseup, then the click Gecko makes of them; the mouse events
 *    have mozInputSource 0 (unknown; a real mouse is 1, pen 2, touch 5).
 *  - Safari up to 2025 (SimulatedClick with detail 0): the mousedown has
 *    detail 0. Newer WebKit gives it detail 1 and is not told apart.
 * The pointerdown is NOT used: a real Chrome pointerdown made through the
 * DevTools protocol (our test tools) has width 1, height 1, pressure 0 and no
 * sourceCapabilities, the same as an accessibility one, and Safari reports
 * pressure 0 for a real mouse. So a virtual press is first counted as a
 * pointer press at its pointerdown, and its mousedown (or its click) turns it
 * into a key-like input: lastInputWasPointer() false, msSinceLastKey() 0,
 * pointerIsPressed() false, no data-a11y-pointer-focus on the focused element.
 * A press by a person is counted exactly as before.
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
let lastPressVirtual = false;
let lastPressTime = -1;
let virtualClick: Event | null = null;
let trustUntrustedForTests = false;
let counter = 0;

/** The attribute on an element that got focus from a pointer press (see above). */
export const POINTER_FOCUS_ATTR = 'data-a11y-pointer-focus';

/** The properties of a press or click event that the classification reads. */
export interface PressEventLike {
  type: string;
  detail?: number;
  pointerType?: string;
  mozInputSource?: number;
  sourceCapabilities?: unknown;
}

/**
 * How a trusted pointerdown, mousedown or touchstart came about: 'virtual'
 * when an assistive technology made it (see above), else 'pointer' (a person's
 * mouse, finger or pen). Trust is not looked at here (the listeners only take
 * trusted events).
 */
export function classifyPress(event: PressEventLike): 'pointer' | 'virtual' {
  if (event.type === 'mousedown' || event.type === 'pointerdown') {
    // Gecko: the accessibility click's mouse events have MOZ_SOURCE_UNKNOWN.
    if (event.mozInputSource === 0) {
      return 'virtual';
    }
  }
  if (event.type === 'mousedown' && event.detail === 0) {
    // Blink (kFromAccessibility) and WebKit before 2026: no click count.
    return 'virtual';
  }
  return 'pointer';
}

/**
 * How a trusted click came about: 'keyboard' when it has detail 0 (Enter or
 * Space on a control, a label's forwarded key click, element.click(), and the
 * accessibility clicks of old WebKit), 'virtual' when an assistive technology
 * made it, else 'pointer'.
 */
export function classifyClick(event: PressEventLike): 'pointer' | 'virtual' | 'keyboard' {
  if (event.detail === 0) {
    return 'keyboard';
  }
  if (event.mozInputSource === 0) {
    return 'virtual';
  }
  // Blink: a click from a pointing device carries its InputDeviceCapabilities;
  // the accessibility click (pointerType "mouse", detail 1) has null.
  if (event.sourceCapabilities === null && event.pointerType === 'mouse') {
    return 'virtual';
  }
  return 'pointer';
}

function stamp(): number {
  // A counter, not a clock: two events in the same millisecond keep their order.
  return ++counter;
}

function isTrusted(event: Event): boolean {
  return event.isTrusted || trustUntrustedForTests;
}

/** A press or click by an assistive technology turns the input into a key-like one. */
function recordVirtual(target: EventTarget | null): void {
  lastKey = stamp();
  lastKeyTime = Date.now();
  pointerIsDown = false;
  pointerTarget = target instanceof Element ? target : null;
  pointerTargetTime = Date.now();
  lastPressVirtual = true;
  lastPressTime = Date.now();
  // Chrome focuses the element before the press's events, while the input
  // before it may still have been a pointer press: take the mark off.
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  if (active && active.hasAttribute(POINTER_FOCUS_ATTR)) {
    active.removeAttribute(POINTER_FOCUS_ATTR);
  }
}

/**
 * True for a trusted mousedown or pointerdown that an assistive technology
 * made (a screen reader's "click"), not a person. For mousedown listeners
 * that must leave such a press alone (preventMouseFocus).
 */
export function isVirtualPress(event: Event): boolean {
  return isTrusted(event) && classifyPress(event as unknown as PressEventLike) === 'virtual';
}

export function installInputModality(): void {
  if (installed || typeof window === 'undefined') {
    return;
  }
  installed = true;
  const onPointer = (event: Event) => {
    if (!isTrusted(event)) {
      return;
    }
    if (classifyPress(event as unknown as PressEventLike) === 'virtual') {
      recordVirtual(event.target);
      return;
    }
    lastPointer = stamp();
    pointerIsDown = true;
    pointerTarget = event.target instanceof Element ? event.target : null;
    pointerTargetTime = Date.now();
    lastPressVirtual = false;
    lastPressTime = Date.now();
  };
  const onRelease = () => {
    pointerIsDown = false;
  };
  const onClick = (event: Event) => {
    if (!isTrusted(event)) {
      return;
    }
    const kind = classifyClick(event as unknown as PressEventLike);
    // The click of a press that was virtual (also when the click itself
    // carries no sign of it), or a virtual click whose press was not seen
    // (a pointerdown cancelled by the page sends no mousedown).
    if (kind === 'virtual' || (kind === 'pointer' && lastPressVirtual && Date.now() - lastPressTime <= 1500)) {
      virtualClick = event;
      recordVirtual(event.target);
    }
  };
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('mousedown', onPointer, true);
  window.addEventListener('touchstart', onPointer, { capture: true, passive: true });
  window.addEventListener('pointerup', onRelease, true);
  window.addEventListener('mouseup', onRelease, true);
  window.addEventListener('touchend', onRelease, true);
  window.addEventListener('pointercancel', onRelease, true);
  window.addEventListener('click', onClick, true);
  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (isTrusted(event)) {
      lastKey = stamp();
      lastKeyTime = Date.now();
    }
  }, true);
  window.addEventListener('focusin', (event: FocusEvent) => {
    const target = event.target;
    if (target instanceof Element) {
      if (lastPointer > lastKey) {
        target.setAttribute(POINTER_FOCUS_ATTR, '');
      } else if (target.hasAttribute(POINTER_FOCUS_ATTR)) {
        target.removeAttribute(POINTER_FOCUS_ATTR);
      }
    }
  }, true);
  window.addEventListener('focusout', (event: FocusEvent) => {
    const target = event.target;
    if (target instanceof Element && target.hasAttribute(POINTER_FOCUS_ATTR)) {
      target.removeAttribute(POINTER_FOCUS_ATTR);
    }
  }, true);
}

/** The listeners are on (installInputModality() has run). */
export function isInputModalityInstalled(): boolean {
  return installed;
}

/** True when the last input was a real pointer press (not a key, not an assistive technology's press). */
export function lastInputWasPointer(): boolean {
  installInputModality();
  return lastPointer > lastKey;
}

/**
 * Milliseconds since the last key press or assistive-technology press
 * (Infinity when there has been none).
 */
export function msSinceLastKey(): number {
  installInputModality();
  return lastKeyTime < 0 ? Infinity : Date.now() - lastKeyTime;
}

/** True while a mouse button or a finger is down (between press and release). Never for a virtual press. */
export function pointerIsPressed(): boolean {
  installInputModality();
  return pointerIsDown;
}

/**
 * The element the last press landed on, if that was at most `withinMs` ago:
 * a pointer press, or an assistive technology's press (the opener of a dialog
 * is found through it when the pressed element does not take focus).
 */
export function lastPointerTarget(withinMs = 1500): Element | null {
  installInputModality();
  return pointerTarget && Date.now() - pointerTargetTime <= withinMs ? pointerTarget : null;
}

/** True when the last press (at most `withinMs` ago) was made by an assistive technology. */
export function lastPressWasVirtual(withinMs = 1500): boolean {
  installInputModality();
  return lastPressVirtual && Date.now() - lastPressTime <= withinMs;
}

/**
 * True for a click that did not come from a person's pointer: one with detail
 * 0 (Enter or Space on a control, element.click()), or the click of an
 * assistive technology's press (Chrome gives that one detail 1). The click
 * handlers that move focus only for keyboard users use this instead of
 * event.detail === 0.
 */
export function isKeyboardLikeClick(event: Event | null | undefined): boolean {
  if (!event) {
    return false;
  }
  return (event as MouseEvent).detail === 0 || event === virtualClick;
}

/** For unit tests: forget everything. */
export function resetInputModalityForTests(): void {
  lastPointer = -1;
  lastKey = -1;
  lastKeyTime = -1;
  pointerTarget = null;
  pointerTargetTime = -1;
  pointerIsDown = false;
  lastPressVirtual = false;
  lastPressTime = -1;
  virtualClick = null;
  trustUntrustedForTests = false;
}

/**
 * For unit tests: let the listeners take untrusted events (jsdom cannot make
 * trusted ones), so events dispatched in a test go the real way.
 */
export function trustUntrustedEventsForTests(on: boolean): void {
  trustUntrustedForTests = on;
}

/**
 * For unit tests: pretend the last input was a pointer press (on target), a
 * key, or an assistive technology's press (on target).
 */
export function simulateInputForTests(kind: 'pointer' | 'key' | 'virtual', target: Element | null = null): void {
  if (kind === 'pointer') {
    lastPointer = stamp();
    pointerTarget = target;
    pointerTargetTime = Date.now();
    lastPressVirtual = false;
    lastPressTime = Date.now();
  } else if (kind === 'virtual') {
    recordVirtual(target);
  } else {
    lastKey = stamp();
    lastKeyTime = Date.now();
  }
}
