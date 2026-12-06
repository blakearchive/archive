import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SearchService } from '../services/search.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { ImageTagsComponent } from './image-tags.component';

/**
 * The search box in the banner (AngularJS <search-box>). The field is the
 * search service's search string, so it shows the search the page has run
 * (without its stop words); clicking it empties it, and sending it opens the
 * search page for it.
 */
@Component({
  selector: 'app-search-box',
  standalone: true,
  imports: [FormsModule, TooltipDirective, ImageTagsComponent],
  template: `
    <form class="navbar-form" role="search" (ngSubmit)="s.loadSearchPage()">
    <div class="input-group">
      <input tooltip="Search titles, transcriptions, illustration descriptions, image tags, editors' notes, copy/set/receipt/work in preview information, and work information" tooltip-placement="bottom" [(ngModel)]="s.searchConfig.searchString" [ngModelOptions]="{standalone: true}" type="text" class="form-control black-tooltip-arrow" placeholder="Search" aria-label="Search the Archive" (click)="s.searchConfig.searchString = null">

      <span class="input-group-btn">
        <button class="btn btn-default" type="submit" aria-label="Search"><span class="glyphicon glyphicon-search" aria-hidden="true"></span></button>
         <app-image-tags></app-image-tags>
      </span>
    </div>
    </form>
  `
})
export class SearchBoxComponent {
  constructor(public s: SearchService) {}
}
