import { Directive, ElementRef, Input, OnChanges, OnDestroy } from '@angular/core';
import { isNativelyFocusable, preventMouseFocus } from './focusable';

/**
 * Takes an element out of the Tab order while the bound condition holds, with nothing changed for a mouse:
 *
 *   <div id="compare" [a11yOutOfTabOrder]="galleryCovered">
 *
 * While true the element has tabindex="-1" (Tab passes it by; a scroller that Chrome would make a Tab stop of
 * its own is passed by too). An element that could not take focus before (a <div>) would take it from a mouse
 * press with tabindex -1, which the AngularJS site never did: the attribute is taken away for the length of
 * each press (preventMouseFocus), so a press inside focuses what it focused before. While false the element is
 * left as the template wrote it: the attribute is only removed if this directive set it.
 */
@Directive({
  selector: '[a11yOutOfTabOrder]',
  standalone: true
})
export class OutOfTabOrderDirective implements OnChanges, OnDestroy {
  @Input() a11yOutOfTabOrder: boolean | null | undefined = false;

  private set = false;
  private removeGuard: (() => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    const el = this.element.nativeElement;
    if (this.a11yOutOfTabOrder) {
      if (!this.set) {
        if (el.hasAttribute('tabindex')) {
          // The template gave it a tabindex of its own: left alone.
          return;
        }
        el.setAttribute('tabindex', '-1');
        this.set = true;
        if (!isNativelyFocusable(el) && !this.removeGuard) {
          this.removeGuard = preventMouseFocus(el, () => this.set, () => (this.set ? '-1' : null));
        }
      }
    } else if (this.set) {
      this.set = false;
      el.removeAttribute('tabindex');
    }
  }

  ngOnDestroy(): void {
    this.removeGuard?.();
    this.removeGuard = null;
  }
}
