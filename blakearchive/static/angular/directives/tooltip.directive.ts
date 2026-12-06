import { Directive, ElementRef, HostListener, Input, OnDestroy } from '@angular/core';

/**
 * Bootstrap 3 tooltip, written the way the AngularJS templates used
 * angular-ui-bootstrap's:
 *
 *   <button tooltip="Help for this page" tooltip-placement="bottom">
 *
 * The tooltip element is inserted directly after its host, which the stylesheet
 * depends on (`.black-tooltip-arrow + .tooltip.bottom > .tooltip-arrow`).
 */
@Directive({
  selector: '[tooltip]',
  standalone: true
})
export class TooltipDirective implements OnDestroy {
  @Input() tooltip = '';
  /** 'top' | 'bottom' | 'left' | 'right', optionally with an alignment: 'top-right', 'bottom-left' ... */
  @Input('tooltip-placement') placement = 'top';
  /** tooltip-trigger="click": a click shows the tooltip and the next click hides it, instead of the mouse passing over. */
  @Input('tooltip-trigger') trigger = 'mouseenter';

  private tip: HTMLElement | null = null;
  /** A tooltip that has been hidden fades out and leaves the page half a second later. */
  private removeTimer: any = null;

  constructor(private host: ElementRef<HTMLElement>) {}

  @HostListener('mouseenter')
  onMouseEnter(): void {
    if (this.trigger !== 'click') {
      this.show();
    }
  }

  @HostListener('mouseleave')
  onMouseLeave(): void {
    if (this.trigger !== 'click') {
      this.hide();
    }
  }

  @HostListener('click')
  onClick(): void {
    if (this.trigger === 'click') {
      if (this.tip && this.removeTimer === null) {
        this.hide();
      } else {
        this.show();
      }
    }
  }

  show(): void {
    if (this.tip && this.removeTimer === null) {
      return;
    }
    // ui-bootstrap 0.12: a tooltip still fading out goes at once, and a new one is made.
    this.remove();
    if (!this.tooltip) {
      return;
    }

    const host = this.host.nativeElement;
    // ui-bootstrap's template/tooltip/tooltip-popup.html: "tooltip {{placement}}", then "fade" and "in".
    const tip = document.createElement('div');
    tip.className = `tooltip ${this.placement} fade`;

    const arrow = document.createElement('div');
    arrow.className = 'tooltip-arrow';
    const inner = document.createElement('div');
    inner.className = 'tooltip-inner';
    inner.textContent = this.tooltip;
    tip.append(arrow, inner);

    // Measure at the origin first, so the edge of the container does not
    // squeeze the tooltip while its size is being read.
    tip.style.top = '0';
    tip.style.left = '0';
    tip.style.display = 'block';
    host.insertAdjacentElement('afterend', tip);

    // As ui-bootstrap 0.12 ($position.positionElements) placed it: the side,
    // then where along that side ('top-right' is above the host, starting at
    // its right edge), from the host's box relative to its positioned parent.
    const [side, align = 'center'] = this.placement.split('-');

    const place = (): void => {
      const { top, left, width, height } = positionOf(host);
      const tipWidth = tip.offsetWidth;
      const tipHeight = tip.offsetHeight;
      const across: { [align: string]: number } = { center: left + width / 2 - tipWidth / 2, left, right: left + width };
      const down: { [align: string]: number } = { center: top + height / 2 - tipHeight / 2, top, bottom: top + height };

      const position = ({
        bottom: { top: top + height, left: across[align] },
        left: { top: down[align], left: left - tipWidth },
        right: { top: down[align], left: left + width }
      } as { [side: string]: { top: number; left: number } })[side] || { top: top - tipHeight, left: across[align] };

      tip.style.top = `${position.top}px`;
      tip.style.left = `${position.left}px`;
    };

    place();
    // Again, as ui-bootstrap did: where it now stands the tooltip may have a
    // different size (text wrapped by the edge of its container).
    place();
    tip.classList.add('in');
    this.tip = tip;
  }

  /**
   * As ui-bootstrap 0.12 hid a tooltip: it loses the "in" class, so the
   * stylesheet fades it out, and is taken out of the page 500 ms later.
   */
  hide(): void {
    if (!this.tip || this.removeTimer !== null) {
      return;
    }
    this.tip.classList.remove('in');
    this.removeTimer = setTimeout(() => this.remove(), 500);
  }

  private remove(): void {
    clearTimeout(this.removeTimer);
    this.removeTimer = null;
    this.tip?.remove();
    this.tip = null;
  }

  ngOnDestroy(): void {
    this.remove();
  }
}

/**
 * ui-bootstrap 0.12's $position.position(): the element's box (from
 * getBoundingClientRect, so with fractions of a pixel) relative to the
 * padding box of its nearest positioned ancestor, or to the document.
 */
function positionOf(element: HTMLElement): { top: number; left: number; width: number; height: number } {
  const offset = (el: Element) => {
    const box = el.getBoundingClientRect();
    return {
      top: box.top + (window.pageYOffset || document.documentElement.scrollTop),
      left: box.left + (window.pageXOffset || document.documentElement.scrollLeft)
    };
  };
  const isStatic = (el: Element) => (getComputedStyle(el).position || 'static') === 'static';

  let parent = (element.offsetParent as HTMLElement | null) || null;
  while (parent && isStatic(parent)) {
    parent = parent.offsetParent as HTMLElement | null;
  }

  const own = offset(element);
  let origin = { top: 0, left: 0 };
  if (parent) {
    origin = offset(parent);
    origin.top += parent.clientTop - parent.scrollTop;
    origin.left += parent.clientLeft - parent.scrollLeft;
  }
  const box = element.getBoundingClientRect();
  return {
    width: box.width || element.offsetWidth,
    height: box.height || element.offsetHeight,
    top: own.top - origin.top,
    left: own.left - origin.left
  };
}
