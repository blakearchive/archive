import { Subject } from 'rxjs';
import { BlakeDataService } from './blake-data.service';
import { GenericService } from './generic.service';
import { BlakeObjectService } from './blake-object.service';
import { BlakeCopyService } from './blake-copy.service';
import { BlakeWorkService } from './blake-work.service';
import { BlakeFragmentPairService } from './blake-fragment-pair.service';
import { BlakeExhibitService } from './blake-exhibit.service';
import { BlakeExhibitImageService } from './blake-exhibit-image.service';
import { BlakeExhibitCaptionService } from './blake-exhibit-caption.service';
import { BlakePreviewService } from './blake-preview.service';
import { BlakePreviewImageService } from './blake-preview-image.service';

/** An HttpClient whose answers the test gives, in the order it chooses. */
class FakeHttp {
  requests: { url: string; params?: string; pending: Subject<any> }[] = [];
  get(url: string, options?: any) {
    const pending = new Subject<any>();
    this.requests.push({ url, params: options?.params?.toString(), pending });
    return pending.asObservable();
  }
  answer(url: string, body: any) {
    const request = this.requests.find(r => r.url === url && !(r as any).done);
    if (!request) throw new Error('no request for ' + url);
    (request as any).done = true;
    request.pending.next(body);
    request.pending.complete();
  }
  fail(url: string) {
    const request = this.requests.find(r => r.url === url && !(r as any).done);
    if (!request) throw new Error('no request for ' + url);
    (request as any).done = true;
    request.pending.error({ status: 500 });
  }
  urls() { return this.requests.map(r => r.url + (r.params ? '?' + r.params : '')); }
}

const object = (id: string, extra: any = {}) => ({ desc_id: id, dbi: id, text: null, notes: null, illustration_description: null, header: null, source: null, ...extra });
const sameX = ['objects_from_same_matrix', 'objects_from_same_production_sequence', 'objects_with_same_motif', 'supplemental_objects', 'textually_referenced_materials', 'objects_with_text_matches'];

describe('BlakeDataService', () => {
  let http: FakeHttp;
  let bds: BlakeDataService;
  let events: string[];
  let router: any;

  beforeEach(() => {
    http = new FakeHttp();
    events = [];
    router = { url: '/copy/thel.b', parseUrl: () => ({ queryParams: {} }), navigate: jest.fn(() => Promise.resolve(true)) };
    const g = new GenericService();
    bds = new BlakeDataService(
      http as any,
      new BlakeObjectService(g), new BlakeCopyService(g), new BlakeWorkService(g), new BlakeFragmentPairService(g),
      new BlakeExhibitService(g), new BlakeExhibitImageService(g), new BlakeExhibitCaptionService(g),
      new BlakePreviewService(g), new BlakePreviewImageService(g),
      router,
      { emitEvent: (name: string) => events.push(name) } as any
    );
  });

  function answerCopy() {
    http.answer('/api/copy/thel.b', { bad_id: 'thel.b', archive_copy_id: 'B', header: '{"a":1}', source: null });
    http.answer('/api/copy/thel.b/objects', { results: [object('thel.b.illbk.01'), object('thel.b.illbk.02')] });
    http.answer('/api/work/thel', { bad_id: 'thel', medium: 'illbk', title: 'Thel', related_works: [] });
    http.answer('/api/work/thel/copies', { results: [{ bad_id: 'thel.b', archive_copy_id: 'B' }] });
  }

  it('asks for the copy, its objects and its work, then for what goes with the first object', () => {
    bds.setSelectedCopy('thel.b');
    expect(http.urls()).toEqual(['/api/copy/thel.b', '/api/copy/thel.b/objects', '/api/work/thel', '/api/work/thel/copies']);
    answerCopy();
    expect(http.urls().slice(4)).toEqual(sameX.map(x => '/api/object/thel.b.illbk.01/' + x));
  });

  it('is done when the copy is in place, before its object has been chosen (as in AngularJS)', () => {
    let done = false;
    bds.setSelectedCopy('thel.b').subscribe({ complete: () => (done = true) });
    answerCopy();
    expect(done).toBe(true);
    expect(bds.copy.bad_id).toBe('thel.b');
    expect(bds.copy.header).toEqual({ a: 1 });
    expect(bds.copyObjects.length).toBe(2);
    expect(bds.object).toEqual({});
    expect(events).toEqual([]);

    sameX.forEach(x => http.answer('/api/object/thel.b.illbk.01/' + x,
      x == 'textually_referenced_materials' ? { objects: [], copies: [], works: [] } : { results: [] }));
    expect(bds.object.desc_id).toBe('thel.b.illbk.01');
    expect(events).toEqual(['viewSubMenu::readingMode', 'change::selectedObject']);
  });

  it('fails when the copy does not exist', () => {
    let error: any;
    bds.setSelectedCopy('thel.b').subscribe({ error: e => (error = e) });
    http.fail('/api/copy/thel.b');
    http.answer('/api/copy/thel.b/objects', { results: [] });
    http.answer('/api/work/thel', { bad_id: 'thel', medium: 'illbk', title: 'Thel' });
    http.answer('/api/work/thel/copies', { results: [] });
    expect(String(error)).toContain('Copy not found');
  });

  it('changeCopy moves the address once the object is chosen', () => {
    bds.changeCopy('thel.b', 'thel.b.illbk.02');
    answerCopy();
    http.answer('/api/object/thel.b.illbk.02', object('thel.b.illbk.02'));
    expect(router.navigate).not.toHaveBeenCalled();
    sameX.forEach(x => http.answer('/api/object/thel.b.illbk.02/' + x,
      x == 'textually_referenced_materials' ? { objects: [], copies: [], works: [] } : { results: [] }));
    expect(router.navigate).toHaveBeenCalledWith(['/copy', 'thel.b'], { queryParams: { descId: 'thel.b.illbk.02' }, state: { samePage: true } });
  });

  it('numbers the objects of a virtual group', () => {
    bds.setSelectedCopy('biblicalwc.1');
    http.answer('/api/copy/biblicalwc.1', { bad_id: 'biblicalwc.1', archive_copy_id: 'biblicalwc' });
    http.answer('/api/copy/biblicalwc.1/objects', { results: [object('a', { full_object_id: 'Object 7 Adam' }), object('b', { full_object_id: 'x', supplemental: 'a' }), object('c', { full_object_id: 'object 3 Eve' })] });
    http.answer('/api/work/biblicalwc', { bad_id: 'biblicalwc', medium: 'wc', title: 'x' });
    http.answer('/api/work/biblicalwc/copies', { results: [{ bad_id: 'biblicalwc.1', archive_copy_id: 'biblicalwc' }] });
    http.answer('/api/copy/biblicalwc.1/objects', { results: [object('a', { full_object_id: 'Object 7 Adam' })] });
    expect(bds.copyObjects.map((o: any) => o.full_object_id)).toEqual(['Object 1  Adam', 'x', 'Object 2  Eve']);
    expect(bds.workCopies.map((o: any) => o.full_object_id)).toEqual(['Object 1  Adam']);
  });

  it('logs a failed list request and leaves the copy without objects', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const seen: any[] = [];
    bds.getObjectsForCopy('x').subscribe(v => seen.push(v));
    http.fail('/api/copy/x/objects');
    expect(seen).toEqual([[]]);
    log.mockRestore();
  });

  it('getObjects sends the ids joined by commas', () => {
    bds.getObjects(['a.1', 'b.2']).subscribe();
    expect(http.urls()).toEqual(['/api/object/?desc_ids=a.1,b.2']);
  });
});
