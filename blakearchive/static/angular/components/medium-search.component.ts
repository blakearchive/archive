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
    <a dropdown-toggle role="button" aria-expanded="false">Medium <span class="caret"></span></a>
    <ul class="dropdown-menu" role="menu">
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchAllTypes" (ngModelChange)="s.allTypes()"> Any
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchIlluminatedBooks" (ngModelChange)="s.changeType()"> Illuminated Books
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchCommercialBookIllustrations" (ngModelChange)="s.changeType()"> Commercial Book Illustrations
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchSeparatePrints" (ngModelChange)="s.changeType()"> Separate Prints
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchDrawingsPaintings" (ngModelChange)="s.changeType()"> Drawings and
            Paintings
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchManuscripts" (ngModelChange)="s.changeType()"> Manuscripts and
            Typographic Works
        </li>
        <li>
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchRelatedMaterials" (ngModelChange)="s.changeType()"> Related Materials
        </li>
    </ul>
  `
})
export class MediumSearchComponent {
  constructor(public s: SearchService) {}
}
