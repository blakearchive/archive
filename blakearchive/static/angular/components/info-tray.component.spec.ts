import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { InfoTrayComponent } from './info-tray.component';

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

  it('the New Window links are Tab stops named by what they open, still inside their heading', () => {
    render();
    const links = Array.from<HTMLElement>(document.querySelectorAll('#object-detail-tray a.new-window'));
    expect(links.map(a => a.getAttribute('aria-label'))).toEqual([
      'Diplomatic Transcription in a new window', 'Illustration Description in a new window', 'Editors’ Notes in a new window'
    ]);
    for (const a of links) {
      expect(a.getAttribute('tabindex')).toBe('0');
      expect(a.getAttribute('role')).toBe('button');
      expect(a.parentElement!.classList.contains('accordion-toggle')).toBe(true);
    }
  });

  it('Enter on a New Window link opens its window and, as a click does, toggles its section', () => {
    const { fixture, $ } = render();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    key($('#a11y-tray-heading-text a.new-window'), 'keydown', 'Enter');
    fixture.detectChanges();
    expect(open).toHaveBeenCalledWith('/new-window/text/thel.b?descId=thel.b.illbk.02', '_blank', 'width=800, height=600');
    expect($('#a11y-tray-heading-text').getAttribute('aria-expanded')).toBe('true');
    open.mockRestore();
  });
});
