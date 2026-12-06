import {
  AfterViewInit, Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, NgZone, OnChanges, OnDestroy, Output
} from '@angular/core';
import { preventMouseFocus } from '../a11y/focusable';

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
 *
 * For the keyboard and screen readers (WCAG 2.1.1, 4.1.2), with no change to
 * the DOM structure or the classes: each handle is role="slider", a Tab stop
 * while it is shown and the slider is not disabled, with aria-valuemin/max
 * (for a range, the other handle is a bound), aria-valuenow, aria-valuetext
 * (valueText(v), else the number), aria-label (label-min / label-max) and
 * aria-disabled. Keys: Left/Down one step down, Right/Up one step up,
 * PageDown/PageUp ten steps, Home/End to the bound (step: the step input, or 1
 * without one). The handles cannot pass each other (prevent-equal-min-max is
 * kept). (modelMinChange)/(modelMaxChange) are emitted at each key;
 * (onHandleUp) once, 400 ms after the last key or when the handle loses focus
 * after a change, so a search started on it runs once, not per key.
 */
@Component({
  selector: '[range-slider]',
  standalone: true,
  template: `<div class="ngrs-runner"><div class="ngrs-handle ngrs-handle-min" [class.ngrs-down]="down === 0" [class.ngrs-over]="over === 0" [style.left]="handlePos[0]" [style.display]="handleDisplay(0)" [style.z-index]="handleZ[0]" (mousedown)="grab(0, $event)" (touchstart)="grab(0, $event)" (mouseover)="over = 0" (mouseout)="out(0)" role="slider" aria-orientation="horizontal" [attr.tabindex]="handleTabindex(0)" [attr.aria-label]="labelMin || null" [attr.aria-valuemin]="bounds(0)[0]" [attr.aria-valuemax]="bounds(0)[1]" [attr.aria-valuenow]="modelMin" [attr.aria-valuetext]="text(modelMin)" [attr.aria-disabled]="isDisabled ? 'true' : null" (keydown)="onKey(0, $event)" (blur)="onBlur()"><i></i></div><div class="ngrs-handle ngrs-handle-max" [class.ngrs-down]="down === 1" [class.ngrs-over]="over === 1" [style.left]="handlePos[1]" [style.display]="handleDisplay(1)" [style.z-index]="handleZ[1]" (mousedown)="grab(1, $event)" (touchstart)="grab(1, $event)" (mouseover)="over = 1" (mouseout)="out(1)" role="slider" aria-orientation="horizontal" [attr.tabindex]="handleTabindex(1)" [attr.aria-label]="labelMax || null" [attr.aria-valuemin]="bounds(1)[0]" [attr.aria-valuemax]="bounds(1)[1]" [attr.aria-valuenow]="modelMax" [attr.aria-valuetext]="text(modelMax)" [attr.aria-disabled]="isDisabled ? 'true' : null" (keydown)="onKey(1, $event)" (blur)="onBlur()"><i></i></div><div class="ngrs-join" [style.left]="joinPos[0]" [style.right]="joinPos[1]"></div></div><div class="ngrs-value-runner" [class.ngrs-attached-handles]="attached"><div class="ngrs-value ngrs-value-min" [class.ng-hide]="!values" [style.display]="values ? null : 'none'" [style.left]="attached ? handlePos[0] : null"><div>{{filteredModelMin}}</div></div><div class="ngrs-value ngrs-value-max" [class.ng-hide]="!values" [style.display]="values ? null : 'none'" [style.left]="attached ? handlePos[1] : null" [style.right]="attached ? 'auto' : null"><div>{{filteredModelMax}}</div></div></div>`
})
export class RangeSliderComponent implements OnChanges, AfterViewInit, OnDestroy {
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
  /** Accessible names of the handles (aria-label). */
  @Input('label-min') labelMin?: string;
  @Input('label-max') labelMax?: string;
  /** What a screen reader says for a value (aria-valuetext); the number without it. */
  @Input() valueText?: (value: number) => string;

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
  /** A keyboard change waiting for its (onHandleUp). */
  private keyUpTimer: any = null;
  private keyChanged = false;
  private removeMouseGuards: Array<() => void> = [];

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

  ngAfterViewInit(): void {
    // A mouse press on a handle does not focus it (the handles had no
    // tabindex on the AngularJS site, so a press left focus on <body>): the
    // tabindex is off for the press and back in the next task (S2's rule).
    const handles = Array.from(this.element.nativeElement.querySelectorAll<HTMLElement>('.ngrs-runner > .ngrs-handle'));
    this.removeMouseGuards = handles.map((handle, index) =>
      preventMouseFocus(handle, () => true, () => String(this.handleTabindex(index))));
  }

  ngOnDestroy(): void {
    this.removeMouseGuards.forEach(remove => remove());
    this.removeDocumentListeners?.();
    clearTimeout(this.keyUpTimer);
  }

  /** 0 while the handle is shown and the slider is enabled, else -1. */
  handleTabindex(index: number): number {
    return this.isDisabled || this.handleDisplay(index) === 'none' ? -1 : 0;
  }

  /** The values the handle can take: the scale, narrowed by the other handle for a range. */
  bounds(index: number): [number, number] {
    let lo = this.lo;
    let hi = this.hi;
    const gap = this.preventEqual ? (this.stepSize > 0 ? this.stepSize : 1) : 0;
    if (this.pinned === null) {
      if (index === 0 && isNumber(this.modelMax)) {
        hi = Number(this.modelMax) - gap;
      } else if (index === 1 && isNumber(this.modelMin)) {
        lo = Number(this.modelMin) + gap;
      }
    }
    return [lo, hi];
  }

  text(value: any): string | null {
    if (!isNumber(value)) {
      return null;
    }
    return this.valueText ? this.valueText(Number(value)) : String(value);
  }

  onKey(index: number, event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const step = this.stepSize > 0 ? this.stepSize : 1;
    const [lo, hi] = this.bounds(index);
    const current = Number(index === 0 ? this.modelMin : this.modelMax);
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': case 'ArrowDown': case 'Left': case 'Down': next = current - step; break;
      case 'ArrowRight': case 'ArrowUp': case 'Right': case 'Up': next = current + step; break;
      case 'PageDown': next = current - 10 * step; break;
      case 'PageUp': next = current + 10 * step; break;
      case 'Home': next = lo; break;
      case 'End': next = hi; break;
      default: return;
    }
    event.preventDefault();
    if (this.isDisabled || !isNumber(current)) {
      return;
    }
    const places = Number(this.decimalPlaces) || 0;
    next = parseFloat(Math.min(hi, Math.max(lo, next)).toFixed(places));
    if (next === current) {
      return;
    }
    this.setModel(index, next);
    this.setModelMinMax();
    (index === 0 ? this.modelMinChange : this.modelMaxChange).emit(next);
    this.keyChanged = true;
    clearTimeout(this.keyUpTimer);
    this.keyUpTimer = setTimeout(() => this.keyUp(), 400);
  }

  onBlur(): void {
    if (this.keyChanged) {
      this.keyUp();
    }
  }

  /** The keyboard's "let go": one (onHandleUp) for a run of keys. */
  private keyUp(): void {
    clearTimeout(this.keyUpTimer);
    this.keyUpTimer = null;
    if (!this.keyChanged) {
      return;
    }
    this.keyChanged = false;
    this.zone.run(() => this.onHandleUp.emit());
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
