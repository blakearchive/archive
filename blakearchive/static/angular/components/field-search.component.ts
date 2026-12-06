import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { SearchService } from '../services/search.service';

/**
 * The search page's "Type" drop-down: which kinds of match are shown
 * (AngularJS fieldSearchField). It does not search again: the rows of the
 * page are shown or hidden by these boxes.
 *
 *   <ul class="nav navbar-nav"> ... <li app-field-search-field></li> ...</ul>
 *
 * As with the date drop-down, the <li> the AngularJS template put in the
 * directive's place is the component's own element.
 */
@Component({
  selector: 'li[app-field-search-field]',
  standalone: true,
  imports: [FormsModule, DropdownToggleDirective],
  hostDirectives: [DropdownDirective],
  host: {
    'dropdown': '',
    'class': 'dropdown',
    '(click)': '$event.stopPropagation()'
  },
  template: `
    <a dropdown-toggle role="button" data-a11y-key="filter-type">Type <span class="caret"></span></a>
    <ul class="dropdown-menu" role="group" aria-label="Type filter">
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchAllFields" aria-label="Any type" (ngModelChange)="s.allFields(); s.announceResults()"> Any
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchTitle" aria-label="Title" (ngModelChange)="s.changeField(); s.announceResults()"> Title
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchText" aria-label="Transcription" (ngModelChange)="s.changeField(); s.announceResults()"> Transcription
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchImageKeywords" aria-label="Image Tag" (ngModelChange)="s.changeField(); s.announceResults()"> Image Tag
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchNotes" aria-label="Editors' Note" (ngModelChange)="s.changeField(); s.announceResults()"> Editors' Note
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchImageDescriptions" aria-label="Illustration Description" (ngModelChange)="s.changeField(); s.announceResults()"> Illustration
            Description
        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchCopyInformation" aria-label="Copy/Set/Receipt/Work-in-Preview/Object-in-Virtual-Group Information" (ngModelChange)="s.changeField(); s.announceResults()"> Copy/Set/Receipt/Work-in-Preview/Object-in-Virtual-Group Information

        </li>
        <li role="none">
            <input type="checkbox" [(ngModel)]="s.searchConfig.searchWorkInformation" aria-label="Work Information" (ngModelChange)="s.changeField(); s.announceResults()"> Work Information
        </li>
    </ul>
  `
})
export class FieldSearchComponent {
  constructor(public s: SearchService) {}
}
