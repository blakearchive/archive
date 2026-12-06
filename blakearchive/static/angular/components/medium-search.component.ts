import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { SearchService } from '../services/search.service';

/**
 * The search page's "Medium" drop-down: which kinds of work are searched
 * (AngularJS mediumSearchField). Every change searches again.
 *
 *   <ul class="nav navbar-nav"> ... <li app-medium-search-field></li></ul>
 *
 * As with the date drop-down, the <li> the AngularJS template put in the
 * directive's place is the component's own element.
 */
@Component({
  selector: 'li[app-medium-search-field]',
  standalone: true,
  imports: [FormsModule, DropdownToggleDirective],
  hostDirectives: [DropdownDirective],
  host: {
    'dropdown': '',
    'class': 'dropdown',
    '(click)': '$event.stopPropagation()'
  },
  template: `
    <a dropdown-toggle role="button" data-a11y-key="filter-medium">Medium <span class="caret"></span></a>
    <ul class="dropdown-menu" role="group" aria-label="Medium filter">
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchAllTypes" aria-label="Any medium" (ngModelChange)="s.allTypes()"> Any
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchIlluminatedBooks" aria-label="Illuminated Books" (ngModelChange)="s.changeType()"> Illuminated Books
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchCommercialBookIllustrations" aria-label="Commercial Book Illustrations" (ngModelChange)="s.changeType()"> Commercial Book Illustrations
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchSeparatePrints" aria-label="Separate Prints" (ngModelChange)="s.changeType()"> Separate Prints
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchDrawingsPaintings" aria-label="Drawings and Paintings" (ngModelChange)="s.changeType()"> Drawings and
            Paintings
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchManuscripts" aria-label="Manuscripts and Typographic Works" (ngModelChange)="s.changeType()"> Manuscripts and
            Typographic Works
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchRelatedMaterials" aria-label="Related Materials" (ngModelChange)="s.changeType()"> Related Materials
        </li>
    </ul>
  `
})
export class MediumSearchComponent {
  constructor(public s: SearchService) {}
}
