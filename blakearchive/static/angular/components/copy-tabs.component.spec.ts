import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { CopyTabsComponent } from './copy-tabs.component';

describe('CopyTabsComponent', () => {
  let fixture: ComponentFixture<CopyTabsComponent>;
  let appState: ApplicationStateService;
  let cof: CompareObjectsService;
  let bds: any;

  const object = (n: number, more: any = {}): any => ({
    object_id: n,
    desc_id: 'thel.b.illbk.0' + n,
    dbi: 'thel.b.p' + n,
    title: n === 1 ? 'Title page' : null,
    full_object_id: 'Object ' + n,
    supplemental: null,
    object_group: null,
    matrix: [], sequence: [], motif: [], textmatch: [],
    text_ref: { objects: [], copies: [], works: [] },
    ...more
  });
  const related = (n: number): any => ({
    object_id: 100 + n, desc_id: 'thel.c.illbk.0' + n, dbi: 'thel.c.p' + n, copy_bad_id: 'thel.c',
    copy_title: 'The Book of Thel', copy_print_date_string: '1789', full_object_id: 'Object ' + n, title: null
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const tabNames = (): string[] => Array.from(el().querySelectorAll('.nav-tabs li')).map(li => li.textContent!.trim());
  const activeTab = (): string => el().querySelector('.nav-tabs li.active')!.textContent!.trim();
  const openTab = (name: string): void => {
    const link = Array.from(el().querySelectorAll<HTMLElement>('.nav-tabs li a')).find(a => a.textContent!.trim() === name)!;
    link.click();
    fixture.detectChanges();
  };
  /** The panels that are not hidden, by id. */
  const shown = (): string[] => Array.from(el().querySelectorAll<HTMLElement>('.tab-pane'))
    .filter(pane => !pane.classList.contains('ng-hide') && !pane.parentElement!.classList.contains('ng-hide'))
    .map(pane => pane.id);

  beforeEach(async () => {
    bds = {
      work: { bad_id: 'thel', virtual: false, medium: 'illbk', probable: 'printing' },
      copy: { bad_id: 'thel.b', archive_copy_id: 'B', archive_set_id: null, virtual: false, header_html: '<p>Edited by the editors</p>', source: {
        objdescid: {
          objtitle: { title: { '#text': ' The Book of *Thel* ' } },
          origination: [
            { '#text': 'William Blake', role: [{ '#text': 'author' }, { '#text': 'printer' }] },
            { '#text': 'Catherine Blake', role: { '#text': 'printer' } }
          ],
          compdate: { '#text': '1789', note: { '#text': 'Plates 1 and 8 are ^later^' } }
        },
        objinfo: { numberobj: { '#text': '8', note: [{ '#text': 'first note' }, { '#text': 'second note' }] } },
        provenance: { name: { '#text': 'Yale' } },
        repository: { institution: { '#text': 'Yale Center for British Art' } }
      } },
      copyObjects: [object(1), object(2), object(3, { supplemental: 'thel.b.illbk.02' })],
      workCopies: [],
      object: object(1),
      fragment_pairs: [],
      changeObject: jest.fn()
    };

    await TestBed.configureTestingModule({
      imports: [CopyTabsComponent],
      providers: [{ provide: BlakeDataService, useValue: bds }]
    }).compileComponents();

    appState = TestBed.inject(ApplicationStateService);
    appState.reset();
    cof = TestBed.inject(CompareObjectsService);
    cof.resetComparisonObjects();
    fixture = TestBed.createComponent(CopyTabsComponent);
    fixture.detectChanges();
  });

  it('shows only the tabs every copy has when the object has no related objects', () => {
    expect(tabNames()).toEqual(['Objects in Copy', 'Copy Information', 'Electronic Edition Information']);
    expect(activeTab()).toBe('Objects in Copy');
    expect(shown()).toEqual(['objects-in-copy']);
  });

  it('adds a tab for each kind of related object the selected object has', () => {
    bds.object = object(2, {
      matrix: [related(1)], sequence: [related(2)], motif: [related(3)], textmatch: [related(4)],
      text_ref: { objects: [], copies: [], works: [{ bad_id: 'milton', title: 'Milton', image: 'milton.a.p1.100.jpg' }] }
    });
    fixture.detectChanges();
    expect(tabNames()).toEqual([
      'Objects in Copy',
      'Objects from the Same Matrix',
      'Objects from the Same Production Sequence',
      'Objects with a Similar Design',
      'Objects with Matching Text (Excluding Copies)',
      'Related Texts or Images',
      'Copy Information',
      'Electronic Edition Information'
    ]);
  });

  it('opens a tab, hides the others and records the tab in the application state', () => {
    bds.object = object(2, { matrix: [related(1), related(2)] });
    fixture.detectChanges();

    openTab('Objects from the Same Matrix');
    expect(activeTab()).toBe('Objects from the Same Matrix');
    expect(shown()).toEqual(['objects-from-same-matrix']);
    expect(appState.getCurrentState().selectedTab).toBe('#objects-from-same-matrix');
    expect(el().querySelectorAll('#objects-from-same-matrix .select-for-compare-wrapper').length).toBe(2);
    expect(el().querySelector('#objects-from-same-matrix handprint-block a')!.getAttribute('href')).toBe('/copy/thel.c?descId=thel.c.illbk.01');

    openTab('Electronic Edition Information');
    expect(shown()).toEqual(['ee-info']);
    expect(el().querySelector('#ee-info a')!.getAttribute('href')).toBe('/bad/thel.b.xml');
  });

  it('goes back to the first tab when another object is selected, leaving the state as it was', () => {
    bds.object = object(2, { motif: [related(1)] });
    fixture.detectChanges();
    openTab('Objects with a Similar Design');

    bds.object = object(1);
    appState.emitEvent('change::selectedObject');
    fixture.detectChanges();

    expect(tabNames()).not.toContain('Objects with a Similar Design');
    expect(activeTab()).toBe('Objects in Copy');
    expect(shown()).toEqual(['objects-in-copy']);
    expect(appState.getCurrentState().selectedTab).toBe('#objects-with-same-motif');
  });

  it('keeps the open tab when the object already shown is selected again', () => {
    openTab('Copy Information');

    // The supplemental views' thumbnail of the object itself.
    appState.emitEvent('change::selectedObject');
    fixture.detectChanges();
    expect(activeTab()).toBe('Copy Information');

    bds.object = object(2);
    appState.emitEvent('change::selectedObject');
    fixture.detectChanges();
    expect(activeTab()).toBe('Objects in Copy');
  });

  it('ticks objects for comparison and switches to Compare', () => {
    bds.object = object(2, { matrix: [related(1), related(2)] });
    fixture.detectChanges();
    openTab('Objects from the Same Matrix');
    const pane = el().querySelector('#objects-from-same-matrix')!;
    const wrappers = (): Element[] => Array.from(pane.querySelectorAll('.select-for-compare-wrapper'));

    (wrappers()[1].querySelector('span.selected') as HTMLElement).click();
    fixture.detectChanges();
    expect(wrappers().map(w => w.classList.contains('selected'))).toEqual([false, true]);
    expect(wrappers()[1].querySelector('span.icon')).not.toBeNull();
    expect(cof.comparisonType).toBe('matrix');

    (pane.querySelector('.select-all-objects') as HTMLElement).click();
    fixture.detectChanges();
    expect(pane.querySelector('.select-all-objects')!.textContent).toBe('Clear All Objects');
    expect(wrappers().every(w => w.classList.contains('selected'))).toBe(true);

    (pane.querySelector('.compare-selected-objects') as HTMLElement).click();
    expect(appState.getCurrentState().view).toEqual({ mode: 'compare', scope: 'image' });
  });

  it('lists the objects of the copy without supplemental views; a click selects the object', () => {
    const blocks = el().querySelectorAll<HTMLElement>('#objects-in-copy handprint-block a');
    expect(blocks.length).toBe(2);
    expect(blocks[0].querySelector('.description')!.innerHTML).toBe('Title page<br>Object 1');
    expect(blocks[1].querySelector('.description')!.innerHTML).toBe('Object 2');

    blocks[1].click();
    expect(bds.changeObject).toHaveBeenCalledWith(bds.copyObjects[1]);
  });

  it('clicking an object while comparing ends the comparison', () => {
    cof.checkCompareType('matrix');
    cof.addComparisonObject(related(1));
    appState.updateState({ view: { mode: 'compare', scope: 'image' } });

    el().querySelector<HTMLElement>('#objects-in-copy handprint-block a')!.click();
    expect(appState.getCurrentState().view).toEqual({ mode: 'object', scope: 'image' });
    expect(cof.hasObjects()).toBe(false);
    expect(bds.changeObject).toHaveBeenCalledWith(bds.copyObjects[0]);
  });

  it('a letter lists the pages of that letter only', () => {
    bds.work = { bad_id: 'letters', virtual: true, medium: 'ltr' };
    bds.copy = { bad_id: 'letters', virtual: true };
    bds.copyObjects = [
      object(1, { object_group: 'Letter to Butts', title: 'page 1' }),
      object(2, { object_group: 'Letter to Butts', title: 'page 2' }),
      object(3, { object_group: 'Letter to Hayley', title: 'page 1' })
    ];
    bds.object = bds.copyObjects[1];
    bds.workCopies = [bds.copyObjects[0], bds.copyObjects[2]];
    fixture.detectChanges();

    expect(tabNames()).toEqual(['Objects in Letter', 'Letter Information', 'Electronic Edition Information']);
    expect(el().querySelectorAll('#objects-in-copy handprint-block').length).toBe(2);
    expect(Array.from(el().querySelectorAll('#ee-info .well h4')).map(h => h.textContent)).toEqual(['Letter to Butts', 'Letter to Hayley']);
  });

  it('names the tabs after what the "copy" is', () => {
    const names = (work: any, copy: any): string[] => {
      bds.work = work;
      bds.copy = copy;
      fixture.detectChanges();
      return [tabNames()[0], tabNames()[tabNames().length - 2]];
    };
    expect(names({ bad_id: 'biblicalwc', virtual: true }, { bad_id: 'biblicalwc' })).toEqual(['Objects in Group', 'Object Information']);
    expect(names({ bad_id: 'shakespearewc', virtual: true }, { bad_id: 'shakespearewc' })).toEqual(['Objects in Work', 'Work Information']);
    expect(names({ bad_id: 'but537', virtual: false }, { bad_id: 'but537.1', archive_set_id: 'The Linnell Set' })).toEqual(['Objects in Set', 'Set Information']);
    expect(names({ bad_id: 'bb134', virtual: false }, { bad_id: 'bb134.3', archive_set_id: null })).toEqual(['Objects in Receipt', 'Receipt Information']);

    // An exhibition has neither information tab.
    bds.work = { bad_id: 'fakeblakes', medium: 'exhibit' };
    fixture.detectChanges();
    expect(tabNames()).toEqual(['Objects in Exhibit']);
  });

  it('shows the copy information with its notes', () => {
    const info = el().querySelector('#copy-info')!;
    const dds = Array.from(info.querySelectorAll('dd')).map(dd => dd.innerHTML.trim());
    // title: markdown
    expect(dds[0]).toBe('<p>The Book of <em>Thel</em></p>');
    // originations, roles joined
    expect(info.querySelectorAll('dt')[1].textContent).toBe('Origination');
    expect(dds[1].replace(/\s+/g, ' ')).toContain('<p>William Blake</p> </span>: <span><p>author printer</p>');
    expect(dds[2].replace(/\s+/g, ' ')).toContain('<p>Catherine Blake</p> </span>: <span><p>printer</p>');
    // a single note, with ^superscript^
    expect(dds).toContain('Plates 1 and 8 are <sup>later</sup>');
    // a list of notes
    expect(dds).toContain('first note');
    expect(dds).toContain('second note');
    expect(info.textContent).toContain('Yale Center for British Art');
    // entries without a value are left out
    expect(Array.from(info.querySelectorAll('dt')).map(dt => dt.textContent!.trim())).not.toContain('Watermark');
  });

  describe('keyboard and screen readers (B7)', () => {
    const tabs = (): HTMLElement[] => Array.from(el().querySelectorAll<HTMLElement>('.nav-tabs li a'));

    it('each tab says whether it is selected and which panel it controls; that panel is labelled by it', () => {
      bds.object = object(2, { matrix: [related(1)], text_ref: { objects: [], copies: [], works: [{ bad_id: 'milton', title: 'Milton', image: 'm' }] } });
      fixture.detectChanges();
      expect(tabs().map(t => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false', 'false']);
      for (const tab of tabs()) {
        expect(tab.getAttribute('role')).toBe('tab');
        const panelId = tab.getAttribute('aria-controls')!;
        expect(tab.id).toBe('a11y-tab-' + panelId);
        const panel = el().querySelector('#' + panelId)!;
        expect(panel.getAttribute('role')).toBe('tabpanel');
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
      }
      openTab('Copy Information');
      expect(tabs().map(t => t.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false', 'true', 'false']);
    });

    it('a panel whose tab is not shown names no label (aria-labelledby never points at a missing id)', () => {
      const labelled = (): string[] => Array.from(el().querySelectorAll('[role=tabpanel][aria-labelledby]'))
        .map(p => p.getAttribute('aria-labelledby')!);
      // Only the three tabs every copy has: the four hidden panels of related objects name nothing.
      expect(labelled().length).toBe(3);
      for (const id of labelled()) {
        expect(el().querySelector('#' + id)).not.toBeNull();
      }
      expect(el().querySelector('#objects-from-same-matrix')!.hasAttribute('aria-labelledby')).toBe(false);
      expect(el().querySelector('#text-reference')!.hasAttribute('aria-labelledby')).toBe(false);
      bds.object = object(2, { matrix: [related(1)], text_ref: { objects: [], copies: [], works: [{ bad_id: 'milton', title: 'Milton', image: 'm' }] } });
      fixture.detectChanges();
      expect(labelled().length).toBe(5);
      // An exhibition has neither information tab, so neither information panel is labelled.
      bds.work = { bad_id: 'fakeblakes', medium: 'exhibit' };
      bds.object = object(1);
      fixture.detectChanges();
      expect(labelled()).toEqual(['a11y-tab-objects-in-copy']);
    });

    it('every tab stays a Tab stop (a link), and Space chooses a tab as Enter does', () => {
      const info = tabs()[1];
      expect(info.hasAttribute('href')).toBe(true);
      expect(info.hasAttribute('tabindex')).toBe(false);
      info.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
      info.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      expect(activeTab()).toBe('Copy Information');
    });
  });
});
