import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { distinctUntilChanged, map, takeUntil } from 'rxjs/operators';
import { SearchService } from '../services/search.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { ImageTagsComponent } from './image-tags.component';

@Component({
  selector: 'app-search-box',
  standalone: true,
  imports: [FormsModule, TooltipDirective, ImageTagsComponent],
  // Markup of the AngularJS <search-box>; the look comes from the site stylesheet.
  template: `
    <form class="navbar-form" role="search" (ngSubmit)="loadSearchPage()">
    <div class="input-group">
      <input [tooltip]="searchTooltip" tooltip-placement="bottom" [(ngModel)]="searchString" name="searchString" type="text" class="form-control black-tooltip-arrow" placeholder="Search" (click)="onSearchInputClick()">

      <span class="input-group-btn">
        <button class="btn btn-default" type="submit"><span class="glyphicon glyphicon-search" aria-hidden="true"></span></button>
         <app-image-tags></app-image-tags>
      </span>
    </div>
    </form>
  `
})
export class SearchBoxComponent implements OnInit, OnDestroy {
  searchString: string = '';
  searchTooltip: string = "Search titles, transcriptions, illustration descriptions, image tags, editors' notes, copy/set/receipt/work in preview information, and work information";

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private searchService: SearchService
  ) {}

  ngOnInit(): void {
    // Show the search the service is running. Only a change of that search
    // updates the field: the service also emits for results, filters and
    // selections, and those must not overwrite what the visitor is typing.
    this.searchService.state$
      .pipe(
        map(state => state.searchConfig.searchString || ''),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(searchString => {
        this.searchString = searchString;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Clicking the field empties it, ready for a new search
   * (ng-click="sb.s.searchConfig.searchString = null" in the AngularJS template).
   */
  onSearchInputClick(): void {
    this.searchString = '';
  }

  /**
   * Handle search form submission
   */
  onSubmitSearch(): void {
    if (!this.searchString || this.searchString.trim().length === 0) {
      return;
    }

    // Update search service with new search string
    this.searchService.setSearchString(this.searchString.trim());
    
    // Navigate to search page with search parameter
    this.router.navigate(['/search'], { 
      queryParams: { search: this.searchString.trim() } 
    });

    // Also trigger the search
    this.searchService.removeStopWords();
    this.searchService.performSearch();
  }

  /**
   * Load search page (compatibility method)
   */
  loadSearchPage(): void {
    this.onSubmitSearch();
  }
}