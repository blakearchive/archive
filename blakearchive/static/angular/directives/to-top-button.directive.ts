import { Directive, ElementRef, NgZone, OnDestroy, OnInit } from '@angular/core';

/**
 * AngularJS to-top-button: the "Back to top" control gets the class
 * "scrolling" (which the stylesheet uses to slide it into view) once the page
 * has been scrolled more than 50 pixels, and loses it again at the top.
 */
@Directive({
  selector: '[appToTopButton], [to-top-button]',
  standalone: true
})
export class ToTopButtonDirective implements OnInit, OnDestroy {
  private onScroll = (): void => {
    this.elementRef.nativeElement.classList.toggle('scrolling', window.pageYOffset > 50);
  };

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    private zone: NgZone
  ) {}

  ngOnInit(): void {
    // Only a class on this element changes, so Angular need not check the
    // whole application on every scroll event.
    this.zone.runOutsideAngular(() => window.addEventListener('scroll', this.onScroll));
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
  }
}
