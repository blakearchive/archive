/**
 * Small helpers shared by the accessibility pieces (angular/a11y).
 */

import { isVirtualPress } from './input-modality';

/** Elements the browser lets the keyboard reach without a tabindex attribute. */
const NATIVE_FOCUSABLE =
  'a[href], area[href], button, input:not([type=hidden]), select, textarea, iframe, summary, ' +
  '[contenteditable]:not([contenteditable=false])';

/** Candidates for focusableIn(): anything that can be in the tab order. */
const CANDIDATES = NATIVE_FOCUSABLE + ', [tabindex]';

/** True for an element that is focusable without help (a native control, a link with an href). */
export function isNativelyFocusable(el: Element): boolean {
  return el.matches(NATIVE_FOCUSABLE);
}

/** True for an element that can take focus now: native, or with a tabindex attribute. */
export function canTakeFocus(el: Element): boolean {
  return isNativelyFocusable(el) || el.hasAttribute('tabindex');
}

/**
 * True when the element is drawn: it has a box, and neither it nor an
 * ancestor is display:none or visibility:hidden, and it is not inside an
 * inert subtree.
 */
export function isShown(el: Element | null): boolean {
  if (!el || !el.isConnected) {
    return false;
  }
  if (el.closest('[inert]')) {
    return false;
  }
  if (hasLayout()) {
    // No box: display:none on it or an ancestor, or not rendered.
    if (el.getClientRects().length === 0) {
      return false;
    }
  } else {
    // jsdom (unit tests) has no layout: getClientRects() is always empty there.
    for (let node: Element | null = el; node; node = node.parentElement) {
      if (getComputedStyle(node).display === 'none') {
        return false;
      }
    }
  }
  // visibility is inherited, so the element's own value tells.
  return getComputedStyle(el).visibility !== 'hidden';
}

/** False in jsdom, where no element ever has a box (not even the root element). */
function hasLayout(): boolean {
  return document.documentElement.getClientRects().length > 0;
}

/** Whether the element is disabled for the keyboard (a disabled control). */
function isDisabled(el: Element): boolean {
  return (el as HTMLButtonElement).disabled === true && el.matches('button, input, select, textarea');
}

/**
 * The elements under the container that Tab can reach, in DOM order: shown,
 * not disabled, tabindex not negative. (Positive tabindex values are treated
 * as 0; the site uses none.)
 */
export function focusableIn(container: Element): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(CANDIDATES)).filter(el => {
    const attr = el.getAttribute('tabindex');
    if (attr !== null && Number(attr) < 0) {
      return false;
    }
    return !isDisabled(el) && isShown(el);
  });
}

/**
 * Makes an element that cannot take focus focusable by script only
 * (tabindex="-1") and marks it with the class a11y-focus-target, which
 * css/a11y.css draws without a ring.
 *
 * The tabindex is taken away again when the element loses focus (not when
 * only the window does): an element with tabindex="-1" takes the focus of
 * every mouse click on non-focusable content inside it (a click in the text
 * of <main> would focus <main> instead of leaving focus on <body>, and the
 * next Tab would then start from the top of <main>, not from the click).
 */
export function makeFocusTarget(el: HTMLElement): HTMLElement {
  if (!canTakeFocus(el)) {
    el.setAttribute('tabindex', '-1');
    el.classList.add('a11y-focus-target');
    const release = () => {
      if (document.activeElement === el) {
        // Only the window lost focus (another window or tab): the element
        // is still the page's focused element and gets focus back with it.
        return;
      }
      el.removeEventListener('blur', onBlur);
      if (el.getAttribute('tabindex') === '-1') {
        el.removeAttribute('tabindex');
      }
    };
    const onBlur = () => {
      setTimeout(release, 0);
    };
    el.addEventListener('blur', onBlur);
    // The callers focus the element right after this. When that focus does
    // not happen (the element is hidden, or inside [inert]), no blur ever
    // comes: the tabindex is taken away again here, so that a later mouse
    // click on the element does not focus it.
    setTimeout(release, 0);
  }
  return el;
}

/** Resolves an element or a selector (looked up in root, else the document). */
export function resolveElement(target: HTMLElement | string | null | undefined, root?: ParentNode): HTMLElement | null {
  if (!target) {
    return null;
  }
  if (typeof target !== 'string') {
    return target;
  }
  return ((root || document).querySelector(target) as HTMLElement | null);
}

/** The element matches :focus-visible (falls back to :focus where the selector is not known). */
export function matchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch (error) {
    return el.matches(':focus');
  }
}

/**
 * A mouse press must not focus an element that is focusable only because an
 * accessibility piece gave it a tabindex: on the AngularJS site the press did
 * not focus it, and a focused element can be drawn differently (a:focus
 * underlines links, .carousel-control:focus changes opacity). Before the
 * browser decides where the press puts focus, the tabindex is taken off for a
 * moment, so the browser does exactly what it did before (focuses the nearest
 * focusable ancestor, or nothing); the tabindex comes back in the next task.
 * No event is prevented, so dragging, text selection and :active are as before.
 *
 * shouldSuppress() is asked at each press (for example: "not if the element
 * has an href by now"). tabindex() gives the value to put back.
 *
 * A press made by an assistive technology (a screen reader's "click",
 * isVirtualPress) is left alone: Chrome has already focused the element
 * (OnNativeClickAction focuses it before the press), and taking its tabindex
 * away would take that focus too; Firefox focuses it on this mousedown, as a
 * keyboard user's Tab would have.
 * Returns a function that removes the listener.
 */
export function preventMouseFocus(
  el: HTMLElement,
  shouldSuppress: () => boolean,
  tabindex: () => string | null
): () => void {
  let timer: any = null;
  const onDown = (event: Event) => {
    if (isVirtualPress(event) || !shouldSuppress() || !el.hasAttribute('tabindex')) {
      return;
    }
    // A press on a focusable descendant (a link inside) is left alone: the
    // browser focuses that descendant whatever the host's tabindex is.
    el.removeAttribute('tabindex');
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const value = tabindex();
      if (value !== null && !el.hasAttribute('tabindex')) {
        el.setAttribute('tabindex', value);
      }
    }, 0);
  };
  el.addEventListener('mousedown', onDown);
  return () => {
    el.removeEventListener('mousedown', onDown);
    if (timer !== null) {
      clearTimeout(timer);
      const value = tabindex();
      if (value !== null && !el.hasAttribute('tabindex')) {
        el.setAttribute('tabindex', value);
      }
    }
  };
}

/** setTimeout(0), then the next animation frame (or 100 ms where frames do not come). */
export function afterRender(fn: () => void): () => void {
  let done = false;
  let frame: any = null;
  let fallback: any = null;
  const run = () => {
    if (done) {
      return;
    }
    done = true;
    clearTimeout(fallback);
    if (frame !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(frame);
    }
    fn();
  };
  const timer = setTimeout(() => {
    if (typeof requestAnimationFrame !== 'undefined') {
      frame = requestAnimationFrame(run);
    }
    fallback = setTimeout(run, 100);
  }, 0);
  return () => {
    done = true;
    clearTimeout(timer);
    clearTimeout(fallback);
    if (frame !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(frame);
    }
  };
}
