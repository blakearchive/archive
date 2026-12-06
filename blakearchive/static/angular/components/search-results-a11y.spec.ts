import { TestBed } from '@angular/core/testing';
import { SearchService } from '../services/search.service';
import { ApplicationStateService } from '../services/application-state.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { SearchResultsComponent } from './search-results.component';
import { PreviewHeaderComponent } from './preview-header.component';
import { ObjectsInCopyPreviewComponent } from './objects-in-copy-preview.component';
import { CopiesInWorkPreviewComponent } from './copies-in-work-preview.component';
import { ObjectsInVirtualWorkPreviewComponent } from './objects-in-virtual-work-preview.component';

/** Search rows and the preview box for the keyboard (unit C: C3 onward). */

const obj = (n: number) => ({ dbi: 'thel.b.p' + n, title: 'Plate ' + n, full_object_id: 'Object ' + n, desc_id: 'thel.b.illbk.0' + n });
const copy = (id: string) => [{ archive_copy_id: id, print_date_string: '1789', bad_id: 'thel.' + id.toLowerCase(), image: 'thel.' + id }, 2, [[obj(1)], [obj(2)]]];
const work = (id: string, title: string) => [{ bad_id: id, title, composition_date_string: '1789', virtual: false }, 2, [copy('A'), copy('B')]];
const RESULTS = [work('thel', 'The Book of Thel'), work('songsie', 'Songs'), work('milton', 'Milton')];

function makeService(): any {
  return {
    selectedWork: -1, selectedCopy: 0, selectedObject: 0, type: undefined,
    searchConfig: {},
    showCopies: jest.fn(function (this: any, type: string, _r: any, i: number) { this.type = type; this.selectedWork = i; }),
    showObjects: jest.fn(function (this: any, i: number) { this.selectedCopy = i; }),
    showHighlight: jest.fn(function (this: any, t: string, i: number, c?: number) { this.selectedObject = i; if (t == "copy") { this.selectedCopy = i; } if (c) { this.selectedCopy = c; } }),
    getWorkImage: () => undefined,
    getHandprintDescription: (_t: string, r: any[], k: number) => r[k][0].title,
    getPreviewHref: () => 'copy/thel.a?descId=x', getPreviewImage: () => undefined, getPreviewLabel: () => 'Object 1',
    getPreviewTitle: () => undefined, previousResult: jest.fn(), nextResult: jest.fn(), addToLightBox: jest.fn()
  };
}

describe('search rows and preview box for the keyboard', () => {
  let s: any;

  beforeEach(async () => {
    resetInputModalityForTests();
    s = makeService();
    await TestBed.configureTestingModule({
      providers: [{ provide: SearchService, useValue: s }, ApplicationStateService]
    }).compileComponents();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('row menu entries are buttons and Tab stops, the chosen one is current (C3)', () => {
    const f = TestBed.createComponent(SearchResultsComponent);
    Object.assign(f.componentInstance, { results: RESULTS, label: 'Title', type: 'title', tree: 'object' });
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const items = [...f.nativeElement.querySelectorAll('ul.dropdown-menu a')] as HTMLElement[];
    expect(items.length).toBe(3);
    expect(items.every(a => a.getAttribute('role') === 'button' && a.getAttribute('tabindex') === '0')).toBe(true);
    expect(items.some(a => a.hasAttribute('href'))).toBe(false);
    expect(f.nativeElement.querySelector('[role=menu]')).toBeNull();

    simulateInputForTests('key', items[1]);
    items[1].focus();
    items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(s.showCopies).toHaveBeenCalledWith('title', RESULTS, 1);
    f.detectChanges();
    expect(items.map(a => a.getAttribute('aria-current'))).toEqual([null, 'true', null]);
  });

  it('row thumbnails say whether they are open and what they open (C3)', () => {
    const f = TestBed.createComponent(SearchResultsComponent);
    Object.assign(f.componentInstance, { results: RESULTS, label: 'Title', type: 'title', tree: 'object' });
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const blocks = () => [...f.nativeElement.querySelectorAll('.search-result-item handprint-block a')] as HTMLElement[];
    expect(blocks().map(a => a.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false']);
    expect(blocks().every(a => a.getAttribute('aria-controls') === 'title')).toBe(true);
    expect(blocks().map(a => a.getAttribute('data-a11y-key'))).toEqual(['work-title-0', 'work-title-1', 'work-title-2']);
    s.type = 'title'; s.selectedWork = 2;
    f.detectChanges();
    expect(blocks().map(a => a.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true']);
    // Another row's choice is not this row's.
    s.type = 'text';
    f.detectChanges();
    expect(blocks().map(a => a.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false']);
  });

  it('copies and objects in the preview box are buttons with the chosen one current (C3)', () => {
    s.selectedWork = 0; s.type = 'title';
    for (const [type, attr] of [[ObjectsInCopyPreviewComponent, 'object'], [CopiesInWorkPreviewComponent, 'copy'], [ObjectsInVirtualWorkPreviewComponent, 'virtual']] as any[]) {
      const f = TestBed.createComponent(type);
      Object.assign(f.componentInstance, { results: RESULTS, tree: attr === 'copy' ? 'copy' : 'object' });
      document.body.appendChild(f.nativeElement);
      f.detectChanges();
      const items = [...f.nativeElement.querySelectorAll('.handprint-block-small a')] as HTMLElement[];
      expect(items.length).toBeGreaterThan(1);
      expect(items.every(a => a.getAttribute('role') === 'button' && a.getAttribute('tabindex') === '0')).toBe(true);
      expect(items[0].getAttribute('aria-current')).toBe('true');
      items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      expect(s.showHighlight).toHaveBeenCalled();
      f.detectChanges();
      expect(items[0].getAttribute('aria-current')).toBeNull();
      expect(items[1].getAttribute('aria-current')).toBe('true');
      s.selectedObject = 0; s.selectedCopy = 0; s.showHighlight.mockClear();
    }
  });

  it('a copy chosen from the copy drop-down with the keyboard puts focus back on its button (C3)', async () => {
    s.selectedWork = 0; s.type = 'title';
    const f = TestBed.createComponent(PreviewHeaderComponent);
    Object.assign(f.componentInstance, { results: RESULTS, tree: 'object' });
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const toggle = f.nativeElement.querySelector('button.dropdown-toggle') as HTMLElement;
    const items = [...f.nativeElement.querySelectorAll('ul.dropdown-menu a')] as HTMLElement[];
    expect(items.map(a => a.getAttribute('aria-current'))).toEqual(['true', null]);
    simulateInputForTests('key', items[1]);
    items[1].focus();
    items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(s.showObjects).toHaveBeenCalledWith(1);
    // The menu closes and hides the item: focus is lost, and goes back to the button after render.
    items[1].blur();
    await new Promise(r => setTimeout(r, 50));
    expect(document.activeElement).toBe(toggle);
  });

  it('a work chosen from the keyboard puts focus on its preview heading; from the mouse it does not (C5)', async () => {
    const f = TestBed.createComponent(SearchResultsComponent);
    Object.assign(f.componentInstance, { results: RESULTS, label: 'Title', type: 'title', tree: 'object' });
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const heading = () => document.getElementById('title-preview-title');
    const block = f.nativeElement.querySelectorAll('.search-result-item handprint-block a')[1] as HTMLElement;
    simulateInputForTests('pointer', block);
    block.click();
    f.detectChanges();
    await new Promise(r => setTimeout(r, 50));
    expect(s.showCopies).toHaveBeenCalledWith('title', RESULTS, 1);
    expect(heading()).not.toBeNull();
    expect(document.activeElement).not.toBe(heading());

    simulateInputForTests('key', block);
    block.focus();
    block.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    f.detectChanges();
    await new Promise(r => setTimeout(r, 50));
    expect(document.activeElement).toBe(heading());
    expect(heading()!.classList.contains('a11y-focus-target')).toBe(true);
    // C12: the row has a heading for screen readers.
    expect((f.nativeElement.querySelector('h2.sr-only') as HTMLElement).textContent!.trim()).toBe('Title (' + RESULTS.length + ')');
    // Only once: the visible <h3> inside the row's button is role="none".
    expect((f.nativeElement.querySelector('button.dropdown-toggle h3') as HTMLElement).getAttribute('role')).toBe('none');
    // C8: the box is a region named by that heading.
    const box = f.nativeElement.querySelector('.copy-container') as HTMLElement;
    expect(box.getAttribute('role')).toBe('region');
    expect(box.getAttribute('aria-labelledby')).toBe('title-preview-title');
  });

  it('the close button is named; from the keyboard it gives focus back to the work that was open (C5)', async () => {
    const f = TestBed.createComponent(SearchResultsComponent);
    Object.assign(f.componentInstance, { results: RESULTS, label: 'Title', type: 'title', tree: 'object' });
    document.body.appendChild(f.nativeElement);
    s.type = 'title'; s.selectedWork = 2;
    f.detectChanges();
    const close = f.nativeElement.querySelector('button.close-copies') as HTMLElement;
    expect(close.getAttribute('aria-label')).toBe('Close preview');
    expect(close.getAttribute('type')).toBe('button');
    simulateInputForTests('key', close);
    close.focus();
    close.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    expect(s.selectedWork).toBe(-1);
    f.detectChanges();
    close.blur();
    await new Promise(r => setTimeout(r, 50));
    expect(document.activeElement).toBe(f.nativeElement.querySelector('[data-a11y-key="work-title-2"]'));
  });

  it('previous / next are pressable; the one that goes hands focus to the other (C5)', async () => {
    const f = TestBed.createComponent(SearchResultsComponent);
    Object.assign(f.componentInstance, { results: RESULTS, label: 'Title', type: 'title', tree: 'object' });
    document.body.appendChild(f.nativeElement);
    s.type = 'title'; s.selectedWork = 1;
    s.nextResult = jest.fn(function (this: any) { this.selectedWork += 1; });
    f.detectChanges();
    const next = f.nativeElement.querySelector('a.carousel-control.right') as HTMLElement;
    expect(next.getAttribute('role')).toBe('button');
    expect(next.getAttribute('tabindex')).toBe('0');
    expect(next.textContent!.trim()).toBe('Next work');
    simulateInputForTests('key', next);
    next.focus();
    next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(s.nextResult).toHaveBeenCalled();
    f.detectChanges();
    expect(f.nativeElement.querySelector('a.carousel-control.right')).toBeNull();
    await new Promise(r => setTimeout(r, 50));
    expect(document.activeElement).toBe(f.nativeElement.querySelector('a.carousel-control.left'));
  });
});
