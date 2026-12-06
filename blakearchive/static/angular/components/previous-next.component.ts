import { Component, ElementRef, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SearchService } from '../services/search.service';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { isKeyboardLikeClick } from '../a11y/input-modality';

/**
 * The arrows at the sides of a search preview box that open the previous or
 * next work of the row (AngularJS <previous-next>).
 *
 *   <app-previous-next [results]="results" [type]="type">
 *
 * For the keyboard (WCAG 2.1.1, 2.4.3): the arrows are pressable buttons
 * (Tab stop, Enter and Space; a mouse press does not focus them, so the
 * .carousel-control:focus look does not appear on a click). An arrow is
 * removed at the first or last work; when the one pressed from the keyboard
 * goes, focus moves to the other arrow, else to the box's heading.
 */
@Component({
  selector: 'app-previous-next',
  standalone: true,
  imports: [CommonModule, PressableDirective],
  template: `
<!-- previous/next controls -->
<div class="object-controls" *ngIf="results?.length > 1">
    <a class="left carousel-control" role="button" a11yPressable (click)="previous($event)" *ngIf="showLeft()">
        <span class="glyphicon glyphicon-chevron-left" aria-hidden="true"></span>
        <span class="sr-only">Previous work</span>
    </a>
    <a class="right carousel-control" role="button" a11yPressable (click)="next($event)" *ngIf="showRight()">
        <span class="glyphicon glyphicon-chevron-right" aria-hidden="true"></span>
        <span class="sr-only">Next work</span>
    </a>
</div>`
})
export class PreviousNextComponent {
  @Input() results: any;
  @Input() type = '';

  constructor(public s: SearchService, private focusRestore: FocusRestoreService, private host: ElementRef<HTMLElement>) {}

  showLeft(): boolean {
    return this.s.selectedWork > 0;
  }

  showRight(): boolean {
    return this.s.selectedWork < (this.results.length - 1);
  }

  previous(event?: MouseEvent): void {
    this.s.previousResult(this.type, this.results);
    this.keepFocus(event, 'right');
  }

  next(event?: MouseEvent): void {
    this.s.nextResult(this.type, this.results);
    this.keepFocus(event, 'left');
  }

  /** After a key press: if the pressed arrow has gone, the other arrow, else the box's heading. */
  private keepFocus(event: MouseEvent | undefined, other: 'left' | 'right'): void {
    if (event && !isKeyboardLikeClick(event)) {
      return;
    }
    const type = this.type;
    this.focusRestore.focusIfLost(() =>
      this.host.nativeElement.querySelector<HTMLElement>('a.carousel-control.' + other) ||
      document.getElementById(type + '-preview-title'));
  }
}
