import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { DropdownDirective, DropdownToggleDirective } from './dropdown.directive';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick } from '../a11y/virtual-press.testing';

@Component({
  standalone: true,
  imports: [DropdownDirective, DropdownToggleDirective],
  template: `
    <span dropdown class="dropdown" id="one"><button dropdown-toggle>One</button><ul class="dropdown-menu"><li>a</li></ul></span>
    <span dropdown class="dropdown" id="two"><button dropdown-toggle>Two</button><ul class="dropdown-menu"><li>b</li></ul></span>
  `
})
class HostComponent {}

@Component({
  standalone: true,
  imports: [DropdownDirective, DropdownToggleDirective],
  template: `
    <ul>
      <li dropdown class="dropdown" id="toc" (click)="stretched = stretched + 1"><a dropdown-toggle role="button" aria-expanded="false">Illuminated Books</a>
        <ul class="dropdown-menu"><li><a href="/work/thel" id="item">Thel</a></li></ul>
      </li>
      <li dropdown class="dropdown" id="next"><a dropdown-toggle role="button" aria-haspopup="true">Next</a><ul class="dropdown-menu" id="own-id"></ul></li>
    </ul>
    <a href="/elsewhere" id="elsewhere">elsewhere</a>
  `
})
class AnchorHostComponent {
  stretched = 0;
}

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

describe('DropdownDirective and its toggle, for the keyboard', () => {
  function render() {
    resetInputModalityForTests();
    const fixture = TestBed.createComponent(AnchorHostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toc = el.querySelector('#toc') as HTMLElement;
    const toggle = toc.querySelector('[dropdown-toggle]') as HTMLElement;
    return { fixture, el, toc, toggle };
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('makes an <a> toggle a Tab stop, without aria-haspopup unless the template sets it', () => {
    const { el, toggle } = render();
    expect(toggle.getAttribute('tabindex')).toBe('0');
    expect(toggle.hasAttribute('aria-haspopup')).toBe(false);
    expect(el.querySelector('#next [dropdown-toggle]')!.getAttribute('aria-haspopup')).toBe('true');
  });

  it('points aria-controls at the menu, giving it an id when it has none', () => {
    const { el, toc, toggle } = render();
    const menu = toc.querySelector('.dropdown-menu') as HTMLElement;
    expect(menu.id).toMatch(/^a11y-dd-\d+$/);
    expect(toggle.getAttribute('aria-controls')).toBe(menu.id);
    expect(el.querySelector('#next [dropdown-toggle]')!.getAttribute('aria-controls')).toBe('own-id');
  });

  it('Enter and Space click the toggle, so the wrapper (click) runs too, and aria-expanded follows', () => {
    const { fixture, toc, toggle } = render();
    toggle.focus();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    toggle.dispatchEvent(enter);
    fixture.detectChanges();
    expect(enter.defaultPrevented).toBe(true);
    expect(toc.classList.contains('open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.componentInstance.stretched).toBe(1);
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not focus an <a> toggle opened with the mouse (it could not take focus before)', () => {
    const { fixture, toc, toggle } = render();
    simulateInputForTests('pointer', toggle);
    toggle.click();
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(true);
    expect(document.activeElement).not.toBe(toggle);
  });

  it('a screen reader click on an <a> toggle (after a mouse click) gives it the focus, as a key does', () => {
    const { fixture, toc, toggle } = render();
    simulateInputForTests('pointer', toggle);
    chromeScreenReaderClick(toggle);
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(true);
    expect(document.activeElement).toBe(toggle);
  });

  it('opened by a screen reader click, closed when its focus leaves the drop-down (no press is held)', () => {
    const { fixture, el, toc, toggle } = render();
    chromeScreenReaderClick(toggle);
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(true);
    // Chrome focuses the next element it activates before the press's events.
    const elsewhere = el.querySelector('#elsewhere') as HTMLElement;
    elsewhere.focus();
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(false);
    expect(document.activeElement).toBe(elsewhere);
  });

  it('keeps the toggle tabindex during a screen reader press (Chrome has focused the toggle first)', () => {
    jest.useFakeTimers();
    try {
      const { toggle } = render();
      chromeScreenReaderClick(toggle);
      expect(toggle.getAttribute('tabindex')).toBe('0');
      expect(document.activeElement).toBe(toggle);
    } finally {
      jest.useRealTimers();
    }
  });

  it('closes when keyboard focus leaves the drop-down, without moving focus', () => {
    const { fixture, el, toc, toggle } = render();
    toggle.focus();
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    const item = el.querySelector('#item') as HTMLElement;
    item.focus();
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(true);
    const elsewhere = el.querySelector('#elsewhere') as HTMLElement;
    elsewhere.focus();
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(false);
    expect(document.activeElement).toBe(elsewhere);
  });

  it('Escape with focus in the menu closes it and puts focus on the toggle', () => {
    const { fixture, el, toc, toggle } = render();
    toggle.focus();
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    (el.querySelector('#item') as HTMLElement).focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('Escape after a mouse click in the menu closes it and does not move focus to the toggle', () => {
    const { fixture, el, toc, toggle } = render();
    simulateInputForTests('pointer', toggle);
    toggle.click();
    fixture.detectChanges();
    const item = el.querySelector('#item') as HTMLElement;
    simulateInputForTests('pointer', item);
    item.focus();
    expect(item.hasAttribute('data-a11y-pointer-focus')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(toc.classList.contains('open')).toBe(false);
    expect(document.activeElement).not.toBe(toggle);
  });

  it('finds the menu once for aria-controls and again when it is replaced', () => {
    const { fixture, toc, toggle } = render();
    const menu = toc.querySelector('.dropdown-menu') as HTMLElement;
    expect(toggle.getAttribute('aria-controls')).toBe(menu.id);
    const spy = jest.spyOn(toc, 'querySelector');
    fixture.detectChanges();
    expect(spy.mock.calls.filter(call => call[0] === '.dropdown-menu').length).toBe(0);
    const other = document.createElement('ul');
    other.className = 'dropdown-menu';
    menu.replaceWith(other);
    fixture.detectChanges();
    expect(other.id).toMatch(/^a11y-dd-\d+$/);
    expect(toggle.getAttribute('aria-controls')).toBe(other.id);
    spy.mockRestore();
  });

  it('takes the toggle tabindex away during a mouse press and puts it back', () => {
    jest.useFakeTimers();
    try {
      const { toggle } = render();
      toggle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(toggle.hasAttribute('tabindex')).toBe(false);
      jest.advanceTimersByTime(0);
      expect(toggle.getAttribute('tabindex')).toBe('0');
    } finally {
      jest.useRealTimers();
    }
  });
});
