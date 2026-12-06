import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipDirective } from './tooltip.directive';
import * as focusable from '../a11y/focusable';

@Component({
  standalone: true,
  imports: [TooltipDirective],
  template: `
    <div style="position:relative">
      <button id="help" tooltip="Help for this page" tooltip-placement="bottom">?</button>
      <ul><li id="li" tooltip="Open Lightbox"><a href="/lightbox" id="lb">0</a></li></ul>
      <a id="other" href="/x">x</a>
    </div>
  `
})
class HostComponent {}

describe('TooltipDirective on keyboard focus', () => {
  let visible: jest.SpyInstance;

  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;
  }

  beforeEach(() => {
    jest.useFakeTimers();
    visible = jest.spyOn(focusable, 'matchesFocusVisible').mockReturnValue(true);
  });

  afterEach(() => {
    visible.mockRestore();
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('shows on keyboard focus, after the host, and the focused element is described by it', () => {
    const el = render();
    el('help').focus();
    const tip = el('help').nextElementSibling as HTMLElement;
    expect(tip.classList.contains('tooltip')).toBe(true);
    expect(tip.classList.contains('in')).toBe(true);
    expect(tip.textContent).toBe('Help for this page');
    expect(tip.id).toMatch(/^a11y-tip-\d+$/);
    expect(el('help').getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('does not show for a focus that is not :focus-visible (a mouse click)', () => {
    visible.mockReturnValue(false);
    const el = render();
    el('help').focus();
    expect(el('help').nextElementSibling!.classList.contains('tooltip')).toBe(false);
  });

  it('shows for a link inside an <li> host, describing the link', () => {
    const el = render();
    el('lb').focus();
    const tip = el('li').nextElementSibling as HTMLElement;
    expect(tip.textContent).toBe('Open Lightbox');
    expect(el('lb').getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('hides when focus leaves, and the description goes with the tooltip', () => {
    const el = render();
    el('help').focus();
    el('other').focus();
    const tip = el('help').nextElementSibling as HTMLElement;
    expect(tip.classList.contains('in')).toBe(false);
    jest.advanceTimersByTime(500);
    expect(el('help').nextElementSibling!.classList.contains('tooltip')).toBe(false);
    expect(el('help').hasAttribute('aria-describedby')).toBe(false);
  });

  it('Escape hides it', () => {
    const el = render();
    el('help').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(el('help').nextElementSibling!.classList.contains('in')).toBe(false);
  });

  it('shown for keyboard focus, it lets mouse clicks through to what it covers; once hovered it is the mouse\'s', () => {
    const el = render();
    el('help').focus();
    const tip = el('help').nextElementSibling as HTMLElement;
    expect(tip.style.pointerEvents).toBe('none');
    el('help').dispatchEvent(new MouseEvent('mouseenter'));
    expect(el('help').nextElementSibling).toBe(tip);
    expect(tip.style.pointerEvents).toBe('');
  });

  it('on hover it still shows as before, describing the host', () => {
    const el = render();
    el('help').dispatchEvent(new MouseEvent('mouseenter'));
    const tip = el('help').nextElementSibling as HTMLElement;
    expect(tip.classList.contains('in')).toBe(true);
    expect(tip.style.pointerEvents).toBe('');
    expect(el('help').getAttribute('aria-describedby')).toBe(tip.id);
    el('help').dispatchEvent(new MouseEvent('mouseleave'));
    expect(tip.classList.contains('in')).toBe(false);
  });
});
