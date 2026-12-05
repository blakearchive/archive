import { Directive, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { ImageManipulationService } from '../services/image-manipulation.service';

/**
 * Fits the image of an object into the viewer and turns it when Rotate is
 * used (AngularJS ovp-image). It goes on the element that holds the image:
 *
 *   <a class="object-img-container" ovp-image>
 *       <img [src]="...">
 *   </a>
 *
 * Each time the image loads it is sized from its proportions and the height of
 * the element around the container: an upright image fills the height, a wide
 * one is given that height as its width and centred, and a very wide one (more
 * than twice as wide as high) fills the width.
 *
 * The container gets the class "rotated" and a CSS rotation whenever
 * ImageManipulationService's transform says the image is turned.
 */
@Directive({
  selector: '[ovp-image]',
  standalone: true
})
export class OvpImageDirective implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // 'load' does not bubble, so it is caught on its way down to the image.
  private onLoad = (event: Event) => {
    const image = event.target as HTMLImageElement;
    if (image && image.tagName === 'IMG' && image.parentElement === this.element.nativeElement) {
      this.fit(image);
    }
  };

  constructor(
    private element: ElementRef<HTMLElement>,
    private imageManipulation: ImageManipulationService,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    this.element.nativeElement.addEventListener('load', this.onLoad, true);

    this.imageManipulation.transform$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.transformRotate();
        this.setStyles();
      });

    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.transformRotate();
        this.setStyles();
      });
  }

  ngOnDestroy(): void {
    this.element.nativeElement.removeEventListener('load', this.onLoad, true);
    this.destroy$.next();
    this.destroy$.complete();
  }

  private fit(image: HTMLImageElement): void {
    const me = this.element.nativeElement;
    const container = me.parentElement;
    const height = image.naturalHeight;
    const width = image.naturalWidth;
    const parentHeight = container ? contentHeight(container) : 0;
    const descId = new URLSearchParams(window.location.search).get('descId');

    // Very wide images, and a few plates of the Job temperas (Butlin 343) that are shown the same way.
    if (width > (2 * height) || descId == 'but343.1.pt.08' || descId == 'but343.1.pt.10' || descId == 'but343.1.pt.13' || descId == 'but343.1.pt.15' || descId == 'but343.1.pt.16') {
      image.style.height = 'auto';
      image.style.width = '100%';
      image.style.marginTop = '0';
      me.style.display = 'flex';
      me.style.justifyContent = 'center';
      me.style.alignItems = 'center';
    } else if (width > height) {
      const newHeight = Math.round(height * parentHeight / width);
      const margin = Math.round((parentHeight - newHeight) / 2);
      image.style.height = 'auto';
      image.style.width = parentHeight + 'px';
      image.style.marginTop = margin + 'px';
    } else {
      image.style.height = '100%';
      image.style.width = 'auto';
      image.style.marginTop = '0';
    }
  }

  private transformRotate(): void {
    if (this.imageManipulation.transform.rotate == 0) {
      this.element.nativeElement.classList.remove('rotated');
    } else {
      this.element.nativeElement.classList.add('rotated');
    }
  }

  private setStyles(): void {
    const transform = this.imageManipulation.transform;
    const transformString = 'rotate(' + transform.rotate + 'deg)';
    // Kept on the service as well: the magnifying glass turns with the image.
    transform.style['transform'] = transformString;
    this.element.nativeElement.style.transform = transformString;
  }
}

/** The height of an element's content in pixels, without padding and border (jQuery's .height()). */
function contentHeight(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let height = parseFloat(styles.height) || 0;
  if (styles.boxSizing === 'border-box') {
    height -= (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0) +
      (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  }
  return height;
}
