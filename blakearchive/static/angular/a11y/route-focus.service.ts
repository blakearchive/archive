import { Injectable } from '@angular/core';
import { AnnouncerService } from './announcer.service';
import { afterRender, makeFocusTarget } from './focusable';
import { lastInputWasPointer, msSinceLastKey } from './input-modality';

/**
 * Focus on a change of page (WCAG 2.4.3), decision D6:
 *
 *   AppComponent, where it already decides that a navigation is a new page:
 *     this.routeFocus.pageChanged({ popstate: fromHistory, first: false });
 *
 * On a new page reached by a link or a search, focus goes to the start of the
 * content, <main id="main-content" tabindex="-1" class="a11y-focus-target">
 * (no ring, no scroll), so that Tab continues from there and a screen reader
 * starts reading the new page. Not on the first load, not on Back/Forward
 * (the browser restores the place), not more than 5 s after the last key press
 * (a page that redirects itself while loading), and not when the navigation came from a
 * mouse or finger press: on the AngularJS site focus stayed on the clicked
 * link, and moving it changes what is drawn (a:focus).
 */
@Injectable({
  providedIn: 'root'
})
export class RouteFocusService {
  private cancel: (() => void) | null = null;

  constructor(private announcer: AnnouncerService) {}

  /** A new page counts as reached from the keyboard only this soon after a key press. */
  static readonly KEY_WINDOW_MS = 5000;

  pageChanged(info: { popstate: boolean; first: boolean }): void {
    this.cancel?.();
    this.cancel = null;
    // Only right after a key press: a page that changes its own address while
    // it loads (/search?search=x becomes /search/?search=x) or later by itself
    // is not a page the visitor went to with the keyboard.
    if (info.first || info.popstate || lastInputWasPointer() || msSinceLastKey() > RouteFocusService.KEY_WINDOW_MS) {
      return;
    }
    this.cancel = afterRender(() => {
      this.cancel = null;
      this.focusMain();
    });
  }

  /** Focuses <main id="main-content"> without scrolling. Returns false when it is not there. */
  focusMain(opts: { preventScroll?: boolean } = { preventScroll: true }): boolean {
    const main = document.getElementById('main-content');
    if (!main) {
      return false;
    }
    makeFocusTarget(main);
    try {
      main.focus({ preventScroll: opts.preventScroll !== false });
    } catch (error) {
      main.focus();
    }
    return document.activeElement === main;
  }

  /** Sets the window title ("<title> | The William Blake Archive") and announces it. Optional for pages. */
  setPageTitle(title: string): void {
    const full = title ? `${title} | The William Blake Archive` : 'The William Blake Archive';
    document.title = full;
    this.announcer.announce(full);
  }
}
