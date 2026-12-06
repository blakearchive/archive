/**
 * For unit tests only (not part of the application bundle): the events a
 * screen reader's "click" gives the page, dispatched through the real
 * input-modality listeners (jsdom cannot make trusted events, so trust is
 * allowed for the time of the dispatch). See reports/a11y-sr-NOTES.md.
 */
import { installInputModality, trustUntrustedEventsForTests } from './input-modality';

function fire(target: EventTarget, type: string, detail: number, extra: Record<string, unknown>): Event {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, detail });
  for (const [key, value] of Object.entries(extra)) {
    Object.defineProperty(event, key, { value, configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

/**
 * Chrome's accessibility click (AXObject::OnNativeClickAction): the element is
 * focused first when it can take focus, then pointerdown, mousedown (detail 0),
 * pointerup, mouseup, click (detail 1, pointerType "mouse", no
 * sourceCapabilities). Returns the click event.
 */
export function chromeScreenReaderClick(el: HTMLElement): Event {
  installInputModality();
  trustUntrustedEventsForTests(true);
  try {
    if (el.matches('a[href], button, input, select, textarea, [tabindex]') && document.activeElement !== el) {
      el.focus();
    }
    const none = { sourceCapabilities: null };
    fire(el, 'pointerdown', 0, { ...none, pointerType: 'mouse' });
    fire(el, 'mousedown', 0, none);
    fire(el, 'pointerup', 0, { ...none, pointerType: 'mouse' });
    fire(el, 'mouseup', 0, none);
    return fire(el, 'click', 1, { ...none, pointerType: 'mouse' });
  } finally {
    trustUntrustedEventsForTests(false);
  }
}

/**
 * Firefox's accessibility click (LocalAccessible::DispatchClickEvent):
 * mousedown and mouseup with mozInputSource 0, focus on the mousedown as for a
 * mouse, then the click Gecko makes of them. Returns the click event.
 */
export function firefoxScreenReaderClick(el: HTMLElement): Event {
  installInputModality();
  trustUntrustedEventsForTests(true);
  try {
    const unknown = { mozInputSource: 0 };
    fire(el, 'mousedown', 1, unknown);
    if (el.matches('a[href], button, input, select, textarea, [tabindex]')) {
      el.focus();
    }
    fire(el, 'mouseup', 1, unknown);
    return fire(el, 'click', 1, { ...unknown, pointerType: '' });
  } finally {
    trustUntrustedEventsForTests(false);
  }
}
