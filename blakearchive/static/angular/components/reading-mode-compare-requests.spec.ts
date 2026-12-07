import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ReadingModeComponent } from './reading-mode.component';

// "Compare with" chosen from the keyboard, with the real BlakeDataService and HTTP requests that the test
// answers or makes fail: what is announced is what the page shows.
describe('ReadingModeComponent "Compare with": what is said when the requests fail (real BlakeDataService)', () => {
  const object = (id: string, bentley: number) => ({ desc_id: id, dbi: id, bentley_id: bentley, supplemental: null, text: null, notes: null, illustration_description: null, header: null, source: null });
  const o1 = object('thel.b.illbk.01', 1);
  const o2 = object('thel.b.illbk.02', 2);
  let http: HttpTestingController;
  let bds: BlakeDataService;
  let reading: ReadingModeComponent;
  let announcer: { announce: jest.Mock };
  let focusRestore: { focusIfLost: jest.Mock; keyboardInitiated: jest.Mock };
  let log: jest.SpyInstance;
  const said = () => announcer.announce.mock.calls.map(c => c[0]);
  const copyUrl = (id: string) => '/api/copy/' + id;
  const objectsUrl = (id: string) => '/api/copy/' + id + '/objects';
  const copyD = { bad_id: 'thel.d', archive_copy_id: 'D', print_date_string: 'c. 1789', header: null, source: null };
  // A network error, as when the request does not reach the server (status 0).
  const fail = (url: string) => http.expectOne(url).error(new ProgressEvent('error'));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    bds = TestBed.inject(BlakeDataService);
    bds.blakeData.copy = { bad_id: 'thel.b', archive_copy_id: 'B' };
    bds.blakeData.copyObjects = [o1, o2];
    bds.blakeData.object = o1;
    focusRestore = { focusIfLost: jest.fn(), keyboardInitiated: jest.fn(() => true) };
    announcer = { announce: jest.fn() };
    // Reading Mode is shown (the copy page only hides this view in Gallery Mode).
    TestBed.inject(ApplicationStateService).updateState({ persistentMode: 'reading' });
    reading = new ReadingModeComponent(bds, TestBed.inject(ApplicationStateService),
      { getFullTitle: () => 'T', getCaptionFromReading: () => 'C' } as any, {} as any, { open: jest.fn() } as any,
      {} as any, focusRestore as any, announcer as any, { nativeElement: document.createElement('div') } as any);
    reading.ngOnInit();
    log = jest.spyOn(console, 'error').mockImplementation(() => {});
    log.mockClear();
  });

  afterEach(() => {
    reading.ngOnDestroy();
    http.verify();
    log.mockRestore();
  });

  it('the objects request fails: it is said that they could not be loaded, not that none matches', () => {
    reading.showCompareWithFaster('thel.d');
    http.expectOne(copyUrl('thel.d')).flush(copyD);
    fail(objectsUrl('thel.d'));
    expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): its objects could not be loaded, so nothing is shown beside the objects of this copy']);
    // Drawn as before: nothing beside the objects, the button names the copy. The service logs as before.
    expect(reading.compareCopyObjects).toEqual({});
    expect(reading.apparatus).toBe('comparewith');
    expect(reading.compareCopyId).toBe('D');
    expect(log.mock.calls.map(c => c[0])).toEqual(['XHR Failed for getObjectsForCopy', 'Requesting:']);
    expect(log.mock.calls[1][1]).toBe('/api/copy/thel.d/objects');
  });

  it('the objects arrive and none matches: that is said', () => {
    reading.showCompareWithFaster('thel.d');
    http.expectOne(copyUrl('thel.d')).flush(copyD);
    http.expectOne(objectsUrl('thel.d')).flush({ results: [object('thel.d.illbk.07', 7)] });
    expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): none of its objects matches an object of this copy, so nothing is shown beside them']);
  });

  it('the copy request fails, its objects arrive (no copy compared before): what is shown is said, without a name', () => {
    reading.showCompareWithFaster('thel.d');
    fail(copyUrl('thel.d'));
    http.expectOne(objectsUrl('thel.d')).flush({ results: [object('thel.d.illbk.05', 2)] });
    expect(said()).toEqual(['Comparing with the chosen copy (its name could not be loaded): its objects are shown beside 1 of the 2 objects of this copy']);
    expect(reading.compareCopyId).toBe('');
    expect(Object.keys(reading.compareCopyObjects)).toEqual(['thel.b.illbk.02']);
  });

  it('both requests fail (no copy compared before): it is said that the copy could not be loaded', () => {
    reading.showCompareWithFaster('thel.d');
    fail(copyUrl('thel.d'));
    fail(objectsUrl('thel.d'));
    expect(said()).toEqual(['The chosen copy could not be loaded, so nothing is shown beside the objects of this copy']);
    expect(reading.compareCopyObjects).toEqual({});
  });

  it('the copy request fails while the button still names a copy compared before: nothing is said (open case)', () => {
    reading.showCompareWithFaster('thel.d');
    http.expectOne(copyUrl('thel.d')).flush(copyD);
    http.expectOne(objectsUrl('thel.d')).flush({ results: [object('thel.d.illbk.01', 1), object('thel.d.illbk.02', 2)] });
    reading.showCompareWithFaster('thel.e');
    fail(copyUrl('thel.e'));
    http.expectOne(objectsUrl('thel.e')).flush({ results: [object('thel.e.illbk.01', 1)] });
    expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside the objects of this copy']);
    expect(reading.compareCopyId).toBe('D');
  });

  it('chosen with the mouse: a failed request is announced no more than a successful one (D18)', () => {
    focusRestore.keyboardInitiated.mockReturnValue(false);
    reading.showCompareWithFaster('thel.d');
    http.expectOne(copyUrl('thel.d')).flush(copyD);
    fail(objectsUrl('thel.d'));
    expect(said()).toEqual([]);
  });
});
