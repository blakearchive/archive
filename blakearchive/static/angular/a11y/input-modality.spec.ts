import {
  POINTER_FOCUS_ATTR, PressEventLike, classifyClick, classifyPress, installInputModality, isKeyboardLikeClick,
  isVirtualPress, lastInputWasPointer, lastPointerTarget, lastPressWasVirtual, msSinceLastKey, pointerIsPressed,
  resetInputModalityForTests, simulateInputForTests, trustUntrustedEventsForTests
} from './input-modality';

describe('input modality: focus from a pointer press is marked', () => {
  beforeAll(() => installInputModality());
  beforeEach(() => {
    resetInputModalityForTests();
    document.body.innerHTML = '<button id="a">A</button><button id="b">B</button>';
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const el = (id: string) => document.getElementById(id) as HTMLElement;

  it('marks an element focused after a pointer press, and unmarks it when it loses focus', () => {
    simulateInputForTests('pointer', el('a'));
    el('a').focus();
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
    // A key pressed while it keeps focus (PageDown, Escape) leaves the mark: no ring is drawn.
    simulateInputForTests('key');
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
    // Tab moves focus on: the new element is not marked, the old one loses its mark.
    el('b').focus();
    expect(el('b').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
  });

  it('does not mark focus that follows a key', () => {
    simulateInputForTests('key');
    el('a').focus();
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
  });
});

/**
 * The events each source gives the page (reports/a11y-sr-NOTES.md has where each was read or measured).
 * "measured": logged in Chrome 158 on 8014 with the DevTools protocol (checks/a11y-sr/events-log.js).
 */
const caps = { firesTouchEvents: false };
const touchCaps = { firesTouchEvents: true };
type Row = [string, PressEventLike, 'pointer' | 'virtual'];
const PRESSES: Row[] = [
  // A person (Chrome, measured: CDP mousePressed clickCount 1, 2; right and middle button).
  ['Chrome mouse pointerdown (no sourceCapabilities, pressure 0 through CDP)',
    { type: 'pointerdown', detail: 0, pointerType: 'mouse', sourceCapabilities: null }, 'pointer'],
  ['Chrome mouse mousedown, single click', { type: 'mousedown', detail: 1, sourceCapabilities: caps }, 'pointer'],
  ['Chrome mouse mousedown, second press of a double click', { type: 'mousedown', detail: 2, sourceCapabilities: caps }, 'pointer'],
  ['Chrome mouse mousedown, third press of a triple click', { type: 'mousedown', detail: 3, sourceCapabilities: caps }, 'pointer'],
  ['Chrome right or middle button mousedown', { type: 'mousedown', detail: 1, sourceCapabilities: caps }, 'pointer'],
  ['Chrome pen pointerdown', { type: 'pointerdown', detail: 0, pointerType: 'pen', sourceCapabilities: null }, 'pointer'],
  ['Chrome pen mousedown', { type: 'mousedown', detail: 1, sourceCapabilities: caps }, 'pointer'],
  ['Chrome touch pointerdown', { type: 'pointerdown', detail: 0, pointerType: 'touch', sourceCapabilities: null }, 'pointer'],
  ['Chrome touchstart', { type: 'touchstart', detail: 0 }, 'pointer'],
  ['Chrome compatibility mousedown after a tap', { type: 'mousedown', detail: 1, sourceCapabilities: touchCaps }, 'pointer'],
  // A person (Firefox: mozInputSource mouse 1, pen 2, touch 5).
  ['Firefox mouse pointerdown', { type: 'pointerdown', detail: 0, pointerType: 'mouse', mozInputSource: 1 }, 'pointer'],
  ['Firefox mouse mousedown', { type: 'mousedown', detail: 1, mozInputSource: 1 }, 'pointer'],
  ['Firefox pen mousedown', { type: 'mousedown', detail: 1, mozInputSource: 2 }, 'pointer'],
  ['Firefox touch pointerdown', { type: 'pointerdown', detail: 0, pointerType: 'touch', mozInputSource: 5 }, 'pointer'],
  ['Firefox compatibility mousedown after a tap', { type: 'mousedown', detail: 1, mozInputSource: 5 }, 'pointer'],
  // A person (Safari: pointer pressure 0 for a mouse, which is not read here).
  ['Safari mouse pointerdown', { type: 'pointerdown', detail: 0, pointerType: 'mouse' }, 'pointer'],
  ['Safari mouse mousedown', { type: 'mousedown', detail: 1 }, 'pointer'],
  ['iOS tap compatibility mousedown', { type: 'mousedown', detail: 1 }, 'pointer'],
  // Assistive technologies.
  ['Chrome accessibility click: pointerdown (counted as a pointer until its mousedown)',
    { type: 'pointerdown', detail: 0, pointerType: 'mouse', sourceCapabilities: null }, 'pointer'],
  ['Chrome accessibility click: mousedown (detail not set)', { type: 'mousedown', detail: 0, sourceCapabilities: null }, 'virtual'],
  ['Firefox accessibility click: touchstart (counted as a pointer until its mousedown)', { type: 'touchstart', detail: 0 }, 'pointer'],
  ['Firefox accessibility click: mousedown (clickCount 1, MOZ_SOURCE_UNKNOWN)', { type: 'mousedown', detail: 1, mozInputSource: 0 }, 'virtual'],
  ['Firefox accessibility click: a pointerdown, if Gecko makes one', { type: 'pointerdown', detail: 0, pointerType: '', mozInputSource: 0 }, 'virtual'],
  ['WebKit before 2026 accessibility click: mousedown with detail 0', { type: 'mousedown', detail: 0 }, 'virtual'],
  ['WebKit 2026 accessibility click: mousedown with detail 1 (not told apart)', { type: 'mousedown', detail: 1 }, 'pointer'],
  // Our tools: CDP mousePressed without clickCount gives detail 0 (the tools always send clickCount 1).
  ['CDP mousePressed with clickCount 0', { type: 'mousedown', detail: 0, sourceCapabilities: caps }, 'virtual']
];

type ClickRow = [string, PressEventLike, 'pointer' | 'virtual' | 'keyboard'];
const CLICKS: ClickRow[] = [
  ['Chrome mouse click (measured)', { type: 'click', detail: 1, pointerType: 'mouse', sourceCapabilities: caps }, 'pointer'],
  ['Chrome double click, second click (measured)', { type: 'click', detail: 2, pointerType: 'mouse', sourceCapabilities: caps }, 'pointer'],
  ['Chrome click a label forwards to its field (measured)', { type: 'click', detail: 1, pointerType: 'mouse', sourceCapabilities: caps }, 'pointer'],
  ['Chrome tap click', { type: 'click', detail: 1, pointerType: 'touch', sourceCapabilities: touchCaps }, 'pointer'],
  ['Chrome Enter or Space on a button, Enter on a link (measured)', { type: 'click', detail: 0, pointerType: '', sourceCapabilities: null }, 'keyboard'],
  ['element.click() (untrusted; measured)', { type: 'click', detail: 0, pointerType: '', sourceCapabilities: null }, 'keyboard'],
  ['Chrome accessibility click (detail 1, no capabilities)', { type: 'click', detail: 1, pointerType: 'mouse', sourceCapabilities: null }, 'virtual'],
  ['Firefox mouse click', { type: 'click', detail: 1, pointerType: 'mouse', mozInputSource: 1 }, 'pointer'],
  ['Firefox accessibility click', { type: 'click', detail: 1, pointerType: '', mozInputSource: 0 }, 'virtual'],
  ['Safari mouse click', { type: 'click', detail: 1, pointerType: 'mouse' }, 'pointer'],
  ['WebKit before 2026 accessibility click', { type: 'click', detail: 0, pointerType: '' }, 'keyboard']
];

describe('input modality: classification of presses and clicks', () => {
  for (const [name, event, expected] of PRESSES) {
    it(`${name}: ${expected}`, () => {
      expect(classifyPress(event)).toBe(expected);
    });
  }
  for (const [name, event, expected] of CLICKS) {
    it(`${name}: ${expected}`, () => {
      expect(classifyClick(event)).toBe(expected);
    });
  }
});

/** Dispatches an event with the given extra properties (jsdom has no sourceCapabilities or mozInputSource). */
function fire(target: EventTarget, type: string, props: Record<string, unknown> = {}): Event {
  const isPointer = type.startsWith('pointer');
  const isTouch = type.startsWith('touch');
  const event = isTouch
    ? new Event(type, { bubbles: true, cancelable: true })
    : new MouseEvent(type, { bubbles: true, cancelable: true, detail: (props['detail'] as number) ?? 0 });
  for (const [key, value] of Object.entries(props)) {
    if (key !== 'detail') {
      Object.defineProperty(event, key, { value, configurable: true });
    }
  }
  if (isPointer && !('pointerType' in props)) {
    Object.defineProperty(event, 'pointerType', { value: 'mouse', configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

/** Chrome's accessibility click (DispatchSimulatedClick, kFromAccessibility): focus first, then the events. */
function chromeVirtualPress(el: HTMLElement): Event {
  if (el.tabIndex >= 0 || el.matches('button, a[href], input')) {
    el.focus();
  }
  fire(el, 'pointerdown', { detail: 0, sourceCapabilities: null });
  fire(el, 'mousedown', { detail: 0, sourceCapabilities: null });
  fire(el, 'pointerup', { detail: 0, sourceCapabilities: null });
  fire(el, 'mouseup', { detail: 0, sourceCapabilities: null });
  return fire(el, 'click', { detail: 1, pointerType: 'mouse', sourceCapabilities: null });
}

/** Firefox's accessibility click (LocalAccessible::DispatchClickEvent): touch and mouse events, focus on mousedown. */
function firefoxVirtualPress(el: HTMLElement): Event {
  fire(el, 'touchstart');
  fire(el, 'mousedown', { detail: 1, mozInputSource: 0 });
  el.focus();
  fire(el, 'touchend');
  fire(el, 'mouseup', { detail: 1, mozInputSource: 0 });
  return fire(el, 'click', { detail: 1, pointerType: '', mozInputSource: 0 });
}

/** A person's mouse click in Chrome (as measured): pointerdown, mousedown, focus, pointerup, mouseup, click. */
function realClick(el: HTMLElement, count = 1, button = 0): Event {
  fire(el, 'pointerdown', { detail: 0, sourceCapabilities: null, button });
  fire(el, 'mousedown', { detail: count, sourceCapabilities: caps, button });
  if (el.matches('button, a[href], input') || el.tabIndex >= 0) {
    el.focus();
  }
  fire(el, 'pointerup', { detail: 0, sourceCapabilities: null, button });
  fire(el, 'mouseup', { detail: count, sourceCapabilities: caps, button });
  return button === 0 ? fire(el, 'click', { detail: count, pointerType: 'mouse', sourceCapabilities: caps }) : new Event('none');
}

describe('input modality: the listeners, for a virtual press and for a person', () => {
  beforeAll(() => installInputModality());
  beforeEach(() => {
    resetInputModalityForTests();
    trustUntrustedEventsForTests(true);
    document.body.innerHTML = `
      <button id="a">A</button><button id="b">B</button>
      <span id="plain">plain</span>
      <label id="label" for="field">Label</label><input id="field" type="checkbox">`;
  });
  afterEach(() => {
    trustUntrustedEventsForTests(false);
    document.body.innerHTML = '';
  });

  const el = (id: string) => document.getElementById(id) as HTMLElement;

  it('Chrome accessibility click: key-like, no press held, no mark, target known, click key-like', () => {
    realClick(el('b'));
    expect(lastInputWasPointer()).toBe(true);
    const click = chromeVirtualPress(el('a'));
    expect(lastInputWasPointer()).toBe(false);
    expect(msSinceLastKey()).toBeLessThan(100);
    expect(pointerIsPressed()).toBe(false);
    expect(document.activeElement).toBe(el('a'));
    // Focus came while the last input was still the mouse click on B: the mark was set, and is taken off.
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(lastPointerTarget()).toBe(el('a'));
    expect(lastPressWasVirtual()).toBe(true);
    expect(isKeyboardLikeClick(click)).toBe(true);
  });

  it('Chrome accessibility click whose pointerdown the page cancelled (no mousedown): the click tells', () => {
    realClick(el('b'));
    el('a').focus();
    fire(el('a'), 'pointerdown', { detail: 0, sourceCapabilities: null });
    fire(el('a'), 'pointerup', { detail: 0, sourceCapabilities: null });
    expect(lastInputWasPointer()).toBe(true);
    const click = fire(el('a'), 'click', { detail: 1, pointerType: 'mouse', sourceCapabilities: null });
    expect(lastInputWasPointer()).toBe(false);
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(isKeyboardLikeClick(click)).toBe(true);
  });

  it('Firefox accessibility click: key-like, no mark on the element focused on mousedown', () => {
    realClick(el('b'));
    const click = firefoxVirtualPress(el('a'));
    expect(lastInputWasPointer()).toBe(false);
    expect(pointerIsPressed()).toBe(false);
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(lastPointerTarget()).toBe(el('a'));
    expect(isKeyboardLikeClick(click)).toBe(true);
  });

  it('a virtual press on an element that does not take focus: the target is known, focus stays', () => {
    el('b').focus();
    chromeVirtualPress(el('plain'));
    expect(document.activeElement).toBe(el('b'));
    expect(lastPointerTarget()).toBe(el('plain'));
    expect(lastInputWasPointer()).toBe(false);
  });

  it('a person\'s click, double and triple click: a pointer press, as before', () => {
    for (const count of [1, 2, 3]) {
      const click = realClick(el('a'), count);
      expect(lastInputWasPointer()).toBe(true);
      expect(lastPressWasVirtual()).toBe(false);
      expect(isKeyboardLikeClick(click)).toBe(false);
      expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
      el('b').focus();
    }
  });

  it('the middle and right buttons: a pointer press', () => {
    simulateInputForTests('key');
    realClick(el('a'), 1, 1);
    expect(lastInputWasPointer()).toBe(true);
    simulateInputForTests('key');
    realClick(el('a'), 1, 2);
    expect(lastInputWasPointer()).toBe(true);
  });

  it('a press held down: pointerIsPressed until the release', () => {
    fire(el('a'), 'pointerdown', { detail: 0, sourceCapabilities: null });
    fire(el('a'), 'mousedown', { detail: 1, sourceCapabilities: caps });
    expect(pointerIsPressed()).toBe(true);
    // A drag: moves, then the release elsewhere; the click goes to the common ancestor.
    fire(el('b'), 'mouseup', { detail: 1, sourceCapabilities: caps });
    expect(pointerIsPressed()).toBe(false);
    const click = fire(document.body, 'click', { detail: 1, pointerType: 'mouse', sourceCapabilities: caps });
    expect(lastInputWasPointer()).toBe(true);
    expect(isKeyboardLikeClick(click)).toBe(false);
  });

  it('a pen and a touch: pointer presses', () => {
    simulateInputForTests('key');
    fire(el('a'), 'pointerdown', { detail: 0, pointerType: 'pen', sourceCapabilities: null });
    fire(el('a'), 'mousedown', { detail: 1, sourceCapabilities: caps });
    expect(lastInputWasPointer()).toBe(true);
    simulateInputForTests('key');
    fire(el('a'), 'pointerdown', { detail: 0, pointerType: 'touch', sourceCapabilities: null });
    fire(el('a'), 'touchstart');
    expect(lastInputWasPointer()).toBe(true);
    expect(pointerIsPressed()).toBe(true);
    fire(el('a'), 'touchend');
    fire(el('a'), 'mousedown', { detail: 1, sourceCapabilities: touchCaps });
    fire(el('a'), 'mouseup', { detail: 1, sourceCapabilities: touchCaps });
    const click = fire(el('a'), 'click', { detail: 1, pointerType: 'touch', sourceCapabilities: touchCaps });
    expect(lastInputWasPointer()).toBe(true);
    expect(isKeyboardLikeClick(click)).toBe(false);
  });

  it('a click on a label: the field\'s forwarded click is a pointer click', () => {
    simulateInputForTests('key');
    realClick(el('label'));
    el('field').focus();
    const forwarded = fire(el('field'), 'click', { detail: 1, pointerType: 'mouse', sourceCapabilities: caps });
    expect(lastInputWasPointer()).toBe(true);
    expect(isKeyboardLikeClick(forwarded)).toBe(false);
    expect(el('field').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
  });

  it('Enter on a button and on a link: key input, and the click is key-like (detail 0)', () => {
    realClick(el('b'));
    fire(el('a'), 'keydown');
    const click = fire(el('a'), 'click', { detail: 0, pointerType: '', sourceCapabilities: null });
    expect(lastInputWasPointer()).toBe(false);
    expect(lastPressWasVirtual()).toBe(false);
    expect(isKeyboardLikeClick(click)).toBe(true);
  });

  it('untrusted events (element.click(), dispatched by a script) change nothing', () => {
    trustUntrustedEventsForTests(false);
    simulateInputForTests('key');
    el('a').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, detail: 0 }));
    el('a').click();
    expect(lastInputWasPointer()).toBe(false);
    expect(lastPressWasVirtual()).toBe(false);
    simulateInputForTests('pointer', el('a'));
    el('a').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, detail: 0 }));
    expect(lastInputWasPointer()).toBe(true);
  });

  it('a person\'s press after a virtual one is a pointer press again', () => {
    chromeVirtualPress(el('a'));
    expect(lastInputWasPointer()).toBe(false);
    const click = realClick(el('b'));
    expect(lastInputWasPointer()).toBe(true);
    expect(lastPressWasVirtual()).toBe(false);
    expect(isKeyboardLikeClick(click)).toBe(false);
    expect(el('b').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
  });

  it('isVirtualPress: trusted (here: allowed for tests) mousedown by an assistive technology only', () => {
    const virtual = fire(el('a'), 'mousedown', { detail: 0 });
    const real = fire(el('a'), 'mousedown', { detail: 1, sourceCapabilities: caps });
    expect(isVirtualPress(virtual)).toBe(true);
    expect(isVirtualPress(real)).toBe(false);
    trustUntrustedEventsForTests(false);
    expect(isVirtualPress(virtual)).toBe(false);
  });

  it('simulateInputForTests(\'virtual\') does what a virtual press does', () => {
    simulateInputForTests('pointer', el('b'));
    el('a').focus();
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
    simulateInputForTests('virtual', el('a'));
    expect(lastInputWasPointer()).toBe(false);
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(lastPointerTarget()).toBe(el('a'));
  });
});
