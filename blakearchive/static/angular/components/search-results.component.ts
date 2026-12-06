import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { ScrollToElementDirective } from '../directives/scroll-to-element.directive';
import { SearchService } from '../services/search.service';
import { HandprintBlockComponent } from './handprint-block.component';
import { SlideBoxComponent } from './slide-box.component';
import { PreviewBoxComponent } from './preview-box.component';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';

/**
 * One row of the search page: the works with one kind of match (AngularJS
 * <search-results>). Above it, a drop-down that names the kind of match and
 * lists the works; then the works in a sliding row; under it the preview box
 * of the chosen work.
 *
 *   <app-search-results label="Transcription" [results]="s.objectResults['text']" type="text" tree="object">
 *
 * - results: the works, as SearchService keeps them.
 * - type: the kind of match ('title', 'text', 'copy-info', 'work-info', ...);
 *   it names the row and its preview box (id="{{type}}").
 * - tree: 'object', 'copy' or 'work', what the matches are.
 *
 * Choosing a work scrolls the page to its preview box.
 */
@Component({
  selector: 'app-search-results',
  standalone: true,
  imports: [CommonModule, DropdownDirective, DropdownToggleDirective, ScrollToElementDirective, HandprintBlockComponent, SlideBoxComponent, PreviewBoxComponent, PressableDirective],
  template: `<span dropdown class="dropdown" *ngIf="results?.length > 0">
    <!-- The row's heading for screen readers: the visible <h3> is inside the button, whose content is not a heading (role="none" on it, so that browsers that expose it anyway do not list the row twice). -->
    <h2 class="sr-only">{{ label }} ({{ results.length }})</h2>
    <button class="dropdown-toggle" dropdown-toggle [attr.data-a11y-key]="'row-' + type">
        <span><h3 role="none" style="color:white">{{ label }} ({{ results.length}})<span class="caret"></span></h3></span>&nbsp;
    </button>
        <ul class="dropdown-menu" style="z-index: 10000;">
            <li *ngFor="let work of results; let i = index">
                <a a11yPressable [attr.aria-current]="isSelected(i) ? 'true' : null" [attr.aria-controls]="type" [attr.data-a11y-key]="'menu-' + type + '-' + i" [scroll-to-element]="'#' + type" offset="125" (click)="openWork(i)">{{work[0].title}} (Composed {{work[0].composition_date_string}})</a>
            </li>
        </ul>
</span>

<div class="row search-result-row" [class.ng-hide]="!(results?.length > 0)" [style.display]="results?.length > 0 ? null : 'none'">
    <div class="col-xs-12 full-width">
        <app-slide-box id="{{type}}-slide-box" [type]="type">
            <div *ngFor="let work of results; let k = index" class="search-result-item" [ngClass]="{selected:k == s.selectedWork && type == s.type}">
                <div [scroll-to-element]="'#' + type" offset="125">
                    <!-- AngularJS also called slideBox.scrollToResult($index) here, which was not in scope: the row slides on 'searchCtrl::changeResult'. -->
                    <handprint-block
                        (action)="openWork(k)"
                        [image]="s.getWorkImage(tree, results, k)"
                        [footer]="s.getHandprintDescription(tree, results, k, label)"
                        [expanded]="isSelected(k)"
                        [controls]="type"
                        [keyId]="'work-' + type + '-' + k"
                        ></handprint-block>
                </div>
            </div>
        </app-slide-box>
    </div>
    <app-preview-box [results]="results" [tree]="tree" [type]="type"></app-preview-box>
</div>`
})
export class SearchResultsComponent {
  @Input() results: any;
  @Input() label = '';
  @Input() type = '';
  @Input() tree = '';

  constructor(public s: SearchService, private focusRestore: FocusRestoreService) {}

  /**
   * A work chosen in the row (its thumbnail or its entry in the row's drop-down): its preview box opens under the
   * row. From the keyboard, focus then goes to the box's heading (D15), without scrolling, so that the page's own
   * slow scroll to the box (scroll-to-element) is kept; a mouse click leaves focus where it was.
   */
  openWork(index: number): void {
    this.s.showCopies(this.type, this.results, index);
    if (this.focusRestore.keyboardInitiated()) {
      const type = this.type;
      this.focusRestore.afterRender(() => this.focusRestore.focus(document.getElementById(type + '-preview-title'), { preventScroll: true }));
    }
  }

  /** The work at this position is the one open in this row's preview box. */
  isSelected(index: number): boolean {
    return index == this.s.selectedWork && this.type == this.s.type;
  }
}
