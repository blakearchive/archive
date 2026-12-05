import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { WindowSizeService, WindowSize } from '../services/window-size.service';

/**
 * Gives an element the height of the window less a fixed amount, and keeps it
 * so when the window is resized (AngularJS auto-height):
 *
 *   <div class="flex" auto-height adjust="270" breakpoint="992">
 *
 * - adjust: pixels to leave for what is above and below the element.
 * - breakpoint: below this window width the element keeps its natural height.
 * - divide: divide the remaining height by this number.
 *
 * The values may be written as text (adjust="270") or bound ([adjust]="n").
 */
@Directive({
  selector: '[auto-height]',
  standalone: true
})
export class AutoHeightDirective implements OnInit, OnDestroy {
  @Input() adjust: any;
  @Input() breakpoint: any;
  @Input() divide: any;

  private destroy$ = new Subject<void>();

  constructor(
    private element: ElementRef<HTMLElement>,
    private windowSize: WindowSizeService,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    this.setStyles(this.windowSize);

    // The event says that the window has changed; the size is read from the
    // service, which measures it the way the rest of the page was laid out for.
    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.setStyles(this.windowSize));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setStyles(windowSize: WindowSize): void {
    const element = this.element.nativeElement;
    const adjust = toNumber(this.adjust);
    const breakpoint = toNumber(this.breakpoint);
    const divide = toNumber(this.divide);

    if (windowSize.width < breakpoint) {
      element.style.height = 'auto';
    } else if (windowSize.height == screen.height && element.id == 'previewwindow') {
      // A work in preview shown full screen.
      element.style.height = '93.4%';
    } else {
      let newHeight = windowSize.height - adjust;
      if (divide) {
        newHeight = newHeight / divide;
      }
      setContentHeight(element, newHeight);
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
 * Sets the height of an element's content, as jQuery's .height(n) does: the
 * site's stylesheet sizes every box by its border, so padding and border are
 * added to the height written on the element.
 */
export function setContentHeight(element: HTMLElement, height: number): void {
  if (isNaN(height)) {
    return;
  }

  const styles = getComputedStyle(element);
  let extra = 0;
  if (styles.boxSizing === 'border-box') {
    extra = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0) +
      (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  }

  element.style.height = Math.max(0, height + extra) + 'px';
}
