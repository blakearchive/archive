import { Injectable, NgZone, inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs/operators';

/**
 * The thin progress bar under the banner that shows while the application is
 * waiting for the server. The AngularJS site used the angular-loading-bar
 * library (v0.9.0, static/js/angular-loading-bar) for this, configured with
 * no spinner and '.loading-bar-container' as the parent; this is that library
 * for Angular's HttpClient. The look comes from css/angular-loading-bar.css,
 * which is written for the markup and the ng-enter / ng-leave classes below.
 *
 * How it behaves:
 * - Nothing shows unless requests are still going 100 ms after the first one
 *   started, so quick answers cause no flicker.
 * - The bar starts at 2% and is set to the share of requests that have
 *   finished each time one starts or finishes. In between it creeps forward a
 *   little every 250 ms, more slowly the further it is, and never reaches the
 *   end by itself.
 * - When the last request finishes the bar runs to the end, stays for half a
 *   second and fades out.
 */
@Injectable({
  providedIn: 'root'
})
export class LoadingBarService {
  /** Requests must still be going after this long (ms) for the bar to show. */
  latencyThreshold = 100;
  /** Where the bar starts, as a share of the full width. */
  startSize = 0.02;
  /** The bar is added to the first element this matches, or to <body>. */
  parentSelector = '.loading-bar-container';

  /** How long the stylesheet's fade in and fade out take (350ms linear). */
  private readonly fadeTime = 350;

  private loadingBar: HTMLElement | null = null;
  private bar: HTMLElement | null = null;

  private started = false;
  private status = 0;

  // The interceptor's count of requests in the current burst.
  private reqsTotal = 0;
  private reqsCompleted = 0;

  private startTimeout: any;
  private incTimeout: any;
  private completeTimeout: any;
  private fadeTimeout: any;

  constructor(private zone: NgZone) {}

  /** A request has gone out. */
  requestStarted(): void {
    // The bar is drawn with timers and direct changes to its own elements;
    // none of it concerns Angular's change detection.
    this.zone.runOutsideAngular(() => {
      if (this.reqsTotal === 0) {
        this.startTimeout = setTimeout(() => this.start(), this.latencyThreshold);
      }
      this.reqsTotal++;
      this.set(this.reqsCompleted / this.reqsTotal);
    });
  }

  /** A request has ended: answered, failed or abandoned. */
  requestEnded(): void {
    this.zone.runOutsideAngular(() => {
      this.reqsCompleted++;
      if (this.reqsCompleted >= this.reqsTotal) {
        clearTimeout(this.startTimeout);
        this.complete();
        this.reqsCompleted = 0;
        this.reqsTotal = 0;
      } else {
        this.set(this.reqsCompleted / this.reqsTotal);
      }
    });
  }

  /** Puts the bar on the page at its starting size. */
  start(): void {
    clearTimeout(this.completeTimeout);

    // The bar is already showing.
    if (this.started) {
      return;
    }

    if (!this.loadingBar) {
      // <div id="loading-bar"><div class="bar"><div class="peg"></div></div></div>
      this.loadingBar = document.createElement('div');
      this.loadingBar.id = 'loading-bar';
      this.bar = document.createElement('div');
      this.bar.className = 'bar';
      const peg = document.createElement('div');
      peg.className = 'peg';
      this.bar.appendChild(peg);
      this.loadingBar.appendChild(this.bar);
    }

    const parent = document.querySelector(this.parentSelector) || document.body;
    this.started = true;
    this.enter(this.loadingBar, parent);
    this.set(this.startSize);
  }

  /** Sets the bar to a share of its full width (0 to 1) and keeps it creeping. */
  set(n: number): void {
    if (!this.started || !this.bar) {
      return;
    }
    this.bar.style.width = (n * 100) + '%';
    this.status = n;

    // Creep forward until the next real change, so the bar never looks stuck.
    clearTimeout(this.incTimeout);
    this.incTimeout = setTimeout(() => this.inc(), 250);
  }

  /** Moves the bar forward by a small random amount that shrinks towards the end. */
  inc(): void {
    if (this.status >= 1) {
      return;
    }

    let rnd = 0;
    const stat = this.status;
    if (stat >= 0 && stat < 0.25) {
      // Start out between 3 - 6% increments
      rnd = (Math.random() * (5 - 3 + 1) + 3) / 100;
    } else if (stat >= 0.25 && stat < 0.65) {
      // increment between 0 - 3%
      rnd = (Math.random() * 3) / 100;
    } else if (stat >= 0.65 && stat < 0.9) {
      // increment between 0 - 2%
      rnd = (Math.random() * 2) / 100;
    } else if (stat >= 0.9 && stat < 0.99) {
      // finally, increment it .5 %
      rnd = 0.005;
    } else {
      // after 99%, don't increment:
      rnd = 0;
    }

    this.set(this.status + rnd);
  }

  /** Runs the bar to the end, then takes it away half a second later. */
  complete(): void {
    this.set(1);

    clearTimeout(this.completeTimeout);
    this.completeTimeout = setTimeout(() => {
      if (this.loadingBar && this.loadingBar.parentNode) {
        this.leave(this.loadingBar);
      } else {
        this.reset();
      }
    }, 500);
  }

  /** How far along the bar is (0 to 1). */
  getStatus(): number {
    return this.status;
  }

  private reset(): void {
    this.status = 0;
    this.started = false;
  }

  /**
   * Adds the bar as the last child of its parent and fades it in, with the
   * classes ngAnimate's $animate.enter() put on it for the stylesheet.
   */
  private enter(element: HTMLElement, parent: Element): void {
    clearTimeout(this.fadeTimeout);
    element.classList.remove('ng-leave', 'ng-leave-active', 'ng-enter-active');
    element.classList.add('ng-enter');
    parent.appendChild(element);
    // Let the browser see the starting state before the transition begins.
    void element.offsetWidth;
    element.classList.add('ng-enter-active');
    this.fadeTimeout = setTimeout(() => {
      element.classList.remove('ng-enter', 'ng-enter-active');
    }, this.fadeTime);
  }

  /** Fades the bar out and removes it ($animate.leave()); then it can start again. */
  private leave(element: HTMLElement): void {
    clearTimeout(this.fadeTimeout);
    element.classList.remove('ng-enter', 'ng-enter-active');
    element.classList.add('ng-leave');
    void element.offsetWidth;
    element.classList.add('ng-leave-active');
    this.fadeTimeout = setTimeout(() => {
      element.remove();
      element.classList.remove('ng-leave', 'ng-leave-active');
      this.reset();
    }, this.fadeTime);
  }
}

/**
 * Tells the loading bar about every request made through HttpClient.
 * Registered in main.ts: provideHttpClient(withInterceptors([loadingBarInterceptor])).
 */
export const loadingBarInterceptor: HttpInterceptorFn = (request, next) => {
  const loadingBar = inject(LoadingBarService);
  loadingBar.requestStarted();
  // finalize also runs when the request is cancelled (the page that asked has
  // gone), so the count always comes back to zero and the bar cannot stick.
  return next(request).pipe(finalize(() => loadingBar.requestEnded()));
};
