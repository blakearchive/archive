import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy } from '@angular/core';
import OpenSeadragon from 'openseadragon';
import { preventMouseFocus } from '../a11y/focusable';

/**
 * A zoomable image viewer: OpenSeadragon 2.4.2 inside a <seadragon> element
 * (the AngularJS ng-openseadragon library, module "ui.openseadragon"). The
 * works in preview show their image with it:
 *
 *   <seadragon id="seadragon" *ngIf="optionsSet" [options]="options" [label]="'Zoomable image: ' + title"></seadragon>
 *
 * `options` are OpenSeadragon's (tileSources, toolbar, prefixUrl, ...); the
 * viewer is built in this element. OpenSeadragon draws its own controls (zoom
 * in, zoom out, home) and handles dragging and the mouse wheel.
 *
 * For the keyboard and screen readers (WCAG 2.1.1, 4.1.2): OpenSeadragon's
 * buttons are <div title="Zoom in"> with tabindex -1. They become Tab stops
 * named by their tooltip, role button, with Space as well as Enter (which
 * OpenSeadragon itself answers once the button can have focus). A mouse press
 * still does not focus them (preventMouseFocus), so nothing is drawn
 * differently after a click. The buttons left in the toolbar by the first,
 * destroyed viewer (see ngAfterViewInit) are hidden from screen readers. The
 * image area (a Tab stop already, with OpenSeadragon's own keys: arrows, + -,
 * 0, r) gets role application and the `label`.
 */
@Component({
  selector: 'seadragon',
  standalone: true,
  template: ''
})
export class SeadragonComponent implements AfterViewInit, OnDestroy {
  @Input() options: any;
  /** The name of the image area for screen readers (the keys are added to it). */
  @Input() label = 'Zoomable image';

  private osd: any = null;
  private cleanups: Array<() => void> = [];

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    // The AngularJS directive built the viewer when it was linked and again
    // when its watch on the options first ran, so the first viewer's buttons
    // stayed in the toolbar under the second's. Building it twice keeps the
    // page as it was.
    const toolbar = this.toolbarElement();
    const before = new Set(toolbar ? Array.from(toolbar.querySelectorAll('[title]')) : []);
    this.build();
    this.build();
    this.zone.runOutsideAngular(() => this.makeAccessible(before));
  }

  ngOnDestroy(): void {
    this.cleanups.forEach(fn => fn());
    this.cleanups = [];
    this.osd?.destroy();
    this.osd = null;
  }

  private build(): void {
    if (this.osd) {
      this.osd.destroy();
      this.osd = null;
    }
    const options = Object.assign({}, this.options, {
      id: 'openseadragon-' + Math.random(),
      element: this.element.nativeElement
    });
    // Its animation frames and mouse handling need no change detection.
    this.osd = this.zone.runOutsideAngular(() => OpenSeadragon(options));
  }

  private toolbarElement(): HTMLElement | null {
    const toolbar = this.options?.toolbar;
    return typeof toolbar === 'string' ? document.getElementById(toolbar) : null;
  }

  /** Names and keys for the live viewer's buttons and image area; the dead viewer's buttons hidden. */
  private makeAccessible(before: Set<Element>): void {
    const osd = this.osd;
    if (!osd) {
      return;
    }
    const buttons: any[] = (osd.buttons && osd.buttons.buttons) || [];
    const live = new Set(buttons.map(b => b.element));
    const toolbar = this.toolbarElement();
    if (toolbar) {
      toolbar.querySelectorAll<HTMLElement>('[title]').forEach(el => {
        if (!live.has(el) && !before.has(el)) {
          el.setAttribute('aria-hidden', 'true');
        }
      });
    }
    for (const button of buttons) {
      const el: HTMLElement | undefined = button.element;
      if (!el) {
        continue;
      }
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', button.tooltip || el.title || '');
      this.cleanups.push(preventMouseFocus(el, () => true, () => '0'));
      let spaceArmed = false;
      const keydown = (event: KeyboardEvent) => {
        if (event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          spaceArmed = !event.repeat;
        }
      };
      const keyup = (event: KeyboardEvent) => {
        if ((event.key === ' ' || event.key === 'Spacebar') && spaceArmed) {
          spaceArmed = false;
          // What OpenSeadragon does for Enter on a button.
          button.raiseEvent('click', { originalEvent: event });
          button.raiseEvent('release', { originalEvent: event });
        }
      };
      el.addEventListener('keydown', keydown);
      el.addEventListener('keyup', keyup);
      this.cleanups.push(() => {
        el.removeEventListener('keydown', keydown);
        el.removeEventListener('keyup', keyup);
      });
    }
    const canvas: HTMLElement | undefined = osd.canvas;
    if (canvas) {
      canvas.setAttribute('role', 'application');
      canvas.setAttribute('aria-label', this.label + '. Arrow keys move the image, plus and minus zoom, 0 shows all of it.');
    }
  }
}
