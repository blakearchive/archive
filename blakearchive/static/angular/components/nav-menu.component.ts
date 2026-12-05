import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';
import { BlakeDataService } from '../services/blake-data.service';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';

/** What the menu needs to know about a work (or an exhibition, listed like one). */
interface MenuWork {
  bad_id: string;
  menuTitle: string;
  medium: string;
  image?: string;
  composition_date_string?: string;
  composition_date_value?: any;
}

interface MenuLists {
  illuminated_books: MenuWork[];
  book_illustration_designed_engraved: MenuWork[];
  book_illustration_designed: MenuWork[];
  book_illustration_engraved: MenuWork[];
  prints_designed_engraved: MenuWork[];
  prints_designed: MenuWork[];
  prints_engraved: MenuWork[];
  prints_drawings: MenuWork[];
  drawings_paintings: MenuWork[];
  drawings_pencil: MenuWork[];
  drawings_pen: MenuWork[];
  drawings_monochrome: MenuWork[];
  drawings_wc: MenuWork[];
  manuscripts_annotations: MenuWork[];
  manuscripts_manuscripts: MenuWork[];
  manuscripts_lettersandreceipts: MenuWork[];
  manuscripts_typographic: MenuWork[];
  exhibits: MenuWork[];
  previews: MenuWork[];
}

/** Which list a work goes in, by its medium code. Other mediums are not listed. */
const LIST_FOR_MEDIUM: { [medium: string]: keyof MenuLists } = {
  exhibit: 'exhibits',
  preview: 'previews',
  illbk: 'illuminated_books',
  comb: 'book_illustration_designed_engraved',
  comdes: 'book_illustration_designed',
  comeng: 'book_illustration_engraved',
  spb: 'prints_designed_engraved',
  spdes: 'prints_designed',
  speng: 'prints_engraved',
  cprint: 'prints_drawings',
  mono: 'drawings_monochrome',
  paint: 'drawings_paintings',
  pen: 'drawings_pen',
  penink: 'drawings_pen',
  penc: 'drawings_pencil',
  wc: 'drawings_wc',
  ann: 'manuscripts_annotations',
  annotations: 'manuscripts_annotations',
  ms: 'manuscripts_manuscripts',
  ltr: 'manuscripts_lettersandreceipts',
  te: 'manuscripts_typographic'
};

/** An exhibition that is in the data but is not shown in the menu. */
const HIDDEN_EXHIBIT = 'illuminatingvala';

/** The menu's entries are kept for the browser tab's session, as the AngularJS menu did. */
const CACHE_KEY = 'blake-nav-menu-v1';

function emptyLists(): MenuLists {
  return {
    illuminated_books: [],
    book_illustration_designed_engraved: [],
    book_illustration_designed: [],
    book_illustration_engraved: [],
    prints_designed_engraved: [],
    prints_designed: [],
    prints_engraved: [],
    prints_drawings: [],
    drawings_paintings: [],
    drawings_pencil: [],
    drawings_pen: [],
    drawings_monochrome: [],
    drawings_wc: [],
    manuscripts_annotations: [],
    manuscripts_manuscripts: [],
    manuscripts_lettersandreceipts: [],
    manuscripts_typographic: [],
    exhibits: [],
    previews: []
  };
}

function byCompositionDate(a: MenuWork, b: MenuWork): number {
  if (a.composition_date_value < b.composition_date_value) { return -1; }
  if (a.composition_date_value > b.composition_date_value) { return 1; }
  return 0;
}

/** Title as filed alphabetically: leading quotation marks and articles are ignored. */
function sortTitle(work: MenuWork): string {
  if (!work.menuTitle || typeof work.menuTitle !== 'string') {
    return '';
  }
  return work.menuTitle
    .replace(/^[\s"'“‘]+/, '')
    .replace(/^(?:a|an|the)\s+/i, '');
}

/**
 * The works menu under the banner (AngularJS <nav-menu>): eight drop-downs that
 * list every work by category, plus the works in preview, all works, and the
 * Archive's exhibitions.
 */
@Component({
  selector: 'app-nav-menu',
  standalone: true,
  imports: [CommonModule, DropdownDirective, DropdownToggleDirective],
  // The AngularJS template, element for element (the stylesheet lays out the
  // drop-downs from it). Each drop-down is a ui-bootstrap one: the heading
  // opens and closes it, a click elsewhere or Escape closes it.
  template: `
    <ul class="nav navbar-nav blake-menu">
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Illuminated <span>Books</span></a>
        <ul class="dropdown-menu" role="menu">
          <li *ngFor="let menu_list of lists.illuminated_books"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Commercial Book <span>Illustrations</span></a>
        <ul class="dropdown-menu" role="menu">
          <li role="presentation" class="dropdown-header">Designed and Engraved by Blake</li>
          <li *ngFor="let menu_list of lists.book_illustration_designed_engraved"><a
              href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Designed by Blake and Engraved by Other Engravers</li>
          <li *ngFor="let menu_list of lists.book_illustration_designed"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Engraved by Blake After Designs by Other Artists</li>
          <li *ngFor="let menu_list of lists.book_illustration_engraved"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li>&nbsp;</li>
          <li>&nbsp;</li>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Separate Prints and <span>Prints in Series</span></a>
        <ul class="dropdown-menu" role="menu">
          <li role="presentation" class="dropdown-header">Designed and Engraved by Blake</li>
          <li *ngFor="let menu_list of lists.prints_designed_engraved"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Designed by Blake and Engraved by Other Engravers</li>
          <li *ngFor="let menu_list of lists.prints_designed"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li *ngIf="lists.prints_designed[0] == null" class="empty-subcat">—</li>
          <li role="presentation" class="dropdown-header">Engraved by Blake After Designs by Other Artists</li>
          <li *ngFor="let menu_list of lists.prints_engraved"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Color Printed Drawings</li>
          <li *ngFor="let menu_list of lists.prints_drawings"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Paintings and <span>Drawings</span></a>
        <ul class="dropdown-menu" role="menu">
          <div style="height:75vh; overflow-y:scroll">
          <li role="presentation" class="dropdown-header">Paintings</li>
          <li *ngFor="let menu_list of lists.drawings_paintings"><a *ngIf="menu_list.image != 'preview'" href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a><a *ngIf="menu_list.image == 'preview'" href="/preview/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }}) [Preview]</a>
          </li>
          <li role="presentation" class="dropdown-header">Pencil Sketches</li>
          <li *ngFor="let menu_list of lists.drawings_pencil"><a *ngIf="menu_list.image != 'preview'" href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a><a *ngIf="menu_list.image == 'preview'" href="/preview/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }}) [Preview]</a></li>
          <li role="presentation" class="dropdown-header">Pen and Ink Drawings</li>
          <li *ngFor="let menu_list of lists.drawings_pen"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Monochrome Wash Drawings</li>
          <li *ngFor="let menu_list of lists.drawings_monochrome"><a
              *ngIf="menu_list.image != 'preview'" href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a><a
              *ngIf="menu_list.image == 'preview'" href="/preview/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }}) [Preview]</a></li>
          </div>
          <div style="height:75vh; overflow-y:scroll">
          <li role="presentation" class="dropdown-header">Water Color Drawings</li>
          <li *ngFor="let menu_list of lists.drawings_wc"><a *ngIf="menu_list.image != 'preview'" href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a><a
              *ngIf="menu_list.image == 'preview'" href="/preview/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }}) [Preview]</a></li>
        </div>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Manuscripts
        and <span>Typographic Works</span></a>
        <ul class="dropdown-menu" role="menu">
          <li role="presentation" class="dropdown-header">Annotations in Books</li>
          <li *ngFor="let menu_list of lists.manuscripts_annotations">
          <a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a>
          </li>
          <li role="presentation" class="dropdown-header">Manuscripts</li>
          <li *ngFor="let menu_list of lists.manuscripts_manuscripts"><a
              href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Letters and Receipts</li>
          <li *ngFor="let menu_list of lists.manuscripts_lettersandreceipts"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li role="presentation" class="dropdown-header">Typographic Editions</li>
          <li *ngFor="let menu_list of lists.manuscripts_typographic"><a href="/work/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}
            (Composed {{ menu_list.composition_date_string }})</a></li>
          <li *ngIf="lists.manuscripts_typographic[0] == null" class="empty-subcat">—</li>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">Works in <span>Preview</span></a>
        <ul class="dropdown-menu" role="menu">
          <ng-container *ngFor="let menu_list of allWorksCompDateValue"><li *ngIf="menu_list.image == 'preview'"><a href="/preview/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }} (Composed {{ menu_list.composition_date_string }})</a></li></ng-container>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a dropdown-toggle role="button" aria-expanded="false">All
        <span>Works</span></a>
        <ul class="dropdown-menu" role="menu">
          <div style="height:65vh; overflow-y:scroll">
            <li role="presentation" class="dropdown-header">In Alphabetical Order</li>
          <li *ngFor="let workAlpha of allWorksAlpha">
            <a *ngIf="workAlpha.medium != 'exhibit' && workAlpha.image !='preview'" style="color:#ccc" href="/work/{{ workAlpha.bad_id }}">{{ workAlpha.menuTitle }} (Composed {{ workAlpha.composition_date_string }})</a><a *ngIf="workAlpha.medium != 'exhibit' && workAlpha.image =='preview'" style="color:#ccc" href="/preview/{{ workAlpha.bad_id }}">{{ workAlpha.menuTitle }} (Composed {{ workAlpha.composition_date_string }}) [Preview]</a></li>
          </div>
          <div style="height:65vh; overflow-y:scroll">
            <li role="presentation" class="dropdown-header">In Order of Composition Date</li>
          <li *ngFor="let workCompDateValue of allWorksCompDateValue">
            <a *ngIf="workCompDateValue.medium != 'exhibit' && workCompDateValue.image !='preview'" style="color:#ccc" href="/work/{{ workCompDateValue.bad_id }}">{{ workCompDateValue.menuTitle }} (Composed {{ workCompDateValue.composition_date_string }})</a><a *ngIf="workCompDateValue.medium != 'exhibit' && workCompDateValue.image =='preview'" style="color:#ccc" href="/preview/{{ workCompDateValue.bad_id }}">{{ workCompDateValue.menuTitle }} (Composed {{ workCompDateValue.composition_date_string }}) [Preview]</a></li>
          </div>
        </ul>
      </li>
      <li dropdown class="dropdown" (click)="stretch($event.currentTarget)"><a style="color:#eabd39" dropdown-toggle role="button" aria-expanded="false">Archive <span>Exhibitions</span></a>
        <ul class="dropdown-menu" role="menu">
          <li *ngFor="let menu_list of lists.exhibits"><a class="exhibit" href="/exhibit/{{ menu_list.bad_id }}">{{ menu_list.menuTitle }}<span *ngIf="menu_list.composition_date_string"> ({{ menu_list.composition_date_string }})</span></a></li>
        </ul>
      </li>
    </ul>
  `
})
export class NavMenuComponent implements OnInit, OnDestroy {
  lists: MenuLists = emptyLists();
  allWorksAlpha: MenuWork[] = [];
  allWorksCompDateValue: MenuWork[] = [];

  private destroy$ = new Subject<void>();

  constructor(private blakeData: BlakeDataService) {}

  ngOnInit(): void {
    const cached = this.readCache();
    if (cached) {
      this.build(cached);
      return;
    }

    forkJoin({
      works: this.blakeData.getWorks(),
      // A server without the exhibitions endpoint must not cost the whole menu.
      exhibits: this.blakeData.getExhibits().pipe(catchError(() => of(null)))
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ works, exhibits }) => {
          const entries = this.entriesFrom(works, exhibits);
          this.build(entries);
          if (exhibits) {
            this.writeCache(entries);
          }
        },
        error: error => console.error('Could not load the works menu', error)
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Every drop-down spans the width of the window, whichever heading it hangs
   * from: a click on a heading's item sets the width and the left offset of
   * its list (a jQuery click handler on each item in AngularJS). The values
   * stay after the list closes, as they did there.
   */
  stretch(item: EventTarget | null): void {
    const element = item as HTMLElement | null;
    const menu = element?.querySelector<HTMLElement>('ul.dropdown-menu');
    if (!element || !menu) {
      return;
    }
    menu.style.width = document.documentElement.clientWidth + 'px';
    menu.style.left = '-' + (element.getBoundingClientRect().left + window.pageXOffset) + 'px';
  }

  /** One list of menu entries from the works and the exhibitions. */
  private entriesFrom(works: any[], exhibits: any[] | null): MenuWork[] {
    const entry = (work: any): MenuWork => ({
      bad_id: work.bad_id,
      menuTitle: work.menuTitle,
      medium: work.medium,
      image: work.image,
      composition_date_string: work.composition_date_string,
      composition_date_value: work.composition_date_value
    });

    if (!exhibits) {
      // No exhibitions endpoint: list the exhibitions from their work records,
      // which is where the menu took them from before the endpoint existed.
      return works.filter(work => work.bad_id !== HIDDEN_EXHIBIT).map(entry);
    }

    return [
      ...works.filter(work => work.medium !== 'exhibit').map(entry),
      ...exhibits
        .filter(exhibit => exhibit.exhibit_id !== HIDDEN_EXHIBIT)
        .map((exhibit): MenuWork => ({
          bad_id: exhibit.exhibit_id,
          menuTitle: exhibit.title,
          medium: 'exhibit',
          composition_date_string: exhibit.composition_date_string,
          composition_date_value: exhibit.composition_date_string
        }))
    ];
  }

  private build(entries: MenuWork[]): void {
    const byDate = entries.slice().sort(byCompositionDate);

    const lists = emptyLists();
    byDate.forEach(work => {
      const list = LIST_FOR_MEDIUM[work.medium];
      if (list) {
        lists[list].push(work);
      }
    });

    this.lists = lists;
    this.allWorksCompDateValue = byDate;
    // Sorted from the date order, so that works filed under the same title stay
    // in order of date, as in AngularJS (which sorted the same list in place).
    this.allWorksAlpha = byDate.slice().sort((a, b) =>
      sortTitle(a).localeCompare(sortTitle(b), 'en', { sensitivity: 'base', ignorePunctuation: true })
    );
  }

  private readCache(): MenuWork[] | null {
    try {
      const stored = sessionStorage.getItem(CACHE_KEY);
      const entries = stored ? JSON.parse(stored) : null;
      return Array.isArray(entries) && entries.length ? entries : null;
    } catch {
      return null;
    }
  }

  private writeCache(entries: MenuWork[]): void {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries));
    } catch {
      // Storage is full or unavailable: the menu is simply fetched again next time.
    }
  }
}
