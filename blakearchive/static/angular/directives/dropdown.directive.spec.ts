import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { DropdownDirective, DropdownToggleDirective } from './dropdown.directive';

@Component({
  standalone: true,
  imports: [DropdownDirective, DropdownToggleDirective],
  template: `
    <span dropdown class="dropdown" id="one"><button dropdown-toggle>One</button><ul class="dropdown-menu"><li>a</li></ul></span>
    <span dropdown class="dropdown" id="two"><button dropdown-toggle>Two</button><ul class="dropdown-menu"><li>b</li></ul></span>
  `
})
class HostComponent {}

describe('DropdownDirective', () => {
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, one: el.querySelector('#one') as HTMLElement, two: el.querySelector('#two') as HTMLElement };
  }

  it('opens on the toggle, gives the toggle the focus, and keeps one menu open at a time', () => {
    const { fixture, one, two } = render();
    (one.querySelector('button') as HTMLElement).click();
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(true);
    expect(document.activeElement).toBe(one.querySelector('button'));

    (two.querySelector('button') as HTMLElement).click();
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(false);
    expect(two.classList.contains('open')).toBe(true);
    expect(document.activeElement).toBe(two.querySelector('button'));
  });

  it('closes on a click elsewhere and on Escape', () => {
    const { fixture, one } = render();
    (one.querySelector('button') as HTMLElement).click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(false);

    (one.querySelector('button') as HTMLElement).click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(false);
  });

  it('closes when the address changes (Back, Forward, a link)', () => {
    const events = new Subject<any>();
    TestBed.overrideProvider(Router, { useValue: { events } });
    const { fixture, one } = render();
    (one.querySelector('button') as HTMLElement).click();
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(true);

    events.next(new NavigationEnd(1, '/work/thel', '/work/thel'));
    fixture.detectChanges();
    expect(one.classList.contains('open')).toBe(false);
  });
});
