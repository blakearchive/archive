import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { SearchService } from '../services/search.service';
import { ApplicationStateService } from '../services/application-state.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { SearchComponent } from './search.component';
import { StaticModalService } from '../services/static-modal.service';

/** The search page for the keyboard and screen readers (unit C, C6). */
describe('search page: rebuild and announcements', () => {
  it('a new address rebuilds the page and keyboard focus comes back to the same filter button', async () => {
    resetInputModalityForTests();
    const params = new BehaviorSubject<any>({});
    const s: any = {
      searchConfig: { searchAllFields: true, searchAllTypes: true, minDate: 1772, maxDate: 1827, useCompDate: true },
      objectResults: {}, copyResults: {}, workResults: {}, queryString: 'tyger', searching: false,
      hasResults: () => false, removeStopWords: jest.fn(), search: jest.fn(), allFields: jest.fn(), changeField: jest.fn(),
      allTypes: jest.fn(), changeType: jest.fn(), announceResults: jest.fn(), selectedWork: -1,
      getPreviewHref: () => undefined, getPreviewImage: () => undefined, getPreviewLabel: () => undefined, getPreviewTitle: () => undefined,
      getWorkImage: () => undefined, getHandprintDescription: () => ''
    };
    TestBed.configureTestingModule({
      imports: [SearchComponent],
      providers: [{ provide: SearchService, useValue: s }, { provide: ActivatedRoute, useValue: { queryParams: params } }, ApplicationStateService, { provide: StaticModalService, useValue: { open: jest.fn(), openHtml: jest.fn() } }]
    });
    const f = TestBed.createComponent(SearchComponent);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const typeButton = () => f.nativeElement.querySelector('[data-a11y-key="filter-type"]') as HTMLElement;
    const before = typeButton();
    simulateInputForTests('key', before);
    before.focus();
    expect(document.activeElement).toBe(before);
    params.next({ search: 'lamb' });
    f.detectChanges();
    expect(s.search).toHaveBeenCalled();
    expect(before.isConnected).toBe(false);
    await new Promise(r => setTimeout(r, 50));
    expect(typeButton()).not.toBe(before);
    expect(document.activeElement).toBe(typeButton());
    // C12: a heading for the page, and no tabpanel without tabs.
    const h1 = f.nativeElement.querySelector('#search h1.sr-only') as HTMLElement;
    expect(h1.textContent!.trim()).toBe('Search results for tyger');
    expect(f.nativeElement.querySelector('[role=tabpanel]')).toBeNull();
    document.body.innerHTML = '';
  });
});

describe('SearchService announcements', () => {
  function service(objects: any, announce = jest.fn()) {
    const bds: any = {
      queryObjects: () => of(objects), queryCopies: () => of({ 'copy-info': [] }),
      queryWorks: () => of({ info: { count: 1, results: [{ bad_id: 'urizen', title: 'Urizen' }] } }),
      getObject: (id: string) => of({ desc_id: id }), getCopy: (id: string) => of({ bad_id: id })
    };
    const s = new SearchService(bds, { emitEvent: jest.fn() } as any, {} as any, {} as any, { announce } as any);
    return { s, announce };
  }
  const work = (id: string) => [{ bad_id: id, title: id }, 1, [[id + '.a', 1, [[id + '.a.1', 1]]]]];

  it('says "Searching", then the rows shown and their numbers of works', async () => {
    const { s, announce } = service({ title: [work('thel')], text: [work('thel'), work('vda')], description: [], tag: [], notes: [], source: [] });
    s.searchConfig.searchString = 'tyger';
    await s.search();
    expect(announce.mock.calls.map(c => c[0])).toEqual(['Searching', 'Search results: Title 1, Transcription 2, Work Information 1']);
  });

  it('says "No results" when nothing is found, and what the Type filter leaves shown', async () => {
    const { s, announce } = service({ title: [], text: [], description: [], tag: [], notes: [], source: [] });
    s.workResults = {};
    s.searchConfig.searchString = 'zzz';
    await s.search();
    expect(announce.mock.calls[announce.mock.calls.length - 1][0]).toBe('Search results: Work Information 1');
    s.workResults = { info: [] };
    s.announceResults();
    expect(announce.mock.calls[announce.mock.calls.length - 1][0]).toBe('No results');
  });
});
