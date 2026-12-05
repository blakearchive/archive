import { Directive, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { distinctUntilChanged, map, takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ImageManipulationService } from '../services/image-manipulation.service';

/**
 * The magnifying glass written for the works in preview (AngularJS
 * magnify-image-preview, directives/magnify-image-preview). It goes on an image:
 *
 *   <img magnify-image-preview src="/images/previews/<id>/<dbi>.cc.jpg">
 *
 * It is the object viewer's magnify-image with its own glass, a
 * <div class="glass-preview"> (css/magnifypreview.css), added to the end of the
 * page: while Magnify is on (the application state's `zoom`), the glass
 * follows the pointer over the image and shows that part of the image with
 * "100" in its address replaced by "300".
 *
 * The AngularJS preview page had stopped using it (its <img> is commented out
 * in controllers/preview/preview.html; the page uses the OpenSeadragon viewer),
 * so no page uses it. It is kept so that nothing the old application had is lost.
 */
@Directive({
  selector: '[magnify-image-preview]',
  standalone: true
})
export class MagnifyImagePreviewDirective implements OnInit, OnDestroy {
  private glass: HTMLDivElement;
  private native_width = 0;
  private native_height = 0;
  /** The image whose size native_width and native_height are, so a new image is measured afresh. */
  private nativeSrc: string | null = null;
  private mouse = { x: 0, y: 0 };
  private destroy$ = new Subject<void>();

  constructor(
    private element: ElementRef<HTMLImageElement>,
    private imageManipulation: ImageManipulationService,
    private appState: ApplicationStateService,
    private bds: BlakeDataService
  ) {
    // Add the magnifying glass
    this.glass = document.createElement('div');
    this.glass.setAttribute('class', 'glass-preview');
  }

  ngOnInit(): void {
    document.body.appendChild(this.glass);

    this.element.nativeElement.addEventListener('mousemove', this.onImageMouseMove);
    this.glass.addEventListener('mouseout', this.onGlassMouseOut);

    this.imageManipulation.transform$
      .pipe(takeUntil(this.destroy$))
      .subscribe(transform => {
        Object.keys(transform.style).forEach(name => this.glass.style.setProperty(name, transform.style[name]));
      });

    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        if (!state.zoom) {
          this.glass.classList.remove('glass-on');
        }
      });

    // Another object: measure the image again.
    this.appState.on('change::selectedObject')
      .pipe(map(() => this.bds.object), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.nativeSrc = null);
  }

  ngOnDestroy(): void {
    this.element.nativeElement.removeEventListener('mousemove', this.onImageMouseMove);
    this.glass.remove();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private onImageMouseMove = (e: MouseEvent) => {
    if (!this.appState.getCurrentState().zoom) {
      return;
    }

    let src = this.element.nativeElement.getAttribute('src') || '';
    src = src.replace('100', '300');

    if (src) {
      this.glass.style.backgroundImage = 'url(' + src + ')';
      this.glass.style.backgroundRepeat = 'no-repeat';
    }

    // The size of the large image is needed before the glass can show it.
    if (this.nativeSrc !== src) {
      const image_object = new Image();
      image_object.onload = () => {
        this.native_width = image_object.width;
        this.native_height = image_object.height;
        this.nativeSrc = src;

        this.glass.classList.add('glass-on');
        this.mouseMove(e);
        this.glass.addEventListener('mousemove', this.mouseMove);
      };
      image_object.src = src;
      return;
    }

    this.glass.classList.add('glass-on');
    this.mouseMove(e);
    this.glass.addEventListener('mousemove', this.mouseMove);
  };

  private onGlassMouseOut = () => {
    this.glass.removeEventListener('mousemove', this.mouseMove);
  };

  private mouseMove = (e: MouseEvent) => {
    const cur_img = this.element.nativeElement;
    const rect = cur_img.getBoundingClientRect();
    const magnify_offset = { left: rect.left + window.pageXOffset, top: rect.top + window.pageYOffset };
    let checkWidth: number, checkHeight: number;

    if ((this.imageManipulation.transform.rotate % 180) != 0) {
      checkHeight = width(cur_img);
      checkWidth = height(cur_img);
    } else {
      checkHeight = height(cur_img);
      checkWidth = width(cur_img);
    }
    this.mouse.x = e.pageX - magnify_offset.left;
    this.mouse.y = e.pageY - magnify_offset.top;

    // The glass shows only while the pointer is over the image.
    if (this.mouse.x < checkWidth && this.mouse.y < checkHeight && this.mouse.x > 0 && this.mouse.y > 0) {
      this.magnify(e);
    } else {
      this.glass.classList.remove('glass-on');
    }
  };

  /**
   * Places the glass over the pointer and shows in it the part of the large
   * image under the pointer, for each of the four orientations Rotate gives.
   */
  private magnify(e: MouseEvent): void {
    const cur_img = this.element.nativeElement;
    const mouse = this.mouse;
    const orientation = this.imageManipulation.transform.orientation;
    const glassWidth = width(this.glass);
    const glassHeight = height(this.glass);
    let newX: number, newY: number, rx = 0, ry = 0;

    if (orientation == 4) {
      newY = width(cur_img) - mouse.y;
      rx = Math.round(newY / width(cur_img) * this.native_width - glassWidth / 2) * -1;
      ry = Math.round(mouse.x / height(cur_img) * this.native_height - glassHeight / 2) * -1;
    }

    if (orientation == 3) {
      newY = height(cur_img) - mouse.y;
      newX = width(cur_img) - mouse.x;
      rx = Math.round(newX / width(cur_img) * this.native_width - glassWidth / 2) * -1;
      ry = Math.round(newY / height(cur_img) * this.native_height - glassHeight / 2) * -1;
    }

    if (orientation == 2) {
      newX = height(cur_img) - mouse.x;
      rx = Math.round(mouse.y / width(cur_img) * this.native_width - glassWidth / 2) * -1;
      ry = Math.round(newX / height(cur_img) * this.native_height - glassHeight / 2) * -1;
    }

    if (orientation == 1) {
      rx = Math.round(mouse.x / width(cur_img) * this.native_width - glassWidth / 2) * -1;
      ry = Math.round(mouse.y / height(cur_img) * this.native_height - glassHeight / 2) * -1;
    }

    this.glass.style.left = (e.pageX - glassWidth / 2) + 'px';
    this.glass.style.top = (e.pageY - glassHeight / 2) + 'px';
    this.glass.style.backgroundPosition = rx + 'px ' + ry + 'px';
  }
}

/** The width of an element's content, without padding and border (jQuery's .width()). */
function width(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let value = parseFloat(styles.width) || 0;
  if (styles.boxSizing === 'border-box') {
    value -= (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0) +
      (parseFloat(styles.borderLeftWidth) || 0) + (parseFloat(styles.borderRightWidth) || 0);
  }
  return value;
}

/** The height of an element's content: see width(). */
function height(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let value = parseFloat(styles.height) || 0;
  if (styles.boxSizing === 'border-box') {
    value -= (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0) +
      (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  }
  return value;
}
