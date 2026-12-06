import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { SearchService } from '../services/search.service';
import { SearchResultsComponent } from './search-results.component';
import { DateSearchComponent } from './date-search.component';
import { FieldSearchComponent } from './field-search.component';
import { MediumSearchComponent } from './medium-search.component';

/**
 * The search page, /search?search=<words> (AngularJS SearchController and
 * search.html): the three filter drop-downs, the search string as searched
 * (stop words removed), and one row of results per kind of match. The rows
 * shown are those the "Type" drop-down asks for.
 *
 * Each time the address changes (a search from the banner, the browser's Back
 * button) the words in it are searched for, with every filter reset, and the
 * page is built afresh as the AngularJS route rebuilt its view: the rows slid
 * back to their first work, the drop-downs closed.
 */
@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, SearchResultsComponent, DateSearchComponent, FieldSearchComponent, MediumSearchComponent],
  // The page is built afresh for every address it arrives at: the ngFor over
  // the one-item list [pageKey] replaces its content whenever pageKey changes.
  template: `<ng-container *ngFor="let page of [pageKey]"><div class="navbar navbar-default" id="searchOptions">
    <div class="container-fluid">
        <div>
            <ul class="nav navbar-nav">
                <li app-date-search-field></li>

                <li app-field-search-field></li>

                <li app-medium-search-field></li>
            </ul>
        </div><!-- /.navbar-collapse -->
    </div><!-- /.container-fluid -->
</div>

<div id="archive-tabs">

    <div class="container-fluid main" id="search">
        <h1 class="sr-only">Search results<ng-container *ngIf="s.queryString"> for {{ s.queryString }}</ng-container></h1>

        <div class="alert alert-info" role="note">
            To see all objects in a series or copy that responds to the term(s) searched, click on the first object.
            A new window will open. All other objects in the series or copy yielding hits to your search will appear
            in the scrollable left column.
        </div>

        <!-- The AngularJS template left the inner <span> open; this is how the browser closed it. -->
        <div *ngIf="showNull()" style="padding-top:20px; text-align:center; color:white">Search string with stopwords removed: <span style="color:yellow">NULL<span></span></span></div>
        <div *ngIf="showQueryString()" style="padding-top:20px; text-align:center; color:white">Search string with stopwords removed: <i style="color:yellow">{{s.queryString}}</i></div>

        <app-search-results *ngIf="s.searchConfig.searchTitle || s.searchConfig.searchAllFields" label="Title" [results]="s.objectResults?.['title']" type="title" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchText || s.searchConfig.searchAllFields" label="Transcription" [results]="s.objectResults?.['text']" type="text" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchImageDescriptions || s.searchConfig.searchAllFields" label="Illustration Description" [results]="s.objectResults?.['description']" type="description" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchImageKeywords || s.searchConfig.searchAllFields" label="Image Tag" [results]="s.objectResults?.['tag']" type="tag" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchNotes || s.searchConfig.searchAllFields" label="Editors' Note" [results]="s.objectResults?.['notes']" type="notes" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchCopyInformation || s.searchConfig.searchAllFields" label="Copy/Set/Receipt/Work-in-Preview Information" [results]="s.copyResults?.['copy-info']" type="copy-info" tree="copy"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchCopyInformation || s.searchConfig.searchAllFields" label="Object-in-Virtual-Group Information" [results]="s.objectResults?.['source']" type="source" tree="object"></app-search-results>
        <app-search-results *ngIf="s.searchConfig.searchWorkInformation || s.searchConfig.searchAllFields" label="Work Information" [results]="s.workResults?.['info']" type="work-info" tree="work"></app-search-results>

        <div *ngIf="s.searching" style="padding-bottom:20px; text-align:center; color:yellow">
            Search in progress...
        </div>

        <div *ngIf="!s.hasResults() && !s.searching" style="padding-bottom:20px; text-align:center; color:yellow">
            NO RESULTS
        </div>

    </div>
</div></ng-container>`
})
export class SearchComponent implements OnInit, OnDestroy {
  /** Changes with each address the page arrives at, so that the page is built afresh. */
  pageKey = 0;

  private destroy$ = new Subject<void>();

  constructor(
    public s: SearchService,
    private route: ActivatedRoute,
    private appState: ApplicationStateService,
    private focusRestore: FocusRestoreService,
    private host: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    this.appState.updateState({ worksNavState: false, showWorkTitle: '', help: 'search' });

    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        // The page is built afresh: keyboard focus inside it would be lost to <body>. Put it back on the same
        // control (filter button, row button, work) when it is there again, else on the first filter's button.
        // Focus outside the page (the banner's field after a search sent with Enter) is not touched.
        const key = this.focusedKey();
        this.pageKey++;
        if (key !== undefined) {
          this.focusRestore.restoreByKey(key, () => this.host.nativeElement.querySelector<HTMLElement>('[data-a11y-key="filter-date"]'));
        }
        const search = params['search'];
        if (search) {
          this.s.searchConfig.searchString = search;
          this.s.removeStopWords();
          this.s.search();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * The restore key of what has focus inside the page (a control in a filter's menu counts as its filter's
   * button); null for focus inside the page on something without a key; undefined when focus is not in the page.
   */
  private focusedKey(): string | null | undefined {
    const active = document.activeElement;
    if (!active || active === document.body || !this.host.nativeElement.contains(active)) {
      return undefined;
    }
    const filter = active.closest('#searchOptions .dropdown');
    if (filter) {
      return filter.querySelector('[data-a11y-key]')?.getAttribute('data-a11y-key') ?? null;
    }
    return this.focusRestore.keyOfFocused();
  }

  /** "NULL" when the search string was nothing but stop words (or nothing has been searched yet). */
  showNull(): boolean {
    return this.s.queryString == '';
  }

  /** ng-if="!search.s.queryString == ''" in AngularJS: shown when there is a search string. */
  showQueryString(): boolean {
    const notQueryString: any = !this.s.queryString;
    return notQueryString == '';
  }
}
