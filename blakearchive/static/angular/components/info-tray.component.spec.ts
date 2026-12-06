import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { InfoTrayComponent } from './info-tray.component';
import { firefoxScreenReaderClick } from '../a11y/virtual-press.testing';

@Component({
  standalone: true,
  imports: [InfoTrayComponent],
  template: `<app-info-tray [open]="open" (toggle)="toggles = toggles + 1; open = !open"></app-info-tray>`
})
class HostComponent {
  open = false;
  toggles = 0;
}

function key(el: Element, type: 'keydown' | 'keyup', k: string): KeyboardEvent {
  const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
}

describe('InfoTrayComponent (keyboard and screen readers)', () => {
  let bds: any;

  beforeEach(async () => {
    bds = {
      object: { desc_id: 'thel.b.illbk.02', dbi: 'thel.b.p2', full_object_id: 'Object 2' },
      copy: { bad_id: 'thel.b' },
      work: { bad_id: 'thel' }
    };
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: BlakeDataService, useValue: bds }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
  });

  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    return { fixture, host: fixture.componentInstance, $ };
  }

  it('the toggle is a named button that reports the tray closed, and the closed tray is inert', () => {
    const { $ } = render();
    const toggle = $('.tray-toggle');
    expect(toggle.tagName).toBe('DIV');
    expect(toggle.getAttribute('role')).toBe('button');
    expect(toggle.getAttribute('tabindex')).toBe('0');
    expect(toggle.getAttribute('aria-label')).toBe('Information tray');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('object-detail-tray-inner');
    expect($('#object-detail-tray-inner').hasAttribute('inert')).toBe(true);
  });

  it('the tray is a region named "Information tray" (B9)', () => {
    const { $ } = render();
    expect($('#object-detail-tray').getAttribute('role')).toBe('region');
    expect($('#object-detail-tray').getAttribute('aria-label')).toBe('Information tray');
  });

  it('Enter on the toggle opens the tray: expanded, and no longer inert', () => {
    const { fixture, host, $ } = render();
    key($('.tray-toggle'), 'keydown', 'Enter');
    fixture.detectChanges();
    expect(host.toggles).toBe(1);
    expect($('.tray-toggle').getAttribute('aria-expanded')).toBe('true');
    expect($('#object-detail-tray-inner').hasAttribute('inert')).toBe(false);
  });

  it('Space on the toggle closes it again', () => {
    const { fixture, host, $ } = render();
    host.open = true;
    fixture.detectChanges();
    key($('.tray-toggle'), 'keydown', ' ');
    key($('.tray-toggle'), 'keyup', ' ');
    fixture.detectChanges();
    expect(host.toggles).toBe(1);
    expect($('.tray-toggle').getAttribute('aria-expanded')).toBe('false');
    expect($('#object-detail-tray-inner').hasAttribute('inert')).toBe(true);
  });

  it('each section heading is a named button, collapsed, pointing to its panel (a named region)', () => {
    const { $ } = render();
    const heads = Array.from<HTMLElement>(document.querySelectorAll('#object-detail-tray a.accordion-toggle'));
    expect(heads.map(h => h.getAttribute('aria-label'))).toEqual(['Diplomatic Transcription', 'Illustration Description', 'Editors’ Notes']);
    for (const h of heads) {
      expect(h.getAttribute('role')).toBe('button');
      expect(h.getAttribute('aria-expanded')).toBe('false');
      const panel = $('#' + h.getAttribute('aria-controls'));
      expect(panel.classList.contains('panel-collapse')).toBe(true);
      expect(panel.getAttribute('role')).toBe('region');
      expect(panel.getAttribute('aria-labelledby')).toBe(h.id);
    }
  });

  it('Enter opens a section (expanded) and closes the open one; Space on a heading works too', () => {
    const { fixture, $ } = render();
    const text = $('#a11y-tray-heading-text'), desc = $('#a11y-tray-heading-desc');
    text.click();
    fixture.detectChanges();
    expect(text.getAttribute('aria-expanded')).toBe('true');
    key(desc, 'keydown', ' ');
    key(desc, 'keyup', ' ');
    fixture.detectChanges();
    expect(desc.getAttribute('aria-expanded')).toBe('true');
    expect(text.getAttribute('aria-expanded')).toBe('false');
  });

  // D20: the New Window links stand next to the heading's link, in the same h4 (no link inside a link).
  it('each New Window link is a link of its own after its heading\'s button, in the same h4, named by what it opens', () => {
    render();
    const links = Array.from<HTMLElement>(document.querySelectorAll('#object-detail-tray a.new-window'));
    expect(links.map(a => a.getAttribute('aria-label'))).toEqual([
      'Diplomatic Transcription in a New Window', 'Illustration Description in a New Window', 'Editors’ Notes in a New Window'
    ]);
    for (const a of links) {
      // The visible text (drawn as an icon) stays, and is part of the name.
      expect(a.textContent).toBe('New Window');
      expect(a.getAttribute('aria-label')).toContain('New Window');
      expect(a.getAttribute('title')).toBe('New Window');
      // A link with the heading's address (href=""): a Tab stop of its own; middle and right clicks, and drags,
      // are those of a link, as when it was inside the heading's link.
      expect(a.getAttribute('href')).toBe('');
      expect(a.getAttribute('tabindex')).toBeNull();
      expect(a.getAttribute('role')).toBe('link');
      expect(a.closest('a.accordion-toggle')).toBeNull();
      expect(a.parentElement!.tagName).toBe('H4');
      expect(a.parentElement!.classList.contains('panel-title')).toBe(true);
      const toggle = a.previousElementSibling as HTMLElement;
      expect(toggle.classList.contains('accordion-toggle')).toBe(true);
      expect(toggle.getAttribute('role')).toBe('button');
      expect(toggle.querySelector('a')).toBeNull();
      expect(toggle.textContent!.trim()).toBe(toggle.getAttribute('aria-label'));
      // The heading is named by its button only, not by the button and the link ("... ... in a New Window").
      expect(a.parentElement!.getAttribute('aria-labelledby')).toBe(toggle.id);
    }
    // Tab order: each heading's button, then its link.
    const order = Array.from<HTMLElement>(document.querySelectorAll('#object-detail-tray .panel-title > a')).map(a => a.id || a.getAttribute('show-me'));
    expect(order).toEqual(['a11y-tray-heading-text', 'text', 'a11y-tray-heading-desc', 'desc', 'a11y-tray-heading-notes', 'note']);
  });

  it('Enter on a New Window link opens its window and, as a click does, toggles its section', () => {
    const { fixture, $ } = render();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    const link = $('#textual-transcription a.new-window');
    link.focus();
    // A link (<a href="">) clicks on Enter by itself (jsdom does not: the click is made here); a11yPressable
    // must not click a second time.
    const enter = key(link, 'keydown', 'Enter');
    expect(enter.defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();
    link.click();
    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('/new-window/text/thel.b?descId=thel.b.illbk.02', '_blank', 'width=800, height=600');
    expect($('#a11y-tray-heading-text').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(link);
    open.mockRestore();
  });

  it('a click on a New Window link opens its window once and toggles its section once (as on the old site)', () => {
    const { fixture, $ } = render();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    $('#illustration-description a.new-window').click();
    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('/new-window/desc/thel.b?descId=thel.b.illbk.02', '_blank', 'width=800, height=600');
    expect($('#a11y-tray-heading-desc').getAttribute('aria-expanded')).toBe('true');
    $('#illustration-description a.new-window').click();
    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(2);
    expect($('#a11y-tray-heading-desc').getAttribute('aria-expanded')).toBe('false');
    // A click on the heading toggles only.
    $('#a11y-tray-heading-notes').click();
    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(2);
    expect($('#a11y-tray-heading-notes').getAttribute('aria-expanded')).toBe('true');
    open.mockRestore();
  });

  it('opening or closing the tray or a section makes the tray the scroll anchor for 1 s (a11y-anchor-tray), not longer', () => {
    jest.useFakeTimers();
    try {
      const { fixture, $ } = render();
      const container = document.createElement('div');
      container.id = 'object-container';
      document.body.appendChild(container);
      container.appendChild(fixture.nativeElement);
      expect(container.classList.contains('a11y-anchor-tray')).toBe(false);
      $('.tray-toggle').click();
      fixture.detectChanges();
      expect(container.classList.contains('a11y-anchor-tray')).toBe(true);
      jest.advanceTimersByTime(900);
      // A section toggled meanwhile starts the second again.
      $('#a11y-tray-heading-desc').click();
      fixture.detectChanges();
      jest.advanceTimersByTime(900);
      expect(container.classList.contains('a11y-anchor-tray')).toBe(true);
      jest.advanceTimersByTime(100);
      expect(container.classList.contains('a11y-anchor-tray')).toBe(false);
      // The New Window link toggles its section too.
      jest.spyOn(window, 'open').mockImplementation(() => null);
      $('#editors-notes a.new-window').click();
      expect(container.classList.contains('a11y-anchor-tray')).toBe(true);
      (window.open as jest.Mock).mockRestore();
      // Leaving the page takes the class away at once.
      fixture.destroy();
      expect(container.classList.contains('a11y-anchor-tray')).toBe(false);
      container.remove();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a mouse press on a New Window link: the browser\'s focus on it goes on to its heading\'s button, as when the link was inside it', () => {
    jest.useFakeTimers();
    try {
      const { $ } = render();
      const link = $('#editors-notes a.new-window');
      const heading = $('#a11y-tray-heading-notes');
      // Any button (left, middle, right): the browser's own mousedown is left alone (link drag, menu, selection),
      // and where the browser focuses the pressed link (Chrome, Firefox: jsdom does not, so focus() stands for it),
      // the focus goes on to the heading's button.
      for (const button of [0, 1, 2]) {
        heading.blur();
        link.blur();
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button, detail: 1 });
        link.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
        link.focus();
        // Not during the mousedown (Chrome would drop the press's link drag), right after it.
        expect(document.activeElement).toBe(link);
        jest.runOnlyPendingTimers();
        expect(document.activeElement).toBe(heading);
      }
      // Where the browser gives a pressed link no focus (Safari), nothing is focused by the page.
      heading.blur();
      link.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
      jest.runOnlyPendingTimers();
      expect(document.activeElement).toBe(document.body);
      // Focus that does not come from a press (Tab) stays on the link.
      link.focus();
      expect(document.activeElement).toBe(link);
      link.blur();
      // A screen reader's press (Firefox: mousedown with mozInputSource 0, then focus) counts as keys: the link keeps it.
      firefoxScreenReaderClick(link);
      expect(document.activeElement).toBe(link);
    } finally {
      jest.useRealTimers();
    }
  });
});
