import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { PressableDirective } from '../a11y/pressable.directive';
import { OutOfTabOrderDirective } from '../a11y/out-of-tab-order.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { isKeyboardLikeClick } from '../a11y/input-modality';

/**
 * A row of items that slides left and right when it is wider than the page:
 * the works found by a search, and the thumbnails of an exhibition
 * (AngularJS slideBox directive).
 *
 *   <app-slide-box id="{{type}}-slide-box" [type]="type">
 *     <div class="search-result-item" *ngFor="...">...</div>
 *   </app-slide-box>
 *
 * `type` names the row. A 'searchCtrl::changeResult' event carrying the same
 * type ({type, objectIndex}) slides the row until that item is in view.
 *
 * For the keyboard (WCAG 2.1.1, 2.4.3, 2.4.7; decision D9): the two arrows are
 * buttons ("Scroll left", "Scroll right": Tab stops, Enter and Space), and an
 * item of a search row that gets focus while it is (partly) out of sight
 * slides the row just far enough to show it, at once, without the slide's
 * animation (the browser would otherwise scroll the clipped viewport itself,
 * behind the component's back). The left arrow comes before the items in the
 * DOM so that Tab meets the arrows in the order they are drawn: left arrow,
 * items, right arrow. Being first, it would be painted under the items; its
 * inline z-index: 1 keeps it painted over them as before. Nothing of this runs
 * for a mouse: a press does not focus the items or the arrows.
 */
@Component({
  selector: 'app-slide-box',
  standalone: true,
  imports: [CommonModule, PressableDirective, OutOfTabOrderDirective],
  template: `
    <div class="slide-box-viewport" #viewport (scroll)="onViewportScroll()" [a11yOutOfTabOrder]="outOfTabOrder">
        <div class="scroller scroller-left" style="z-index: 1" [ngClass]="{'hidden': !scrollerLeft}" a11yPressable aria-label="Scroll left" (click)="scrollLeft($event)">
            <span class="glyphicon glyphicon-chevron-left"></span>
        </div>
        <div class="slide-box-wrapper" #wrapper [style.left.px]="leftOffset" [style.transition]="instant ? 'none' : null" (focusin)="onItemFocus($event)">
            <!-- AngularJS: the <ng-transclude> element. Its width is the width of the whole row. -->
            <span #items><ng-content></ng-content></span>
        </div>
        <div class="scroller scroller-right" [ngClass]="{'hidden': !scrollerRight}" a11yPressable aria-label="Scroll right" (click)="scrollRight($event)">
            <span class="glyphicon glyphicon-chevron-right"></span>
        </div>
    </div>
  `
})
export class SlideBoxComponent implements OnInit, OnDestroy {
  @Input() type: string | undefined;
  /**
   * The whole row is out of the Tab order (its items are given tabindex -1 by the page, for example while an
   * overlay covers them): the viewport, which Chrome would otherwise make a Tab stop of its own as a scroller
   * without focusable content, is taken out as well (a11yOutOfTabOrder, nothing changed for a mouse).
   */
  @Input() outOfTabOrder = false;

  @ViewChild('viewport', { static: true }) private viewport!: ElementRef<HTMLElement>;
  @ViewChild('items', { static: true }) private items!: ElementRef<HTMLElement>;
  @ViewChild('wrapper', { static: true }) private wrapper!: ElementRef<HTMLElement>;

  /** Width of each arrow (override.css #search .search-result-row .scroller-left/-right). */
  static readonly ARROW_WIDTH = 70;

  /** True after a slide made for keyboard focus: drawn at once, without the 300ms transition. */
  instant = false;

  scrollBarWidths = 40;
  scrollerLeft = false;
  scrollerRight = false;
  leftOffset = 0;
  scrollBy = 660;
  windowWidth = 0;

  private destroy$ = new Subject<void>();

  constructor(private appState: ApplicationStateService, private focusRestore: FocusRestoreService) {}

  ngOnInit(): void {
    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(w => {
        this.windowWidth = w.width;
        this.reAdjust();
      });

    // The new results are on the page only after this event has been handled.
    this.appState.on('searchCtrl::newSearch')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => setTimeout(() => this.reAdjust(), 0));

    this.appState.on('searchCtrl::changeResult')
      .pipe(takeUntil(this.destroy$))
      .subscribe(d => {
        if (d.type == this.type) {
          this.scrollToResult(d.objectIndex);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private widthOfList(): number {
    return this.items.nativeElement.offsetWidth;
  }

  private viewportWidth(): number {
    return this.viewport.nativeElement.offsetWidth;
  }

  /** Negative when part of the row is out of sight on the right. */
  private widthOfHidden(): number {
    return (this.viewportWidth() - this.widthOfList() - this.leftOffset) - this.scrollBarWidths;
  }

  /** Shows each arrow only when there is something to slide to on its side. */
  private reAdjust(): void {
    this.scrollerRight = this.widthOfHidden() < 0;
    this.scrollerLeft = this.leftOffset < 0;
  }

  scrollRight(event?: MouseEvent): void {
    this.instant = false;
    const newOffset = this.leftOffset - this.scrollBy;
    const maxOffset = this.viewportWidth() - this.widthOfList() - this.scrollBarWidths;
    if (newOffset < maxOffset) {
      this.leftOffset = maxOffset;
    } else {
      this.leftOffset = newOffset;
    }
    this.reAdjust();
    if (event && isKeyboardLikeClick(event) && !this.scrollerRight) {
      // The arrow pressed from the keyboard is gone (the end is in view): focus goes to the last item.
      this.focusRestore.focusIfLost(() => this.itemControl('last'));
    }
  }

  scrollLeft(event?: MouseEvent): void {
    this.instant = false;
    const newOffset = this.leftOffset + this.scrollBy;
    if (newOffset > 0) {
      this.leftOffset = 0;
    } else {
      this.leftOffset = newOffset;
    }
    this.reAdjust();
    if (event && isKeyboardLikeClick(event) && !this.scrollerLeft) {
      // The arrow pressed from the keyboard is gone (the start is in view): focus goes to the first item.
      this.focusRestore.focusIfLost(() => this.itemControl('first'));
    }
  }

  /** Focus entered an item of the row: slide it into view if it is out of sight (search rows only). */
  onItemFocus(event: FocusEvent): void {
    const target = event.target as Element | null;
    const item = target && typeof target.closest === 'function' ? target.closest('.search-result-item') as HTMLElement | null : null;
    if (!item || !this.slides()) {
      return;
    }
    this.reveal(item);
  }

  /**
   * The browser scrolls a clipped (overflow: hidden) viewport by itself to show a focused element; the row is
   * moved with `left` instead, so any such scroll is undone (search rows only; the exhibition strip scrolls).
   */
  onViewportScroll(): void {
    const viewport = this.viewport.nativeElement;
    if (viewport.scrollLeft !== 0 && this.slides()) {
      viewport.scrollLeft = 0;
    }
  }

  /**
   * Slides the row the least that shows the whole item, clear of the arrows (70px wide), within the row's ends,
   * and at once: the item has focus now, and the browser would otherwise scroll the viewport to it.
   */
  reveal(item: HTMLElement): void {
    const width = this.viewportWidth();
    const start = item.offsetLeft;
    const end = start + item.offsetWidth;
    let offset = this.leftOffset;
    if (end + offset > width - SlideBoxComponent.ARROW_WIDTH) {
      offset = width - SlideBoxComponent.ARROW_WIDTH - end;
    }
    if (start + offset < 0) {
      offset = -start;
    }
    if (offset < 0 && start + offset < SlideBoxComponent.ARROW_WIDTH) {
      offset = SlideBoxComponent.ARROW_WIDTH - start;
    }
    const maxOffset = Math.min(0, width - this.widthOfList() - this.scrollBarWidths);
    offset = Math.max(maxOffset, Math.min(0, offset)) || 0;
    if (offset !== this.leftOffset) {
      this.instant = true;
      this.leftOffset = offset;
      const wrapper = this.wrapper.nativeElement;
      wrapper.style.transition = 'none';
      wrapper.style.left = offset + 'px';
      this.reAdjust();
    }
    this.viewport.nativeElement.scrollLeft = 0;
  }

  /** A search row laid out as a sliding window (768px and wider): its viewport clips. */
  private slides(): boolean {
    return !!this.type && getComputedStyle(this.viewport.nativeElement).overflowX === 'hidden';
  }

  /** The control (the handprint's <a>) of the first or last item of the row. */
  private itemControl(which: 'first' | 'last'): HTMLElement | null {
    const items = this.items.nativeElement.querySelectorAll('.search-result-item a');
    return (items.length ? items[which === 'first' ? 0 : items.length - 1] : null) as HTMLElement | null;
  }

  /** Slides the row so that the item at this position (each is 235px wide) is in view. */
  scrollToResult(objectIndex: number): void {
    this.instant = false;
    const objectStart = objectIndex * 235;
    const objectEnd = objectStart + 235;
    const viewWidth = this.viewportWidth();

    //Part of the handprint is hidden on the right
    if (objectEnd + this.leftOffset > viewWidth) {
      if ((this.widthOfHidden() * -1) > viewWidth) {
        this.leftOffset = objectStart * -1;
      } else {
        this.leftOffset = viewWidth - this.widthOfList() - this.scrollBarWidths;
      }
    }

    //Part of the handprint is hidden on the left
    if (objectStart < this.leftOffset * -1) {
      this.leftOffset = objectStart * -1;
    }

    this.reAdjust();
  }
}
