import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';
import { BlakeDataService } from '../services/blake-data.service';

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
  imports: [CommonModule, RouterModule],
  template: `
    <ng-template #workLink let-w><a [routerLink]="['/work', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }})</a></ng-template>
    <ng-template #workOrPreviewLink let-w><a *ngIf="w.image != 'preview'" [routerLink]="['/work', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }})</a><a *ngIf="w.image == 'preview'" [routerLink]="['/preview', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }}) [Preview]</a></ng-template>
    <ng-template #allWorksLink let-w><a *ngIf="w.medium != 'exhibit' && w.image != 'preview'" style="color:#ccc" [routerLink]="['/work', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }})</a><a *ngIf="w.medium != 'exhibit' && w.image == 'preview'" style="color:#ccc" [routerLink]="['/preview', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }}) [Preview]</a></ng-template>

    <ul class="nav navbar-nav blake-menu">
      <li class="dropdown" [class.open]="open === 0"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 0" (click)="toggle(0, $event)">Illuminated <span>Books</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 0 ? menuWidth : null" [style.left.px]="open === 0 ? menuLeft : null">
          <li *ngFor="let w of lists.illuminated_books"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 1"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 1" (click)="toggle(1, $event)">Commercial Book <span>Illustrations</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 1 ? menuWidth : null" [style.left.px]="open === 1 ? menuLeft : null">
          <li role="presentation" class="dropdown-header">Designed and Engraved by Blake</li>
          <li *ngFor="let w of lists.book_illustration_designed_engraved"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Designed by Blake and Engraved by Other Engravers</li>
          <li *ngFor="let w of lists.book_illustration_designed"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Engraved by Blake After Designs by Other Artists</li>
          <li *ngFor="let w of lists.book_illustration_engraved"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li>&nbsp;</li>
          <li>&nbsp;</li>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 2"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 2" (click)="toggle(2, $event)">Separate Prints and <span>Prints in Series</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 2 ? menuWidth : null" [style.left.px]="open === 2 ? menuLeft : null">
          <li role="presentation" class="dropdown-header">Designed and Engraved by Blake</li>
          <li *ngFor="let w of lists.prints_designed_engraved"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Designed by Blake and Engraved by Other Engravers</li>
          <li *ngFor="let w of lists.prints_designed"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li *ngIf="!lists.prints_designed.length" class="empty-subcat">—</li>
          <li role="presentation" class="dropdown-header">Engraved by Blake After Designs by Other Artists</li>
          <li *ngFor="let w of lists.prints_engraved"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Color Printed Drawings</li>
          <li *ngFor="let w of lists.prints_drawings"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 3"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 3" (click)="toggle(3, $event)">Paintings and <span>Drawings</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 3 ? menuWidth : null" [style.left.px]="open === 3 ? menuLeft : null">
          <div style="height:75vh; overflow-y:scroll">
          <li role="presentation" class="dropdown-header">Paintings</li>
          <li *ngFor="let w of lists.drawings_paintings"><ng-container *ngTemplateOutlet="workOrPreviewLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Pencil Sketches</li>
          <li *ngFor="let w of lists.drawings_pencil"><ng-container *ngTemplateOutlet="workOrPreviewLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Pen and Ink Drawings</li>
          <li *ngFor="let w of lists.drawings_pen"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Monochrome Wash Drawings</li>
          <li *ngFor="let w of lists.drawings_monochrome"><ng-container *ngTemplateOutlet="workOrPreviewLink; context: { $implicit: w }"></ng-container></li>
          </div>
          <div style="height:75vh; overflow-y:scroll">
          <li role="presentation" class="dropdown-header">Water Color Drawings</li>
          <li *ngFor="let w of lists.drawings_wc"><ng-container *ngTemplateOutlet="workOrPreviewLink; context: { $implicit: w }"></ng-container></li>
          </div>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 4"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 4" (click)="toggle(4, $event)">Manuscripts
        and <span>Typographic Works</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 4 ? menuWidth : null" [style.left.px]="open === 4 ? menuLeft : null">
          <li role="presentation" class="dropdown-header">Annotations in Books</li>
          <li *ngFor="let w of lists.manuscripts_annotations"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Manuscripts</li>
          <li *ngFor="let w of lists.manuscripts_manuscripts"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Letters and Receipts</li>
          <li *ngFor="let w of lists.manuscripts_lettersandreceipts"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li role="presentation" class="dropdown-header">Typographic Editions</li>
          <li *ngFor="let w of lists.manuscripts_typographic"><ng-container *ngTemplateOutlet="workLink; context: { $implicit: w }"></ng-container></li>
          <li *ngIf="!lists.manuscripts_typographic.length" class="empty-subcat">—</li>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 5"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 5" (click)="toggle(5, $event)">Works in <span>Preview</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 5 ? menuWidth : null" [style.left.px]="open === 5 ? menuLeft : null">
          <ng-container *ngFor="let w of allWorksCompDateValue"><li *ngIf="w.image == 'preview'"><a [routerLink]="['/preview', w.bad_id]">{{ w.menuTitle }} (Composed {{ w.composition_date_string }})</a></li></ng-container>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 6"><a class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 6" (click)="toggle(6, $event)">All
        <span>Works</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 6 ? menuWidth : null" [style.left.px]="open === 6 ? menuLeft : null">
          <div style="height:65vh; overflow-y:scroll">
            <li role="presentation" class="dropdown-header">In Alphabetical Order</li>
          <li *ngFor="let w of allWorksAlpha"><ng-container *ngTemplateOutlet="allWorksLink; context: { $implicit: w }"></ng-container></li>
          </div>
          <div style="height:65vh; overflow-y:scroll">
            <li role="presentation" class="dropdown-header">In Order of Composition Date</li>
          <li *ngFor="let w of allWorksCompDateValue"><ng-container *ngTemplateOutlet="allWorksLink; context: { $implicit: w }"></ng-container></li>
          </div>
        </ul>
      </li>
      <li class="dropdown" [class.open]="open === 7"><a style="color:#eabd39" class="dropdown-toggle" role="button" aria-haspopup="true" [attr.aria-expanded]="open === 7" (click)="toggle(7, $event)">Archive <span>Exhibitions</span></a>
        <ul class="dropdown-menu" role="menu" [style.width.px]="open === 7 ? menuWidth : null" [style.left.px]="open === 7 ? menuLeft : null">
          <li *ngFor="let w of lists.exhibits"><a class="exhibit" [routerLink]="['/exhibit', w.bad_id]">{{ w.menuTitle }}<span *ngIf="w.composition_date_string"> ({{ w.composition_date_string }})</span></a></li>
        </ul>
      </li>
    </ul>
  `
})
export class NavMenuComponent implements OnInit, OnDestroy {
  lists: MenuLists = emptyLists();
  allWorksAlpha: MenuWork[] = [];
  allWorksCompDateValue: MenuWork[] = [];

  /** Index of the drop-down that is open, if any. */
  open: number | null = null;
  menuWidth: number | null = null;
  menuLeft: number | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private blakeData: BlakeDataService,
    private host: ElementRef<HTMLElement>
  ) {}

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

  toggle(index: number, event: MouseEvent): void {
    event.preventDefault();
    if (this.open === index) {
      this.open = null;
      return;
    }
    this.open = index;
    this.stretchAcrossPage((event.currentTarget as HTMLElement).parentElement);
  }

  /** A click anywhere but on a menu heading closes the open drop-down. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open === null) {
      return;
    }
    const toggle = (event.target as HTMLElement).closest?.('a.dropdown-toggle');
    if (!toggle || !this.host.nativeElement.contains(toggle)) {
      this.open = null;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open = null;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.open !== null) {
      const items = this.host.nativeElement.querySelectorAll<HTMLElement>('ul.blake-menu > li.dropdown');
      this.stretchAcrossPage(items[this.open]);
    }
  }

  /** Each drop-down spans the full width of the page, whichever heading it hangs from. */
  private stretchAcrossPage(item: HTMLElement | null | undefined): void {
    if (!item) {
      return;
    }
    this.menuWidth = document.documentElement.clientWidth;
    this.menuLeft = -(item.getBoundingClientRect().left + window.pageXOffset);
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
    this.allWorksAlpha = entries.slice().sort((a, b) =>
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
