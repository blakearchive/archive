import { Injectable } from '@angular/core';
import { AnnouncerService } from './announcer.service';
import { afterRender, isShown, makeFocusTarget } from './focusable';
import { installInputModality, lastInputWasPointer, msSinceLastKey } from './input-modality';

/**
 * Focus on a change of page (WCAG 2.4.3), decision D6:
 *
 *   AppComponent, where it already decides that a navigation is a new page:
 *     this.routeFocus.pageChanged({ popstate: fromHistory, first: false });
 *
 * On a new page reached by a link or a search, focus goes to the start of the
 * content, <main id="main-content" class="a11y-focus-target"> (tabindex="-1"
 * while it has focus; no ring, no scroll), so that Tab continues from there and a screen reader
 * starts reading the new page. Not on the first load, not on Back/Forward
 * (the browser restores the place), not more than 5 s after the last key press
 * (a page that redirects itself while loading), not when the navigation came from a
 * mouse or finger press (on the AngularJS site focus stayed on the clicked
 * link, and moving it changes what is drawn: a:focus), and not when focus is in
 * a text field (a search sent with Enter: the field keeps focus and its wider
 * focused look, as before).
 */
@Injectable({
  providedIn: 'root'
})
export class RouteFocusService {
  private cancel: (() => void) | null = null;

  constructor(private announcer: AnnouncerService) {
    // From the start of the page: the key or click that starts the first
    // navigation must already be seen.
    installInputModality();
  }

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
      // A search typed in a field and sent with Enter: focus stays in the
      // field, as on the AngularJS site. Moving it would also change what
      // everybody who searches sees (the banner field is wider while focused:
      // 171px, 68px without focus).
      if (RouteFocusService.inTextField()) {
        return;
      }
      this.focusMain();
    });
  }

  /** Focus is in a text field that is still shown (the visitor is typing there). */
  private static inTextField(): boolean {
    const active = document.activeElement as HTMLElement | null;
    if (!active || !active.isConnected) {
      return false;
    }
    const isField = active.matches('textarea, input:not([type]), input[type=text], input[type=search], input[type=email], input[type=number], input[type=url], input[type=tel], input[type=password]');
    return isField && isShown(active);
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
