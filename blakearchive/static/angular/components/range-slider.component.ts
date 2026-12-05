import {
  Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, NgZone, OnChanges, OnDestroy, Output
} from '@angular/core';

/**
 * A slider with a handle at each end of a range (the AngularJS angular-rangeslider
 * library, static/js/angular.rangeSlider.js, the "range-slider" directive). It
 * goes on a div, which becomes the slider, and renders the library's DOM and
 * classes, which static/css/angular.rangeSlider.css styles:
 *
 *   <div class="contrast-slider" range-slider min="0" max="200" show-values="false"
 *        [modelMax]="state.mycontrast" (modelMaxChange)="..." pin-handle="min" step="5"
 *        attach-handle-values="true"></div>
 *
 * min, max: the ends of the scale. modelMin / modelMax: the values, bound both
 * ways ((modelMinChange), (modelMaxChange) while a handle is dragged).
 * pin-handle="min" or "max" hides that handle, leaving a one-value slider.
 * step: values move in steps of this size; decimal-places: the values' decimals.
 * show-values="false" hides the numbers; attach-handle-values="true" keeps them
 * over their handles. prevent-equal-min-max keeps the two values apart.
 * (onHandleDown) and (onHandleUp) when a handle is grabbed and let go (the
 * library's on-handle-down and on-handle-up).
 *
 * Only the horizontal orientation and plain numbers (no filter) are ported:
 * the AngularJS site used nothing else.
 */
@Component({
  selector: '[range-slider]',
  standalone: true,
  template: `<div class="ngrs-runner"><div class="ngrs-handle ngrs-handle-min" [class.ngrs-down]="down === 0" [class.ngrs-over]="over === 0" [style.left]="handlePos[0]" [style.display]="handleDisplay(0)" [style.z-index]="handleZ[0]" (mousedown)="grab(0, $event)" (touchstart)="grab(0, $event)" (mouseover)="over = 0" (mouseout)="out(0)"><i></i></div><div class="ngrs-handle ngrs-handle-max" [class.ngrs-down]="down === 1" [class.ngrs-over]="over === 1" [style.left]="handlePos[1]" [style.display]="handleDisplay(1)" [style.z-index]="handleZ[1]" (mousedown)="grab(1, $event)" (touchstart)="grab(1, $event)" (mouseover)="over = 1" (mouseout)="out(1)"><i></i></div><div class="ngrs-join" [style.left]="joinPos[0]" [style.right]="joinPos[1]"></div></div><div class="ngrs-value-runner" [class.ngrs-attached-handles]="attached"><div class="ngrs-value ngrs-value-min" [class.ng-hide]="!values" [style.display]="values ? null : 'none'" [style.left]="attached ? handlePos[0] : null"><div>{{filteredModelMin}}</div></div><div class="ngrs-value ngrs-value-max" [class.ng-hide]="!values" [style.display]="values ? null : 'none'" [style.left]="attached ? handlePos[1] : null" [style.right]="attached ? 'auto' : null"><div>{{filteredModelMax}}</div></div></div>`
})
export class RangeSliderComponent implements OnChanges, OnDestroy {
  @HostBinding('class.ngrs-range-slider') readonly sliderClass = true;

  @Input() min: any;
  @Input() max: any;
  @Input() modelMin: any;
  @Input() modelMax: any;
  @Input() disabled: any;
  @Input() step: any;
  @Input('decimal-places') decimalPlaces: any;
  @Input('show-values') showValues: any;
  @Input('pin-handle') pinHandle: any;
  @Input('prevent-equal-min-max') preventEqualMinMax: any;
  @Input('attach-handle-values') attachHandleValues: any;

  @Output() modelMinChange = new EventEmitter<number>();
  @Output() modelMaxChange = new EventEmitter<number>();
  @Output() onHandleDown = new EventEmitter<void>();
  @Output() onHandleUp = new EventEmitter<void>();

  /** Positions of the handles, and of the join between them (left, right). */
  handlePos = ['', ''];
  handleZ: Array<number | null> = [null, null];
  joinPos = ['', ''];
  filteredModelMin: any;
  filteredModelMax: any;
  down: number | null = null;
  over: number | null = null;

  private removeDocumentListeners: (() => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  @HostBinding('class.ngrs-disabled') get isDisabled(): boolean {
    return this.disabled === true || this.disabled === 'true';
  }

  @HostBinding('class.ngrs-focus') get focused(): boolean {
    return this.down !== null;
  }

  @HostBinding('class.ngrs-handle-min-down') get minDown(): boolean {
    return this.down === 0;
  }

  @HostBinding('class.ngrs-handle-max-down') get maxDown(): boolean {
    return this.down === 1;
  }

  get values(): boolean {
    return this.showValues === undefined ? true : String(this.showValues) !== 'false';
  }

  get attached(): boolean {
    return this.attachHandleValues === true || this.attachHandleValues === 'true' || this.attachHandleValues === '';
  }

  private get preventEqual(): boolean {
    return this.preventEqualMinMax !== undefined && String(this.preventEqualMinMax) !== 'false';
  }

  private get pinned(): 'min' | 'max' | null {
    return this.pinHandle === 'min' || this.pinHandle === 'max' ? this.pinHandle : null;
  }

  private get lo(): number { return Number(this.min); }
  private get hi(): number { return Number(this.max); }
  private get range(): number { return this.hi - this.lo; }
  private get stepSize(): number { return Number(this.step) || 0; }

  ngOnChanges(): void {
    this.setModelMinMax();
  }

  ngOnDestroy(): void {
    this.removeDocumentListeners?.();
  }

  /** The library stopped clicks on the slider from reaching the page. */
  @HostListener('click', ['$event'])
  onClick(event: Event): void {
    event.stopPropagation();
  }

  @HostListener('selectstart')
  onSelectStart(): boolean {
    return false;
  }

  /** Places the handles, the join and the values for the current model values. */
  private setModelMinMax(): void {
    if (!isNumber(this.min) || !isNumber(this.max)) {
      return;
    }

    if (this.modelMin > this.modelMax) {
      // The library warned and put the minimum back to the maximum.
      this.setModel(0, this.modelMax);
    }

    // Only do stuff when both values are ready.
    if ((this.modelMin === undefined && this.pinned !== 'min') ||
        (this.modelMax === undefined && this.pinned !== 'max')) {
      return;
    }

    if (!isNumber(this.modelMin)) {
      this.setModel(0, this.lo);
    }
    if (!isNumber(this.modelMax)) {
      this.setModel(1, this.hi);
    }

    const handle1pos = restrict(((this.modelMin - this.lo) / this.range) * 100);
    const handle2pos = restrict(((this.modelMax - this.lo) / this.range) * 100);

    // Make sure the model values are within the allowed range.
    if (this.modelMin < this.lo) {
      this.setModel(0, this.lo);
    }
    if (this.modelMax > this.hi) {
      this.setModel(1, this.hi);
    }

    this.filteredModelMin = this.modelMin;
    this.filteredModelMax = this.modelMax;

    if (this.lo === this.hi && this.modelMin == this.modelMax) {
      this.handlePos = ['0%', '100%'];
      this.joinPos = ['0%', '0%'];
    } else {
      this.handlePos = [handle1pos + '%', handle2pos + '%'];
      this.joinPos = [handle1pos + '%', (100 - handle2pos) + '%'];
      // Ensure the min handle can't be hidden behind the max handle.
      if (handle1pos > 95) {
        this.handleZ[0] = 3;
      }
    }
  }

  private setModel(index: number, value: number): void {
    if (index === 0) {
      this.modelMin = value;
    } else {
      this.modelMax = value;
    }
  }

  /**
   * The library set the handles' display only when the pin-handle attribute
   * was there: none for the pinned handle, block for the others.
   */
  handleDisplay(index: number): string | null {
    if (this.pinHandle === undefined || this.pinHandle === null) {
      return null;
    }
    return this.pinHandle === (index === 0 ? 'min' : 'max') ? 'none' : 'block';
  }

  out(index: number): void {
    if (this.down === null && this.over === index) {
      this.over = null;
    }
  }

  /** A handle is grabbed: follow the mouse or finger until it is let go. */
  grab(index: number, event: MouseEvent | TouchEvent): void {
    const modelValue = (index === 0 ? this.modelMin : this.modelMax) - this.lo;
    const originalPosition = (modelValue / this.range) * 100;
    const originalClick = client(event);
    let previousClick = originalClick;
    let previousProposal: number | false = false;

    this.onHandleDown.emit();
    this.over = index;

    if (this.isDisabled) {
      return;
    }

    this.down = index;
    document.body.classList.add('ngrs-touching');

    const move = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const currentClick = client(e);
      if (!currentClick || !originalClick) {
        return;
      }

      let per = (this.stepSize / this.range) * 100;
      let otherModelPosition = (((index === 0 ? this.modelMax : this.modelMin) - this.lo) / this.range) * 100;

      // Calculate deltas.
      const delta = currentClick[0] - originalClick[0];
      const movement = previousClick ? previousClick[0] - originalClick[0] !== delta : true;

      // Propose a movement, normalized so it can't move out of bounds.
      let proposal = restrict(originalPosition + ((delta * 100) / contentWidth(this.element.nativeElement)));

      if (this.preventEqual) {
        if (per === 0) {
          per = (1 / this.range) * 100; // restrict to 1
        }
        otherModelPosition = index === 0 ? otherModelPosition - per : otherModelPosition + per;
      }

      // A handle cannot pass the other one.
      if (index === 0) {
        proposal = proposal > otherModelPosition ? otherModelPosition : proposal;
      } else {
        proposal = proposal < otherModelPosition ? otherModelPosition : proposal;
      }

      if (this.stepSize > 0) {
        // Only change if we are within the extremes, otherwise we get strange rounding.
        if (proposal < 100 && proposal > 0) {
          proposal = Math.round(proposal / per) * per;
        }
      }

      this.handleZ[index] = proposal > 95 && index === 0 ? 3 : null;

      if (movement && proposal != previousProposal) {
        const places = Number(this.decimalPlaces) || 0;
        const value = parseFloat(parseFloat(String(((proposal * this.range) / 100) + this.lo)).toFixed(places));
        this.zone.run(() => {
          this.setModel(index, value);
          this.setModelMinMax();
          (index === 0 ? this.modelMinChange : this.modelMaxChange).emit(value);
        });
        previousProposal = proposal;
      }

      previousClick = currentClick;
    };

    const end = () => {
      this.zone.run(() => {
        this.onHandleUp.emit();
        this.removeDocumentListeners?.();
        document.body.classList.remove('ngrs-touching');
        this.down = null;
        this.over = null;
      });
    };

    this.removeDocumentListeners?.();
    this.zone.runOutsideAngular(() => {
      document.addEventListener('mousemove', move);
      document.addEventListener('touchmove', move, { passive: false });
      document.addEventListener('mouseup', end);
      document.addEventListener('touchend', end);
    });
    this.removeDocumentListeners = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('mouseup', end);
      document.removeEventListener('touchend', end);
      this.removeDocumentListeners = null;
    };
  }
}

function isNumber(n: any): boolean {
  return !isNaN(parseFloat(n)) && isFinite(n);
}

/** Normalize so it can't move out of bounds. */
function restrict(value: number): number {
  return value < 0 ? 0 : (value > 100 ? 100 : value);
}

/** The pointer's position, for the mouse and for touch. */
function client(event: MouseEvent | TouchEvent): [number, number] | null {
  if ('touches' in event) {
    const touch = event.touches[0];
    return touch ? [touch.clientX, touch.clientY] : null;
  }
  return [event.clientX, event.clientY];
}

/** Width of the element's content, without padding and border (jQuery's width()). */
function contentWidth(element: HTMLElement): number {
  const styles = getComputedStyle(element);
  let value = parseFloat(styles.width) || 0;
  if (styles.boxSizing === 'border-box') {
    value -= (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0) +
      (parseFloat(styles.borderLeftWidth) || 0) + (parseFloat(styles.borderRightWidth) || 0);
  }
  return value;
}
