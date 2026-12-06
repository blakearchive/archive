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
 * set 100 ms later, so the same message said twice is read twice.
 */
@Injectable({
  providedIn: 'root'
})
export class AnnouncerService implements OnDestroy {
  /** How long after clearing the region the new text is set. */
  static readonly DELAY = 100;

  private region: HTMLElement | null = null;
  private timer: any = null;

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
    const region = this.ensureRegion();
    clearTimeout(this.timer);
    region.textContent = '';
    this.timer = setTimeout(() => {
      this.timer = null;
      region.setAttribute('aria-live', politeness);
      region.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
      region.textContent = message;
    }, AnnouncerService.DELAY);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.region) {
      this.region.textContent = '';
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
