import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy } from '@angular/core';
import OpenSeadragon from 'openseadragon';

/**
 * A zoomable image viewer: OpenSeadragon 2.4.2 inside a <seadragon> element
 * (the AngularJS ng-openseadragon library, module "ui.openseadragon"). The
 * works in preview show their image with it:
 *
 *   <seadragon id="seadragon" *ngIf="optionsSet" [options]="options"></seadragon>
 *
 * `options` are OpenSeadragon's (tileSources, toolbar, prefixUrl, ...); the
 * viewer is built in this element. OpenSeadragon draws its own controls (zoom
 * in, zoom out, home) and handles dragging and the mouse wheel.
 */
@Component({
  selector: 'seadragon',
  standalone: true,
  template: ''
})
export class SeadragonComponent implements AfterViewInit, OnDestroy {
  @Input() options: any;

  private osd: any = null;

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    // The AngularJS directive built the viewer when it was linked and again
    // when its watch on the options first ran, so the first viewer's buttons
    // stayed in the toolbar under the second's. Building it twice keeps the
    // page as it was.
    this.build();
    this.build();
  }

  ngOnDestroy(): void {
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
}
