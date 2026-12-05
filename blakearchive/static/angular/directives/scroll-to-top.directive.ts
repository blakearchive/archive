import { Directive, HostListener } from '@angular/core';

/**
 * Moves the scroll position of each element to `to` over `duration`
 * milliseconds, the way jQuery's animate({scrollTop: to}, duration) did with
 * its default "swing" easing. The AngularJS directives used jQuery's named
 * speeds: 'fast' is 200 ms, 'slow' is 600 ms.
 */
export function animateScrollTop(elements: Array<Element | null>, to: number, duration: number): void {
  elements.forEach(element => {
    if (!element) {
      return;
    }
    const from = element.scrollTop;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(Math.max((now - startTime) / duration, 0), 1);
      const eased = 0.5 - Math.cos(progress * Math.PI) / 2;
      element.scrollTop = from + (to - from) * eased;
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  });
}

/**
 * Scrolls the page, and the work-information overlay if it is open, back to
 * the top. This is what a click on an AngularJS scroll-to-top element did:
 *
 *   $('html, body').animate({scrollTop: 0}, 'fast');
 *   $("#Overlay").animate({scrollTop: 0}, 'fast');
 *
 * It is a function of its own so that HTML which is not part of an Angular
 * template (the static pages) can have the same behaviour.
 */
export function scrollToTop(): void {
  animateScrollTop(
    [document.documentElement, document.body, document.getElementById('Overlay')],
    0,
    200
  );
}

/**
 * AngularJS scroll-to-top: a click on the element scrolls back to the top.
 * Written either way in a template: <a scrollToTop> or <a scroll-to-top>.
 */
@Directive({
  selector: '[scrollToTop], [scroll-to-top]',
  standalone: true
})
export class ScrollToTopDirective {
  @HostListener('click')
  onClick(): void {
    scrollToTop();
  }
}
