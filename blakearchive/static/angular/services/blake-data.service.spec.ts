import { Subject, defer } from 'rxjs';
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

/**
 * An HttpClient whose answers the test gives, in the order it chooses. As with
 * the real one, a request goes out when its observable is subscribed to.
 */
class FakeHttp {
  requests: { url: string; params?: string; pending: Subject<any> }[] = [];
  get(url: string, options?: any) {
    return defer(() => {
      const pending = new Subject<any>();
      this.requests.push({ url, params: options?.params?.toString(), pending });
      return pending.asObservable();
    });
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
    log.mockClear();
    const seen: any[] = [];
    bds.getObjectsForCopy('x').subscribe(v => seen.push(v));
    http.fail('/api/copy/x/objects');
    expect(seen).toEqual([[]]);
    expect(log.mock.calls.map(c => c[0])).toEqual(['XHR Failed for getObjectsForCopy', 'Requesting:']);
    log.mockRestore();
  });

  it('getObjectsForCopyOrFail passes a failed list request on, logged as getObjectsForCopy logs it', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    log.mockClear();
    const seen: any[] = [];
    let error: any;
    bds.getObjectsForCopyOrFail('x').subscribe({ next: v => seen.push(v), error: e => (error = e) });
    http.fail('/api/copy/x/objects');
    expect(seen).toEqual([]);
    expect(error).toEqual({ status: 500 });
    expect(log.mock.calls.map(c => c[0])).toEqual(['XHR Failed for getObjectsForCopy', 'Requesting:']);
    expect(log.mock.calls[1][1]).toBe('/api/copy/x/objects');
    log.mockRestore();
  });

  it('getObjectsForCopyOrFail gives the objects as getObjectsForCopy does', () => {
    const seen: any[] = [];
    bds.getObjectsForCopyOrFail('x').subscribe(v => seen.push(v.map((o: any) => o.desc_id)));
    bds.getObjectsForCopy('x').subscribe(v => seen.push(v.map((o: any) => o.desc_id)));
    http.answer('/api/copy/x/objects', { results: [object('x.1'), object('x.2')] });
    http.answer('/api/copy/x/objects', { results: [object('x.1'), object('x.2')] });
    expect(seen).toEqual([['x.1', 'x.2'], ['x.1', 'x.2']]);
  });

  function answerSameX(id: string, fail: string[] = []) {
    sameX.forEach(x => {
      const url = '/api/object/' + id + '/' + x;
      if (fail.includes(x)) {
        http.fail(url);
      } else {
        http.answer(url, x == 'textually_referenced_materials' ? { objects: [], copies: [], works: [] } : { results: [] });
      }
    });
  }

  it('does not select an object whose related lists cannot all be loaded (as in AngularJS)', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    bds.setSelectedCopy('thel.b');
    answerCopy();
    answerSameX('thel.b.illbk.01', ['objects_with_same_motif']);
    expect(bds.object).toEqual({});
    expect(events).toEqual([]);
    const first = bds.copyObjects[0];
    // The lists before the failed one are set; the others keep {}.
    expect(first.matrix).toEqual([]);
    expect(first.sequence).toEqual([]);
    expect(first.motif).toEqual({});
    expect(first.textmatch).toEqual({});
    log.mockRestore();
  });

  it('selects the object without its text references when only those fail', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    bds.setSelectedCopy('thel.b');
    answerCopy();
    answerSameX('thel.b.illbk.01', ['textually_referenced_materials']);
    expect(bds.object.desc_id).toBe('thel.b.illbk.01');
    expect(bds.object.text_ref).toBeUndefined();
    log.mockRestore();
  });

  it('changeCopy still moves to the copy when its object cannot be shown', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    bds.object = { desc_id: 'songsie.b.illbk.01' };
    bds.changeCopy('thel.b');
    answerCopy();
    answerSameX('thel.b.illbk.01', ['objects_from_same_matrix']);
    expect(router.navigate).toHaveBeenCalledWith(['/copy', 'thel.b'], { queryParams: {}, state: { samePage: true } });
    log.mockRestore();
  });

  it('fails for a virtual work without its copy, as AngularJS did', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    let error: any;
    bds.setSelectedWork('letters').subscribe({ error: e => (error = e) });
    http.answer('/api/work/letters', { bad_id: 'letters', medium: 'ltr', title: 'Letters' });
    http.answer('/api/work/letters/copies', { results: [] });
    expect(error).toBeDefined();
    expect(bds.work.bad_id).toBe('letters');
    log.mockRestore();
  });

  it('selects undefined for an exhibition that cannot be loaded, and is done', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    let done = false;
    bds.exhibit = { exhibit: { title: 'before' } };
    bds.setSelectedExhibit('nothing').subscribe({ complete: () => (done = true) });
    http.fail('/api/exhibit/nothing');
    expect(bds.exhibit).toBeUndefined();
    expect(done).toBe(true);
    log.mockRestore();
  });

  it('getObjects sends the ids joined by commas', () => {
    bds.getObjects(['a.1', 'b.2']).subscribe();
    expect(http.urls()).toEqual(['/api/object/?desc_ids=a.1,b.2']);
  });

  describe('the addresses of the data requests', () => {
    /** Every request the service makes with ids, each with the ids given. */
    const requestAll = (d: string, d2: string, c: string, w: string, e: string, p: string) => {
      bds.getObject(d).subscribe();
      bds.getObjects([d, d2]).subscribe();
      bds.getFragmentPair(d, d2).subscribe();
      bds.getObjectsWithSameMotif(d).subscribe();
      bds.getObjectsFromSameMatrix(d).subscribe();
      bds.getSameMatrixObjectFromOtherCopy(d, d2).subscribe();
      bds.getObjectsFromSameProductionSequence(d).subscribe();
      bds.getObjectsWithTextMatches(d).subscribe();
      bds.getSupplementalObjects(d).subscribe();
      bds.getTextuallyReferencedMaterial(d).subscribe();
      bds.getCopy(c).subscribe();
      bds.getCopies([c, d2]).subscribe();
      bds.getObjectsForCopyOrFail(c).subscribe();
      bds.getWork(w).subscribe();
      bds.getCopiesForWork(w).subscribe();
      bds.getExhibit(e).subscribe();
      bds.getImagesForExhibit(e).subscribe();
      bds.getCaptionsForImage(e, d2).subscribe();
      bds.getPreview(p).subscribe();
      bds.getImagesForPreview(p).subscribe();
    };

    it('are the same as before for the Archive\'s ids', () => {
      requestAll('thel.b.illbk.01', 'thel.c.illbk-02_x', 'thel.b', 'thel', 'illuminatedprinting', 'but543.1');
      expect(http.urls()).toEqual([
        '/api/object/thel.b.illbk.01',
        '/api/object/?desc_ids=thel.b.illbk.01,thel.c.illbk-02_x',
        '/api/object/thel.b.illbk.01/thel.c.illbk-02_x/fragment_pair',
        '/api/object/thel.b.illbk.01/objects_with_same_motif',
        '/api/object/thel.b.illbk.01/objects_from_same_matrix',
        '/api/object/thel.b.illbk.01/thel.c.illbk-02_x',
        '/api/object/thel.b.illbk.01/objects_from_same_production_sequence',
        '/api/object/thel.b.illbk.01/objects_with_text_matches',
        '/api/object/thel.b.illbk.01/supplemental_objects',
        '/api/object/thel.b.illbk.01/textually_referenced_materials',
        '/api/copy/thel.b',
        '/api/copy/?bad_ids=thel.b,thel.c.illbk-02_x',
        '/api/copy/thel.b/objects',
        '/api/work/thel',
        '/api/work/thel/copies',
        '/api/exhibit/illuminatedprinting',
        '/api/exhibit-images/illuminatedprinting',
        '/api/exhibit-captions/illuminatedprinting/thel.c.illbk-02_x',
        '/api/preview/but543.1',
        '/api/preview-images/but543.1'
      ]);
    });

    it('stay where they belong for ids taken from a link (finding CF-3)', () => {
      const ids = ['../../static/controllers/staticpage/meta.json', '..\\..\\x', 'a?b=1', 'a#b', 'a%2F..', 'a b', '..', '.'];
      ids.forEach(id => {
        http.requests = [];
        requestAll(id, id, id, id, id, id);
        const expected = [
          '/api/object/', '/api/object/', '/api/object/', '/api/object/', '/api/object/', '/api/object/', '/api/object/',
          '/api/object/', '/api/object/', '/api/object/', '/api/copy/', '/api/copy/', '/api/copy/', '/api/work/', '/api/work/',
          '/api/exhibit/', '/api/exhibit-images/', '/api/exhibit-captions/', '/api/preview/', '/api/preview-images/'
        ];
        http.requests.forEach((request, i) => {
          const u = new URL(request.url, 'https://www.example.org/copy/thel.b');
          // the browser sends the request to the address as written, under its own endpoint, with no query or hash of the id's
          expect([id, u.pathname]).toEqual([id, request.url.replace(/\?.*$/, '')]);
          expect([id, u.pathname.startsWith(expected[i])]).toEqual([id, true]);
          expect([id, u.hash]).toEqual([id, '']);
          expect([id, u.search]).toEqual([id, '']);
        });
      });
    });

    it('send the CF-3 link\'s id as one encoded segment', () => {
      bds.getObject('../../static/controllers/staticpage/meta.json').subscribe();
      bds.getObjectsWithSameMotif('..').subscribe();
      bds.getFragmentPair('.', 'a/b').subscribe();
      expect(http.urls()).toEqual([
        '/api/object/..%2F..%2Fstatic%2Fcontrollers%2Fstaticpage%2Fmeta.json',
        '/api/object/%252E%252E/objects_with_same_motif',
        '/api/object/%252E/a%2Fb/fragment_pair'
      ]);
    });

    it('keep the commas of a list with one poisoned id, which stays one id', () => {
      bds.getObjects(['a.1', '../../static/x.json', 'b.2', 'c,d']).subscribe();
      bds.getCopies(['thel.b', '..', 'thel.c']).subscribe();
      // HttpParams encodes the parameter as well: the server reads desc_ids=a.1,..%2F..%2Fstatic%2Fx.json,b.2,c%2Cd
      expect(http.urls()).toEqual([
        '/api/object/?desc_ids=a.1,..%252F..%252Fstatic%252Fx.json,b.2,c%252Cd',
        '/api/copy/?bad_ids=thel.b,%25252E%25252E,thel.c'
      ]);
      const ids = new URLSearchParams(http.urls()[0].split('?')[1]).get('desc_ids')!.split(',');
      expect(ids).toEqual(['a.1', '..%2F..%2Fstatic%2Fx.json', 'b.2', 'c%2Cd']);
    });
  });
});
