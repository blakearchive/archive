import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { WorkTitleComponent } from '../components/work-title.component';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { AnimateIfDirective, AnimateShowDirective } from '../directives/animate.directive';
import { DialogDirective } from '../a11y/dialog.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { ApplicationStateService } from './application-state.service';
import { BlakeDataService } from './blake-data.service';
import { BannerData, bannerText, ovpTitle } from './banner-title';

/**
 * bannerText() gives the words the banner title shows: rendered
 * WorkTitleComponent and the function must agree for every kind of title, so
 * that the window title (which uses the function) and the banner cannot drift
 * apart.
 */
describe('bannerText() and the rendered banner title', () => {
  const thel = { bad_id: 'thel', title: 'The Book of Thel', medium: 'illbk', composition_date_string: '1789', probable: 'printing' };
  const thelB = {
    bad_id: 'thel.b', archive_copy_id: 'B', archive_set_id: null, print_date_string: 'c. 1789', virtual: false,
    header: { filedesc: { titlestmt: { title: { '@reg': 'Book of Thel, The' } } } }
  };
  const cases: Array<{ name: string; state: any; data: BannerData; expected: string }> = [
    { name: 'copy page', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: thel, copy: thelB, object: {}, exhibit: {} }, expected: 'The Book of Thel Copy B (Printed c. 1789)' },
    { name: 'copy page in Compare', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'compare' } },
      data: { work: thel, copy: thelB, object: {}, exhibit: {} }, expected: 'The Book of Thel Copy B (Printed c. 1789) (Selected)' },
    { name: 'copy page, work dated by composition', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { ...thel, probable: 'composition' }, copy: thelB, object: {}, exhibit: {} }, expected: 'The Book of Thel Copy B (Composed 1789)' },
    { name: 'a set', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: thel, copy: { ...thelB, archive_set_id: 'Set 1' }, object: {}, exhibit: {} }, expected: 'The Book of Thel Set 1 (Printed c. 1789)' },
    { name: 'work page', state: { showWorkTitle: 'work', view: { mode: 'object' } },
      data: { work: thel, copy: {}, object: {}, exhibit: {} }, expected: 'The Book of Thel (Composed 1789)' },
    { name: 'static page', state: { showWorkTitle: 'static', staticPageTitle: 'About Blake', view: { mode: 'object' } },
      data: { work: {}, copy: {}, object: {}, exhibit: {} }, expected: 'About Blake' },
    { name: 'home page', state: { showWorkTitle: 'home', view: { mode: 'object' } },
      data: { work: {}, copy: {}, object: {}, exhibit: {} }, expected: 'LATEST PUBLICATION (11/24/26): SEPARATE PLATES' },
    { name: 'exhibition with a date', state: { showWorkTitle: 'exhibit', doneSettingExhibit: true, view: { mode: 'object' } },
      data: { work: {}, copy: {}, object: {}, exhibit: { exhibit: { exhibit_id: 'x', title: 'Illuminated Printing', composition_date_string: '2020' } } },
      expected: 'Archive Exhibition: Illuminated Printing (2020)' },
    { name: 'exhibition "fakeblakesshort" (title as a link)', state: { showWorkTitle: 'exhibit', doneSettingExhibit: true, view: { mode: 'object' } },
      data: { work: {}, copy: {}, object: {}, exhibit: { exhibit: { exhibit_id: 'fakeblakesshort', title: 'Fake Blakes' } } },
      expected: 'Archive Exhibition: Fake Blakes' },
    { name: 'letters', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { bad_id: 'letters', title: 'Letters', virtual: true, composition_date_string: '1791-1827' }, copy: { bad_id: 'letters' },
        object: { object_group: 'Letter to Thomas Butts' }, exhibit: {} },
      expected: 'Letters (Composed 1791-1827): To Thomas Butts' },
    { name: 'Shakespeare watercolours', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { bad_id: 'shakespearewc', title: 'Illustrations to Shakespeare', virtual: true, composition_date_string: 'c. 1779-c. 1825' },
        copy: { bad_id: 'shakespearewc' }, object: { object_group: 'Jaques and the Wounded Stag' }, exhibit: {} },
      expected: 'Illustrations to Shakespeare (Composed c. 1779-c. 1825): Jaques and the Wounded Stag' },
    { name: 'receipts', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { bad_id: 'bb134', title: 'Receipts', medium: 'ltr', composition_date_string: '1805-1829' },
        copy: { bad_id: 'bb134.3', archive_copy_id: '3', header: { filedesc: { titlestmt: { title: { '@reg': 'Receipt 12 August 1818' } } } } },
        object: {}, exhibit: {} },
      expected: 'Receipts: #3--Receipt 12 August 1818' },
    { name: 'a virtual group', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { bad_id: 'biblicalwc', title: 'Water Color Drawings Illustrating the Bible', virtual: true, composition_date_string: 'c. 1780-1824' },
        copy: { bad_id: 'biblicalwc', archive_copy_id: 'biblicalwc' }, object: {}, exhibit: {} },
      expected: 'Water Color Drawings Illustrating the Bible (Composed c. 1780-1824)' },
    { name: 'a work of medium "exhibit"', state: { showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } },
      data: { work: { bad_id: 'ex', title: 'Some Exhibition', medium: 'exhibit' },
        copy: { bad_id: 'ex.1', header: { filedesc: { titlestmt: { title: { '@reg': 'Some Exhibition' } } } } }, object: {}, exhibit: {} },
      expected: 'Some Exhibition' },
    { name: 'the search page (no title)', state: { showWorkTitle: '', view: { mode: 'object' } },
      data: { work: thel, copy: thelB, object: {}, exhibit: {} }, expected: '' }
  ];

  function renderedText(state: any, data: BannerData): string {
    const full = { showOverlay: false, showOverlayCopyInfo: false, ...state };
    const appState: any = {
      getCurrentState: () => full,
      uiState$: new BehaviorSubject(full),
      setShowOverlay: jest.fn(), setShowOverlayCopyInfo: jest.fn(), setShowArticle: jest.fn()
    };
    const bds: any = { blakeData: data };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: ApplicationStateService, useValue: appState },
        { provide: BlakeDataService, useValue: bds }
      ]
    });
    TestBed.overrideComponent(WorkTitleComponent, {
      set: {
        imports: [CommonModule, ScrollToTopDirective, AnimateIfDirective, AnimateShowDirective, DialogDirective, PressableDirective],
        schemas: [CUSTOM_ELEMENTS_SCHEMA]
      }
    });
    const fixture = TestBed.createComponent(WorkTitleComponent);
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('.object-view-menu') as HTMLElement;
    const text = Array.from(menu.querySelectorAll(':scope > .worktitle')).map(el => el.textContent || '').join(' ');
    fixture.destroy();
    return text.replace(/\s+/g, ' ').trim();
  }

  // The same characters in the same order. White space is left out of the
  // comparison: Angular's compiler drops the whitespace-only text node between
  // the two title links, so the banner's DOM text reads "The Book of ThelCopy B"
  // where the template (and AngularJS) had a space; the words are the same.
  const letters = (s: string) => s.replace(/\s+/g, '');

  for (const c of cases) {
    it(c.name + ': "' + c.expected + '"', () => {
      expect(bannerText(c.state, c.data)).toBe(c.expected);
      // The search page has no <app-work-title> at all (blake-menu: *ngIf="state.showWorkTitle").
      if (c.state.showWorkTitle) {
        expect(letters(renderedText(c.state, c.data))).toBe(letters(c.expected));
      }
    });
  }

  it('while a copy loads the banner keeps the title worked out last; bannerText() is given it as "kept"', () => {
    const state = { showWorkTitle: 'copy', doneSettingCopy: false, view: { mode: 'object' } };
    expect(bannerText(state, { work: thel, copy: thelB, object: {}, exhibit: {} }, 'The Book of Thel')).toBe('The Book of Thel Copy B (Printed c. 1789)');
    expect(bannerText(state, { work: thel, copy: thelB, object: {}, exhibit: {} })).toBe('Copy B (Printed c. 1789)');
  });

  it('ovpTitle(): the heading of a "show me" window', () => {
    expect(ovpTitle({ work: thel, copy: thelB, object: {} })).toBe('The Book of Thel Copy B');
    expect(ovpTitle({ work: { virtual: true, title: 'Letters' }, copy: { bad_id: 'letters' }, object: { object_group: 'Letter 1' } })).toBe('Letter 1');
    expect(ovpTitle({ work: { virtual: true, title: 'Designs for The Grave' }, copy: { bad_id: 'gravewd' }, object: {} })).toBe('Designs for The Grave');
    expect(ovpTitle({ work: thel, copy: undefined, object: {} })).toBeUndefined();
  });
});
