import { Directive, ElementRef, Input, OnInit } from '@angular/core';
import { WindowSizeService } from '../services/window-size.service';

/**
 * Gives an element a width worked out from the width of the window when it is
 * first shown (AngularJS auto-width):
 *
 *   <div class="object-preview" auto-width adjust="100" breakpoint="992" divide="3">
 *
 * - adjust: pixels to take off the window's width.
 * - breakpoint: below this window width the element keeps its natural width.
 * - percent: multiply what is left by this factor.
 * - divide: then divide it by this number.
 *
 * The values may be written as text (adjust="100") or bound ([adjust]="n").
 *
 * The width is not recalculated when the window is resized. The AngularJS
 * directive meant to (it watched the window's width) but handed its own
 * function a number where a size was expected, which changed nothing. The
 * port behaves as the site did.
 */
@Directive({
  selector: '[auto-width]',
  standalone: true
})
export class AutoWidthDirective implements OnInit {
  @Input() adjust: any;
  @Input() breakpoint: any;
  @Input() divide: any;
  @Input() percent: any;

  constructor(
    private element: ElementRef<HTMLElement>,
    private windowSize: WindowSizeService
  ) {}

  ngOnInit(): void {
    this.setStyles(this.windowSize);
  }

  setStyles(windowSize: { width: number }): void {
    const element = this.element.nativeElement;
    const adjust = toNumber(this.adjust);
    const breakpoint = toNumber(this.breakpoint);
    const divide = toNumber(this.divide);
    const percent = toNumber(this.percent);

    if (windowSize.width < breakpoint) {
      element.style.width = '';
    } else {
      let newWidth = windowSize.width - adjust;
      if (percent) {
        newWidth = newWidth * percent;
      }
      if (divide) {
        newWidth = newWidth / divide;
      }
      setContentWidth(element, newWidth);
    }
  }
}

/** The number an attribute value stands for; NaN (which compares false) when there is none. */
function toNumber(value: any): number {
  if (value === undefined || value === null || String(value).trim() === '') {
    return NaN;
  }
  return Number(String(value).trim());
}

/**
 * Sets the width of an element's content, as jQuery's .width(n) does: the
 * site's stylesheet sizes every box by its border, so padding and border are
 * added to the width written on the element.
 */
function setContentWidth(element: HTMLElement, width: number): void {
  if (isNaN(width)) {
    return;
  }

  const styles = getComputedStyle(element);
  let extra = 0;
  if (styles.boxSizing === 'border-box') {
    extra = (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0) +
      (parseFloat(styles.borderLeftWidth) || 0) + (parseFloat(styles.borderRightWidth) || 0);
  }

  element.style.width = Math.max(0, width + extra) + 'px';
}
