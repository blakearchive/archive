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
  @Input('tooltip-placement') placement: 'top' | 'bottom' | 'left' | 'right' = 'top';
  /** tooltip-trigger="click": a click shows the tooltip and the next click hides it, instead of the mouse passing over. */
  @Input('tooltip-trigger') trigger = 'mouseenter';

  private tip: HTMLElement | null = null;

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
      if (this.tip) {
        this.hide();
      } else {
        this.show();
      }
    }
  }

  show(): void {
    if (this.tip || !this.tooltip) {
      return;
    }

    const host = this.host.nativeElement;
    const tip = document.createElement('div');
    tip.className = `tooltip fade ${this.placement}`;
    tip.setAttribute('role', 'tooltip');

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

    const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = host;
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;
    const centredTop = top + height / 2 - tipHeight / 2;
    const centredLeft = left + width / 2 - tipWidth / 2;

    const position = {
      top: { top: top - tipHeight, left: centredLeft },
      bottom: { top: top + height, left: centredLeft },
      left: { top: centredTop, left: left - tipWidth },
      right: { top: centredTop, left: left + width }
    }[this.placement];

    tip.style.top = `${position.top}px`;
    tip.style.left = `${position.left}px`;
    tip.classList.add('in');
    this.tip = tip;
  }

  hide(): void {
    this.tip?.remove();
    this.tip = null;
  }

  ngOnDestroy(): void {
    this.hide();
  }
}
