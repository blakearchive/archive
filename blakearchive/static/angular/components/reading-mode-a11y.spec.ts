import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { ReadingModeComponent } from './reading-mode.component';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick } from '../a11y/virtual-press.testing';
import { ListFitDirective } from '../a11y/list-fit.directive';

// B13: Reading Mode rendered, read as a screen reader and a keyboard would.
describe('ReadingModeComponent (rendered, keyboard and screen readers)', () => {
  const o1 = { desc_id: 'thel.b.illbk.01', dbi: 'thel.b.p1', bentley_id: 1, title: "THEL's Motto,", full_object_id: 'Object 1', supplemental: null };
  const o2 = { desc_id: 'thel.b.illbk.02', dbi: 'thel.b.p2', bentley_id: 2, title: null, full_object_id: 'Object 2', supplemental: null };
  let bds: any;

  beforeEach(async () => {
    bds = {
      copy: { bad_id: 'thel.b', archive_copy_id: 'B', virtual: false },
      work: {},
      object: o1,
      copyObjects: [o1, o2],
      workCopies: [{ bad_id: 'thel.b', archive_copy_id: 'B' }, { bad_id: 'thel.d', archive_copy_id: 'D', print_date_string: '1789' }],
      changeObject: jest.fn(() => of(undefined)),
      changeCopy: jest.fn(() => of(undefined)),
      getCopy: jest.fn(() => of({ archive_copy_id: 'D' })),
      getObjectsForCopyOrFail: jest.fn(() => of([]))
    };
    await TestBed.configureTestingModule({
      imports: [ReadingModeComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: LightboxService, useValue: { addToCart: () => of({}), listCartItems: () => of([]) } },
        { provide: WorkTitleService, useValue: { getFullTitle: () => 'T', getCaptionFromReading: () => 'C' } }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
  });

  function render() {
    const fixture = TestBed.createComponent(ReadingModeComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $$ = (sel: string) => Array.from(fixture.nativeElement.querySelectorAll(sel)) as HTMLElement[];
    return { fixture, $$ };
  }

  it('the icon buttons above each object have names and say which one is on', () => {
    const { fixture, $$ } = render();
    const first = $$('.compare-inner .item')[0];
    // The buttons repeat for every object; their group carries the object's name (read on entering it).
    const groups = $$('.compare-inner .item .btn-group.edit-object');
    expect(groups.map(g => [g.getAttribute('role'), g.getAttribute('aria-label')])).toEqual([
      ['group', "THEL's Motto, Object 1"], ['group', 'Object 2']]);
    const buttons = Array.from(first.querySelectorAll('.btn-group.edit-object button')) as HTMLElement[];
    expect(buttons.map(b => b.getAttribute('aria-label'))).toEqual([
      'Show diplomatic transcriptions', 'Show illustration descriptions', "Show editors' notes", 'Add to lightbox',
      'M: Show objects from the same matrix', 'PS: Show objects from the same production sequence',
      'D: Show objects with a similar design', 'T: Show objects with textual references']);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');
    buttons[1].click();
    fixture.detectChanges();
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[3].hasAttribute('aria-pressed')).toBe(false);
  });

  it('the object images are buttons named by the object; Enter opens it in Gallery Mode', () => {
    const { $$ } = render();
    const img = $$('.compare-inner .item img')[0];
    expect(img.getAttribute('alt')).toBe("THEL's Motto, Object 1");
    expect(img.getAttribute('role')).toBe('button');
    expect(img.getAttribute('tabindex')).toBe('0');
    expect(img.getAttribute('aria-label')).toBe("THEL's Motto, Object 1, open in Gallery Mode");
    img.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(bds.changeObject).toHaveBeenCalledWith(o1);
    expect(TestBed.inject(ApplicationStateService).getCurrentState().persistentMode).toBe('gallery');
  });

  it('the bar under the strip says which view is on; True Size says it opens a dialog first', () => {
    const { $$ } = render();
    const bar = $$('.btn-group.edit-object[aria-label="Reading Mode tools"]')[0];
    expect(bar.getAttribute('role')).toBe('group');
    const buttons = Array.from(bar.querySelectorAll(':scope > button')) as HTMLElement[];
    expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false']);
    expect(buttons[5].getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('"Compare with Copy..." lists buttons (not an ARIA menu) named by the copy', () => {
    const { $$ } = render();
    const menu = $$('ul.dropdown-menu')[0];
    expect(menu.hasAttribute('role')).toBe(false);
    const items = Array.from(menu.querySelectorAll('a')) as HTMLElement[];
    expect(items.length).toBe(1);
    expect(items[0].getAttribute('role')).toBe('button');
    expect(items[0].getAttribute('aria-label')).toBe('Compare with copy D (Printed 1789)');
  });

  it('"Compare with Copy..." scrolls inside itself when it is taller than the room (D23), with nothing written while closed', () => {
    const { fixture, $$ } = render();
    const menu = $$('ul.dropdown-menu')[0];
    const dir = fixture.debugElement.query(de => de.nativeElement === menu)?.injector.get(ListFitDirective, null);
    expect(dir).toBeTruthy();
    // (ng-reflect-* is written in development mode only, as for every bound input.)
    expect(menu.getAttributeNames().filter(n => !n.startsWith('_ng') && !n.startsWith('ng-reflect-')).sort()).toEqual(['class', 'id', 'style']);
    expect(menu.className).toBe('dropdown-menu');
    expect(menu.getAttribute('style')).toBe('border-radius: 0px; top: inherit; bottom: 100%; margin: 2px 0 2px;');
  });

  it('a copy with no print date is named with the words the entry shows, without "null" or "undefined"', () => {
    bds.workCopies.push({ bad_id: 'thel.e', archive_copy_id: '5', print_date_string: null }, { bad_id: 'thel.f', archive_copy_id: '6', print_date_string: '' },
      { bad_id: 'thel.g', archive_copy_id: '7' });
    const { $$ } = render();
    const items = Array.from($$('ul.dropdown-menu')[0].querySelectorAll('a')) as HTMLElement[];
    expect(items.map(a => a.getAttribute('aria-label'))).toEqual(['Compare with copy D (Printed 1789)', 'Compare with copy 5 (Printed )', 'Compare with copy 6 (Printed )', 'Compare with copy 7 (Printed )']);
    expect(items.map(a => a.textContent)).toEqual(['D (Printed 1789)', '5 (Printed )', '6 (Printed )', '7 (Printed )']);
    // Each name holds the text shown, as it is shown (WCAG 2.5.3).
    items.forEach(a => expect(a.getAttribute('aria-label')!.endsWith(a.textContent!.replace(/\s+/g, ' ').trim())).toBe(true));
  });

  it('the copy-information overlays are dialogs named by their headings, with a named close button', () => {
    const { $$ } = render();
    for (const id of ['OverlayCopyInfo', 'OverlayCopyInfo2']) {
      const overlay = $$('#' + id)[0];
      expect(overlay.getAttribute('role')).toBe('dialog');
      const heading = overlay.querySelector('#' + overlay.getAttribute('aria-labelledby'));
      expect(heading && heading.tagName).toBe('H1');
      expect(overlay.querySelector('a.closebtnleft')!.getAttribute('aria-label')).toBe('Close copy information');
      expect(overlay.querySelector('[role=tabpanel]')).toBeNull();
    }
  });

  it('a copy-information overlay opened with the mouse leaves focus on the clicked link (its underline stays, as before)', () => {
    jest.useFakeTimers();
    try {
      resetInputModalityForTests();
      const { fixture } = render();
      const component = fixture.componentInstance as any;
      const link = document.createElement('a');
      link.setAttribute('href', '');
      link.textContent = 'Copy C (Printed 1789, 1794)';
      fixture.nativeElement.appendChild(link);
      link.focus();
      simulateInputForTests('pointer', link);
      component.state.showOverlayCompareCopyInfo = true;
      fixture.detectChanges();
      jest.advanceTimersByTime(200);
      expect(fixture.nativeElement.querySelector('#OverlayCopyInfo').getAttribute('aria-modal')).toBe('true');
      expect(document.activeElement).toBe(link);
    } finally {
      jest.useRealTimers();
      resetInputModalityForTests();
    }
  });

  it('a copy-information overlay opened from the keyboard makes the rest of Reading Mode inert (aria-modal is true)', () => {
    jest.useFakeTimers();
    try {
      resetInputModalityForTests();
      const { fixture, $$ } = render();
      const component = fixture.componentInstance as any;
      simulateInputForTests('key');
      component.showOverlayRelatedCopyInfoFlag = true;
      fixture.detectChanges();
      jest.advanceTimersByTime(200);
      expect($$('#OverlayCopyInfo2')[0].getAttribute('aria-modal')).toBe('true');
      expect($$('#compare')[0].hasAttribute('inert')).toBe(true);
      expect($$('#OverlayCopyInfo2')[0].hasAttribute('inert')).toBe(false);
      component.showOverlayRelatedCopyInfoFlag = false;
      fixture.detectChanges();
      expect($$('#compare')[0].hasAttribute('inert')).toBe(false);
    } finally {
      jest.useRealTimers();
      resetInputModalityForTests();
    }
  });

  it('the related-copy link is no Tab stop while empty, and focus on a related image fills it as a hover does', () => {
    const rel1 = { desc_id: 'thel.d.illbk.01', dbi: 'thel.d.p1', copy_bad_id: 'thel.d', copy_title: 'The Book of Thel, Copy D', full_object_id: 'Object 1' };
    const rel2 = { desc_id: 'thel.e.illbk.01', dbi: 'thel.e.p1', copy_bad_id: 'thel.e', copy_title: 'The Book of Thel, Copy E', full_object_id: 'Object 1' };
    bds.getObjectsFromSameMatrix = jest.fn(() => of([rel1, rel2]));
    const { fixture, $$ } = render();
    const first = $$('.compare-inner .item')[0];
    (first.querySelector('button[aria-label^="M:"]') as HTMLElement).click();
    fixture.detectChanges();
    const link = () => $$('a[scroll-to-top]').find(a => a.parentElement!.style.fontSize === '9px')!;
    expect(link().textContent!.trim()).toBe('');
    expect(link().getAttribute('tabindex')).toBe('-1');
    expect(link().getAttribute('aria-hidden')).toBe('true');
    const images = $$('img').filter(img => /open in its copy$/.test(img.getAttribute('aria-label') || ''));
    expect(images.map(i => i.getAttribute('alt'))).toEqual(['The Book of Thel, Copy D, Object 1', 'The Book of Thel, Copy E, Object 1', 'The Book of Thel, Copy D, Object 1', 'The Book of Thel, Copy E, Object 1']);
    images[1].focus();
    fixture.detectChanges();
    expect(link().textContent!.replace(/\s+/g, ' ').trim()).toBe('The Book of Thel, Copy E Object 1');
    expect(link().hasAttribute('tabindex')).toBe(false);
    expect(link().hasAttribute('aria-hidden')).toBe(false);
    // The mouse: mouseover sets the object, as before.
    images[0].parentElement!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    fixture.detectChanges();
    expect(link().textContent!.replace(/\s+/g, ' ').trim()).toBe('The Book of Thel, Copy D Object 1');
  });

  describe('"Compare with": focus after a copy is chosen (D15)', () => {
    // Bootstrap's rule: a closed list is not drawn, so a focused item in it has lost focus (Chrome moves it to <body>).
    let style: HTMLStyleElement;
    beforeEach(() => {
      style = document.createElement('style');
      style.textContent = '.dropdown-menu { display: none; } .open > .dropdown-menu { display: block; }';
      document.head.appendChild(style);
      jest.useFakeTimers();
      resetInputModalityForTests();
      // Reading Mode is shown (the copy page only hides this view in Gallery Mode).
      TestBed.inject(ApplicationStateService).updateState({ persistentMode: 'reading' });
    });
    afterEach(() => {
      style.remove();
      jest.useRealTimers();
      resetInputModalityForTests();
      document.getElementById('a11y-announcer')?.remove();
    });

    const toggle = (root: HTMLElement) => root.querySelector('.dropdown [dropdown-toggle]') as HTMLElement;
    // Opens the list from the keyboard and puts focus on its first item, as Enter on the button and Tab do.
    function openList(fixture: any): HTMLElement {
      simulateInputForTests('key');
      toggle(fixture.nativeElement).focus();
      toggle(fixture.nativeElement).click();
      fixture.detectChanges();
      const item = fixture.nativeElement.querySelector('.dropdown.open .dropdown-menu a') as HTMLElement;
      item.focus();
      expect(document.activeElement).toBe(item);
      return item;
    }
    function settle(fixture: any): void {
      fixture.detectChanges();
      jest.advanceTimersByTime(200);
      fixture.detectChanges();
    }

    it('Enter on a copy: focus goes to the button that now names the copy, which is announced', () => {
      bds.getObjectsForCopyOrFail = jest.fn(() => of([{ desc_id: 'thel.d.illbk.01', dbi: 'thel.d.p1', bentley_id: 1 }, { desc_id: 'thel.d.illbk.02', dbi: 'thel.d.p2', bentley_id: 2 }]));
      const { fixture } = render();
      const first = toggle(fixture.nativeElement);
      const item = openList(fixture);
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      settle(fixture);
      expect(bds.getCopy).toHaveBeenCalledWith('thel.d');
      const now = toggle(fixture.nativeElement);
      expect(now).not.toBe(first);
      expect(now.textContent).toContain('Copy D');
      expect(now.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(now);
      expect(document.getElementById('a11y-announcer')!.textContent).toBe('Comparing with copy D: its objects are shown beside the objects of this copy');
    });

    it('a copy none of whose objects matches: the announcement says that nothing is shown beside them', () => {
      const { fixture } = render();
      const item = openList(fixture);
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      settle(fixture);
      expect(fixture.nativeElement.querySelectorAll('img[aria-label$="open in its copy"]').length).toBe(0);
      expect(document.activeElement).toBe(toggle(fixture.nativeElement));
      expect(document.getElementById('a11y-announcer')!.textContent).toBe('Comparing with copy D: none of its objects matches an object of this copy, so nothing is shown beside them');
    });

    it('Space on a copy does the same', () => {
      const { fixture } = render();
      const item = openList(fixture);
      item.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
      item.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
      settle(fixture);
      expect(bds.getCopy).toHaveBeenCalledWith('thel.d');
      expect(document.activeElement).toBe(toggle(fixture.nativeElement));
    });

    it('another copy chosen while comparing: focus goes back to the button (it stays, the list closes)', () => {
      bds.workCopies.push({ bad_id: 'thel.e', archive_copy_id: 'E', print_date_string: '1789' });
      const { fixture } = render();
      openList(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      settle(fixture);
      const button = toggle(fixture.nativeElement);
      openList(fixture);
      const second = fixture.nativeElement.querySelectorAll('.dropdown.open .dropdown-menu a')[1] as HTMLElement;
      second.focus();
      second.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      settle(fixture);
      expect(bds.getCopy).toHaveBeenCalledWith('thel.e');
      expect(toggle(fixture.nativeElement)).toBe(button);
      expect(document.activeElement).toBe(button);
    });

    it('a screen reader\'s press (Chrome) counts as the keyboard', () => {
      const { fixture } = render();
      const item = openList(fixture);
      chromeScreenReaderClick(item);
      settle(fixture);
      expect(bds.getCopy).toHaveBeenCalledWith('thel.d');
      expect(document.activeElement).toBe(toggle(fixture.nativeElement));
    });

    it('a mouse press: focus is not moved and nothing is announced (D18)', () => {
      const { fixture } = render();
      const item = openList(fixture);
      (document.activeElement as HTMLElement).blur();
      simulateInputForTests('pointer', item);
      item.click();
      settle(fixture);
      expect(bds.getCopy).toHaveBeenCalledWith('thel.d');
      expect(document.activeElement).toBe(document.body);
      expect(document.getElementById('a11y-announcer')?.textContent || '').toBe('');
    });
  });

  it('the close buttons of the copy-information overlays work with Space (role button promises it)', () => {
    const { fixture, $$ } = render();
    const component = fixture.componentInstance as any;
    component.showOverlayRelatedCopyInfoFlag = true;
    fixture.detectChanges();
    const close = $$('#OverlayCopyInfo2 a.closebtnleft')[0];
    close.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    close.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(component.showOverlayRelatedCopyInfoFlag).toBe(false);
  });
});
