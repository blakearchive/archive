// D21 page titles: the page-side part of the check (suites/titles/run.js runs it).
// Loaded with a11ycheck --lib; the per-walk file calls `return await runWalk(<n>)`.
//
// For each walk: the first page is loaded by its address (first load), then steps go to other pages
// by link (a real Enter on a link: the page's own visible link with that href if there is one, else a
// probe link put at the end of <main>), by the banner's search field (real keys), by the page's own
// controls (Next object, side menu), and by Back and Forward (history.back()/forward(): the same
// popstate as the browser's buttons). Throughout, every change of document.title, of the address, of
// the live region's text (#a11y-announcer) and every focus change is recorded with its time.
//
// Each step is judged against TABLE (the expected title of each page) and the announcing rules:
//   title      document.title is the expected title once the page is shown
//   announced  the expected title was put in the live region exactly once (announce: true), or never
//              (first load, a step to another object of the same copy, an unchanged title)
//   others     no other page title (" | The William Blake Archive") was put in the live region
//   stale      the title of the page left did not stand once the address had changed (measured: ms from
//              the change of address to the change of title; at most STALE_MS)
//   words      plain text: not empty, no "undefined"/"null", no tags or entities, no line break or double space
//   order      a focus move to <main> (D6) in this step came before the title was put in the live region;
//              the page's own messages (object shown, search results) came after the title
//   banner     the words the page shows for itself (banner title, heading) are in the title
//   never      titles of pages left before they were shown were never announced (steps that say so)

const SITE = 'The William Blake Archive';
const T = (words) => words ? words + ' | ' + SITE : SITE;
const STALE_MS = 250;

// The expected titles ("Table of titles" in the notes of the accessibility work).
const TABLE = {
  home: { kind: 'home', url: '/', title: T('') },
  searchTyger: { kind: 'search', url: '/search?search=tyger', title: T('Search results for "tyger"') },
  searchLamb: { kind: 'search', url: '/search/?search=lamb', title: T('Search results for "lamb"') },
  searchNone: { kind: 'search', url: '/search/', title: T('Search results') },
  workThel: { kind: 'work', url: '/work/thel', title: T('The Book of Thel (Composed 1789)') },
  workSongs: { kind: 'work', url: '/work/songsie', title: T('Songs of Innocence and of Experience (Composed 1789, 1794)') },
  workLetters: { kind: 'work', url: '/work/letters', title: T('Letters (Composed 1791-1827)') },
  workNone: { kind: 'work', url: '/work/nosuchwork', title: T('Work') },
  copyThelB1: { kind: 'copy', url: '/copy/thel.b?descId=thel.b.illbk.01', title: T("THEL's Motto, Object 1 (Bentley 1, Erdman i, Keynes i) - The Book of Thel Copy B (Printed c. 1789)") },
  copyThelB2: { kind: 'copy', url: '/copy/thel.b?descId=thel.b.illbk.02', title: T('THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - The Book of Thel Copy B (Printed c. 1789)') },
  copyThelC1: { kind: 'copy', url: '/copy/thel.c?descId=thel.c.illbk.01', title: T("THEL's Motto, object 1 (Bentley 1, Erdman i, Keynes i) - The Book of Thel Copy C (Printed c. 1789)") },
  copySongsB3: { kind: 'copy', url: '/copy/songsie.b?descId=songsie.b.illbk.03', title: T('SONGS of Innocence, Object 3 (Bentley 3, Erdman 3, Keynes 3) - Songs of Innocence and of Experience Copy B (Printed 1789, 1794)') },
  copyLetter: { kind: 'copy', url: '/copy/letters?descId=lt6dec1795.1.ltr.01', title: T('I congratulate you not on any atchievement, Object 1 - Letters (Composed 1791-1827): To George Cumberland, 6 December 1795') },
  copyReceipt: { kind: 'copy', url: '/copy/bb134.3?descId=bb134.3.ms.01', title: T('22 January 1805, Object 1 (Bentley Receipt 3) - Receipts: #3--Receipt, Thomas Butts, 22 January 1805') },
  showmeText: { kind: 'showme', url: '/new-window/text/thel.b?descId=thel.b.illbk.02', title: T('THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - Diplomatic Transcription - The Book of Thel Copy B') },
  showmeText3: { kind: 'showme', url: '/new-window/text/thel.b?descId=thel.b.illbk.03', title: T('THEL, Object 3 (Bentley 3, Erdman 1, Keynes 1) - Diplomatic Transcription - The Book of Thel Copy B') },
  showmeEnl: { kind: 'showme', url: '/new-window/enlargement/thel.b?descId=thel.b.illbk.02', title: T('THE BOOK of THEL, Object 2 (Bentley 2, Erdman ii, Keynes ii) - Enlargement - The Book of Thel Copy B') },
  staticBio: { kind: 'static', url: '/staticpage/biography', title: T('Biography - About Blake') },
  staticGlossary: { kind: 'static', url: '/staticpage/biography?p=glossary', title: T('Glossary - About Blake') },
  staticUpdate: { kind: 'static', url: '/staticpage/update', title: T("Latest Update - What's New?") },
  staticPerm: { kind: 'static', url: '/staticpage/permissionsNEW', title: T('Copyright and Permissions') },
  staticLists: { kind: 'static', url: '/staticpage/resources?p=collectionlists', title: T('Collection Lists') },
  staticNone: { kind: 'static', url: '/staticpage/nosuchpage', title: T('Page not found') },
  exhibitIP: { kind: 'exhibit', url: '/exhibit/illuminatedprinting', title: T('Illuminated Printing by Joseph Viscomi (April 2019) - Archive Exhibition') },
  exhibitFake: { kind: 'exhibit', url: '/exhibit/fakeblakes', title: T('Fake Blakes (April 2022) - Archive Exhibition') },
  preview: { kind: 'preview', url: '/preview/but661', title: T('Satan Calling Up His Legions, an Experiment Picture (Composed c. 1799-1805) - Work in Preview') },
  lightbox: { kind: 'lightbox', url: '/lightbox', title: T('Lightbox') },
  cropper: { kind: 'cropper', url: '/cropper/titles-check.jpg', title: T('Crop - Lightbox') }
};

// The walks. start: the page loaded by its address. Steps:
//   { link: id }                 Enter on a link to TABLE[id].url
//   { linkUrl, id }              Enter on a link to that address, which leads to TABLE[id]
//   { search: words, id }        the banner's search field: the words, then Enter
//   { next: id }                 the page's own Next (copy page: "Next object"; show me window: "Next")
//   { menu: text, id }           the static page's side menu entry with that text
//   { hash: '#name', id }        a link to a place on the same page
//   { back: id } / { forward: id }
//   { quick: [idA, idB] }        a link to A, and before A has arrived a link to B
// announce: whether the expected title must be announced (default: true for a step to another page).
const WALKS = [
  { start: 'home', steps: [
    { link: 'workThel' },
    { linkUrl: '/copy/thel.b', id: 'copyThelB1' },
    { next: 'copyThelB2', announce: false },
    { back: 'copyThelB1', announce: false },
    { back: 'workThel' },
    { forward: 'copyThelB1' },
    { forward: 'copyThelB2', announce: false },
    { link: 'home' }
  ] },
  { start: 'searchTyger', steps: [
    { search: 'lamb', id: 'searchLamb' },
    { back: 'searchTyger' },
    { forward: 'searchLamb' },
    { link: 'searchNone' },
    { link: 'home' }
  ] },
  { start: 'staticBio', steps: [
    { menu: 'Glossary', id: 'staticGlossary' },
    { hash: '#content', id: 'staticGlossary', announce: false },
    { link: 'staticUpdate' },
    { link: 'staticPerm' },
    { link: 'staticNone' },
    { back: 'staticPerm' },
    { back: 'staticUpdate' },
    { forward: 'staticPerm' },
    { link: 'staticLists' }
  ] },
  { start: 'exhibitIP', steps: [
    { link: 'exhibitFake' },
    { link: 'preview' },
    { back: 'exhibitFake' },
    { forward: 'preview' },
    { link: 'workThel' }
  ] },
  { start: 'copyLetter', steps: [
    { link: 'copyReceipt' },
    { link: 'copyThelC1' },
    { link: 'copySongsB3' },
    { link: 'workSongs' },
    { link: 'workLetters' },
    { back: 'workSongs' },
    { back: 'copySongsB3' },
    { forward: 'workSongs' }
  ] },
  { start: 'workNone', steps: [
    { link: 'workThel' },
    // Data that never comes: the words there are announced after PageTitleService.FALLBACK_MS (8 s).
    { link: 'workNone', minWaitMs: 9000 },
    { quick: ['workSongs', 'staticBio'] },
    { linkUrl: '/copy/nosuchcopy', id: 'home' }
  ] },
  { start: 'copyThelB2', steps: [] },
  // After Back the "show me" window keeps showing object 3 while its address names object 2 (the window
  // does not follow Back, before this change too): the title follows the address, so the heading check
  // is reported but not counted for that step.
  { start: 'showmeText', steps: [{ next: 'showmeText3', announce: false }, { back: 'showmeText', announce: false, bannerInfoOnly: true }] },
  { start: 'showmeEnl', steps: [] },
  { start: 'lightbox', steps: [] },
  { start: 'cropper', steps: [] },
  { start: 'preview', steps: [] },
  { start: 'staticLists', steps: [] },
  { start: 'searchNone', steps: [] },
  { start: 'workSongs', steps: [] },
  { start: 'staticUpdate', steps: [] },
  { start: 'home', startUrl: '/no/such/address', steps: [] }
];

const here = () => location.pathname + location.search + location.hash;
const pathOf = (u) => u.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
const liveText = () => { const r = document.getElementById('a11y-announcer'); return r ? r.textContent : null; };
const titleLike = (s) => !!s && (s === SITE || s.endsWith(' | ' + SITE));
const squash = (s) => String(s || '').replace(/\s+/g, '');

async function runWalk(n) {
  const walk = WALKS[n];
  const T0 = performance.now();
  const now = () => Math.round(performance.now() - T0);
  const events = [];
  let lastTitle = null, lastLive, lastUrl = null;
  const sample = () => {
    const t = now();
    const u = here();
    if (u !== lastUrl) { lastUrl = u; events.push({ t, type: 'url', value: u }); }
    if (document.title !== lastTitle) { lastTitle = document.title; events.push({ t, type: 'title', value: lastTitle, url: u }); }
    const l = liveText();
    if (l !== lastLive) { lastLive = l; events.push({ t, type: 'live', value: l, url: u }); }
  };
  const firstLive = liveText();
  lastLive = firstLive;
  sample();
  const mo = new MutationObserver(sample);
  mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  const onFocus = (e) => {
    const el = e.target;
    events.push({ t: now(), type: 'focus', value: el.id ? '#' + el.id : (el.tagName || '').toLowerCase() + (el.getAttribute && el.getAttribute('href') ? '[href=' + el.getAttribute('href') + ']' : '') });
  };
  document.addEventListener('focusin', onFocus, true);
  window.addEventListener('popstate', sample);
  const poll = setInterval(sample, 20);

  const results = [];
  const startEntry = TABLE[walk.start];

  // First load.
  await waitFor(() => document.title === startEntry.title, 12000).catch(() => null);
  await sleep(2600);
  sample();
  results.push(judge({ what: 'address ' + (walk.startUrl || startEntry.url) + ' (first load)', id: walk.start, announce: false, first: true }, 0, null, null));

  for (const spec of walk.steps) {
    const fromIndex = events.length;
    const before = document.title;
    const beforeUrl = here();
    let what = '';
    try {
      what = await act(spec);
    } catch (error) {
      what = 'could not act: ' + error.message;
    }
    const id = spec.id || spec.link || spec.next || spec.back || spec.forward || (spec.quick && spec.quick[1]);
    const expected = TABLE[id].title;
    const startedAt = performance.now();
    await waitFor(() => document.title === expected, spec.waitMs || 10000).catch(() => null);
    if (spec.minWaitMs) {
      await sleep(Math.max(0, spec.minWaitMs - (performance.now() - startedAt)));
    }
    await sleep(2600);
    sample();
    results.push(judge({ ...spec, what, id, announce: spec.announce !== false }, fromIndex, before, beforeUrl));
  }

  clearInterval(poll);
  mo.disconnect();
  document.removeEventListener('focusin', onFocus, true);
  window.removeEventListener('popstate', sample);
  return { walk: n, start: walk.startUrl || startEntry.url, firstLive, steps: results, events };

  async function act(spec) {
    if (spec.link || spec.linkUrl) {
      const url = spec.linkUrl || TABLE[spec.link].url;
      return 'link ' + url + ' (' + await enterOnLink(url) + ')';
    }
    if (spec.quick) {
      // Changed in a11y-rm3 (the orchestrator's one allowed edit; the old file is lib.before-rm3.js beside this
      // one). Before: the second link was focused about 10 ms after the address changed and then got a real
      // Enter; the new page's own focus move to #main-content (D6) could fall between the two, so the Enter landed
      // on <main> and the second page was never asked for (a race of the check, not of the page: it failed walk 5
      // step 3 in 3 of 3 full runs on 2a8a8d83). Now the second link is pressed by a script click
      // (element.click()) without focus, straight after the first press. Corrected after the rm3 review: the page
      // does NOT count a script click as a press by a person or an assistive tool (a11y/input-modality.ts ignores
      // events that are not trusted); the second page counts as reached from the keyboard because of the real
      // Enter on the first link. The step still makes two changes of page in quick succession and judges the
      // same: the first page's title never announced, the second's announced once. It cannot see the focus move
      // to #main-content for the second page, because focus is already there from the first page (not judged
      // before either).
      const [a, b] = spec.quick;
      const how = await enterOnLink(TABLE[a].url);
      const how2 = await clickLink(TABLE[b].url);
      return 'link ' + TABLE[a].url + ' (' + how + '), then at once link ' + TABLE[b].url + ' (' + how2 + ', element.click(), no focus)';
    }
    if (spec.search) {
      const field = $$('app-search-box input').find(i => visible(i));
      if (!field) throw new Error('no visible search field');
      field.focus();
      field.select();
      await type(spec.search);
      await press('Enter');
      return 'banner search field: "' + spec.search + '", Enter';
    }
    if (spec.next) {
      const next = document.querySelector('[aria-label^="Next object"]') ||
        $$('#showme .showme-nav a').find(a => a.textContent.trim() === 'Next' && visible(a));
      if (!next) throw new Error('no Next control');
      next.focus();
      await press('Enter');
      return 'Enter on the page\'s Next control';
    }
    if (spec.menu) {
      const entry = $$('.static-page-sidebar a').find(a => a.textContent.trim() === spec.menu);
      if (!entry) throw new Error('no side menu entry ' + spec.menu);
      entry.focus();
      await press('Enter');
      return 'Enter on the side menu entry "' + spec.menu + '"';
    }
    if (spec.hash) {
      return 'link ' + spec.hash + ' (' + await enterOnLink(spec.hash) + ')';
    }
    if (spec.back) { history.back(); return 'Back'; }
    if (spec.forward) { history.forward(); return 'Forward'; }
    throw new Error('unknown step');
  }

  async function enterOnLink(url) {
    let a = $$('a[href]').find(x => x.getAttribute('href') === url && visible(x) && x.id !== 'titles-probe-link');
    let how = 'the page\'s own link';
    if (!a) {
      const old = document.getElementById('titles-probe-link');
      if (old) old.remove();
      a = document.createElement('a');
      a.id = 'titles-probe-link';
      a.setAttribute('href', url);
      a.textContent = 'probe';
      (document.querySelector('main') || document.body).appendChild(a);
      how = 'probe link in <main>';
    }
    a.focus();
    await press('Enter');
    return how;
  }

  // a11y-rm3: the same link (the page's own, or the probe link in <main>), pressed by a script click
  // (element.click()) without focus. The page does not count that as a press (the event is not trusted).
  // Used for the second link of a "quick" step only.
  async function clickLink(url) {
    let a = $$('a[href]').find(x => x.getAttribute('href') === url && visible(x) && x.id !== 'titles-probe-link');
    let how = 'the page\'s own link';
    if (!a) {
      const old = document.getElementById('titles-probe-link');
      if (old) old.remove();
      a = document.createElement('a');
      a.id = 'titles-probe-link';
      a.setAttribute('href', url);
      a.textContent = 'probe';
      (document.querySelector('main') || document.body).appendChild(a);
      how = 'probe link in <main>';
    }
    a.click();
    return how;
  }

  function judge(spec, fromIndex, before, beforeUrl) {
    const entry = TABLE[spec.id];
    const expected = entry.title;
    const evs = events.slice(fromIndex);
    const checks = {};
    const title = document.title;
    checks.title = { pass: title === expected, got: title, expected };

    const lives = evs.filter(e => e.type === 'live' && e.value);
    const announcedExpected = lives.filter(e => e.value === expected);
    if (spec.first) {
      // What the first load left in the region (before the recording started) and anything since.
      const titlesInRegion = [firstLive, ...lives.map(e => e.value)].filter(titleLike);
      checks.announced = { pass: titlesInRegion.length === 0, got: titlesInRegion, expected: 'no page title announced on the first load' };
    } else {
      const want = spec.announce ? 1 : 0;
      checks.announced = { pass: announcedExpected.length === want, got: announcedExpected.length, expected: want };
    }
    const others = lives.filter(e => titleLike(e.value) && e.value !== expected).map(e => e.value);
    checks.others = { pass: others.length === 0, got: others };

    if (!spec.first && before !== null && before !== expected) {
      // The first change of address in this step, and the first change of title after it.
      const urlEv = evs.find(e => e.type === 'url' && e.value !== beforeUrl);
      const titleEv = urlEv ? evs.find(e => e.type === 'title' && e.t >= urlEv.t && e.value !== before) : null;
      const lag = urlEv && titleEv ? titleEv.t - urlEv.t : null;
      checks.stale = { pass: lag !== null && lag <= STALE_MS, got: lag === null ? 'no change of address or title seen' : lag + ' ms', expected: '<= ' + STALE_MS + ' ms' };
    } else {
      checks.stale = { pass: true, got: 'n/a (first load or same title)' };
    }

    const titlesSeen = [...new Set(evs.filter(e => e.type === 'title').map(e => e.value).concat([title]))];
    const bad = titlesSeen.filter(t => !t || /undefined|null|[<>\n]|&[a-z#0-9]+;|\s\s/.test(t) || t.trim() !== t);
    checks.words = { pass: bad.length === 0, got: bad, seen: titlesSeen };

    // Order: focus to <main> before the title in the region; the page's own messages after it.
    const titleLive = announcedExpected[0];
    if (titleLive) {
      const mainFocus = evs.find(e => e.type === 'focus' && e.value === '#main-content');
      const ownBefore = lives.filter(e => !titleLike(e.value) && e.t < titleLive.t && e.url && pathOf(e.url) === pathOf(here()) && !(spec.first));
      checks.order = {
        pass: (!mainFocus || mainFocus.t < titleLive.t) && ownBefore.length === 0,
        got: { mainFocusMs: mainFocus ? mainFocus.t : null, titleMs: titleLive.t, pageMessagesBefore: ownBefore.map(e => e.value), pageMessagesAfter: lives.filter(e => !titleLike(e.value) && e.t > titleLive.t).map(e => e.t + ' ' + e.value) }
      };
    } else {
      checks.order = { pass: true, got: 'n/a (no title announced in this step)' };
    }

    checks.banner = bannerCheck(entry, title);
    if (spec.bannerInfoOnly && !checks.banner.pass) {
      checks.banner = { ...checks.banner, pass: true, note: 'reported, not counted (see WALKS)' };
    }

    if (spec.quick) {
      const left = TABLE[spec.quick[0]].title;
      const said = lives.filter(e => e.value === left);
      checks.never = { pass: said.length === 0, got: said.length, expected: 0, left };
    }

    const pass = Object.values(checks).every(c => c.pass);
    return { do: spec.what, id: spec.id, url: here(), pass, checks, focus: (document.activeElement && document.activeElement.id) || (document.activeElement && document.activeElement.tagName) };
  }

  // The words the page shows for itself must be in its title.
  function bannerCheck(entry, title) {
    if (entry === TABLE.workNone || entry === TABLE.staticNone || entry.kind === 'home' || entry.kind === 'search') {
      return { pass: true, got: 'n/a (the page shows no name of its own)' };
    }
    const t = squash(title);
    const text = (el) => (el && el.textContent) || '';
    const banner = $$('.object-view-menu > .worktitle').map(text).join(' ').replace(/\(Selected\)/, '');
    // [where, words]: each must be in the title (white space and a trailing comma left out).
    const parts = [];
    if (entry.kind === 'exhibit') {
      parts.push(['banner', banner.replace(/^\s*Archive Exhibition:\s*/, '')], ['banner', 'Archive Exhibition']);
    } else if (entry.kind === 'showme') {
      parts.push(['h1', text(document.querySelector('#showme h1'))]);
      $$('#showme .subhead').forEach(e => parts.push(['subhead', text(e)]));
    } else if (entry.kind === 'lightbox' || entry.kind === 'cropper') {
      $$('.object-view-menu .worktitle a').map(text).join(' ').split(':').forEach(w => parts.push(['banner', w]));
    } else {
      parts.push(['banner', banner]);
      if (entry.kind === 'work') parts.push(['h1', text(document.querySelector('#categories-section h1'))]);
    }
    const clean = (w) => squash(w).replace(/,+$/, '');
    const missing = parts.filter(([, words]) => !clean(words) || !t.includes(clean(words)));
    return { pass: missing.length === 0, got: parts.map(([where, words]) => where + ': ' + String(words || '').replace(/\s+/g, ' ').trim()), missing: missing.map(([where, words]) => where + ': ' + String(words || '').replace(/\s+/g, ' ').trim()) };
  }
}
