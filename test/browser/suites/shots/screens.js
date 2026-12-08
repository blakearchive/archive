// screens.js: the screens of the screenshot set (see test/browser/README.md).
//
// Each screen: { name, url, widths, what, code }. code is an async function
// whose BODY runs in the page (run.js sends its source text, so it can use the
// helpers of tools/shotcheck.js and suites/shots/lib.js but nothing from this
// file). It does what a mouse user does to get to the screen, and returns
// await shotReady(). The window is always HEIGHT px high.
//
// Page screens never touch the mouse. State screens click with a real mouse
// (shotcheck mouseClick: mouseMoved, mousePressed, mouseReleased) and then
// move the pointer off the page (pointerOff) before the shot.

const HEIGHT = 900;
const PAGE_WIDTHS = [1400, 1024, 800, 600];
const STATE_WIDTHS = [1400, 800];

const screens = [
  // ------------------------------------------------------------------ pages
  {
    name: 'home-top', url: '/', widths: PAGE_WIDTHS,
    what: 'Home page at the top. The drifting columns are cancelled through document.getAnimations() once they have started (not with the Pause button).',
    code: async () => {
      await homeStill();
      return await shotReady();
    }
  },
  {
    name: 'home-footer', url: '/', widths: PAGE_WIDTHS,
    what: 'Home page scrolled to the bottom (window.scrollTo to the full height): the footer.',
    code: async () => {
      await homeStill();
      window.scrollTo(0, document.scrollingElement.scrollHeight);
      await frames();
      did('scrolled to the bottom: ' + Math.round(scrollY));
      return await shotReady();
    }
  },
  {
    name: 'work', url: '/work/thel', widths: PAGE_WIDTHS,
    what: 'Work page of The Book of Thel, at the top.',
    code: async () => {
      await waitFor('app-work-copies', 15000);
      return await shotReady();
    }
  },
  {
    name: 'copy-top', url: '/copy/thel.b', widths: PAGE_WIDTHS,
    what: 'Copy page (Thel copy B) in Gallery mode, at the top.',
    code: async () => {
      await copyLoaded();
      return await shotReady();
    }
  },
  {
    name: 'copy-tabs', url: '/copy/thel.b', widths: PAGE_WIDTHS,
    what: 'Copy page in Gallery mode, scrolled so that the tabs under the image are 100 px below the window top.',
    code: async () => {
      await copyLoaded();
      await scrollToEl('#archive-tabs ul.nav-tabs', 100);
      return await shotReady();
    }
  },
  {
    name: 'copy-reading', url: '/copy/thel.b', widths: [1400, 1024, 800],
    skip: { 600: 'not reachable with a mouse: at 600 px the banner\'s G / R / ? buttons are drawn under the DPI menu ("100 DPI View 100dpi images instead of 300dpi"); a click at the centre of R lands on "100 DPI" (seen with elementFromPoint and in the screenshot of the first try).' },
    what: 'The same copy in Reading mode: a mouse click on the banner\'s R button, pointer then moved off the page.',
    code: async () => {
      await copyLoaded();
      const r = $$('#gr-selection button').find(b => b.innerText.trim() === 'R');
      await clickAs('the R (Reading mode) button', r);
      await waitFor(() => r.classList.contains('active'), 5000).catch(() => did('R did NOT become active'));
      await sleep(1500);
      await pointerOff();
      return await shotReady({ readingActive: r.classList.contains('active') });
    }
  },
  {
    name: 'search-top', url: '/search?search=tyger', widths: PAGE_WIDTHS,
    what: 'Search for "tyger", at the top, once the results are in.',
    code: async () => {
      await searchLoaded();
      return await shotReady();
    }
  },
  {
    name: 'search-results', url: '/search?search=tyger', widths: PAGE_WIDTHS,
    what: 'Search for "tyger" scrolled so that the first result heading ("Title (1)") is 80 px below the window top.',
    code: async () => {
      await searchLoaded();
      await scrollToEl($$('app-search-results .dropdown-toggle')[0].closest('.dropdown') || $$('app-search-results .dropdown-toggle')[0], 80);
      return await shotReady();
    }
  },
  {
    name: 'static-about', url: '/staticpage/biography', widths: PAGE_WIDTHS,
    what: 'Static page "About Blake" (/staticpage/biography, linked from the footer), loaded by its address, at the top.',
    code: async () => {
      // The page says only "The biography is published as an exhibition." beside its menu.
      await waitFor(() => { const p = $('app-staticpage'); return p && /Biography/.test(p.innerText) && /published as an/.test(p.innerText); }, 15000);
      return await shotReady();
    }
  },
  {
    name: 'exhibit', url: '/exhibit/illuminatedprinting', widths: PAGE_WIDTHS,
    what: 'Exhibition "illuminatedprinting", at the top.',
    code: async () => {
      await waitFor('#exhibit_article_content', 15000);
      await waitFor(() => $('#exhibit_article_content').innerText.trim().length > 200, 15000);
      return await shotReady();
    }
  },
  {
    name: 'lightbox', url: '/lightbox', widths: PAGE_WIDTHS,
    what: 'Lightbox page (empty: a new browser profile has nothing in the lightbox), at the top.',
    code: async () => {
      await waitFor('app-lightbox', 15000);
      return await shotReady();
    }
  },

  // ------------------------------------------------------------------ states
  {
    name: 'state-toc', url: '/work/thel', widths: STATE_WIDTHS,
    what: 'Work page; mouse click on the Table of Contents button (.collapse-archive), then on the first heading ("Illuminated Books"): its list of works open.',
    code: async () => {
      await waitFor('app-work-copies', 15000);
      await shotReady();
      await clickAs('the Table of Contents button', '.collapse-archive');
      await waitFor(() => { const m = $('ul.blake-menu'); return m && visible(m) && Number(getComputedStyle(m).opacity) > 0.99; }, 5000).catch(() => did('the menu did not reach opacity 1 within 5 s'));
      await transitionsDone();
      const first = $('ul.blake-menu > li > a[dropdown-toggle]');
      await clickAs('the first heading "' + first.innerText.trim() + '"', first);
      await waitFor(() => first.closest('li').classList.contains('open'), 5000).catch(() => did('the first heading did NOT open'));
      await pointerOff();
      return await shotReady({ open: first.closest('li').classList.contains('open') });
    }
  },
  {
    name: 'state-help', url: '/copy/thel.b', widths: STATE_WIDTHS,
    what: 'Copy page; mouse click on the banner\'s "?" button: the help pop-up for the copy page.',
    code: async () => {
      await copyLoaded();
      await shotReady();
      const q = $$('#gr-selection button').find(b => b.innerText.trim() === '?');
      await clickAs('the "?" button', q);
      await waitFor(() => $$('.modal').some(m => visible(m)), 8000).catch(() => did('no .modal became visible'));
      await sleep(500);
      await pointerOff();
      return await shotReady({ modal: $$('.modal').some(m => visible(m)) });
    }
  },
  {
    name: 'state-workinfo', url: '/copy/thel.b', widths: [1400],
    skip: { 800: 'not reachable with a mouse: at 800 px the banner shows no work title (the title box is not drawn), so there is nothing to click that opens the work-information overlay.' },
    what: 'Copy page; mouse click on the work title in the banner ("The Book of Thel"): the work-information overlay.',
    code: async () => {
      await copyLoaded();
      await shotReady();
      const t = $$('app-work-title a').find(a => a.innerText.trim() === 'The Book of Thel' && visible(a));
      await clickAs('the work title in the banner', t);
      await waitFor(() => { const o = $('#Overlay'); return o && visible(o); }, 8000).catch(() => did('#Overlay did not appear'));
      await sleep(500);
      await pointerOff();
      return await shotReady({ overlay: !!($('#Overlay') && visible('#Overlay')) });
    }
  },
  {
    name: 'state-tray', url: '/copy/thel.b', widths: STATE_WIDTHS,
    what: 'Copy page; mouse click on the information tray\'s Open/Close tab (.tray-toggle, the "i" at the left of the image): the tray open.',
    code: async () => {
      await copyLoaded();
      await shotReady();
      await clickAs('the tray toggle', '.tray-toggle');
      await waitFor(() => { const h = $('#object-detail-tray .panel-heading'); return h && visible(h); }, 8000).catch(() => did('the tray did not open'));
      await sleep(500);
      await pointerOff();
      return await shotReady();
    }
  },
  {
    name: 'state-search-filter', url: '/search?search=tyger', widths: STATE_WIDTHS,
    what: 'Search for "tyger"; mouse click on the "Type" filter in the bar above the results: its drop-down open.',
    code: async () => {
      await searchLoaded();
      await shotReady();
      const t = $$('#searchOptions [dropdown-toggle], #searchOptions .dropdown-toggle').find(a => a.innerText.trim() === 'Type');
      await clickAs('the "Type" filter', t);
      await waitFor(() => t.closest('.dropdown, [dropdown]').classList.contains('open'), 5000).catch(() => did('the Type filter did NOT open'));
      await sleep(300);
      await pointerOff();
      return await shotReady({ open: t.closest('.dropdown, [dropdown]').classList.contains('open') });
    }
  },
  {
    name: 'state-compare', url: '/copy/thel.b', widths: STATE_WIDTHS,
    what: 'Copy page; scroll to the tabs, click "Objects from the Same Matrix", click the selection corner of the first two objects, click "Compare Selected Objects": Compare with two objects.',
    code: async () => {
      await copyLoaded();
      await shotReady();
      await scrollToEl('#archive-tabs ul.nav-tabs', 100);
      const tab = $$('#archive-tabs ul.nav-tabs > li > a').find(a => /same matrix/i.test(a.innerText));
      await clickAs('the tab "' + tab.innerText.trim() + '"', tab);
      await waitFor(() => $$('.select-for-compare-wrapper').filter(w => visible(w)).length >= 2, 8000);
      await shotReady();
      const ws = $$('.select-for-compare-wrapper').filter(w => visible(w)).slice(0, 2);
      for (const [i, w] of ws.entries()) {
        // The corner to click is drawn only while the pointer is on the object (CSS :hover).
        let b = w.getBoundingClientRect();
        if (b.top < 60 || b.top + 80 > innerHeight) { await scrollToEl(w, 150); await layoutStill(3000); b = w.getBoundingClientRect(); }
        await mouseMove(Math.round(b.right - 36), Math.round(b.top + 36));
        did('pointer moved onto object ' + (i + 1) + ' at ' + Math.round(b.right - 36) + ',' + Math.round(b.top + 36));
        const c = w.querySelector('span.selected');
        await clickAs('the selection corner of object ' + (i + 1), c);
        await sleep(300);
      }
      const picked = ws.filter(w => w.classList.contains('selected')).length;
      did(picked + ' of 2 objects selected');
      const go = $$('.compare-selected-objects').find(a => visible(a));
      await clickAs('"Compare Selected Objects"', go);
      await waitFor(() => { const c = $('#compare'); return c && visible(c); }, 8000).catch(() => did('#compare did not appear'));
      await sleep(1000);
      await pointerOff();
      return await shotReady({ picked, compareShown: !!($('#compare') && visible('#compare')) });
    }
  },
  {
    name: 'state-truesize', url: '/copy/thel.b', widths: STATE_WIDTHS,
    what: 'Copy page; mouse click on True Size under the image: on first use it opens, in the page, the dialog that asks for the screen size (no new window).',
    code: async () => {
      await copyLoaded();
      await shotReady();
      await clickAs('True Size', '#object-tools .true-size');
      await waitFor(() => $$('.modal').some(m => visible(m)), 8000).catch(() => did('no .modal became visible'));
      await sleep(500);
      await pointerOff();
      return await shotReady({ modal: $$('.modal').some(m => visible(m)), windows: 'a new window is not followed by the checker; none is expected here' });
    }
  }
];

module.exports = { HEIGHT, screens };
