import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RangeSliderComponent } from './range-slider.component';

@Component({
  standalone: true,
  imports: [RangeSliderComponent],
  template: `<div class="contrast-slider" style="width:200px" range-slider min="0" max="200" show-values="false" [modelMax]="value" (modelMaxChange)="value = $event; changes.push($event)" pin-handle="min" step="5" attach-handle-values="true"></div>`
})
class HostComponent {
  value = 100;
  changes: number[] = [];
}

@Component({
  standalone: true,
  imports: [RangeSliderComponent],
  template: `<div range-slider min="1772" max="1827" show-values="true" [(modelMin)]="min" [(modelMax)]="max"></div>`
})
class TwoHandleHostComponent {
  min = 1772;
  max = 1827;
}

@Component({
  standalone: true,
  imports: [RangeSliderComponent],
  template: `<div range-slider min="1772" max="1827" show-values="true" label-min="Earliest year" label-max="Latest year"
    [valueText]="yearText" [(modelMin)]="min" [(modelMax)]="max" (onHandleUp)="ups = ups + 1"></div>`
})
class KeyboardHostComponent {
  min = 1780;
  max = 1800;
  ups = 0;
  yearText = (v: number) => 'year ' + v;
}

describe('RangeSliderComponent', () => {
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const slider = fixture.nativeElement.querySelector('[range-slider]') as HTMLElement;
    return { fixture, slider };
  }

  it('renders the library DOM: one handle (min pinned), the join and the hidden values', () => {
    const { slider } = render();
    expect(slider.classList.contains('ngrs-range-slider')).toBe(true);

    const min = slider.querySelector('.ngrs-handle-min') as HTMLElement;
    const max = slider.querySelector('.ngrs-handle-max') as HTMLElement;
    expect(min.style.display).toBe('none');
    expect(min.style.left).toBe('0%');
    expect(max.style.display).toBe('block');
    expect(max.style.left).toBe('50%');

    const join = slider.querySelector('.ngrs-join') as HTMLElement;
    expect(join.style.left).toBe('0%');
    expect(join.style.right).toBe('50%');

    expect(slider.querySelector('.ngrs-value-runner')!.classList.contains('ngrs-attached-handles')).toBe(true);
    const values = Array.from(slider.querySelectorAll('.ngrs-value')) as HTMLElement[];
    expect(values.map(v => v.classList.contains('ng-hide'))).toEqual([true, true]);
    expect(values.map(v => v.textContent)).toEqual(['0', '100']);
  });

  it('moves the value in steps while the handle is dragged, and lets go on mouseup', () => {
    const { fixture, slider } = render();
    const host = fixture.componentInstance;
    const max = slider.querySelector('.ngrs-handle-max') as HTMLElement;

    max.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 0 }));
    fixture.detectChanges();
    expect(slider.classList.contains('ngrs-focus')).toBe(true);
    expect(slider.classList.contains('ngrs-handle-max-down')).toBe(true);

    // 81 px of 200 is 40.5% of the scale: 50% - 40.5% = 9.5%, to the nearest step (2.5%) 10%, the value 20.
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 19, clientY: 0 }));
    fixture.detectChanges();
    expect(host.value).toBe(20);
    expect(max.style.left).toBe('10%');

    document.dispatchEvent(new MouseEvent('mouseup'));
    fixture.detectChanges();
    expect(slider.classList.contains('ngrs-focus')).toBe(false);

    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 0 }));
    expect(host.changes).toEqual([20]);
  });

  it('follows the model when it changes from outside', () => {
    const { fixture, slider } = render();
    fixture.componentInstance.value = 150;
    fixture.detectChanges();
    expect((slider.querySelector('.ngrs-handle-max') as HTMLElement).style.left).toBe('75%');
  });

  it('without pin-handle leaves the handles without an inline display, as the library did', () => {
    const fixture = TestBed.createComponent(TwoHandleHostComponent);
    fixture.detectChanges();
    const slider = fixture.nativeElement.querySelector('[range-slider]') as HTMLElement;
    const handles = Array.from(slider.querySelectorAll('.ngrs-handle')) as HTMLElement[];
    expect(handles.map(h => h.style.display)).toEqual(['', '']);
    expect(handles.map(h => h.style.left)).toEqual(['0%', '100%']);
  });

  describe('for the keyboard and screen readers', () => {
    function renderKeys() {
      const fixture = TestBed.createComponent(KeyboardHostComponent);
      fixture.detectChanges();
      const slider = fixture.nativeElement.querySelector('[range-slider]') as HTMLElement;
      const [lo, hi] = Array.from(slider.querySelectorAll('.ngrs-handle')) as HTMLElement[];
      const press = (handle: HTMLElement, key: string) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        handle.dispatchEvent(event);
        fixture.detectChanges();
        return event;
      };
      return { fixture, host: fixture.componentInstance, slider, lo, hi, press };
    }

    it('each handle is a named slider with its bounds and value, and a Tab stop', () => {
      const { lo, hi } = renderKeys();
      expect(lo.getAttribute('role')).toBe('slider');
      expect(lo.getAttribute('tabindex')).toBe('0');
      expect(lo.getAttribute('aria-label')).toBe('Earliest year');
      expect(lo.getAttribute('aria-valuemin')).toBe('1772');
      expect(lo.getAttribute('aria-valuemax')).toBe('1800');
      expect(lo.getAttribute('aria-valuenow')).toBe('1780');
      expect(lo.getAttribute('aria-valuetext')).toBe('year 1780');
      expect(lo.getAttribute('aria-orientation')).toBe('horizontal');
      expect(hi.getAttribute('aria-label')).toBe('Latest year');
      expect(hi.getAttribute('aria-valuemin')).toBe('1780');
      expect(hi.getAttribute('aria-valuemax')).toBe('1827');
      expect(hi.getAttribute('aria-valuenow')).toBe('1800');
    });

    it('a pinned (hidden) handle is not a Tab stop', () => {
      const { slider } = render();
      const [min, max] = Array.from(slider.querySelectorAll('.ngrs-handle')) as HTMLElement[];
      expect(min.getAttribute('tabindex')).toBe('-1');
      expect(max.getAttribute('tabindex')).toBe('0');
      expect(max.getAttribute('aria-valuenow')).toBe('100');
    });

    it('arrows move by one step (1 without a step input), PageUp/PageDown by ten, Home/End to the bounds', () => {
      const { host, lo, hi, press } = renderKeys();
      expect(press(lo, 'ArrowRight').defaultPrevented).toBe(true);
      expect(host.min).toBe(1781);
      press(lo, 'ArrowLeft');
      press(lo, 'ArrowDown');
      expect(host.min).toBe(1779);
      press(lo, 'PageUp');
      expect(host.min).toBe(1789);
      press(lo, 'End');
      expect(host.min).toBe(1800);
      press(lo, 'ArrowRight');
      expect(host.min).toBe(1800); // cannot pass the other handle
      press(hi, 'Home');
      expect(host.max).toBe(1800);
      press(hi, 'End');
      expect(host.max).toBe(1827);
      press(hi, 'PageDown');
      expect(host.max).toBe(1817);
      expect(lo.style.left).toBe(((1800 - 1772) / 55 * 100) + '%');
      expect(press(lo, 'a').defaultPrevented).toBe(false);
    });

    it('(onHandleUp) comes once, 400 ms after the last key, or on blur after a change', () => {
      jest.useFakeTimers();
      try {
        const { host, lo, press } = renderKeys();
        press(lo, 'ArrowRight');
        jest.advanceTimersByTime(300);
        press(lo, 'ArrowRight');
        jest.advanceTimersByTime(399);
        expect(host.ups).toBe(0);
        jest.advanceTimersByTime(1);
        expect(host.ups).toBe(1);

        press(lo, 'ArrowRight');
        lo.dispatchEvent(new FocusEvent('blur'));
        expect(host.ups).toBe(2);
        jest.advanceTimersByTime(1000);
        expect(host.ups).toBe(2);

        // No change (already at a bound): no (onHandleUp).
        press(lo, 'Home');
        jest.advanceTimersByTime(1000);
        expect(host.ups).toBe(3);
        press(lo, 'Home');
        jest.advanceTimersByTime(1000);
        expect(host.ups).toBe(3);
      } finally {
        jest.useRealTimers();
      }
    });

    it('a mouse press on a handle does not focus it: no tabindex during the press, back in the next task', () => {
      jest.useFakeTimers();
      try {
        const { lo } = renderKeys();
        lo.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 10, clientY: 0 }));
        expect(lo.hasAttribute('tabindex')).toBe(false);
        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        jest.advanceTimersByTime(0);
        expect(lo.getAttribute('tabindex')).toBe('0');
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
