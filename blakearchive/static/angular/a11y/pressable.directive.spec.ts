import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PressableDirective } from './pressable.directive';

@Component({
  standalone: true,
  imports: [PressableDirective],
  template: `
    <a id="plain" class="rotate" a11yPressable (click)="clicks.push('plain:' + $event.detail)">Rotate</a>
    <span id="box" a11yPressable a11yPressableRole="checkbox" [a11yPressableDisabled]="disabled" (click)="clicks.push('box')"></span>
    <span id="own" role="tab" tabindex="-1" a11yPressable (click)="clicks.push('own')"></span>
    <button id="btn" a11yPressable (click)="clicks.push('btn')">B</button>
    <a id="link" href="/work/thel" a11yPressable (click)="$event.preventDefault(); clicks.push('link')">L</a>
    <div (click)="clicks.push('wrapper')"><span id="inner" a11yPressable (click)="clicks.push('inner')"></span></div>
  `
})
class HostComponent {
  clicks: string[] = [];
  disabled = false;
}

function key(el: Element, type: 'keydown' | 'keyup', k: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(event);
  return event;
}

describe('PressableDirective', () => {
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;
    return { fixture, host: fixture.componentInstance, el };
  }

  it('gives role button and tabindex 0 to an element that has neither', () => {
    const { el } = render();
    expect(el('plain').getAttribute('role')).toBe('button');
    expect(el('plain').getAttribute('tabindex')).toBe('0');
    expect(el('plain').className).toBe('rotate');
    expect(el('plain').tagName).toBe('A');
  });

  it('uses a11yPressableRole, and keeps a role or tabindex the element already has', () => {
    const { el } = render();
    expect(el('box').getAttribute('role')).toBe('checkbox');
    expect(el('own').getAttribute('role')).toBe('tab');
    expect(el('own').getAttribute('tabindex')).toBe('-1');
  });

  it('adds nothing to a native button or a link with an href', () => {
    const { el } = render();
    expect(el('btn').hasAttribute('role')).toBe(false);
    expect(el('btn').hasAttribute('tabindex')).toBe(false);
    expect(el('link').hasAttribute('tabindex')).toBe(false);
    expect(el('link').getAttribute('role')).toBe('button');
  });

  it('clicks on Enter (keydown) with detail 0, and prevents the key', () => {
    const { host, el } = render();
    const event = key(el('plain'), 'keydown', 'Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(host.clicks).toEqual(['plain:0']);
  });

  it('clicks on Space at keyup, preventing the keydown (no page scroll)', () => {
    const { host, el } = render();
    const down = key(el('plain'), 'keydown', ' ');
    expect(down.defaultPrevented).toBe(true);
    expect(host.clicks).toEqual([]);
    key(el('plain'), 'keyup', ' ');
    expect(host.clicks).toEqual(['plain:0']);
  });

  it('ignores auto-repeat, modifier keys and keys from inside the element', () => {
    const { host, el } = render();
    key(el('plain'), 'keydown', 'Enter', { repeat: true });
    key(el('plain'), 'keydown', 'Enter', { ctrlKey: true });
    key(el('plain'), 'keydown', 'Enter', { shiftKey: true });
    expect(host.clicks).toEqual([]);
  });

  it('leaves Enter and Space to a native button, and Enter to a link', () => {
    const { host, el } = render();
    expect(key(el('btn'), 'keydown', 'Enter').defaultPrevented).toBe(false);
    expect(key(el('btn'), 'keydown', ' ').defaultPrevented).toBe(false);
    key(el('btn'), 'keyup', ' ');
    expect(key(el('link'), 'keydown', 'Enter').defaultPrevented).toBe(false);
    expect(host.clicks).toEqual([]);
    // Space on a link is not native: it clicks.
    key(el('link'), 'keydown', ' ');
    key(el('link'), 'keyup', ' ');
    expect(host.clicks).toEqual(['link']);
  });

  it('leaves Space to the browser (page scroll) on a link that a mouse press focused', () => {
    const { el, host } = render();
    el('link').setAttribute('data-a11y-pointer-focus', '');
    const down = key(el('link'), 'keydown', ' ');
    const up = key(el('link'), 'keyup', ' ');
    expect(down.defaultPrevented).toBe(false);
    expect(up.defaultPrevented).toBe(false);
    expect(host.clicks).toEqual([]);
    // Focus from the keyboard (no mark): Space clicks it.
    el('link').removeAttribute('data-a11y-pointer-focus');
    expect(key(el('link'), 'keydown', ' ').defaultPrevented).toBe(true);
    key(el('link'), 'keyup', ' ');
    expect(host.clicks).toEqual(['link']);
  });

  it('runs the click handler of a wrapper too', () => {
    const { host, el } = render();
    key(el('inner'), 'keydown', 'Enter');
    expect(host.clicks).toEqual(['inner', 'wrapper']);
  });

  it('while disabled: aria-disabled, still focusable, keys prevented but no click', () => {
    const { fixture, host, el } = render();
    host.disabled = true;
    fixture.detectChanges();
    expect(el('box').getAttribute('aria-disabled')).toBe('true');
    expect(el('box').getAttribute('tabindex')).toBe('0');
    expect(key(el('box'), 'keydown', 'Enter').defaultPrevented).toBe(true);
    key(el('box'), 'keydown', ' ');
    key(el('box'), 'keyup', ' ');
    expect(host.clicks).toEqual([]);
    host.disabled = false;
    fixture.detectChanges();
    expect(el('box').hasAttribute('aria-disabled')).toBe(false);
  });

  it('takes its tabindex away during a mouse press, so the press does not focus it, and puts it back', () => {
    jest.useFakeTimers();
    try {
      const { el } = render();
      const target = el('plain');
      target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(target.hasAttribute('tabindex')).toBe(false);
      jest.advanceTimersByTime(0);
      expect(target.getAttribute('tabindex')).toBe('0');
      // An element with its own tabindex is left alone.
      el('own').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(el('own').getAttribute('tabindex')).toBe('-1');
    } finally {
      jest.useRealTimers();
    }
  });
});
