import { Directive, ElementRef, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';

/**
 * AngularJS affix: keeps an element (the side menu of the static pages) in
 * view while the page scrolls.
 *
 *   <ul affix offset-top="75" offset-start="-75" offset-bottom="420">
 *
 * - At the top of the page the element is where the stylesheet puts it.
 * - Once the page has scrolled past the element's own position plus
 *   offset-start, it is fixed offset-top pixels below the top of the window.
 * - When that would carry it into the last offset-bottom pixels of the page
 *   (the footer), it is parked 50 pixels above the bottom of its container.
 * - An element too tall to fit above the footer is never moved.
 *
 * The original also took a min-width attribute and never used it; templates
 * may still carry it, and it has no effect.
 */
@Directive({
  selector: '[affix]',
  standalone: true
})
export class AffixDirective implements OnInit, OnDestroy {
  /** Distance from the top of the window while fixed, in pixels. */
  @Input('offset-top') offsetTop: string | number = 0;
  /** Added to the element's position to give the scroll distance at which it becomes fixed. */
  @Input('offset-start') offsetStart: string | number = 0;
  /** Height of the bottom of the page the element must stay out of; 0 for none. */
  @Input('offset-bottom') offsetBottom: string | number = 0;

  private destroy$ = new Subject<void>();
  private elementOffsetTop = 0;

  private onScroll = (): void => this.affixElement();

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    private appState: ApplicationStateService,
    private zone: NgZone
  ) {}

  ngOnInit(): void {
    // Where the element sits before anything is moved. A page is at its top
    // when it opens, so this is its distance from the top of the document.
    this.elementOffsetTop = this.elementRef.nativeElement.getBoundingClientRect().top + window.pageYOffset;

    // Only this element's own style changes, so Angular need not check the
    // whole application on every scroll event.
    this.zone.runOutsideAngular(() => window.addEventListener('scroll', this.onScroll));

    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.resetWidth());
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    this.destroy$.next();
    this.destroy$.complete();
  }

  private number(value: string | number): number {
    return parseInt(String(value), 10) || 0;
  }

  /** Height of the element's content, without padding and border (jQuery's height()). */
  private contentHeight(element: HTMLElement): number {
    const style = getComputedStyle(element);
    const edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
      .reduce((sum, name) => sum + (parseFloat((style as any)[name]) || 0), 0);
    return Math.max(element.offsetHeight - edges, 0);
  }

  private setPosition(position: string, top: string, bottom: string): void {
    const style = this.elementRef.nativeElement.style;
    style.position = position;
    style.top = top;
    style.bottom = bottom;
  }

  private affixElement(): void {
    const offsetStart = this.number(this.offsetStart);
    const offsetBottom = this.number(this.offsetBottom);
    const elementHeight = this.contentHeight(this.elementRef.nativeElement);
    const pageHeight = document.body.scrollHeight;
    const doNotPass = pageHeight - offsetBottom;
    const fits = pageHeight - offsetBottom > elementHeight;

    if (offsetBottom !== 0 && window.pageYOffset + elementHeight >= doNotPass && fits) {
      this.setPosition('absolute', '', '50px');
    } else if (window.pageYOffset > this.elementOffsetTop + offsetStart && fits) {
      this.setPosition('fixed', this.offsetTop + 'px', '');
    } else {
      this.setPosition('', '', '');
    }
  }

  /** After the window has changed size: place the element afresh for the new layout. */
  private resetWidth(): void {
    if (window.pageYOffset > this.elementOffsetTop + this.number(this.offsetStart)) {
      this.setPosition('', '', '');
      this.affixElement();
    }
  }
}
