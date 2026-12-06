import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ParallaxDirective } from '../directives/parallax.directive';

/**
 * Puts each featured work into a column of the home page, three to a column,
 * in the order they arrived. A work whose copy has already been placed gets no
 * column and is not shown. (AngularJS HomeController, getFeaturedWorks().then.)
 */
export function assignColumns(works: any[]): any[] {
  let inColumn = 0;
  let column = 1;
  const used: string[] = [];

  works.forEach(work => {
    // The byte sequence of "ö" read as Latin-1, as it is stored for this title.
    if (work.title === 'LaocoÃ¶n') {
      work.title = 'Laocoön';
    }
    if (used.indexOf(work.bad_id) === -1) {
      used.push(work.bad_id);
      work.column = column;
      if (++inColumn === 3) {
        ++column;
        inColumn = 0;
      }
    }
  });

  return works;
}

/**
 * The works of one column, as the template's AngularJS filter chose them:
 *
 *   work in home.featured_works | filter: { column: colKey }
 *
 * That filter compares as text and accepts a partial match, so column "1"
 * would also take the works of columns 10, 11 ... if there were ever that
 * many. Works without a column match nothing.
 */
export function worksInColumn(works: any[], columnKey: string): any[] {
  return works.filter(work =>
    work.column !== undefined && work.column !== null &&
    String(work.column).toLowerCase().indexOf(columnKey.toLowerCase()) !== -1
  );
}

/**
 * How fast each of the six columns moves by itself, in pixels a second. They
 * differ, as the columns' speeds differ when the page scrolls.
 */
export const DRIFT_SPEEDS = [13, 17, 11, 19, 14, 16];

/**
 * How a column moves between its two ends: nearly evenly (at most a quarter
 * faster than its average, half way), slowing to a stop at each end. The two
 * numbers are the x values of the stylesheet's cubic-bezier(x1, 0, x2, 1).
 */
const DRIFT_CURVE = [0.2, 0.8];
export const DRIFT_EASING = 'cubic-bezier(' + DRIFT_CURVE[0] + ', 0, ' + DRIFT_CURVE[1] + ', 1)';

/** A column that has less than this hidden, in pixels, stays where it is. */
const LEAST_TRAVEL = 40;

/**
 * The share of its time after which a movement on that curve has covered the
 * given share of its way. Used to start a column's movement at the place where
 * the column already stands, instead of jumping to one end of it.
 */
export function timeOnDriftCurve(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  // On the curve the way covered is 3s² - 2s³, which rises steadily from 0 to
  // 1: find s by halving, then read the time at that s.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const s = (low + high) / 2;
    if (3 * s * s - 2 * s * s * s < p) {
      low = s;
    } else {
      high = s;
    }
  }
  const s = (low + high) / 2;
  const r = 1 - s;
  return 3 * r * r * s * DRIFT_CURVE[0] + 3 * r * s * s * DRIFT_CURVE[1] + s * s * s;
}

/**
 * The home page (AngularJS HomeController and home.html): six columns of
 * images of randomly chosen objects, which move at different speeds as the
 * page scrolls.
 *
 * Not in the AngularJS site: the columns also move by themselves. Each column
 * is about twice as tall as the window it shows through, and the page hardly
 * scrolls, so half of every column was never seen. Each column now travels
 * slowly up until its last image is in full view and down again until its
 * first is, at its own speed, so that every image passes through the window
 * whole. The movement stops while the pointer or the keyboard focus is on the
 * images, and with the Pause button beside the caption; it does not start at
 * all for a visitor who has asked their system for reduced motion, or where
 * the columns are not side by side (narrow windows).
 *
 * For keyboard and screen-reader users (plan unit A, item A8): each object
 * had two links to the same page, the image (no text alternative) and the
 * caption. The image link is now out of the Tab order and hidden from screen
 * readers (tabindex -1, aria-hidden; the image alt=""), so each object is one
 * stop, named by its caption, which shows on keyboard focus (css/a11y.css).
 * The Pause button is named by its visible text alone ("Pause" / "Resume").
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, ParallaxDirective],
  // The page stands where AngularJS had <div ng-view>, a block: the caption
  // under the images is placed differently inside an inline element.
  host: { style: 'display: block' },
  // The white space of the AngularJS template is kept between the inline elements.
  preserveWhitespaces: true,
  template: `
<div id="home" class="container-fluid main" style="max-height:80vh;" parallax (mouseenter)="hold(true)" (mouseleave)="hold(false)" (focusin)="hold(true)" (focusout)="hold(false)">

    <div class="row">


        <div class="col-sm-2 col-xs-6 scroll-window" *ngFor="let colKey of columnKeys">
            <div id="scroll-wrapper" [style.margin-top]="columns[colKey].topOffset" class="scrolling">
                <span class="object-container" *ngFor="let work of worksByColumn[colKey]">
                      <a href="/copy/{{ work.bad_id }}?descId={{ work.desc_id }}" tabindex="-1" aria-hidden="true">
                          <img class="lazy-load" alt="" src="/static/img/featured/{{ work.dbi }}.100.jpg" (load)="imageSettled()" (error)="imageSettled()">
                      </a>
                      <a href="/copy/{{ work.bad_id }}?descId={{ work.desc_id }}">
                          <span class="object-description">
                                <span class="category">{{ work.title }}</span><div class="clearfix"></div><span class="object-no text-capitalize"><span class="copy-object">{{ work.byline }}</span></span>
                          </span>
                      </a>
                </span>
            </div>
        </div>
    </div>
</div>
<div style="margin-top: -22px; width: 324px; position: relative; display:table-caption; z-index:20; background:rgba(26, 138, 189, 0.85); font-size:16px; color:rgba(255, 255, 255, 0.9); padding-left:3px; padding-right:3px">
    Random Sample of Objects from the Archive<button *ngIf="moving" type="button" (click)="togglePause()" style="position:absolute; left:100%; top:0; height:100%; margin-left:2px; border:0; white-space:nowrap; background:rgba(26, 138, 189, 0.85); font-size:13px; color:rgba(255, 255, 255, 0.9); padding:0 8px">{{ paused ? 'Resume' : 'Pause' }}</button>
  </div>
  `
})
export class HomeComponent implements OnInit, OnDestroy {
  /** Top margin of each column; scrolling the page changes them at different rates. */
  columns: { [key: string]: { topOffset: string } } = {
    1: { topOffset: '-90px' },
    2: { topOffset: '-20px' },
    3: { topOffset: '-90px' },
    4: { topOffset: '-20px' },
    5: { topOffset: '-90px' },
    6: { topOffset: '-20px' }
  };
  columnKeys = Object.keys(this.columns);

  featured_works: any[] = [];
  /** The featured works of each column, by column key. */
  worksByColumn: { [key: string]: any[] } = {};

  /** True while the columns have a movement of their own (the Pause button shows). */
  moving = false;
  /** The visitor has pressed Pause. */
  paused = false;

  /** One running movement for each column that has something hidden. */
  private drift: Animation[] = [];
  /** The pointer or the keyboard focus is on the images. */
  private held = false;
  /** The images have arrived, so the columns have their full height. */
  private imagesReady = false;
  private settledImages = 0;
  private readyTimer: any;
  /**
   * The page has been left, or built again for a new query (BlakeRouteReuseStrategy
   * in main.ts): nothing of this instance may start moving any more.
   */
  private destroyed = false;

  private destroy$ = new Subject<void>();

  constructor(
    private bds: BlakeDataService,
    private appState: ApplicationStateService,
    private host: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    // The home page opens with the works menu showing and the
    // latest-publication notice in the banner.
    //
    // The AngularJS controller also selected a work here
    // (bds.setSelectedWork("bb208")). That was for an earlier form of the
    // banner notice, which showed the title of the latest published work and
    // opened its information overlay. The notice is now fixed text linking to
    // the "What's New?" page, nothing on the home page reads the selected
    // work, and every other page selects its own, so it is not done here.
    // If the notice goes back to naming a work, select that work again.
    this.appState.updateState({
      showOverlay: false,
      worksNavState: true,
      showWorkTitle: 'home',
      help: 'home'
    });

    this.appState.on<{ offset: number }>('scroll::scroll')
      .pipe(takeUntil(this.destroy$))
      .subscribe(scroll => {
        this.columns[1].topOffset = (-90 - (scroll.offset * 0.2)) + 'px';
        this.columns[2].topOffset = (-20 - (scroll.offset * 0.4)) + 'px';
        this.columns[3].topOffset = (-90 - (scroll.offset * 0.14)) + 'px';
        this.columns[4].topOffset = (-20 - (scroll.offset * 0.4)) + 'px';
        this.columns[5].topOffset = (-90 - (scroll.offset * 0.5)) + 'px';
        this.columns[6].topOffset = (-20 - (scroll.offset * 0.3)) + 'px';
      });

    // When the request fails the service reports it and the columns stay empty.
    this.bds.getFeaturedWorks()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results: any[]) => {
          this.featured_works = assignColumns(results || []);
          this.columnKeys.forEach(key => {
            this.worksByColumn[key] = worksInColumn(this.featured_works, key);
          });
          // The columns start to move once their images are in; an image that
          // neither arrives nor fails does not hold the others up for long.
          this.readyTimer = setTimeout(() => this.imagesAreReady(), 6000);
        },
        error: () => {}
      });

    // The columns' heights and the window they show through change with the
    // size of the browser window: the movement is worked out again.
    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.imagesReady) {
          this.startDrift();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    clearTimeout(this.readyTimer);
    this.stopDrift();
    this.moving = false;
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** An image of the sample has arrived, or has failed to. */
  imageSettled(): void {
    this.settledImages++;
    const shown = this.columnKeys.reduce((count, key) => count + (this.worksByColumn[key] || []).length, 0);
    if (shown > 0 && this.settledImages >= shown) {
      this.imagesAreReady();
    }
  }

  /** The pointer or the keyboard focus has come onto the images, or left them. */
  hold(on: boolean): void {
    this.held = on;
    this.applyPlayState();
  }

  /** The Pause button beside the caption. */
  togglePause(): void {
    this.paused = !this.paused;
    this.applyPlayState();
  }

  private imagesAreReady(): void {
    clearTimeout(this.readyTimer);
    if (!this.imagesReady) {
      this.imagesReady = true;
      this.startDrift();
    }
  }

  private applyPlayState(): void {
    this.drift.forEach(movement => (this.held || this.paused ? movement.pause() : movement.play()));
  }

  /** Whether this visitor, in this window, is to see the columns move by themselves. */
  private motionWanted(): boolean {
    const reduced = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Below 768 px the stylesheet stacks the columns in pairs.
    return !reduced && window.innerWidth >= 768;
  }

  /**
   * Sets each column moving between the place where its first image is in
   * full view and the place where its last one is. A column starts from where
   * it stands, going up, so nothing jumps when the movement begins.
   */
  private startDrift(): void {
    this.stopDrift();
    const root = this.host?.nativeElement;
    if (this.destroyed) {
      this.moving = false;
      return;
    }
    const home = root?.querySelector<HTMLElement>('#home');
    if (!root || !home || typeof home.animate !== 'function' || !this.motionWanted()) {
      this.moving = false;
      return;
    }

    const frame = home.getBoundingClientRect();
    root.querySelectorAll<HTMLElement>('.scrolling').forEach((column, index) => {
      const box = column.getBoundingClientRect();
      // How far down the column can go before its top edge shows, and how far
      // up before its bottom edge does.
      const down = Math.max(0, frame.top - box.top);
      const up = Math.min(0, frame.bottom - box.bottom);
      const travel = down - up;
      if (travel < LEAST_TRAVEL) {
        return;
      }

      const duration = travel / DRIFT_SPEEDS[index % DRIFT_SPEEDS.length] * 1000;
      const movement = column.animate(
        [{ transform: 'translateY(' + down + 'px)' }, { transform: 'translateY(' + up + 'px)' }],
        { duration, iterations: Infinity, direction: 'alternate', easing: DRIFT_EASING }
      );
      movement.currentTime = duration * timeOnDriftCurve(down / travel);
      if (this.held || this.paused) {
        movement.pause();
      }
      this.drift.push(movement);
    });
    this.moving = this.drift.length > 0;
  }

  private stopDrift(): void {
    this.drift.forEach(movement => movement.cancel());
    this.drift = [];
  }
}
