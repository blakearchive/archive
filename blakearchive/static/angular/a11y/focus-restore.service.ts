import { Injectable } from '@angular/core';
import { afterRender, canTakeFocus, isShown, makeFocusTarget, resolveElement } from './focusable';
import { lastInputWasPointer } from './input-modality';

type Target = HTMLElement | string | null | undefined;

export interface RestoreOptions {
  preventScroll?: boolean;
  /** Also when the last input was a mouse or finger press (default false). */
  evenAfterPointer?: boolean;
}

/**
 * Puts keyboard focus somewhere sensible when the page has rebuilt or removed
 * the element that had it (WCAG 2.4.3):
 *
 *   const key = this.focusRestore.keyOfFocused();     // before pageKey++
 *   this.pageKey++;
 *   this.focusRestore.restoreByKey(key, () => document.querySelector('#main-image-link'));
 *
 *   this.focusRestore.focusIfLost('#object-view .carousel-control.right');
 *
 * Elements that cannot take focus (a heading, a region) get tabindex="-1" and
 * the class a11y-focus-target (drawn without a ring) when they are focused.
 *
 * Mouse users: focusIfLost() and restoreByKey() do nothing when the last input
 * was a mouse or finger press (pass { evenAfterPointer: true } to override).
 * On the AngularJS site focus stayed on <body> after such a click, and moving
 * it could change what is drawn (a:focus). focus() is unconditional: call it
 * only after a keyboard action (keyboardInitiated(), or a click event for
 * which isKeyboardLikeClick() is true: detail 0, or a screen reader's click).
 * A screen reader's press counts as a key here (see input-modality.ts).
 */
@Injectable({
  providedIn: 'root'
})
export class FocusRestoreService {
  /** True when the last input was a key, not a mouse or finger press. */
  keyboardInitiated(): boolean {
    return !lastInputWasPointer();
  }

  /** fn after Angular has rendered: setTimeout(0), then the next animation frame. */
  afterRender(fn: () => void): void {
    afterRender(fn);
  }

  /** Focuses the target now (an element or a selector), whatever has focus. */
  focus(target: Target, opts: { preventScroll?: boolean } = {}): boolean {
    const el = resolveElement(target);
    if (!el || !el.isConnected) {
      return false;
    }
    if (!canTakeFocus(el)) {
      makeFocusTarget(el);
    }
    try {
      el.focus({ preventScroll: !!opts.preventScroll });
    } catch (error) {
      el.focus();
    }
    return document.activeElement === el;
  }

  /**
   * After render, focuses the target only if focus is lost: on <body>, on an
   * element that has left the page, or on one that is no longer shown. Focus
   * the visitor put somewhere else is never taken away.
   */
  focusIfLost(target: Target | (() => HTMLElement | null), opts: RestoreOptions = {}): void {
    if (lastInputWasPointer() && !opts.evenAfterPointer) {
      return;
    }
    this.afterRender(() => {
      if (!this.isLost()) {
        return;
      }
      const el = typeof target === 'function' ? target() : resolveElement(target);
      if (el) {
        this.focus(el, opts);
      }
    });
  }

  /** The data-a11y-key of the focused element or its nearest ancestor that has one. */
  keyOfFocused(): string | null {
    const active = document.activeElement;
    if (!active || active === document.body) {
      return null;
    }
    return active.closest('[data-a11y-key]')?.getAttribute('data-a11y-key') ?? null;
  }

  /**
   * After a rebuild: if focus is lost, focuses [data-a11y-key="key"] when it
   * is there (and shown), else fallback(). Does nothing when focus is not lost.
   */
  restoreByKey(key: string | null, fallback?: () => HTMLElement | null, opts: RestoreOptions = {}): void {
    if (lastInputWasPointer() && !opts.evenAfterPointer) {
      return;
    }
    this.afterRender(() => {
      if (!this.isLost()) {
        return;
      }
      let el: HTMLElement | null = null;
      if (key !== null && key !== undefined) {
        el = Array.from(document.querySelectorAll<HTMLElement>(`[data-a11y-key="${cssEscape(key)}"]`)).find(isShown) || null;
      }
      el = el || fallback?.() || null;
      if (el) {
        this.focus(el, opts);
      }
    });
  }

  /** Focus is lost when it is on <body> or nowhere, or on an element that has left the page or is not shown. */
  isLost(): boolean {
    const active = document.activeElement as HTMLElement | null;
    if (!active || active === document.body || active === document.documentElement) {
      return true;
    }
    return !active.isConnected || !isShown(active);
  }
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}
