import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';

/**
 * A slider with two handles that picks a range of numbers: the date filter of
 * the search page (AngularJS rangeSlider directive, angular.rangeSlider.js
 * 0.0.13, styled by static/css/angular.rangeSlider.css).
 *
 *   <div range-slider min="1772" max="1827" show-values="true"
 *        [(modelMin)]="config.minDate" [(modelMax)]="config.maxDate"
 *        (onHandleUp)="search()"></div>
 *
 * The element carrying the attribute becomes the slider, as the directive
 * (replace: true) put its template in the element's place. Dragging a handle
 * changes modelMin / modelMax as it moves; onHandleUp is emitted when the
 * handle is let go. The values under the runner are the model values.
 *
 * Only what the site used is ported: horizontal, no step, no filter, no pinned
 * or disabled state. As there, the handles are only positioned once min, max
 * and both model values are known.
 */
@Component({
  selector: '[range-slider]',
  standalone: true,
  host: {
    'class': 'ngrs-range-slider',
    '(selectstart)': 'false',
    '(click)': '$event.stopPropagation()'
  },
  template: `<div class="ngrs-runner"><div class="ngrs-handle ngrs-handle-min" (mousedown)="handleDown($event, 0)" (touchstart)="handleDown($event, 0); handleOver(0)" (mouseover)="handleOver(0)" (mouseout)="handleOut(0)"><i></i></div><div class="ngrs-handle ngrs-handle-max" (mousedown)="handleDown($event, 1)" (touchstart)="handleDown($event, 1); handleOver(1)" (mouseover)="handleOver(1)" (mouseout)="handleOut(1)"><i></i></div><div class="ngrs-join"></div></div><div class="ngrs-value-runner"><div class="ngrs-value ngrs-value-min" [class.ng-hide]="!showValuesOn" [style.display]="showValuesOn ? null : 'none'"><div>{{filteredModelMin}}</div></div><div class="ngrs-value ngrs-value-max" [class.ng-hide]="!showValuesOn" [style.display]="showValuesOn ? null : 'none'"><div>{{filteredModelMax}}</div></div></div>`
})
export class RangeSliderComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() min: any;
  @Input() max: any;
  @Input() modelMin: any;
  @Input() modelMax: any;
  @Input('show-values') showValues: any;

  @Output() modelMinChange = new EventEmitter<number>();
  @Output() modelMaxChange = new EventEmitter<number>();
  @Output() onHandleUp = new EventEmitter<void>();

  filteredModelMin: any;
  filteredModelMax: any;

  private range = 0;
  private down = false;
  private stopDragging: (() => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>) {}

  /** show-values: shown unless the attribute says "false". */
  get showValuesOn(): boolean {
    return this.showValues === undefined || this.showValues !== 'false';
  }

  private get minNumber(): number { return Number(this.min); }
  private get maxNumber(): number { return Number(this.max); }

  private part(selector: string): HTMLElement {
    return this.element.nativeElement.querySelector(selector) as HTMLElement;
  }

  ngOnChanges(): void {
    if (this.minNumber > this.maxNumber) {
      throw new Error('RangeSlider: min must be less than or equal to max');
    }
    this.range = this.maxNumber - this.minNumber;
    this.filteredModelMin = this.modelMin;
    this.filteredModelMax = this.modelMax;
    this.setModelMinMax();
  }

  ngAfterViewInit(): void {
    this.setModelMinMax();
  }

  ngOnDestroy(): void {
    this.stopDragging?.();
  }

  private setModelMin(value: number): void {
    if (value !== this.modelMin) {
      this.modelMin = value;
      this.modelMinChange.emit(value);
    }
  }

  private setModelMax(value: number): void {
    if (value !== this.modelMax) {
      this.modelMax = value;
      this.modelMaxChange.emit(value);
    }
  }

  /** Puts the handles and the bar between them where the model values are. */
  private setModelMinMax(): void {
    if (this.modelMin > this.modelMax) {
      console.warn('modelMin must be less than or equal to modelMax');
      this.setModelMin(this.modelMax);
    }

    if (this.modelMin === undefined || this.modelMax === undefined) {
      return;
    }
    if (!isNumber(this.modelMin)) {
      console.warn('modelMin must be a number');
      this.setModelMin(this.minNumber);
    }
    if (!isNumber(this.modelMax)) {
      console.warn('modelMax must be a number');
      this.setModelMax(this.maxNumber);
    }

    const handle1pos = restrict(((this.modelMin - this.minNumber) / this.range) * 100);
    const handle2pos = restrict(((this.modelMax - this.minNumber) / this.range) * 100);

    this.setModelMin(Math.max(this.minNumber, this.modelMin));
    this.setModelMax(Math.min(this.maxNumber, this.modelMax));

    this.filteredModelMin = this.modelMin;
    this.filteredModelMax = this.modelMax;

    const handles = [this.part('.ngrs-handle-min'), this.part('.ngrs-handle-max')];
    const join = this.part('.ngrs-join');
    if (!join) {
      // Not rendered yet: ngAfterViewInit places them.
      return;
    }

    if (this.minNumber === this.maxNumber && this.modelMin == this.modelMax) {
      handles[0].style.left = '0%';
      handles[1].style.left = '100%';
      join.style.left = '0%';
      join.style.right = '0%';
    } else {
      handles[0].style.left = handle1pos + '%';
      handles[1].style.left = handle2pos + '%';
      join.style.left = handle1pos + '%';
      join.style.right = (100 - handle2pos) + '%';
      if (handle1pos > 95) {
        handles[0].style.zIndex = '3';
      }
    }
  }

  handleOver(index: number): void {
    this.part(index === 0 ? '.ngrs-handle-min' : '.ngrs-handle-max').classList.add('ngrs-over');
  }

  handleOut(index: number): void {
    if (!this.down) {
      this.part(index === 0 ? '.ngrs-handle-min' : '.ngrs-handle-max').classList.remove('ngrs-over');
    }
  }

  /** A handle was grabbed: follow the pointer until it is let go. */
  handleDown(event: MouseEvent | TouchEvent, index: number): void {
    const slider = this.element.nativeElement;
    const handle = this.part(index === 0 ? '.ngrs-handle-min' : '.ngrs-handle-max');
    const handleDownClass = (index === 0 ? 'ngrs-handle-min' : 'ngrs-handle-max') + '-down';
    const modelValue = (index === 0 ? this.modelMin : this.modelMax) - this.minNumber;
    const originalPosition = (modelValue / this.range) * 100;
    const originalClick = client(event);
    let previousClick: any[] = originalClick;
    let previousProposal: number | false = false;

    if (this.stopDragging) {
      return;
    }

    const noSelect = () => false;
    document.body.addEventListener('selectstart', noSelect);

    this.down = true;
    handle.classList.add('ngrs-down');
    slider.classList.add('ngrs-focus', handleDownClass);
    document.body.classList.add('ngrs-touching');

    const move = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const currentClick: any[] = client(e);
      let proposal: number;
      const otherModelPosition = (((index === 0 ? this.modelMax : this.modelMin) - this.minNumber) / this.range) * 100;

      if (currentClick[0] === 'x') {
        return;
      }

      currentClick[0] -= originalClick[0] as number;
      currentClick[1] -= originalClick[1] as number;

      const moved = previousClick[0] !== currentClick[0];

      proposal = originalPosition + ((currentClick[0] * 100) / slider.offsetWidth);
      proposal = restrict(proposal);

      if (index === 0) {
        proposal = proposal > otherModelPosition ? otherModelPosition : proposal;
      } else {
        proposal = proposal < otherModelPosition ? otherModelPosition : proposal;
      }

      if (proposal > 95 && index === 0) {
        handle.style.zIndex = '3';
      } else {
        handle.style.zIndex = '';
      }

      if (moved && proposal != previousProposal) {
        const value = parseFloat(parseFloat(String(((proposal * this.range) / 100) + this.minNumber)).toFixed(0));
        if (index === 0) {
          this.setModelMin(value);
        } else {
          this.setModelMax(value);
        }
        this.setModelMinMax();
        previousProposal = proposal;
      }
      previousClick = currentClick;
    };

    const up = () => {
      this.onHandleUp.emit();
      this.stopDragging?.();
      document.body.classList.remove('ngrs-touching');
      this.down = false;
      handle.classList.remove('ngrs-down');
      handle.classList.remove('ngrs-over');
      slider.classList.remove('ngrs-focus', handleDownClass);
    };

    document.addEventListener('mousemove', move);
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('mouseup', up);
    document.addEventListener('touchend', up);

    this.stopDragging = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('mouseup', up);
      document.removeEventListener('touchend', up);
      document.body.removeEventListener('selectstart', noSelect);
      this.stopDragging = null;
    };
  }
}

function restrict(value: number): number {
  return value < 0 ? 0 : (value > 100 ? 100 : value);
}

function isNumber(n: any): boolean {
  return !isNaN(parseFloat(n)) && isFinite(n);
}

/** Where the pointer is: [x, y], or ['x', 'y'] when the event has no position. */
function client(event: any): any[] {
  try {
    if (event.touches && event.touches.length) {
      return [event.touches[0].clientX, event.touches[0].clientY];
    }
    if (event.clientX === undefined) {
      return ['x', 'y'];
    }
    return [event.clientX, event.clientY];
  } catch (e) {
    return ['x', 'y'];
  }
}
