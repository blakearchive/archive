import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OutOfTabOrderDirective } from './out-of-tab-order.directive';

@Component({
  standalone: true,
  imports: [OutOfTabOrderDirective],
  template: `
    <div id="d" [a11yOutOfTabOrder]="off"><span id="inner">text</span></div>
    <button id="b" [a11yOutOfTabOrder]="off">B</button>
    <div id="own" tabindex="0" [a11yOutOfTabOrder]="off"></div>
  `
})
class HostComponent {
  off = false;
}

describe('OutOfTabOrderDirective', () => {
  afterEach(() => jest.useRealTimers());

  function build() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;
    return { fixture, el };
  }

  it('sets tabindex -1 while true and removes only what it set', () => {
    const { fixture, el } = build();
    expect(el('d').hasAttribute('tabindex')).toBe(false);
    fixture.componentInstance.off = true;
    fixture.detectChanges();
    expect(el('d').getAttribute('tabindex')).toBe('-1');
    expect(el('b').getAttribute('tabindex')).toBe('-1');
    expect(el('own').getAttribute('tabindex')).toBe('0');
    fixture.componentInstance.off = false;
    fixture.detectChanges();
    expect(el('d').hasAttribute('tabindex')).toBe(false);
    expect(el('b').hasAttribute('tabindex')).toBe(false);
    expect(el('own').getAttribute('tabindex')).toBe('0');
  });

  it('a mouse press inside a <div> does not find a tabindex there (no focus by the mouse); it comes back after', () => {
    jest.useFakeTimers();
    const { fixture, el } = build();
    fixture.componentInstance.off = true;
    fixture.detectChanges();
    el('inner').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(el('d').hasAttribute('tabindex')).toBe(false);
    jest.runAllTimers();
    expect(el('d').getAttribute('tabindex')).toBe('-1');
  });
});
