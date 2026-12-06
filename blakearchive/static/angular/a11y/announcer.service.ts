import { Injectable, OnDestroy } from '@angular/core';

/**
 * Status messages for screen readers (WCAG 4.1.3):
 *
 *   this.announcer.announce('Added to Lightbox');
 *   this.announcer.announce('No results', 'assertive');
 *
 * On first use it puts one live region at the end of <body>, outside
 * <app-root>, so the inert attribute a modal puts on the page never silences
 * it:
 *   <div id="a11y-announcer" class="sr-only" role="status" aria-live="polite" aria-atomic="true">
 * (.sr-only: one pixel, clipped, nothing drawn.) The text is emptied first and
 * set 100 ms later, so the same message said twice is read twice. A message
 * that comes while another is still waiting for its 100 ms replaces it.
 *
 * The title of a new page (PageTitleService, decision D21) goes first:
 *
 *   this.announcer.announcePage('Search results for "tyger" | The William Blake Archive');
 *
 * A message still waiting when it comes, and the messages that come while it
 * waits and for PAGE_HOLD ms after it has been set (the new page's own: the
 * object shown, the search results), are said after it: the last of them,
 * PAGE_HOLD ms after the title, as one more change of the region. So the
 * region never changes again before a screen reader has taken the title, and
 * the page's own message is not lost.
 */
@Injectable({
  providedIn: 'root'
})
export class AnnouncerService implements OnDestroy {
  /** How long after clearing the region the new text is set. */
  static readonly DELAY = 100;
  /** How long a page title stays in the region before a message of the page replaces it. */
  static readonly PAGE_HOLD = 1000;

  private region: HTMLElement | null = null;
  private timer: any = null;
  /** The message waiting for its 100 ms. */
  private waiting: { message: string; politeness: 'polite' | 'assertive' } | null = null;
  /** A page title waiting for its 100 ms. */
  private pageTimer: any = null;
  /** Runs while a page title holds the region. */
  private holdTimer: any = null;
  /** The message to say after the page title. */
  private followUp: { message: string; politeness: 'polite' | 'assertive' } | null = null;

  private ensureRegion(): HTMLElement {
    if (this.region && this.region.isConnected) {
      return this.region;
    }
    let region = document.getElementById('a11y-announcer');
    if (!region) {
      region = document.createElement('div');
      region.id = 'a11y-announcer';
      region.className = 'sr-only';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.appendChild(region);
    }
    this.region = region;
    return region;
  }

  announce(message: string, politeness: 'polite' | 'assertive' = 'polite'): void {
    if (this.pageTimer !== null || this.holdTimer !== null) {
      // After the page title.
      this.followUp = { message, politeness };
      return;
    }
    this.say(message, politeness);
  }

  private say(message: string, politeness: 'polite' | 'assertive'): void {
    const region = this.ensureRegion();
    clearTimeout(this.timer);
    region.textContent = '';
    this.waiting = { message, politeness };
    this.timer = setTimeout(() => {
      this.timer = null;
      this.waiting = null;
      region.setAttribute('aria-live', politeness);
      region.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
      region.textContent = message;
    }, AnnouncerService.DELAY);
  }

  /** The title of the page the visitor has just gone to (politely), before anything else. */
  announcePage(title: string): void {
    const region = this.ensureRegion();
    if (this.waiting && this.pageTimer === null && this.holdTimer === null) {
      this.followUp = this.waiting;
    }
    clearTimeout(this.timer);
    this.timer = null;
    this.waiting = null;
    clearTimeout(this.pageTimer);
    clearTimeout(this.holdTimer);
    this.holdTimer = null;
    region.textContent = '';
    this.pageTimer = setTimeout(() => {
      this.pageTimer = null;
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('role', 'status');
      region.textContent = title;
      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        const next = this.followUp;
        this.followUp = null;
        if (next) {
          this.say(next.message, next.politeness);
        }
      }, AnnouncerService.PAGE_HOLD);
    }, AnnouncerService.DELAY);
  }

  /**
   * The visitor has gone on to another page: a page title not yet set is not
   * said, nor what was waiting to be said after a title.
   */
  cancelPage(): void {
    if (this.pageTimer !== null) {
      clearTimeout(this.pageTimer);
      this.pageTimer = null;
    }
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    this.followUp = null;
  }

  clear(): void {
    clearTimeout(this.timer);
    this.timer = null;
    this.waiting = null;
    this.cancelPage();
    if (this.region) {
      this.region.textContent = '';
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    clearTimeout(this.pageTimer);
    clearTimeout(this.holdTimer);
  }
}
