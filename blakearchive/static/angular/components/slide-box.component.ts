import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';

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
 */
@Component({
  selector: 'app-slide-box',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="slide-box-viewport" #viewport>
        <div class="slide-box-wrapper" [style.left.px]="leftOffset">
            <!-- AngularJS: the <ng-transclude> element. Its width is the width of the whole row. -->
            <span #items><ng-content></ng-content></span>
        </div>
        <div class="scroller scroller-left" [ngClass]="{'hidden': !scrollerLeft}" (click)="scrollLeft()">
            <span class="glyphicon glyphicon-chevron-left"></span>
        </div>
        <div class="scroller scroller-right" [ngClass]="{'hidden': !scrollerRight}" (click)="scrollRight()">
            <span class="glyphicon glyphicon-chevron-right"></span>
        </div>
    </div>
  `
})
export class SlideBoxComponent implements OnInit, OnDestroy {
  @Input() type: string | undefined;

  @ViewChild('viewport', { static: true }) private viewport!: ElementRef<HTMLElement>;
  @ViewChild('items', { static: true }) private items!: ElementRef<HTMLElement>;

  scrollBarWidths = 40;
  scrollerLeft = false;
  scrollerRight = false;
  leftOffset = 0;
  scrollBy = 660;
  windowWidth = 0;

  private destroy$ = new Subject<void>();

  constructor(private appState: ApplicationStateService) {}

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

  scrollRight(): void {
    const newOffset = this.leftOffset - this.scrollBy;
    const maxOffset = this.viewportWidth() - this.widthOfList() - this.scrollBarWidths;
    if (newOffset < maxOffset) {
      this.leftOffset = maxOffset;
    } else {
      this.leftOffset = newOffset;
    }
    this.reAdjust();
  }

  scrollLeft(): void {
    const newOffset = this.leftOffset + this.scrollBy;
    if (newOffset > 0) {
      this.leftOffset = 0;
    } else {
      this.leftOffset = newOffset;
    }
    this.reAdjust();
  }

  /** Slides the row so that the item at this position (each is 235px wide) is in view. */
  scrollToResult(objectIndex: number): void {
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
