import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApplicationStateService } from '../services/application-state.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick } from '../a11y/virtual-press.testing';
import { MagnifyImageDirective } from './magnify-image.directive';

@Component({
  standalone: true,
  imports: [MagnifyImageDirective],
  template: `
    <a id="link" href="/images/a.300.jpg" target="_blank"><img id="kb" src="/images/a.100.jpg" magnify-image magnify-keyboard></a>
    <img id="plain" src="/images/b.100.jpg" magnify-image>
    <img id="bare" src="/images/c.100.jpg" magnify-image magnify-keyboard>
  `
})
class HostComponent {}

describe('MagnifyImageDirective (keyboard)', () => {
  const RealImage = (window as any).Image;

  beforeEach(() => {
    // jsdom loads no images: the large image "loads" at once, 1000 x 1500.
    (window as any).Image = class {
      width = 1000;
      height = 1500;
      onload: (() => void) | null = null;
      set src(_value: string) { if (this.onload) { this.onload(); } }
    };
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { left: 100, top: 50, width: 200, height: 300, right: 300, bottom: 350, x: 100, y: 50, toJSON: () => ({}) } as DOMRect);
    resetInputModalityForTests();
    document.querySelectorAll('.glass').forEach(g => g.remove());
  });

  afterEach(() => {
    (window as any).Image = RealImage;
    jest.restoreAllMocks();
  });

  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const state = TestBed.inject(ApplicationStateService);
    state.reset();
    // The image's size for the glass's arithmetic (jsdom lays nothing out).
    ['kb', 'plain', 'bare'].forEach(id => {
      const img = fixture.nativeElement.querySelector('#' + id) as HTMLElement;
      img.style.width = '200px';
      img.style.height = '300px';
    });
    const glasses = () => Array.from(document.querySelectorAll('.glass')) as HTMLElement[];
    const on = () => glasses().filter(g => g.classList.contains('glass-on'));
    const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;
    return { fixture, state, glasses, on, el };
  }

  function key(el: Element, k: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  }

  it('every glass is hidden from screen readers', () => {
    const { glasses } = render();
    expect(glasses().length).toBe(3);
    glasses().forEach(g => expect(g.getAttribute('aria-hidden')).toBe('true'));
  });

  it('switched on with a key, the marked image shows its glass at the centre; unmarked images do not', () => {
    const { state, on, el } = render();
    simulateInputForTests('key');
    state.updateState({ zoom: true });
    const shown = on();
    expect(shown.length).toBe(2);
    // The centre of the image (100 + 100, 50 + 150) minus half the glass (jsdom: 0 x 0).
    const kbGlass = shown[0];
    expect(kbGlass.style.left).toBe('200px');
    expect(kbGlass.style.top).toBe('200px');
    expect(kbGlass.style.backgroundImage).toContain('/images/a.300.jpg');
    expect(el('plain').hasAttribute('tabindex')).toBe(false);
  });

  it('switched on by a screen reader click on Magnify (after a mouse click): the glass shows at once, as for a key', () => {
    const { state, on } = render();
    simulateInputForTests('pointer');
    const magnify = document.createElement('button');
    document.body.appendChild(magnify);
    chromeScreenReaderClick(magnify);
    state.updateState({ zoom: true });
    expect(on().length).toBe(2);
    magnify.remove();
  });

  it('switched on with the mouse, no glass appears until the mouse moves over the image', () => {
    const { state, on } = render();
    simulateInputForTests('pointer');
    state.updateState({ zoom: true });
    expect(on().length).toBe(0);
  });

  it('the arrow keys on the image link move the glass and do not scroll; Escape puts it away', () => {
    const { state, on, el } = render();
    simulateInputForTests('key');
    state.updateState({ zoom: true });
    const glass = on()[0];
    const right = key(el('link'), 'ArrowRight');
    expect(right.defaultPrevented).toBe(true);
    expect(glass.style.left).toBe('210px');
    key(el('link'), 'ArrowDown');
    expect(glass.style.top).toBe('215px');
    expect(key(el('link'), 'Escape').defaultPrevented).toBe(true);
    expect(glass.classList.contains('glass-on')).toBe(false);
  });

  it('the arrow keys do nothing special while Magnify is off', () => {
    const { el } = render();
    expect(key(el('link'), 'ArrowRight').defaultPrevented).toBe(false);
  });

  it('switching Magnify off hides the glass', () => {
    const { state, on } = render();
    simulateInputForTests('key');
    state.updateState({ zoom: true });
    state.updateState({ zoom: false });
    expect(on().length).toBe(0);
  });

  it('an image outside a link takes keyboard focus only while Magnify is on', () => {
    const { state, el } = render();
    expect(el('bare').hasAttribute('tabindex')).toBe(false);
    simulateInputForTests('pointer');
    state.updateState({ zoom: true });
    expect(el('bare').getAttribute('tabindex')).toBe('0');
    // The image in a link is reached through the link: no tabindex of its own.
    expect(el('kb').hasAttribute('tabindex')).toBe(false);
    state.updateState({ zoom: false });
    expect(el('bare').hasAttribute('tabindex')).toBe(false);
  });
});
