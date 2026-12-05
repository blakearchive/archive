import { of, throwError } from 'rxjs';
import { SearchService } from './search.service';

/** Results of the object query as the API gives them: copies and objects as ids. */
function objectResults(): any {
  return {
    title: [],
    tag: [],
    text: [
      [{ bad_id: 'vda', title: 'Visions', composition_date_string: '1793', virtual: false }, 4, [
        ['vda.b', 2, [['vda.b.illbk.06', 1], ['vda.b.illbk.11', 1]]],
        ['vda.a', 2, [['vda.a.illbk.05', 1], ['vda.a.illbk.10', 1]]]
      ]],
      [{ bad_id: 'letters', title: 'Letters', composition_date_string: '1791-1827', virtual: true }, 1, [
        ['letters', 1, [['letters.1.ltr.01', 1]]]
      ]]
    ],
    description: [],
    notes: [],
    source: []
  };
}

describe('SearchService', () => {
  let service: SearchService;
  let bds: any;
  let appState: any;
  let lightbox: any;
  let router: any;

  beforeEach(() => {
    bds = {
      queryObjects: jest.fn(() => of(objectResults())),
      queryCopies: jest.fn(() => of({ 'copy-title': [], 'copy-info': [
        [{ bad_id: 'bb134', title: 'Receipts', composition_date_string: '1805-1829' }, 2, [['bb134.1', 1], ['bb134.2', 1]]]
      ] })),
      queryWorks: jest.fn(() => of({ title: { count: 0, results: [] }, info: { count: 1, results: [{ bad_id: 'urizen', title: 'Urizen' }] } })),
      getObject: jest.fn((id: string) => of({ desc_id: id, dbi: id + '.dbi' })),
      getCopy: jest.fn((id: string) => of({ bad_id: id, image: id + '.img' })),
      getCopies: jest.fn((ids: string[]) => of(ids.map(id => ({ bad_id: id, print_date: id == 'vda.b' ? 1795 : 1793 })))),
      getObjects: jest.fn((ids: string[]) => of(ids.map(id => ({ desc_id: id, dbi: id + '.dbi', title: 'T ' + id })))),
    };
    appState = { emitEvent: jest.fn(), setCartItems: jest.fn() };
    lightbox = { addToCart: jest.fn(() => of([])), listCartItems: jest.fn(() => of(['stored'])) };
    router = { navigateByUrl: jest.fn() };
    service = new SearchService(bds, appState, lightbox, router);
  });

  describe('removeStopWords', () => {
    it('takes out stop words wherever they are', () => {
      service.searchConfig.searchString = 'the songs of urizen and the lamb';
      service.removeStopWords();
      expect(service.searchConfig.searchString).toBe('songs urizen lamb');
    });

    it('leaves a phrase in double quotes as it is', () => {
      service.searchConfig.searchString = '"the tyger"';
      service.removeStopWords();
      expect(service.searchConfig.searchString).toBe('"the tyger"');
    });

    it('leaves nothing of a string of stop words', () => {
      service.searchConfig.searchString = 'the of';
      service.removeStopWords();
      expect(service.searchConfig.searchString).toBe('');
    });
  });

  describe('search', () => {
    it('resets the filters and asks each query once for a search from the address', async () => {
      service.searchConfig.searchString = 'tyger';
      service.searchConfig.searchIlluminatedBooks = true;
      service.searchConfig.searchAllTypes = false;
      service.searchConfig.searchTitle = true;
      service.searchConfig.searchAllFields = false;
      service.searchConfig.minDate = 1800;
      service.type = 'text';

      await service.search();

      expect(service.type).toBeUndefined();
      expect(service.queryString).toBe('tyger');
      expect(service.persistingQueryString).toBe('tyger');
      expect(service.highlight).toBe('tyger');
      const c = service.searchConfig;
      expect([c.searchAllTypes, c.searchIlluminatedBooks, c.searchAllFields, c.searchTitle, c.minDate, c.maxDate])
        .toEqual([true, false, true, false, 1772, 1827]);
      expect(bds.queryObjects).toHaveBeenCalledTimes(1);
      expect(bds.queryCopies).toHaveBeenCalledTimes(1);
      expect(bds.queryWorks).toHaveBeenCalledTimes(1);
      expect(service.searching).toBe(false);
      expect(appState.emitEvent).toHaveBeenCalledWith('searchCtrl::newSearch');
    });

    it('fetches the thumbnails\' records in place and turns works into [work, 1]', async () => {
      service.searchConfig.searchString = 'tyger';
      await service.search();

      expect(service.objectResults.text[0][2][0][2][0][0]).toEqual({ desc_id: 'vda.b.illbk.06', dbi: 'vda.b.illbk.06.dbi' });
      expect(service.objectResults.text[0][2][0][2][1][0]).toBe('vda.b.illbk.11');
      expect(service.copyResults['copy-info'][0][2][0][0]).toEqual({ bad_id: 'bb134.1', image: 'bb134.1.img' });
      expect(service.workResults.info).toEqual([[{ bad_id: 'urizen', title: 'Urizen' }, 1]]);
      expect(service.hasResults()).toBe(true);
      expect(service.getWorkImage('object', service.objectResults.text, 0)).toBe('vda.b.illbk.06.dbi.100.jpg');
    });

    it('searches again for the last words when a filter changes, reporting what is in the box', async () => {
      service.searchConfig.searchString = 'tyger';
      await service.search();

      service.searchConfig.searchString = 'typed but not sent';
      service.searchConfig.searchIlluminatedBooks = true;
      service.changeType();

      expect(service.searchConfig.searchAllTypes).toBe(false);
      expect(service.searchConfig.searchIlluminatedBooks).toBe(true);
      expect(service.queryString).toBe('typed but not sent');
      expect(service.searchConfig.searchString).toBe('tyger');
      const sent = bds.queryObjects.mock.calls[bds.queryObjects.mock.calls.length - 1][0];
      expect([sent.searchString, sent.searchIlluminatedBooks]).toEqual(['tyger', true]);
    });

    it('counts a failed query as no results', async () => {
      bds.queryObjects.mockReturnValue(throwError(() => new Error('500')));
      bds.queryCopies.mockReturnValue(throwError(() => new Error('500')));
      bds.queryWorks.mockReturnValue(throwError(() => new Error('500')));
      service.searchConfig.searchString = '';

      await service.search();

      expect(service.searching).toBe(false);
      expect(service.hasResults()).toBe(false);
      expect(service.queryString).toBe('');
    });
  });

  describe('filters', () => {
    it('ticks "Any" medium when none is left, and clears the others when "Any" is ticked', () => {
      service.searchConfig.searchAllTypes = false;
      service.changeType();
      expect(service.searchConfig.searchAllTypes).toBe(true);

      service.searchConfig.searchManuscripts = true;
      service.searchConfig.searchAllTypes = true;
      service.allTypes();
      expect(service.searchConfig.searchManuscripts).toBe(false);
      expect(bds.queryObjects).toHaveBeenCalledTimes(2);
    });

    it('changes the fields shown without searching', () => {
      service.searchConfig.searchTitle = true;
      service.changeField();
      expect(service.searchConfig.searchAllFields).toBe(false);

      service.searchConfig.searchTitle = false;
      service.changeField();
      expect(service.searchConfig.searchAllFields).toBe(true);

      service.searchConfig.searchNotes = true;
      service.allFields();
      expect(service.searchConfig.searchNotes).toBe(false);
      expect(bds.queryObjects).not.toHaveBeenCalled();
    });
  });

  describe('a chosen work', () => {
    let results: any[];

    beforeEach(async () => {
      service.searchConfig.searchString = 'tyger';
      await service.search();
      results = service.objectResults.text;
    });

    it('opens its preview: copies and objects fetched in place, copies sorted by print date', () => {
      service.showCopies('text', results, 0);

      expect(service.selectedWork).toBe(0);
      expect(service.type).toBe('text');
      expect(appState.emitEvent).toHaveBeenCalledWith('searchCtrl::changeResult', { type: 'text', objectIndex: 0 });
      expect(results[0][2].map((c: any) => c[0].bad_id)).toEqual(['vda.a', 'vda.b']);
      // The first object was already a record: only ids are asked for.
      expect(bds.getObjects).toHaveBeenCalledWith(['vda.b.illbk.11', 'vda.a.illbk.05', 'vda.a.illbk.10']);
      expect(results[0][2][1][2][1][0].title).toBe('T vda.b.illbk.11');
    });

    it('gives the address, image and label of the selected object', () => {
      service.showCopies('text', results, 0);
      service.showHighlight('object', 1);

      expect(service.getPreviewHref('object', results)).toBe('copy/vda.a?descId=vda.a.illbk.10');
      expect(service.getPreviewImage('object', results)).toBe('vda.a.illbk.10.dbi');
      expect(service.getPreviewTitle('object', results)).toBe('T vda.a.illbk.10');

      service.showCopies('text', results, 1);
      expect(service.getPreviewHref('object', results)).toBe('copy/letters?descId=letters.1.ltr.01');
    });

    it('links a work in preview to its preview page', () => {
      const tree: any[] = [[{ bad_id: 'but639', image: 'preview' }, 1, [[{ bad_id: 'but639.1' }, 1, [[{ desc_id: 'but639.1.1.wc.01' }, 1]]]]]];
      service.selectedWork = 0;
      expect(service.getPreviewHref('object', tree)).toBe('preview/but639?descId=but639.1.1.wc.01');
      expect(service.getPreviewHref('copy', tree)).toBe('preview/but639');
    });

    it('names a copy, a set or a receipt', () => {
      service.selectedWork = 0;
      service.selectedCopy = 0;
      expect(service.getPreviewLabel('copy', [[{ bad_id: 'vda' }, 1, [[{ archive_copy_id: 'B', archive_set_id: null }]]]])).toBe('Copy B');
      expect(service.getPreviewLabel('copy', [[{ bad_id: 'bb134' }, 1, [[{ archive_copy_id: '3', archive_set_id: null }]]]])).toBe('Receipt 3');
      expect(service.getPreviewLabel('copy', [[{ bad_id: 'x' }, 1, [[{ archive_copy_id: 'A', archive_set_id: 'Set 1' }]]]])).toBe('Set 1');
    });

    it('moves to the next and previous work within the row', () => {
      service.showCopies('text', results, 0);
      service.selectedObject = 1;
      service.nextResult('text', results);
      expect(service.selectedWork).toBe(1);
      expect(service.selectedObject).toBe(0);
      service.nextResult('text', results);
      expect(service.selectedWork).toBe(1);
      service.previousResult('text', results);
      service.previousResult('text', results);
      expect(service.selectedWork).toBe(0);
    });

    it('puts the selected object in the lightbox and updates the counter', () => {
      service.selectedWork = 0;
      service.selectedCopy = 0;
      service.selectedObject = 0;
      const tree: any[] = [[{}, 1, [[{}, 1, [[{
        dbi: 'vda.b.p6', copy_title: 'Visions Copy B', copy_print_date: '1793', title: 'Plate 3',
        full_object_id: 'Object 6', physical_description: { objsize: { '#text': '17 x 12 cm' } }
      }, 1]]]]]];

      service.addToLightBox('object', tree);

      expect(lightbox.addToCart).toHaveBeenCalledWith({
        url: '/images/vda.b.p6.300.jpg',
        title: 'Visions Copy B (Printed 1793)',
        caption: 'Plate 3, Object 6, 17 x 12 cm'
      });
      expect(appState.setCartItems).toHaveBeenCalledWith(['stored']);
    });
  });

  describe('captions', () => {
    const work = { title: 'Visions', composition_date_string: '1793', virtual: false };

    it('counts objects and copies', () => {
      expect(service.getHandprintDescription('object', [[work, 4, [1, 2]]], 0, 'Transcription'))
        .toBe('<strong>Visions (Composed 1793)</strong><br>(4 Objects across 2 Copies/Sets)');
      expect(service.getHandprintDescription('object', [[work, 1, [1]]], 0, 'Transcription'))
        .toBe('<strong>Visions (Composed 1793)</strong><br>(1 Object across 1 Copy/Set/Receipt/Work in Preview)');
      expect(service.getHandprintDescription('object', [[{ ...work, virtual: true }, 3, [1]]], 0, 'Title'))
        .toBe('<strong>Visions (Composed 1793)</strong><br>(3 Objects)');
    });

    it('counts copies only in the copy-information row, and nothing for a work', () => {
      expect(service.getHandprintDescription('copy', [[work, 2, [1, 2]]], 0, 'Copy/Set/Receipt/Work-in-Preview Information'))
        .toBe('<strong>Visions (Composed 1793)</strong><br>(2 Copies/Sets)');
      expect(service.getHandprintDescription('work', [[work, 1]], 0, 'Work Information'))
        .toBe('<strong>Visions (Composed 1793)</strong>');
    });
  });

  it('opens the search page for what is in the box', () => {
    service.searchConfig.searchString = 'tyger & lamb';
    service.loadSearchPage();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/search?search=tyger%20%26%20lamb');

    router.navigateByUrl.mockClear();
    service.searchConfig.searchString = null;
    service.loadSearchPage();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
