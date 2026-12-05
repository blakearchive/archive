import { Directive, ElementRef, HostListener, Input } from '@angular/core';
import { animateScrollTop } from './scroll-to-top.directive';

/** Distance of an element from the top of the document (jQuery's offset().top). */
function offsetTop(element: Element): number {
  return element.getBoundingClientRect().top + window.pageYOffset;
}

/**
 * The first element a selector names, as jQuery found it. The static pages
 * use ids that start with a digit ("#1757"), which jQuery accepts and
 * querySelector rejects, so a plain "#id" is looked up by id.
 */
function find(selector: string): Element | null {
  const id = /^#([\w-]+)$/.exec(selector);
  if (id) {
    return document.getElementById(id[1]);
  }
  try {
    return document.querySelector(selector);
  } catch (error) {
    return null;
  }
}

/**
 * What a click on an AngularJS scroll-to-element did: 300 ms later (time for
 * the page to change under the click), scroll slowly to the element the
 * selector names, stopping `offset` pixels above it so that it clears the
 * banner. Without a selector it scrolls to where the clicked element itself
 * was at the time of the click.
 *
 * It is a function of its own so that HTML which is not part of an Angular
 * template (the static pages) can have the same behaviour.
 */
export function scrollToElement(clicked: Element, selector: string | null | undefined, offset: string | null | undefined): void {
  const startingTop = offsetTop(clicked);

  setTimeout(() => {
    let top = startingTop;
    if (selector) {
      const target = find(selector);
      if (!target) {
        return;
      }
      top = offsetTop(target);
    }
    const above = offset ? parseInt(offset, 10) || 0 : 0;
    animateScrollTop([document.documentElement, document.body], top - above, 600);
  }, 300);
}

/**
 * AngularJS scroll-to-element, with its offset attribute:
 *
 *   <a scroll-to-element="#objects" offset="125">
 *   <button scroll-to-element offset="454">
 *
 * The same directive also answers to appScrollToElement.
 */
@Directive({
  selector: '[appScrollToElement], [scroll-to-element]',
  standalone: true
})
export class ScrollToElementDirective {
  /** Selector of the element to scroll to; empty for the clicked element's own place. */
  targetSelector = '';

  @Input('appScrollToElement') set appScrollToElement(value: string) { this.targetSelector = value || ''; }
  @Input('scroll-to-element') set scrollToElementAttribute(value: string) { this.targetSelector = value || ''; }

  /** Pixels to stop above the target. */
  @Input() offset: string | number = '0';

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  @HostListener('click')
  onClick(): void {
    scrollToElement(this.elementRef.nativeElement, this.targetSelector, String(this.offset));
  }
}
