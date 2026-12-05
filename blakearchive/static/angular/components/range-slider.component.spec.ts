import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RangeSliderComponent } from './range-slider.component';

@Component({
  standalone: true,
  imports: [RangeSliderComponent],
  template: `<div range-slider min="1772" max="1827" show-values="true" [(modelMin)]="min" [(modelMax)]="max" (onHandleUp)="ups = ups + 1"></div>`
})
class HostComponent {
  min = 1772;
  max = 1827;
  ups = 0;
}

describe('RangeSliderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const slider = (): HTMLElement => fixture.nativeElement.querySelector('.ngrs-range-slider');
  const part = (selector: string): HTMLElement => slider().querySelector(selector) as HTMLElement;
  const values = (): string[] => Array.from(slider().querySelectorAll('.ngrs-value')).map(v => v.textContent!.trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    // jsdom lays nothing out: give the slider a width.
    Object.defineProperty(slider(), 'offsetWidth', { value: 550 });
  });

  it('renders the AngularJS slider: handles at the ends and the model values under them', () => {
    expect(slider().getAttribute('range-slider')).toBe('');
    expect(part('.ngrs-handle-min').style.left).toBe('0%');
    expect(part('.ngrs-handle-max').style.left).toBe('100%');
    expect(part('.ngrs-join').style.left).toBe('0%');
    expect(part('.ngrs-join').style.right).toBe('0%');
    expect(values()).toEqual(['1772', '1827']);
  });

  it('follows the model', () => {
    host.min = 1783;
    host.max = 1816;
    fixture.detectChanges();
    expect(part('.ngrs-handle-min').style.left).toBe('20%');
    expect(part('.ngrs-handle-max').style.left).toBe('80%');
    expect(part('.ngrs-join').style.right).toBe('20%');
    expect(values()).toEqual(['1783', '1816']);
  });

  it('moves a handle with the mouse and reports when it is let go', () => {
    const handle = part('.ngrs-handle-min');
    handle.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 10, bubbles: true }));
    expect(slider().classList).toContain('ngrs-focus');
    expect(slider().classList).toContain('ngrs-handle-min-down');
    expect(handle.classList).toContain('ngrs-down');
    expect(document.body.classList).toContain('ngrs-touching');

    // 110px of 550 is a fifth of the 55 years.
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 210, clientY: 10, bubbles: true }));
    fixture.detectChanges();
    expect(host.min).toBe(1783);
    expect(handle.style.left).toBe('20%');
    expect(host.ups).toBe(0);

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    fixture.detectChanges();
    expect(host.ups).toBe(1);
    expect(slider().classList).not.toContain('ngrs-focus');
    expect(document.body.classList).not.toContain('ngrs-touching');

    // Let go, it no longer follows the mouse.
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 400, clientY: 10, bubbles: true }));
    expect(host.min).toBe(1783);
  });

  it('does not let the handles cross', () => {
    const handle = part('.ngrs-handle-max');
    handle.dispatchEvent(new MouseEvent('mousedown', { clientX: 500, clientY: 10, bubbles: true }));
    // (As in AngularJS, a first move straight to position 0 is not taken:
    // the last position starts as false, and 0 != false is false.)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 10, bubbles: true }));
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: -400, clientY: 10, bubbles: true }));
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    fixture.detectChanges();
    expect(host.max).toBe(1772);
    expect(host.min).toBe(1772);
  });
});
