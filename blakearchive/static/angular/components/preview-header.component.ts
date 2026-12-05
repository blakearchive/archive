import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { ScrollToElementDirective } from '../directives/scroll-to-element.directive';
import { SearchService } from '../services/search.service';

/**
 * The top of a search preview box (AngularJS previewHeader): the button that
 * closes it, the work's title linking to its page and, for a work with
 * matches in several copies, a drop-down to choose the copy.
 *
 *   <app-preview-header [tree]="tree" [results]="results">
 *
 * The AngularJS directive replaced its element with the <header>, hence
 * display: contents.
 */
@Component({
  selector: 'app-preview-header',
  standalone: true,
  imports: [CommonModule, DropdownDirective, DropdownToggleDirective, ScrollToElementDirective],
  host: { style: 'display: contents' },
  template: `<header class="page-header">
    <button class="close-copies" (click)="s.selectedWork = -1" scroll-to-element offset="454"><span class="glyphicon glyphicon-remove"></span></button>
    <h1>
        <a href="/work/{{work?.bad_id}}">{{work?.title}} (Composed {{work?.composition_date_string}})</a>&nbsp;
        <span dropdown class="dropdown" *ngIf="showCopiesDropdown()">
            <button class="dropdown-toggle" dropdown-toggle role="button" aria-expanded="false">
                <span>Copy {{selectedCopy?.archive_copy_id}}</span>&nbsp;
                <span>(Printed {{selectedCopy?.print_date_string}})</span>&nbsp;
                <span class="caret"></span>
            </button>
            <ul class="dropdown-menu" role="menu">
                <li *ngFor="let copy of results[s.selectedWork][2]; let i = index">
                    <a (click)="s.showObjects(i)">Copy {{copy[0]?.archive_copy_id}} (Printed {{copy[0]?.print_date_string}}) ({{copy[1]}} Objects)</a>
                </li>
            </ul>
        </span>
    </h1>
</header>`
})
export class PreviewHeaderComponent {
  @Input() results: any;
  @Input() tree = '';

  constructor(public s: SearchService) {}

  get work(): any {
    return this.results?.[this.s.selectedWork]?.[0];
  }

  get selectedCopy(): any {
    return this.results?.[this.s.selectedWork]?.[2]?.[this.s.selectedCopy]?.[0];
  }

  /** Only a work that is not a virtual group, with matches in more than one copy. */
  showCopiesDropdown(): boolean {
    try {
      const multipleCopies = this.results[this.s.selectedWork][2].length > 1;
      const isVirtual = this.results[this.s.selectedWork][0].virtual;
      return multipleCopies && this.tree == 'object' && !isVirtual;
    } catch (e) {
      return false;
    }
  }
}
