import { AnnouncerService } from './announcer.service';
import { fullTitle, pageWords, plainText } from './page-title';
import { PageTitleService } from './page-title.service';

/** Test data, as the API gives it (the fields the titles read). */
const thel = { bad_id: 'thel', title: 'The Book of Thel', medium: 'illbk', composition_date_string: '1789', probable: 'printing', virtual: false };
const songs = { bad_id: 'songsie', title: 'Songs of Innocence and of Experience', medium: 'illbk', composition_date_string: '1789, 1794', probable: 'printing', virtual: false };
const header = (reg: string) => ({ filedesc: { titlestmt: { title: { '@reg': reg } } } });
const thelB = { bad_id: 'thel.b', archive_copy_id: 'B', archive_set_id: null, print_date_string: 'c. 1789', header: header('Book of Thel, The') };
const thelC = { bad_id: 'thel.c', archive_copy_id: 'C', archive_set_id: null, print_date_string: '1789', header: header('Book of Thel, The') };
const thelObjects = [
  { desc_id: 'thel.b.illbk.01', title: "THEL's Motto", full_object_id: 'Object 1 (Bentley 1, Erdman i, Keynes i)' },
  { desc_id: 'thel.b.illbk.02', title: 'THE BOOK of THEL', full_object_id: 'Object 2 (Bentley 2, Erdman ii, Keynes ii)' }
];
const letters = { bad_id: 'letters', title: 'Letters', medium: 'ltr', composition_date_string: '1791-1827', virtual: true };
const lettersCopy = { bad_id: 'letters', archive_copy_id: 'letters', header: header('Letters') };
const lettersObjects = [
  { desc_id: 'letters.1', title: 'Letter to George Cumberland', full_object_id: 'Object 1', object_group: 'Letter to George Cumberland, 6 December 1795' }
];
const exhibitData = { exhibit: { exhibit_id: 'illuminatedprinting', title: 'Illuminated Printing', composition_date_string: '' } };

function words(url: string, data: any = {}, state: any = {}) {
  return pageWords({ url, state, data });
}

describe('pageWords(): the window title of each kind of page', () => {
  it('home page: the name of the Archive alone (also for an address the router sends home)', () => {
    expect(words('/')).toEqual({ kind: 'home', words: '', final: true });
    expect(fullTitle(words('/').words)).toBe('The William Blake Archive');
    expect(words('/no/such/page').kind).toBe('home');
    expect(words('/work').kind).toBe('home');
  });

  it('search: the words searched for, from the address; two searches have two titles', () => {
    expect(fullTitle(words('/search/?search=tyger').words)).toBe('Search results for "tyger" | The William Blake Archive');
    expect(words('/search?search=lamb').words).toBe('Search results for "lamb"');
    expect(words('/search/?search=%20the%20%20tyger%0A').words).toBe('Search results for "the tyger"');
    expect(words('/search/').words).toBe('Search results');
    // Markup and character references are what was typed, as the page's heading shows them: a search for
    // "<b>x</b>" is not a search for "x".
    expect(fullTitle(words('/search?search=%3Cb%3Ex%3C%2Fb%3E').words)).toBe('Search results for "<b>x</b>" | The William Blake Archive');
    expect(fullTitle(words('/search?search=a%26amp%3Bb').words)).toBe('Search results for "a&amp;b" | The William Blake Archive');
    expect(words('/search?search=a%20%26%20b').words).toBe('Search results for "a & b"');
    expect(words('/search/?search=tyger').final).toBe(true);
  });

  it('work page: the banner title, once the work in the address has loaded; "Work" until then', () => {
    expect(words('/work/thel', { work: songs })).toEqual({ kind: 'work', words: 'Work', final: false });
    expect(words('/work/thel', {})).toEqual({ kind: 'work', words: 'Work', final: false });
    expect(words('/work/thel', { work: thel })).toEqual({ kind: 'work', words: 'The Book of Thel (Composed 1789)', final: true });
    expect(words('/work/songsie', { work: songs }).words).toBe('Songs of Innocence and of Experience (Composed 1789, 1794)');
  });

  it('copy page: the object in the address, then the copy as the banner names it', () => {
    const data = { work: thel, copy: thelB, copyObjects: thelObjects, object: thelObjects[0] };
    expect(words('/copy/thel.b?descId=thel.b.illbk.02', data)).toEqual({
      kind: 'copy', final: true,
      words: 'THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - The Book of Thel Copy B (Printed c. 1789)'
    });
    // The next object: the address changes, so does the title.
    expect(words('/copy/thel.b?descId=thel.b.illbk.01', data).words).toBe(
      "THEL's Motto, Object 1 (Bentley 1, Erdman i, Keynes i) - The Book of Thel Copy B (Printed c. 1789)");
    // Another copy of the work.
    expect(words('/copy/thel.c?descId=thel.c.illbk.01', { work: thel, copy: thelC, copyObjects: [] }).words).toBe('The Book of Thel Copy C (Printed 1789)');
  });

  it('copy page: "Copy" while another copy is loaded; not final before the object is in the address', () => {
    expect(words('/copy/thel.c?descId=thel.c.illbk.01', { work: thel, copy: thelB, copyObjects: thelObjects })).toEqual({ kind: 'copy', words: 'Copy', final: false });
    // Opened without ?descId=: the page puts its first object there at once.
    expect(words('/copy/thel.b', { work: thel, copy: thelB, copyObjects: thelObjects })).toEqual({
      kind: 'copy', words: 'The Book of Thel Copy B (Printed c. 1789)', final: false
    });
    // An object that is not in the copy: the copy alone.
    expect(words('/copy/thel.b?descId=nothing', { work: thel, copy: thelB, copyObjects: thelObjects })).toEqual({
      kind: 'copy', words: 'The Book of Thel Copy B (Printed c. 1789)', final: true
    });
  });

  it('copy page: the selected object of another copy (left by a work in preview, its id still in the address) is not named, and the words are not final', () => {
    const previewObject = { desc_id: 'but661.1.pt.01', copy_bad_id: 'but661.1', title: 'Satan Calling Up His Legions', full_object_id: 'Object 1 (Butlin 661)' };
    const data = { work: thel, copy: thelB, copyObjects: thelObjects, object: previewObject };
    expect(words('/copy/thel.b?descId=but661.1.pt.01', data)).toEqual({
      kind: 'copy', words: 'The Book of Thel Copy B (Printed c. 1789)', final: false
    });
    expect(words('/new-window/text/thel.b?descId=but661.1.pt.01', data).final).toBe(false);
    // The copy's own object, selected: named, final (also one naming its copy, or its virtual group).
    const own = { ...thelObjects[0], copy_bad_id: 'thel.b' };
    expect(words('/copy/thel.b?descId=thel.b.illbk.01', { work: thel, copy: thelB, copyObjects: [], object: own }).final).toBe(true);
    const letter = { ...lettersObjects[0], copy_bad_id: 'lt6dec1795.1', virtualwork_id: 'letters' };
    expect(words('/copy/letters?descId=letters.1', { work: letters, copy: lettersCopy, object: letter }).final).toBe(true);
  });

  it('copy page of the letters: the letter as the banner names it', () => {
    const data = { work: letters, copy: lettersCopy, copyObjects: lettersObjects, object: lettersObjects[0] };
    expect(words('/copy/letters?descId=letters.1', data).words).toBe(
      'Letter to George Cumberland, Object 1 - Letters (Composed 1791-1827): To George Cumberland, 6 December 1795');
  });

  it('"show me" windows: object, kind of window, copy', () => {
    const data = { work: thel, copy: thelB, copyObjects: thelObjects, object: thelObjects[1] };
    expect(words('/new-window/text/thel.b?descId=thel.b.illbk.02', data)).toEqual({
      kind: 'showme', final: true,
      words: 'THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - Diplomatic Transcription - The Book of Thel Copy B'
    });
    expect(words('/new-window/truesize/thel.b?descId=thel.b.illbk.02', data).words).toContain(' - True Size - ');
    expect(words('/new-window/note/thel.b?descId=thel.b.illbk.02', data).words).toContain(" - Editors' Notes - ");
    expect(words('/new-window/desc/thel.c?descId=thel.c.illbk.02', data)).toEqual({ kind: 'showme', words: 'Illustration Description', final: false });
  });

  it('static pages: sub-page and page, as the side menu and the banner name them, once the page says it shows them', () => {
    const shown = (page: string, p: string | null, title: string, subTitle: string) => ({ staticPageShown: { page, p, title, subTitle } });
    expect(words('/staticpage/biography', {}, {})).toEqual({ kind: 'static', words: 'Page', final: false });
    expect(words('/staticpage/biography?p=glossary', {}, shown('biography', null, 'About Blake', 'Biography'))).toEqual({ kind: 'static', words: 'Page', final: false });
    expect(words('/staticpage/biography', {}, shown('biography', null, 'About Blake', 'Biography')).words).toBe('Biography - About Blake');
    expect(words('/staticpage/biography?p=glossary', {}, shown('biography', 'glossary', 'About Blake', 'Glossary')).words).toBe('Glossary - About Blake');
    expect(words('/staticpage/resources?p=collectionlists', {}, shown('resources', 'collectionlists', 'Collection Lists', 'Collection Lists')).words).toBe('Collection Lists');
    expect(words('/staticpage/permissionsNEW', {}, shown('permissionsNEW', null, 'Copyright and Permissions', '')).words).toBe('Copyright and Permissions');
    expect(words('/staticpage/nosuchpage', {}, shown('nosuchpage', null, '', ''))).toEqual({ kind: 'static', words: 'Page not found', final: true });
    expect(words('/staticpage/update', {}, shown('update', null, "What's New?", 'Latest Update')).words).toBe("Latest Update - What's New?");
  });

  it('exhibitions: title and date first, then "Archive Exhibition"; HTML in a title is left out', () => {
    expect(words('/exhibit/illuminatedprinting', {})).toEqual({ kind: 'exhibit', words: 'Archive Exhibition', final: false });
    expect(words('/exhibit/illuminatedprinting', { exhibit: exhibitData })).toEqual({ kind: 'exhibit', words: 'Illuminated Printing - Archive Exhibition', final: true });
    const dated = { exhibit: { exhibit_id: 'x', title: '<i>Fake</i> Blakes &amp; Others', composition_date_string: '2019' } };
    expect(words('/exhibit/x', { exhibit: dated }).words).toBe('Fake Blakes & Others (2019) - Archive Exhibition');
  });

  it('work in preview: the work as the banner names it, then "Work in Preview"', () => {
    const satan = { bad_id: 'but661', title: 'Satan Calling Up His Legions, an Experiment Picture', composition_date_string: 'c. 1799-1805' };
    expect(words('/preview/but661', { work: satan }).words).toBe('Satan Calling Up His Legions, an Experiment Picture (Composed c. 1799-1805) - Work in Preview');
    expect(words('/preview/but661', { work: thel })).toEqual({ kind: 'preview', words: 'Work in Preview', final: false });
  });

  it('the lightbox window and its cropper', () => {
    expect(fullTitle(words('/lightbox').words)).toBe('Lightbox | The William Blake Archive');
    expect(words('/cropper/abc.jpg').words).toBe('Crop - Lightbox');
  });

  it('plain text: no tags, entities, line breaks, double spaces, empty dates; never "undefined", "null" or empty', () => {
    expect(plainText('A <b>bold</b>\n  title &amp; more&nbsp;')).toBe('A bold title & more');
    expect(plainText(undefined)).toBe('');
    expect(plainText(null)).toBe('');
    expect(words('/work/x', { work: { bad_id: 'x', title: 'Untitled Thing' } }).words).toBe('Untitled Thing');
    expect(words('/work/x', { work: { bad_id: 'x' } }).words).toBe('Work');
    const all = [
      words('/work/x', { work: { bad_id: 'x' } }), words('/copy/c?descId=o', { work: {}, copy: { bad_id: 'c' }, copyObjects: [{ desc_id: 'o' }] }),
      words('/exhibit/e', { exhibit: { exhibit: { exhibit_id: 'e' } } }), words('/staticpage/s', {}, { staticPageShown: { page: 's', p: null } })
    ];
    for (const w of all) {
      expect(w.words).not.toMatch(/undefined|null|^\s*$|\s\s|[\n<>]/);
    }
  });
});

describe('AnnouncerService.announcePage(): the page title goes first', () => {
  let announcer: AnnouncerService;
  const region = () => document.getElementById('a11y-announcer')!;

  beforeEach(() => {
    jest.useFakeTimers();
    announcer = new AnnouncerService();
  });
  afterEach(() => {
    announcer.ngOnDestroy();
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('a message still waiting is said after the title, PAGE_HOLD ms after it', () => {
    announcer.announce('Searching');
    announcer.announcePage('Search results for "tyger" | The William Blake Archive');
    jest.advanceTimersByTime(100);
    expect(region().textContent).toBe('Search results for "tyger" | The William Blake Archive');
    expect(region().getAttribute('aria-live')).toBe('polite');
    jest.advanceTimersByTime(AnnouncerService.PAGE_HOLD - 1);
    expect(region().textContent).toBe('Search results for "tyger" | The William Blake Archive');
    jest.advanceTimersByTime(1);
    expect(region().textContent).toBe('');
    jest.advanceTimersByTime(100);
    expect(region().textContent).toBe('Searching');
  });

  it('messages that come while the title waits or holds: the last of them, after it', () => {
    announcer.announcePage('The Book of Thel (Composed 1789) | The William Blake Archive');
    announcer.announce('Searching');
    jest.advanceTimersByTime(300);
    expect(region().textContent).toBe('The Book of Thel (Composed 1789) | The William Blake Archive');
    announcer.announce('Search results: Title 3');
    jest.advanceTimersByTime(AnnouncerService.PAGE_HOLD + 100);
    expect(region().textContent).toBe('Search results: Title 3');
    // After the hold, messages are said as before.
    announcer.announce('Added to Lightbox');
    jest.advanceTimersByTime(100);
    expect(region().textContent).toBe('Added to Lightbox');
  });

  it('cancelPage(): a title not yet set is not said, nor what waited for it', () => {
    announcer.announcePage('Work | The William Blake Archive');
    announcer.announce('Object 1 of 8');
    announcer.cancelPage();
    jest.advanceTimersByTime(5000);
    expect(region().textContent).toBe('');
  });
});

describe('PageTitleService: when the title is written and announced', () => {
  let state: any;
  let data: any;
  let announcer: AnnouncerService;
  let service: PageTitleService;
  let said: string[];

  /** The navigation of AppComponent: NavigationEnd, then Angular's turn ends (onStable). */
  function go(url: string, first = false) {
    service.navigated(url, { first });
  }
  /** Data arrived: Angular's turn ends. */
  function settle() {
    service.update();
  }

  beforeEach(() => {
    jest.useFakeTimers();
    document.title = 'The William Blake Archive';
    state = {};
    data = {};
    announcer = new AnnouncerService();
    said = [];
    jest.spyOn(announcer, 'announcePage').mockImplementation((title: string) => { said.push(title); });
    service = new PageTitleService({ getCurrentState: () => state } as any, { blakeData: data } as any, announcer);
  });

  afterEach(() => {
    service.ngOnDestroy();
    announcer.ngOnDestroy();
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('first load: the title is written, nothing is announced', () => {
    data.work = thel;
    go('/work/thel', true);
    expect(document.title).toBe('The Book of Thel (Composed 1789) | The William Blake Archive');
    jest.advanceTimersByTime(20000);
    expect(said).toEqual([]);
  });

  it('first load of a page whose data comes later: the kind of page, then the full title, nothing announced', () => {
    go('/work/thel', true);
    expect(document.title).toBe('Work | The William Blake Archive');
    data.work = thel;
    settle();
    expect(document.title).toBe('The Book of Thel (Composed 1789) | The William Blake Archive');
    jest.advanceTimersByTime(20000);
    expect(said).toEqual([]);
  });

  it('another page whose words are known at once: announced once, after the rendering', () => {
    go('/', true);
    go('/search/?search=tyger');
    expect(document.title).toBe('Search results for "tyger" | The William Blake Archive');
    expect(said).toEqual([]);
    jest.advanceTimersByTime(200);
    expect(said).toEqual(['Search results for "tyger" | The William Blake Archive']);
    settle();
    settle();
    jest.advanceTimersByTime(20000);
    expect(said.length).toBe(1);
  });

  it('words that arrive in two steps: the kind of page at once, one announcement, of the final title', () => {
    go('/', true);
    go('/work/thel');
    expect(document.title).toBe('Work | The William Blake Archive');
    jest.advanceTimersByTime(3000);
    expect(said).toEqual([]);
    data.work = thel;
    settle();
    jest.advanceTimersByTime(200);
    expect(said).toEqual(['The Book of Thel (Composed 1789) | The William Blake Archive']);
    jest.advanceTimersByTime(20000);
    expect(said.length).toBe(1);
  });

  it('a page left before its data came: nothing said about it', () => {
    go('/', true);
    go('/work/thel');
    go('/search/?search=lamb');
    data.work = thel;
    settle();
    jest.advanceTimersByTime(20000);
    expect(said).toEqual(['Search results for "lamb" | The William Blake Archive']);
  });

  it('a page left after its title was handed on but before it was said: AnnouncerService.cancelPage()', () => {
    const cancel = jest.spyOn(announcer, 'cancelPage');
    go('/', true);
    go('/search/?search=lamb');
    go('/search/?search=tyger');
    expect(cancel).toHaveBeenCalled();
    jest.advanceTimersByTime(200);
    expect(said).toEqual(['Search results for "tyger" | The William Blake Archive']);
  });

  it('the same title as before: not announced', () => {
    data.work = thel;
    go('/work/thel', true);
    go('/work/thel#x');
    jest.advanceTimersByTime(500);
    expect(said).toEqual([]);
    go('/', false);
    jest.advanceTimersByTime(500);
    go('/work/thel');
    jest.advanceTimersByTime(500);
    expect(said).toEqual(['The William Blake Archive', 'The Book of Thel (Composed 1789) | The William Blake Archive']);
    said.length = 0;
    // The search page puts a slash in its own address: the same page.
    go('/search?search=tyger');
    go('/search/?search=tyger');
    jest.advanceTimersByTime(500);
    expect(said).toEqual(['Search results for "tyger" | The William Blake Archive']);
  });

  it('Back and Forward are navigations like the others: announced', () => {
    data.work = thel;
    go('/work/thel', true);
    go('/search/?search=tyger');
    jest.advanceTimersByTime(500);
    go('/work/thel');
    jest.advanceTimersByTime(500);
    expect(said).toEqual(['Search results for "tyger" | The William Blake Archive', 'The Book of Thel (Composed 1789) | The William Blake Archive']);
  });

  it('a copy page: announced when the object of the address is known; the next object changes the title silently', () => {
    go('/work/thel', true);
    data.work = thel;
    settle();
    go('/copy/thel.b');
    expect(document.title).toBe('Copy | The William Blake Archive');
    data.copy = thelB;
    data.copyObjects = thelObjects;
    settle();
    expect(document.title).toBe('The Book of Thel Copy B (Printed c. 1789) | The William Blake Archive');
    jest.advanceTimersByTime(500);
    expect(said).toEqual([]);
    // The page completes its address with its first object (replaceUrl).
    go('/copy/thel.b?descId=thel.b.illbk.01');
    jest.advanceTimersByTime(500);
    expect(said).toEqual(["THEL's Motto, Object 1 (Bentley 1, Erdman i, Keynes i) - The Book of Thel Copy B (Printed c. 1789) | The William Blake Archive"]);
    // Next object: the page announces it itself ("Object 2 of 8: ...").
    go('/copy/thel.b?descId=thel.b.illbk.02');
    expect(document.title).toBe('THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - The Book of Thel Copy B (Printed c. 1789) | The William Blake Archive');
    jest.advanceTimersByTime(20000);
    expect(said.length).toBe(1);
  });

  it('a work in preview that completes its own address (?descId=) is announced once', () => {
    const satan = { bad_id: 'but661', title: 'Satan Calling Up His Legions', composition_date_string: 'c. 1799-1805' };
    go('/', true);
    go('/preview/but661');
    data.work = satan;
    settle();
    jest.advanceTimersByTime(20);
    go('/preview/but661?descId=but661.1.pt.01');
    jest.advanceTimersByTime(20000);
    expect(said).toEqual(['Satan Calling Up His Legions (Composed c. 1799-1805) - Work in Preview | The William Blake Archive']);
  });

  it('no flicker: the page loading other data before its address changes keeps its title', () => {
    data.work = thel;
    data.copy = thelB;
    data.copyObjects = thelObjects;
    go('/copy/thel.b?descId=thel.b.illbk.01', true);
    const title = document.title;
    // Reading Mode loads copy C first, then changes the address.
    data.copy = thelC;
    data.copyObjects = [];
    settle();
    expect(document.title).toBe(title);
    go('/copy/thel.c');
    expect(document.title).toBe('The Book of Thel Copy C (Printed 1789) | The William Blake Archive');
  });

  it('a static sub-page from the side menu (?p=): announced', () => {
    go('/staticpage/biography', true);
    state.staticPageShown = { page: 'biography', p: null, title: 'About Blake', subTitle: 'Biography' };
    settle();
    expect(document.title).toBe('Biography - About Blake | The William Blake Archive');
    state.staticPageShown = { page: 'biography', p: 'glossary', title: 'About Blake', subTitle: 'Glossary' };
    go('/staticpage/biography?p=glossary');
    jest.advanceTimersByTime(500);
    expect(said).toEqual(['Glossary - About Blake | The William Blake Archive']);
  });

  it('data that never comes: the words there are said after FALLBACK_MS, once', () => {
    go('/', true);
    go('/work/nosuchwork');
    jest.advanceTimersByTime(PageTitleService.FALLBACK_MS - 1);
    expect(said).toEqual([]);
    jest.advanceTimersByTime(300);
    expect(said).toEqual(['Work | The William Blake Archive']);
    data.work = { bad_id: 'nosuchwork', title: 'Late' };
    settle();
    jest.advanceTimersByTime(20000);
    expect(said.length).toBe(1);
  });

  it('leaves nothing running when it goes', () => {
    go('/', true);
    go('/work/thel');
    service.ngOnDestroy();
    data.work = thel;
    jest.advanceTimersByTime(20000);
    expect(said).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('PageTitleService with AnnouncerService: the order of what is said', () => {
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('after a navigation: the title, then the page\'s own message (the search results)', () => {
    jest.useFakeTimers();
    const texts: string[] = [];
    const announcer = new AnnouncerService();
    const service = new PageTitleService({ getCurrentState: () => ({}) } as any, { blakeData: {} } as any, announcer);
    service.navigated('/', { first: true });
    service.navigated('/search/?search=tyger', { first: false });
    announcer.announce('Searching');
    const region = () => document.getElementById('a11y-announcer');
    const observe = () => {
      const now = region()?.textContent || '';
      if (texts[texts.length - 1] !== now) {
        texts.push(now);
      }
    };
    for (let ms = 0; ms < 3000; ms += 10) {
      if (ms === 150) {
        announcer.announce('Search results: Title 3');
      }
      jest.advanceTimersByTime(10);
      observe();
    }
    expect(texts.filter(t => t)).toEqual(['Search results for "tyger" | The William Blake Archive', 'Search results: Title 3']);
    service.ngOnDestroy();
    announcer.ngOnDestroy();
  });
});
