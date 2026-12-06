import { canTakeFocus, focusableIn, isShown, makeFocusTarget, resolveElement } from './focusable';
import { installInputModality } from './input-modality';

export { focusableIn } from './focusable';

/**
 * Keeps keyboard focus inside a container (a dialog, an overlay) while it is
 * open:
 *
 *   const trap = trapFocus(modal, { initialFocus: '.modal-title', inert: ['app-root'], onEscape: close });
 *   ...
 *   trap.deactivate();            // focus goes back to what had it before
 *
 * - Focus moves to initialFocus (an element, or a selector looked up inside the
 *   container). Without one: the first [data-a11y-autofocus], else the first
 *   h1-h4 or .modal-title, else the first focusable element, else the container.
 *   A target that cannot take focus gets tabindex="-1" and the class
 *   a11y-focus-target (drawn without a ring).
 * - Tab on the last focusable element goes to the first, Shift+Tab on the first
 *   to the last (wrapTab, default true). Focus that is outside the container
 *   when Tab is pressed comes back to its first (Shift+Tab: last) element.
 * - Escape calls onEscape and goes no further (no drop-down or other listener
 *   behind the dialog sees it).
 * - inert: these elements (or selectors) get the inert attribute while the
 *   trap is active (only those that did not have it already).
 * - Traps are kept on a stack: only the topmost one handles keys.
 * - deactivate() takes inert away, then focuses returnFocus (default: the
 *   element that had focus when the trap started) if it is still in the page
 *   and shown, else fallbackFocus(). It does this at once, not after a fade.
 *   deactivate({ restoreFocus: false }) leaves focus alone.
 * - sentinels: true puts an invisible focusable element at each end of the
 *   container, so that Tab leaving an embedded frame (the YouTube player in
 *   the help pages) comes back into the container.
 */
export interface TrapOptions {
  initialFocus?: HTMLElement | string | null;
  returnFocus?: HTMLElement | null;
  fallbackFocus?: () => HTMLElement | null;
  inert?: Array<HTMLElement | string>;
  onEscape?: (event: KeyboardEvent) => void;
  wrapTab?: boolean;
  sentinels?: boolean;
  /** Focus the initial element at once (default true). False: call focusInitial() yourself. */
  focusOnActivate?: boolean;
  /**
   * Do not make the inert elements inert yet; applyInert() does it (default false). For a dialog opened
   * with a mouse: inert content changes where a mouse press starts a text selection (the second press of a
   * double click that opened it), so the page behind is made inert only once the keyboard is used in it.
   */
  deferInert?: boolean;
}

export interface FocusTrapHandle {
  /** Moves focus to the initial element again (for example once late content is in). */
  focusInitial(): void;
  /** Makes the inert elements inert now (once; for deferInert). */
  applyInert(): void;
  deactivate(opts?: { restoreFocus?: boolean }): void;
  /** True until deactivate() has been called. */
  readonly active: boolean;
}

interface Trap {
  container: HTMLElement;
  options: TrapOptions;
}

const stack: Trap[] = [];
/** How many active traps made each element inert. */
const inertCount = new Map<HTMLElement, number>();
let listening = false;

/**
 * The topmost trap whose container is still in the page. A container taken
 * out of the page without its trap being ended (a page rebuilt around it)
 * must not keep Tab and Escape: Tab would have nowhere to go.
 */
function top(): Trap | undefined {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].container.isConnected) {
      return stack[i];
    }
  }
  return undefined;
}

function onKeydown(event: KeyboardEvent): void {
  const trap = top();
  if (!trap) {
    return;
  }
  if (event.key === 'Escape' || event.key === 'Esc') {
    if (trap.options.onEscape) {
      event.stopPropagation();
      event.preventDefault();
      trap.options.onEscape(event);
    }
    return;
  }
  if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }
  if (trap.options.wrapTab === false) {
    return;
  }
  const { container } = trap;
  const items = focusableIn(container).filter(el => !el.hasAttribute('data-a11y-sentinel'));
  const active = document.activeElement as HTMLElement | null;
  if (!items.length) {
    event.preventDefault();
    focusEl(makeFocusTarget(container));
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const inside = !!active && container.contains(active);
  if (!inside) {
    event.preventDefault();
    focusEl(event.shiftKey ? last : first);
  } else if (event.shiftKey && (active === first || active === container || precedes(active, first))) {
    // Also from an element before the first Tab stop (the title focused with
    // tabindex="-1" at the top): the browser would go to the page behind.
    event.preventDefault();
    focusEl(last);
  } else if (!event.shiftKey && (active === last || precedes(last, active))) {
    // Also from an element after the last Tab stop (a script-focused target
    // at the bottom, or the container itself when its stops come first).
    event.preventDefault();
    focusEl(first);
  }
}

/** True when a comes before b in document order and does not contain it. */
function precedes(a: Node, b: Node): boolean {
  return a !== b && !a.contains(b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function focusEl(el: HTMLElement | null, preventScroll = false): void {
  if (!el) {
    return;
  }
  try {
    el.focus({ preventScroll });
  } catch (error) {
    el.focus();
  }
}

function listen(): void {
  if (!listening) {
    document.addEventListener('keydown', onKeydown, true);
    listening = true;
  }
}

function unlistenIfIdle(): void {
  if (listening && !stack.length) {
    document.removeEventListener('keydown', onKeydown, true);
    listening = false;
  }
}

/**
 * Where focusInitial() puts focus: initialFocus (an element, or a selector
 * inside), else the first [data-a11y-autofocus], else the first shown h1-h4
 * or .modal-title, else the first Tab stop, else the container. (The target
 * may not be focusable yet: focusInitial() makes it a focus target.)
 */
export function initialFocusTarget(container: HTMLElement, initial?: TrapOptions['initialFocus']): HTMLElement {
  return initialTarget(container, initial);
}

function initialTarget(container: HTMLElement, initial: TrapOptions['initialFocus']): HTMLElement {
  const given = resolveElement(initial as any, container);
  if (given) {
    return given;
  }
  const auto = container.querySelector<HTMLElement>('[data-a11y-autofocus]');
  if (auto) {
    return auto;
  }
  const heading = Array.from(container.querySelectorAll<HTMLElement>('h1, h2, h3, h4, .modal-title')).find(isShown);
  if (heading) {
    return heading;
  }
  return focusableIn(container).filter(el => !el.hasAttribute('data-a11y-sentinel'))[0] || container;
}

function makeSentinel(onFocus: () => void): HTMLElement {
  const sentinel = document.createElement('span');
  sentinel.setAttribute('tabindex', '0');
  // No aria-hidden: a focusable element inside aria-hidden is an error to
  // automated checkers (axe aria-hidden-focus). It is empty and has no role,
  // so screen readers have nothing to read in it, and focus that reaches it
  // moves on at once.
  sentinel.setAttribute('data-a11y-sentinel', '');
  // Takes no room and is never drawn (the .sr-only pattern, written out so it
  // does not depend on the stylesheet).
  sentinel.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;margin:-1px;padding:0;' +
    'overflow:hidden;clip:rect(0,0,0,0);border:0;white-space:nowrap;';
  sentinel.addEventListener('focus', onFocus);
  return sentinel;
}

export function trapFocus(container: HTMLElement, options: TrapOptions = {}): FocusTrapHandle {
  installInputModality();
  const trap: Trap = { container, options };
  const returnTo = options.returnFocus !== undefined
    ? options.returnFocus
    : (document.activeElement && document.activeElement !== document.body ? document.activeElement as HTMLElement : null);

  // Inert: only elements that are not already inert and do not hold the container.
  const inerted: HTMLElement[] = [];
  let inertApplied = false;
  const applyInert = () => {
    if (inertApplied) {
      return;
    }
    inertApplied = true;
    for (const entry of options.inert || []) {
      const elements = typeof entry === 'string'
        ? Array.from(document.querySelectorAll<HTMLElement>(entry))
        : [entry];
      for (const el of elements) {
        if (!el || el.contains(container) || inerted.includes(el)) {
          continue;
        }
        const count = inertCount.get(el) || 0;
        if (count === 0 && el.hasAttribute('inert')) {
          // Inert for another reason: not ours to take away.
          continue;
        }
        inertCount.set(el, count + 1);
        el.setAttribute('inert', '');
        inerted.push(el);
      }
    }
  };
  if (!options.deferInert) {
    applyInert();
  }

  const sentinels: HTMLElement[] = [];
  if (options.sentinels) {
    const toFirst = () => focusEl(focusableIn(container).filter(el => !el.hasAttribute('data-a11y-sentinel'))[0] || makeFocusTarget(container));
    const toLast = () => {
      const items = focusableIn(container).filter(el => !el.hasAttribute('data-a11y-sentinel'));
      focusEl(items[items.length - 1] || makeFocusTarget(container));
    };
    // Reaching the start one from outside means Shift+Tab came in from after: go to the last.
    const start = makeSentinel(toLast);
    const end = makeSentinel(toFirst);
    container.insertBefore(start, container.firstChild);
    container.appendChild(end);
    sentinels.push(start, end);
  }

  stack.push(trap);
  listen();

  let active = true;
  const handle: FocusTrapHandle = {
    get active() {
      return active;
    },
    focusInitial(): void {
      if (!active) {
        return;
      }
      const target = initialTarget(container, options.initialFocus);
      if (!canTakeFocus(target)) {
        makeFocusTarget(target);
      }
      focusEl(target);
    },
    applyInert(): void {
      if (active) {
        applyInert();
      }
    },
    deactivate(opts: { restoreFocus?: boolean } = {}): void {
      if (!active) {
        return;
      }
      active = false;
      const index = stack.indexOf(trap);
      if (index >= 0) {
        stack.splice(index, 1);
      }
      unlistenIfIdle();
      for (const el of inerted) {
        const count = (inertCount.get(el) || 1) - 1;
        if (count <= 0) {
          inertCount.delete(el);
          el.removeAttribute('inert');
        } else {
          inertCount.set(el, count);
        }
      }
      sentinels.forEach(sentinel => sentinel.remove());
      if (opts.restoreFocus === false) {
        return;
      }
      if (returnTo && returnTo.isConnected && isShown(returnTo)) {
        focusEl(returnTo);
        if (document.activeElement === returnTo) {
          return;
        }
      }
      const fallback = options.fallbackFocus?.();
      if (fallback) {
        if (!canTakeFocus(fallback)) {
          makeFocusTarget(fallback);
        }
        focusEl(fallback);
      }
    }
  };

  if (options.focusOnActivate !== false) {
    handle.focusInitial();
  }
  return handle;
}

/** For unit tests: how many traps are active. */
export function activeTrapCount(): number {
  return stack.length;
}
