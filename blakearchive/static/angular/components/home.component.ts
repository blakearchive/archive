import { Component, OnDestroy, OnInit } from '@angular/core';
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
 * The home page (AngularJS HomeController and home.html): six columns of
 * images of randomly chosen objects, which move at different speeds as the
 * page scrolls.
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
<div id="home" class="container-fluid main" style="max-height:80vh;" parallax>

    <div class="row">


        <div class="col-sm-2 col-xs-6 scroll-window" *ngFor="let colKey of columnKeys">
            <div id="scroll-wrapper" [style.margin-top]="columns[colKey].topOffset" class="scrolling">
                <span class="object-container" *ngFor="let work of worksByColumn[colKey]">
                      <a href="/copy/{{ work.bad_id }}?descId={{ work.desc_id }}">
                          <img class="lazy-load" src="/static/img/featured/{{ work.dbi }}.100.jpg">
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
    Random Sample of Objects from the Archive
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

  private destroy$ = new Subject<void>();

  constructor(
    private bds: BlakeDataService,
    private appState: ApplicationStateService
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
        },
        error: () => {}
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
