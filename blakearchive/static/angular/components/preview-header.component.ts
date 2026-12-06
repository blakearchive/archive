import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { ScrollToElementDirective } from '../directives/scroll-to-element.directive';
import { SearchService } from '../services/search.service';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { isKeyboardLikeClick } from '../a11y/input-modality';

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
  imports: [CommonModule, DropdownDirective, DropdownToggleDirective, ScrollToElementDirective, PressableDirective],
  host: { style: 'display: contents' },
  template: `<header class="page-header">
    <button type="button" class="close-copies" aria-label="Close preview" (click)="close($event)" scroll-to-element offset="454"><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></button>
    <h1 [attr.id]="type ? type + '-preview-title' : null">
        <a href="/work/{{work?.bad_id}}">{{work?.title}} (Composed {{work?.composition_date_string}})</a>&nbsp;
        <span dropdown class="dropdown" *ngIf="showCopiesDropdown()">
            <button class="dropdown-toggle" dropdown-toggle #copyToggle>
                <span>Copy {{selectedCopy?.archive_copy_id}}</span>&nbsp;
                <span>(Printed {{selectedCopy?.print_date_string}})</span>&nbsp;
                <span class="caret"></span>
            </button>
            <ul class="dropdown-menu">
                <li *ngFor="let copy of results[s.selectedWork][2]; let i = index">
                    <a a11yPressable [attr.aria-current]="s.selectedCopy == i ? 'true' : null" (click)="chooseCopy(i, copyToggle, $event)">Copy {{copy[0]?.archive_copy_id}} (Printed {{copy[0]?.print_date_string}}) ({{copy[1]}} Objects)</a>
                </li>
            </ul>
        </span>
    </h1>
</header>`
})
export class PreviewHeaderComponent {
  @Input() results: any;
  @Input() tree = '';
  /** The row's kind of match: names the heading ("<type>-preview-title"). */
  @Input() type = '';

  constructor(public s: SearchService, private focusRestore: FocusRestoreService) {}

  /**
   * A copy chosen in the copy drop-down. The drop-down closes on the click, which hides the item that had keyboard
   * focus: focus then goes back to the drop-down's button (only after a key press; a mouse click leaves focus alone).
   */
  chooseCopy(index: number, toggle: HTMLElement, event?: MouseEvent): void {
    this.s.showObjects(index);
    if (!event || isKeyboardLikeClick(event)) {
      this.focusRestore.focusIfLost(() => (toggle.isConnected ? toggle : null));
    }
  }

  /**
   * The close button: the box is hidden with the button in it. From the keyboard, focus goes back to the thumbnail of
   * the work that was open (the opener, or the same work when it was chosen from the row's drop-down, which has
   * closed), else to the row's drop-down button; without scrolling, so the page's own scroll back is kept.
   */
  close(event?: MouseEvent): void {
    const closed = this.s.selectedWork;
    this.s.selectedWork = -1;
    if (!event || isKeyboardLikeClick(event)) {
      const type = this.type;
      this.focusRestore.focusIfLost(() =>
        document.querySelector<HTMLElement>(`[data-a11y-key="work-${type}-${closed}"]`) ||
        document.querySelector<HTMLElement>(`[data-a11y-key="row-${type}"]`), { preventScroll: true });
    }
  }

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
