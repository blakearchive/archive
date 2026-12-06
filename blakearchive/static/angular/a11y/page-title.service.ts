import { Injectable, NgZone, OnDestroy, Optional } from '@angular/core';
import { Subscription } from 'rxjs';
import { AnnouncerService } from './announcer.service';
import { afterRender } from './focusable';
import { fullTitle, pageWords, parseAddress } from './page-title';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';

/**
 * The window title of every page (WCAG 2.4.2, decision D21), set in this one
 * place. The words: a11y/page-title.ts. AppComponent tells this service of
 * each navigation; the pages feed it through what they already keep (the
 * application state and BlakeDataService), so the title is worked out again
 * whenever Angular has finished a turn (NgZone.onStable: after a navigation,
 * a click, a key, an answer from the server), the moment the banner is drawn
 * again too. document.title is written only when the text changes.
 *
 * Announcing (a screen reader reads the title by itself only on a full page
 * load; a change of page in this application is silent unless it speaks):
 *
 * - The title is announced once after each navigation to another page: by a
 *   link, a search, the browser's Back and Forward. Not on the first load
 *   (the screen reader reads the page anyway). Not when the title is the same
 *   as before the navigation.
 * - Not while the words are still those of a page whose data has not arrived
 *   ("Work"): only once they are final, so a title that arrives in two steps
 *   is said once, complete. If they are not final after FALLBACK_MS (the data
 *   never came), the words there are said.
 * - Not for a page the visitor has already left: the next navigation cancels
 *   what is still waiting.
 * - A step from one object of a copy (or "show me" window) to another, which
 *   changes ?descId= in the address, changes the title without announcing it:
 *   the copy page says which object is shown itself ("Object 2 of 8: ...").
 *   So does any other change of the query alone, except a new search and
 *   another sub-page of a static page (?p=), which are other pages.
 *
 * Order: the title is handed to the announcer after the next rendering
 * (afterRender), so after the focus move to <main> of decision D6, which
 * RouteFocusService makes in the rendering after the navigation; the
 * announcer then sets it 100 ms later, so focus is spoken first, then the
 * title. Messages of the new page (the object shown, "Searching", the search
 * results) are said after the title (AnnouncerService.announcePage).
 */
@Injectable({
  providedIn: 'root'
})
export class PageTitleService implements OnDestroy {
  /** How long a navigation waits for its final words before the words there are announced. */
  static readonly FALLBACK_MS = 8000;

  /** The address shown (null before the first navigation). */
  private url: string | null = null;
  /** Path and query of that address, without its #name. */
  private address = '';
  /** The title the visitor saw before the navigation that is waiting to be announced. */
  private before: string | null = null;
  private fallbackTimer: any = null;
  private cancelAnnounce: (() => void) | null = null;
  /** Once the words for this address were final, provisional words do not replace them (no flicker). */
  private finalFor: string | null = null;
  private stable: Subscription | null = null;

  constructor(
    private appState: ApplicationStateService,
    private bds: BlakeDataService,
    private announcer: AnnouncerService,
    @Optional() private zone?: NgZone
  ) {
    if (zone) {
      this.stable = zone.onStable.subscribe(() => this.update());
    }
  }

  /** Runs fn outside Angular, so that its timers start no change detection. */
  private outside<T>(fn: () => T): T {
    return this.zone ? this.zone.runOutsideAngular(fn) : fn();
  }

  /**
   * A navigation has ended (NavigationEnd, urlAfterRedirects). first: the
   * first navigation of this window (the page was loaded).
   */
  navigated(url: string, info: { first: boolean }): void {
    const address = url.split('#')[0].replace(/\/+(?=\?|$)/, '') || '/';
    const previous = this.url === null ? null : this.address;
    const route = parseAddress(address);
    const samePlace = previous !== null && (address === previous ||
      // Only the query changed: ?descId= of a copy page, a "show me" window or
      // a work in preview (another object, or the page completing its own
      // address) is the same page. A new search, and another sub-page of a
      // static page (?p=), are other pages.
      (route.path === parseAddress(previous).path && route.kind !== 'search' && route.kind !== 'static'));
    this.url = url;
    this.address = address;
    if (!samePlace) {
      // Another page: whatever still waits to be said about the one left goes.
      this.stopWaiting();
      this.finalFor = null;
      if (!info.first) {
        this.before = document.title;
        this.outside(() => {
          this.fallbackTimer = setTimeout(() => {
            this.fallbackTimer = null;
            this.release(document.title);
          }, PageTitleService.FALLBACK_MS);
        });
      }
    }
    this.update();
  }

  /** Works the title out again and writes it when it changed; announces it once it is final. */
  update(): void {
    if (this.url === null) {
      return;
    }
    const words = pageWords({ url: this.url, state: this.appState.getCurrentState(), data: this.bds.blakeData || {} });
    const title = fullTitle(words.words);
    if (words.final) {
      this.finalFor = this.address;
    } else if (this.finalFor === this.address) {
      // The data of this page is being replaced by the page itself (another
      // copy chosen in Reading Mode is loaded before the address changes):
      // the title stays until the new words are final.
      return;
    }
    if (document.title !== title) {
      document.title = title;
    }
    if (words.final) {
      this.release(title);
    }
  }

  /** The navigation's title is final (or will not become so): announce it, unless it is what stood before. */
  private release(title: string): void {
    if (this.before === null) {
      return;
    }
    const before = this.before;
    this.before = null;
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
    if (title === before) {
      return;
    }
    this.cancelAnnounce?.();
    this.cancelAnnounce = this.outside(() => afterRender(() => {
      this.cancelAnnounce = null;
      this.announcer.announcePage(title);
    }));
  }

  private stopWaiting(): void {
    this.before = null;
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
    this.cancelAnnounce?.();
    this.cancelAnnounce = null;
    this.announcer.cancelPage();
  }

  ngOnDestroy(): void {
    this.stopWaiting();
    this.stable?.unsubscribe();
  }
}
