import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { SearchService } from '../services/search.service';
import { RangeSliderComponent } from './range-slider.component';

/**
 * The search page's "Date" drop-down: the range of years to search, and
 * whether a work's composition date or printing date counts (AngularJS
 * dateSearchField). Letting go of a slider handle or changing a box searches
 * again.
 *
 *   <ul class="nav navbar-nav"><li app-date-search-field></li> ...</ul>
 *
 * The AngularJS directive replaced its element with the template's <li>; the
 * stylesheet lays out ".navbar-nav > li", so here the <li> is the component's
 * own element, and it is the drop-down. Clicks inside it stay inside it, so
 * that the menu stays open while the boxes are changed.
 */
@Component({
  selector: 'li[app-date-search-field]',
  standalone: true,
  imports: [FormsModule, DropdownToggleDirective, RangeSliderComponent],
  hostDirectives: [DropdownDirective],
  host: {
    'dropdown': '',
    'class': 'dropdown',
    '(click)': '$event.stopPropagation()'
  },
  template: `
    <a dropdown-toggle role="button" data-a11y-key="filter-date">Date <span class="caret"></span></a>
    <ul class="dropdown-menu" role="group" aria-label="Date filter" (click)="$event.stopPropagation()">
        <li class="list-header" role="none">Restrict Date Range:</li>
        <li role="none">
            <div range-slider min="1772" max="1827" show-values="true" label-min="Earliest year" label-max="Latest year" [(modelMin)]="s.searchConfig.minDate" [(modelMax)]="s.searchConfig.maxDate" (onHandleUp)="s.searchingFromFilter = true; s.search()"></div>
        </li>
        <li class="divider" role="separator"></li>
        <li role="none">
            <input type="checkbox" aria-label="Composition Date" [(ngModel)]="s.searchConfig.useCompDate" (ngModelChange)="s.searchingFromFilter = true; s.search();"> Composition Date
        </li>
        <li role="none">
            <input type="checkbox" aria-label="Printing Date" [(ngModel)]="s.searchConfig.usePrintDate" (ngModelChange)="s.searchingFromFilter = true; s.search()"> Printing Date
        </li>
    </ul>
  `
})
export class DateSearchComponent {
  constructor(public s: SearchService) {}
}
