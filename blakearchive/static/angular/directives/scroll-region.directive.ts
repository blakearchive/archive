import { Directive, ElementRef, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { preventMouseFocus } from '../a11y/focusable';

/**
 * A box of text that scrolls on its own (the tray's panels, the transcription
 * beside the image, the transcriptions in Compare) as a Tab stop, so that the
 * arrow keys and Page Up/Down can scroll it (VIEWER-17, WCAG 2.1.1). Chrome
 * and Firefox make such boxes focusable by themselves; Safari does not.
 *
 *   <div class="panel-body" a11yScrollRegion="Diplomatic Transcription text">
 *
 * The element gets tabindex="0", role="region" and the label as its name. A
 * mouse press does not focus it (preventMouseFocus): clicking or selecting
 * text in the box leaves focus where the AngularJS site left it.
 */
@Directive({
  selector: '[a11yScrollRegion]',
  standalone: true
})
export class ScrollRegionDirective implements OnInit, OnChanges, OnDestroy {
  /** The region's name. */
  @Input('a11yScrollRegion') label = '';

  private removeGuard: (() => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    const el = this.element.nativeElement;
    el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) {
      el.setAttribute('role', 'region');
    }
    this.removeGuard = preventMouseFocus(el, () => true, () => '0');
    this.applyLabel();
  }

  ngOnChanges(): void {
    this.applyLabel();
  }

  ngOnDestroy(): void {
    this.removeGuard?.();
    this.removeGuard = null;
  }

  private applyLabel(): void {
    const el = this.element.nativeElement;
    if (this.label) {
      el.setAttribute('aria-label', this.label);
    } else {
      el.removeAttribute('aria-label');
    }
  }
}
