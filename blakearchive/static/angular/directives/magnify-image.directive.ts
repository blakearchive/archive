import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { ImageManipulationService } from '../services/image-manipulation.service';
import { lastInputWasPointer, msSinceLastKey } from '../a11y/input-modality';
import { canTakeFocus, matchesFocusVisible, preventMouseFocus } from '../a11y/focusable';

/**
 * The magnifying glass (AngularJS magnify-image). It goes on an image:
 *
 *   <img [src]="'/images/' + object.dbi + '.100.jpg'" magnify-image>
 *
 * While Magnify is switched on (the application state's `zoom`), moving the
 * mouse over the image shows a round glass that follows the pointer and holds
 * the same part of the 300 dpi image. The glass is a <div class="glass">
 * added to the end of the page (css/magnify.css draws it); it follows the
 * image when Rotate has turned it.
 *
 * Keyboard (D8), only on an image marked `magnify-keyboard` (the copy page's
 * image): when Magnify is switched on from the keyboard, the glass appears at
 * the centre of the image. While Magnify is on and the image (or the link
 * around it) has keyboard focus, the glass shows there too, and the arrow keys
 * move it (5% of the image a press); Escape puts it away. An image that is not
 * in a link takes keyboard focus while Magnify is on (a mouse press still does
 * not focus it). The glass is a picture only: aria-hidden. Nothing changes
 * for the mouse.
 */
@Directive({
  selector: '[magnify-image]',
  standalone: true
})
export class MagnifyImageDirective implements OnInit, OnDestroy {
  /** The glass can also be used from the keyboard (see above). */
  @Input('magnify-keyboard') set keyboardInput(value: any) {
    this.keyboard = value !== false && value !== 'false' && value !== null && value !== undefined;
  }
  keyboard = false;

  private glass: HTMLDivElement;
  private native_width = 0;
  private native_height = 0;
  /** The image whose size native_width and native_height are, so a new image is measured afresh. */
  private nativeSrc: string | null = null;
  private mouse = { x: 0, y: 0 };
  private destroy$ = new Subject<void>();
  /** Where the keyboard glass is, as fractions of the image's width and height. */
  private spot = { x: 0.5, y: 0.5 };
  /** The glass on show was put there by the keyboard (not by the mouse). */
  private keyboardShown = false;
  private zoomOn: boolean | null = null;
  /** The element that takes keyboard focus for the image: its link, or the image. */
  private focusTarget: HTMLElement | null = null;
  /** The image was given tabindex="0" for Magnify (it had none of its own). */
  private addedTabindex = false;
  private stopMouseGuard: (() => void) | null = null;

  constructor(
    private element: ElementRef<HTMLImageElement>,
    private imageManipulation: ImageManipulationService,
    private appState: ApplicationStateService
  ) {
    // Add the magnifying glass
    this.glass = document.createElement('div');
    this.glass.setAttribute('class', 'glass');
    // A copy of part of the picture: nothing for a screen reader.
    this.glass.setAttribute('aria-hidden', 'true');
  }

  ngOnInit(): void {
    document.body.appendChild(this.glass);

    this.element.nativeElement.addEventListener('mousemove', this.onImageMouseMove);
    this.glass.addEventListener('mouseout', this.onGlassMouseOut);

    if (this.keyboard) {
      const img = this.element.nativeElement;
      this.focusTarget = (img.closest('a') as HTMLElement | null) || img;
      this.focusTarget.addEventListener('focus', this.onFocus);
      this.focusTarget.addEventListener('blur', this.onBlur);
      this.focusTarget.addEventListener('keydown', this.onKeydown);
    }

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
          this.keyboardShown = false;
        }
        const was = this.zoomOn;
        this.zoomOn = !!state.zoom;
        if (this.keyboard && was !== null && was !== this.zoomOn) {
          this.zoomChanged(this.zoomOn);
        }
      });
  }

  ngOnDestroy(): void {
    this.element.nativeElement.removeEventListener('mousemove', this.onImageMouseMove);
    if (this.focusTarget) {
      this.focusTarget.removeEventListener('focus', this.onFocus);
      this.focusTarget.removeEventListener('blur', this.onBlur);
      this.focusTarget.removeEventListener('keydown', this.onKeydown);
    }
    this.releaseImageFocus();
    this.glass.remove();
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Magnify was switched on or off: the image's focus, and the glass when it was the keyboard. */
  private zoomChanged(on: boolean): void {
    if (!on) {
      this.releaseImageFocus();
      return;
    }
    const img = this.element.nativeElement;
    if (this.focusTarget === img && !canTakeFocus(img)) {
      img.setAttribute('tabindex', '0');
      this.addedTabindex = true;
      this.stopMouseGuard = preventMouseFocus(img, () => this.addedTabindex, () => (this.addedTabindex ? '0' : null));
    }
    // Switched on with a key (Enter or Space on Magnify): show the glass at once.
    if (!lastInputWasPointer() && msSinceLastKey() < 2000) {
      this.spot = { x: 0.5, y: 0.5 };
      this.showKeyboardGlass();
    }
  }

  private releaseImageFocus(): void {
    if (this.stopMouseGuard) {
      this.stopMouseGuard();
      this.stopMouseGuard = null;
    }
    if (this.addedTabindex) {
      this.addedTabindex = false;
      this.element.nativeElement.removeAttribute('tabindex');
    }
  }

  private onFocus = () => {
    if (this.appState.getCurrentState().zoom && matchesFocusVisible(this.focusTarget as HTMLElement)) {
      this.showKeyboardGlass();
    }
  };

  private onBlur = () => {
    if (this.keyboardShown) {
      this.keyboardShown = false;
      this.glass.classList.remove('glass-on');
    }
  };

  private onKeydown = (e: KeyboardEvent) => {
    if (!this.appState.getCurrentState().zoom || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    const step = 0.05;
    const moves: { [key: string]: [number, number] } = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]
    };
    const move = moves[e.key];
    if (move) {
      // The arrows move the glass instead of scrolling the page.
      e.preventDefault();
      const clamp = (v: number) => Math.min(0.97, Math.max(0.03, v));
      this.spot = { x: clamp(this.spot.x + move[0]), y: clamp(this.spot.y + move[1]) };
      this.showKeyboardGlass();
    } else if ((e.key === 'Escape' || e.key === 'Esc') && this.keyboardShown) {
      e.preventDefault();
      this.keyboardShown = false;
      this.glass.classList.remove('glass-on');
    }
  };

  /** Shows the glass over the point `spot` of the image (after the large image's size is known). */
  private showKeyboardGlass(): void {
    const img = this.element.nativeElement;
    const src = this.glassSource();
    if (!src || !img.isConnected) {
      return;
    }
    this.keyboardShown = true;
    const show = () => {
      if (!this.keyboardShown || !this.appState.getCurrentState().zoom) {
        return;
      }
      const rect = img.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      this.glass.classList.add('glass-on');
      this.mouseMove({
        pageX: rect.left + window.pageXOffset + this.spot.x * rect.width,
        pageY: rect.top + window.pageYOffset + this.spot.y * rect.height
      } as MouseEvent);
    };
    if (this.nativeSrc === src) {
      show();
    } else {
      const image_object = new Image();
      image_object.onload = () => {
        this.native_width = image_object.width;
        this.native_height = image_object.height;
        this.nativeSrc = src;
        this.glass.addEventListener('mousemove', this.mouseMove);
        show();
      };
      image_object.src = src;
    }
  }

  /** Sets the glass's picture to the 300 dpi image and returns its address. */
  private glassSource(): string {
    let src = this.element.nativeElement.getAttribute('src') || '';
    src = src.replace('100', '300');
    if (src) {
      this.glass.style.backgroundImage = 'url(' + src + ')';
      this.glass.style.backgroundRepeat = 'no-repeat';
    }
    return src;
  }

  private onImageMouseMove = (e: MouseEvent) => {
    if (!this.appState.getCurrentState().zoom) {
      return;
    }
    // The mouse takes the glass over.
    this.keyboardShown = false;

    const cur_img = this.element.nativeElement;

    let src = cur_img.getAttribute('src') || '';
    src = src.replace('100', '300');

    if (src) {
      this.glass.style.backgroundImage = 'url(' + src + ')';
      this.glass.style.backgroundRepeat = 'no-repeat';
    }

    // When the user hovers on the image, the script will first calculate
    // the native dimensions if they don't exist. Only after the native dimensions
    // are available, the script will show the zoomed version.
    if (this.nativeSrc !== src) {
      // The size of the 300 dpi image cannot be read from the image on the
      // page, which shows another file at another size: load it to find out.
      const image_object = new Image();

      image_object.onload = () => {
        this.native_width = image_object.width;
        this.native_height = image_object.height;
        this.nativeSrc = src;

        // The glass appears with the next movement of the mouse.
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

    // Container offset relative to document
    const rect = cur_img.getBoundingClientRect();
    const magnify_offset = { left: rect.left + window.pageXOffset, top: rect.top + window.pageYOffset };
    let checkWidth: number, checkHeight: number;

    // Mouse position relative to container
    // pageX/pageY - container's offsetLeft/offetTop
    if ((this.imageManipulation.transform.rotate % 180) != 0) {
      checkHeight = width(cur_img);
      checkWidth = height(cur_img);
    } else {
      checkHeight = height(cur_img);
      checkWidth = width(cur_img);
    }
    this.mouse.x = e.pageX - magnify_offset.left;
    this.mouse.y = e.pageY - magnify_offset.top;

    // The Magnifying glass should only show up when the mouse is inside
    // It is important to note that attaching mouseout and then hiding
    // the glass wont work cuz mouse will never be out due to the glass
    // being inside the parent and having a higher z-index (positioned above)
    if (this.mouse.x < checkWidth && this.mouse.y < checkHeight && this.mouse.x > 0 && this.mouse.y > 0) {
      this.magnify(e);
    } else {
      this.glass.classList.remove('glass-on');
    }
  };

  private magnify(e: MouseEvent): void {
    const cur_img = this.element.nativeElement;
    const mouse = this.mouse;
    const orientation = this.imageManipulation.transform.orientation;
    const glassWidth = width(this.glass);
    const glassHeight = height(this.glass);
    let newX: number, newY: number, rx = 0, ry = 0;

    // The background position of div.glass will be
    // changed according to the position
    // of the mouse over the img.magniflier
    //
    // So we will get the ratio of the pixel
    // under the mouse with respect
    // to the image and use that to position the
    // large image inside the magnifying glass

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

    const bg_pos = rx + 'px ' + ry + 'px';

    // Calculate pos for magnifying glass
    //
    // Easy Logic: Deduct half of width/height
    // from mouse pos.

    const glass_left = e.pageX - glassWidth / 2;
    const glass_top = e.pageY - glassHeight / 2;

    // Now, if you hover on the image, you should
    // see the magnifying glass in action
    this.glass.style.left = glass_left + 'px';
    this.glass.style.top = glass_top + 'px';
    this.glass.style.backgroundPosition = bg_pos;
  }
}

/**
 * The width of an element's content in pixels, without padding and border and
 * not changed by a CSS rotation (jQuery's .width()). The image in the object
 * viewer has a border, which is not part of the picture.
 */
function width(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let value = parseFloat(styles.width) || 0;
  if (styles.boxSizing === 'border-box') {
    value -= (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0) +
      (parseFloat(styles.borderLeftWidth) || 0) + (parseFloat(styles.borderRightWidth) || 0);
  }
  return value;
}

/** The height of an element's content in pixels: see width(). */
function height(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let value = parseFloat(styles.height) || 0;
  if (styles.boxSizing === 'border-box') {
    value -= (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0) +
      (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  }
  return value;
}
