import { preventMouseFocus } from '../a11y/focusable';

/**
 * Behaviour of the HTML of an exhibition's article and captions. The articles
 * (/api/exhibit-html/<id>) were written for the AngularJS page, which compiled
 * them (bind-html-compile), so they carry AngularJS and jQuery code:
 *
 * - ng-click="exhibitCtrl.scrollTo(7);" and "...;$root.showArticle = false;"
 *   on links: runNgClick() carries these out;
 * - a ui-bootstrap drop-down (<li dropdown><a dropdown-toggle>) for the table
 *   of contents: toggleArticleDropdown() / closeArticleDropdowns();
 * - onclick="$('#exhibit_article_content').animate({'scrollTop':$('#g1').offset().top-150});"
 *   on list items, written for the global jQuery the AngularJS site loaded:
 *   provideInlineJQuery() gives those elements the little of jQuery they use;
 * - footnotes (<a class="footnote">n<span>text</span></a>) whose text shows
 *   on hover: bindFootnoteHoverHandlers() keeps it inside its column.
 */

/**
 * The only script the articles carry, besides their ng-click attributes (which
 * runNgClick() reads, never runs):
 * - onclick="$('#exhibit_article_content').animate({'scrollTop':$('#g2').offset().top-150});"
 * - href="javascript:document.getElementById('CH1').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop = 0"
 *   (or "scrollTop += parseInt(document.getElementById('exhibit_article_content').style.height) - 100"),
 *   the links of the table-of-contents drop-down.
 */
const ARTICLE_ONCLICK =
  /^\$\('#[\w-]+'\)\.animate\(\{'scrollTop':\$\('#[\w-]+'\)\.offset\(\)\.top(-\d+)?\}\);?$/;
const ARTICLE_SCRIPT_HREF =
  /^javascript:document\.getElementById\('[\w-]+'\)\.scrollIntoView\(false\);document\.getElementById\('exhibit_article_content'\)\.scrollTop (= 0|\+= parseInt\(document\.getElementById\('exhibit_article_content'\)\.style\.height\) - \d+)$/;
const SCRIPT_ELEMENTS = 'script, iframe, frame, frameset, object, embed, applet, base, meta, link';

/**
 * The article as it is put in the page, which shows it as it is (its inline
 * styles and ids are needed). AngularJS trusted it in the same way. So that it
 * can run no code but the handlers above, anything else that would run is
 * left out: other inline event handlers, other javascript: addresses, and
 * elements that load or run code. The articles have none of these today.
 */
export function restrictArticleCode(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll(SCRIPT_ELEMENTS).forEach(element => element.remove());
  doc.body.querySelectorAll('*').forEach(element => {
    Array.from(element.attributes).forEach(attribute => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith('on')) {
        if (!(name === 'onclick' && ARTICLE_ONCLICK.test(value))) {
          element.removeAttribute(attribute.name);
        }
      } else if (/^\s*j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:/i.test(value.replace(/[\u0000-\u001f]/g, ''))) {
        if (!(name === 'href' && element.tagName === 'A' && ARTICLE_SCRIPT_HREF.test(value))) {
          element.removeAttribute(attribute.name);
        }
      } else if (name === 'srcdoc') {
        element.removeAttribute(attribute.name);
      }
    });
  });
  return doc.body.innerHTML;
}

/** What an ng-click in an article can ask of the page. */
export interface ArticleActions {
  scrollTo(id: string | number): void;
  setRoot(name: string, value: any): void;
}

/**
 * Carries out the AngularJS expression of an ng-click in an article. The
 * articles use only two kinds of statement, separated by ";":
 * exhibitCtrl.scrollTo(<number or 'quoted id'>) and $root.<name> = <true|false|number|'text'>.
 * Anything else is ignored.
 */
export function runNgClick(expression: string, actions: ArticleActions): void {
  expression.split(';').map(statement => statement.trim()).forEach(statement => {
    const call = /^exhibitCtrl\.scrollTo\((.*)\)$/.exec(statement);
    if (call) {
      actions.scrollTo(literal(call[1].trim()));
      return;
    }
    const assignment = /^\$root\.(\w+)\s*=\s*(.+)$/.exec(statement);
    if (assignment) {
      actions.setRoot(assignment[1], literal(assignment[2].trim()));
    }
  });
}

/** The value of a literal in an AngularJS expression: a number, a quoted string, true, false. */
function literal(text: string): any {
  if (/^(['"]).*\1$/.test(text)) {
    return text.slice(1, -1);
  }
  if (text === 'true') {
    return true;
  }
  if (text === 'false') {
    return false;
  }
  if (text !== '' && !isNaN(Number(text))) {
    return Number(text);
  }
  return text;
}

/**
 * Opens or closes the ui-bootstrap drop-down whose toggle was clicked: class
 * "open" on the element with the dropdown attribute, aria-expanded on the
 * toggle. Opening one closes any other one open in the container.
 */
export function toggleArticleDropdown(toggle: Element, container: Element): void {
  const dropdown = toggle.closest('[dropdown]');
  if (!dropdown) {
    return;
  }
  const open = !dropdown.classList.contains('open');
  closeArticleDropdowns(container);
  dropdown.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}

/** Closes the article drop-downs that are open (a click elsewhere, Escape). */
export function closeArticleDropdowns(container: Element): void {
  container.querySelectorAll('[dropdown].open').forEach(dropdown => {
    dropdown.classList.remove('open');
    dropdown.querySelector('[dropdown-toggle]')?.setAttribute('aria-expanded', 'false');
  });
}

let articleMenuCount = 0;

/**
 * What ui-bootstrap's dropdown-toggle added to the toggle when it was compiled,
 * and what the keyboard and screen readers need (WCAG 2.1.1, 4.1.2):
 * - the toggle (an <a> without href in every article) becomes a Tab stop,
 *   role button; a mouse press still does not focus it (preventMouseFocus), as
 *   before. One that shows only an icon (class box-shadow-menu, no text) is
 *   named "Article contents" ("Table of Contents" is the banner button's name);
 * - aria-controls names its menu (an id is given when there is none);
 * - the menu keeps the articles' role="menu", so its entries become what a
 *   menu holds: the <li> role none, the links role menuitem. The exhibition
 *   page moves between them with the arrow keys (exhibit.component.ts).
 */
export function initArticleDropdowns(container: Element): void {
  container.querySelectorAll<HTMLElement>('[dropdown-toggle]').forEach(toggle => {
    toggle.setAttribute('aria-haspopup', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    if (toggle.tagName !== 'BUTTON' && !toggle.hasAttribute('href') && !toggle.hasAttribute('tabindex')) {
      toggle.setAttribute('tabindex', '0');
      preventMouseFocus(toggle, () => !toggle.hasAttribute('href'), () => '0');
    }
    if (!toggle.hasAttribute('role') && toggle.tagName !== 'BUTTON') {
      toggle.setAttribute('role', 'button');
    }
    if (!(toggle.textContent || '').trim() && !toggle.hasAttribute('aria-label')) {
      toggle.setAttribute('aria-label', 'Article contents');
    }
    const menu = toggle.closest('[dropdown]')?.querySelector<HTMLElement>('.dropdown-menu');
    if (menu) {
      if (!menu.id) {
        menu.id = 'article-menu-' + (++articleMenuCount);
      }
      toggle.setAttribute('aria-controls', menu.id);
      if (menu.getAttribute('role') === 'menu') {
        // aria-labelledby="dropdownMenu" names an element no article has: the toggle names the menu instead.
        if (!document.getElementById(menu.getAttribute('aria-labelledby') || '')) {
          if (!toggle.id) {
            toggle.id = menu.id + '-toggle';
          }
          menu.setAttribute('aria-labelledby', toggle.id);
        }
        menu.querySelectorAll('li').forEach(li => li.setAttribute('role', 'none'));
        articleMenuItems(menu).forEach(item => item.setAttribute('role', 'menuitem'));
      }
    }
  });
}

/**
 * The article's ng-click links that have no href (the gallery links of the "fakeblakes" and
 * "absorbedbythepoets" overlay: <a style="color:#eabd39" ng-click="exhibitCtrl.scrollTo(1);$root.showArticle = false;">)
 * are not Tab stops and have no role. For the keyboard and screen readers (WCAG 2.1.1, 4.1.2) they become
 * links that Tab reaches (tabindex 0, role link) and Enter follows (a click, which the page's ng-click handling
 * carries out). A mouse press still does not focus them, as before. Drop-down toggles are left to
 * initArticleDropdowns. Each link is prepared once.
 */
export function initArticleClickLinks(container: Element): void {
  container.querySelectorAll<HTMLElement>('a[ng-click]:not([href]):not([dropdown-toggle])').forEach(link => {
    if (link.hasAttribute('data-a11y-click-link')) {
      return;
    }
    link.setAttribute('data-a11y-click-link', '');
    if (!link.hasAttribute('tabindex')) {
      link.setAttribute('tabindex', '0');
      preventMouseFocus(link, () => !link.hasAttribute('href'), () => '0');
    }
    if (!link.hasAttribute('role')) {
      link.setAttribute('role', 'link');
    }
    link.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Enter' && event.target === link && !event.repeat &&
          !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        link.click();
      }
    });
  });
}

/** The entries of an article drop-down's menu (its links), in order. */
export function articleMenuItems(dropdownOrMenu: Element): HTMLElement[] {
  const menu = dropdownOrMenu.matches('.dropdown-menu') ? dropdownOrMenu : dropdownOrMenu.querySelector('.dropdown-menu');
  return menu ? Array.from(menu.querySelectorAll<HTMLElement>('a[href]')) : [];
}

/**
 * The element a table-of-contents entry scrolls to: its href is
 * "javascript:document.getElementById('CH1').scrollIntoView(false);...".
 */
export function articleMenuTarget(item: Element): HTMLElement | null {
  const id = /getElementById\('([\w-]+)'\)\.scrollIntoView/.exec(item.getAttribute('href') || '');
  return id ? document.getElementById(id[1]) : null;
}

/**
 * The part of jQuery the articles' inline onclick handlers use:
 * $('#id').offset().top and $('#id').animate({scrollTop: n}) (400 ms, "swing").
 */
export function inlineJQuery(animate: (element: Element, to: number, duration: number) => void) {
  return (selector: string) => {
    const id = /^#([\w-]+)$/.exec(selector);
    const element = id ? document.getElementById(id[1]) : document.querySelector(selector);
    return {
      // jQuery answered undefined for an element that is not there, and the
      // handler then stopped with a TypeError (some articles name sections
      // they do not have). Not-a-number stops it as quietly: animate() below
      // ignores it.
      offset: () => {
        if (!element) {
          return { top: NaN, left: NaN };
        }
        const rect = element.getBoundingClientRect();
        return { top: rect.top + window.pageYOffset, left: rect.left + window.pageXOffset };
      },
      animate: (properties: { scrollTop?: number }) => {
        if (element && properties.scrollTop !== undefined && isFinite(properties.scrollTop)) {
          animate(element, properties.scrollTop, 400);
        }
      }
    };
  };
}

/**
 * Lets the inline onclick handlers of an article run as they did with jQuery
 * loaded. An inline handler looks names up on its own element before the
 * window, so `$` is given to each element that has one, and nothing is added
 * to the window.
 */
export function provideInlineJQuery(container: Element, $: ReturnType<typeof inlineJQuery>): void {
  container.querySelectorAll('[onclick]').forEach(element => {
    (element as any).$ = $;
  });
}

/**
 * Bind handlers to a set of footnotes to adjust their position when the user
 * hovers on them. Ensure that the footnote does not overflow its container.
 *
 * Each footnote should have a span element. On `mouseenter`, if the span would
 * overlap the left or right edge of its container, a positive or negative
 * `margin-left` inline style will be applied to move the span so it doesn't
 * overlap.
 *
 * On `mouseleave` the `margin-left` is removed. This ensures that if the user
 * resizes the window causing the span to not overlap, it will return to its
 * normal, unmodified, position.
 *
 * (AngularJS ExhibitController's bindFootnoteHoverHandlers, unchanged for the
 * mouse; keyboard focus added at the end.)
 *
 * @param footnotes A collection of footnote anchors to bind handlers to.
 * @param containerSelector A selector to pass to `element.closest()` which
 *   determines the parent container of the footnote to consider when
 *   calculating overflow.
 */
export function bindFootnoteHoverHandlers(footnotes: ArrayLike<Element>, containerSelector: string): void {
  // Distance to offset the span from the edge of the container.
  const offsetPadding = 15;
  const scrollbarWidth = 30;

  for (let i = 0; i < footnotes.length; i++) {
    const enter = function (this: Element, event: Event) {
      if (this !== event.target) {
        // Only process `mouseenter` for the footnote. Skip this
        // if the event is firing on a child element (e.g. the span).
        return;
      }

      const span = (event.target as Element).children[0] as HTMLElement | undefined;

      if (typeof span === 'undefined') {
        // Malformed footnote is missing a child span.
        return;
      }

      const container = this.closest(containerSelector) as Element;

      const containerRect = container.getBoundingClientRect();
      const footnoteSpanRect = span.getBoundingClientRect();

      const footnoteSpanRight = footnoteSpanRect.x + footnoteSpanRect.width;
      const containerRight = containerRect.x + containerRect.width;

      let offset = 0;

      if (footnoteSpanRect.x < containerRect.x) {
        offset = containerRect.x - footnoteSpanRect.x + offsetPadding;
        span.style.marginLeft = offset + 'px';
      } else if ((footnoteSpanRight + offsetPadding + scrollbarWidth) > containerRight) {
        offset = containerRight - footnoteSpanRight - (offsetPadding + scrollbarWidth);
        span.style.marginLeft = offset + 'px';
      }
    };
    footnotes[i].addEventListener('mouseenter', enter);

    // Remove adjusted margin when leaving element so that it will be unmodified if the
    // article container is resized to be larger by the user.
    const leave = function (this: Element, event: Event) {
      if (this !== event.target) {
        // Only process `mouseleave` for the footnote. Skip this
        // if the event is firing on a child element (e.g. the span).
        return;
      }

      const span = (event.target as Element).children[0];

      if (typeof span === 'undefined') {
        // Malformed footnote is missing a child span.
        return;
      }

      span.removeAttribute('style');
    };
    footnotes[i].addEventListener('mouseleave', leave);

    // The keyboard (WCAG 1.4.13, 2.1.1): the text shows on keyboard focus too (css/a11y.css,
    // a.footnote:focus-visible span), kept inside the column in the same way. The footnotes have no href in
    // the articles: they become Tab stops, which a mouse press still does not focus (no change for the mouse).
    const footnote = footnotes[i] as HTMLElement;
    footnote.addEventListener('focus', enter);
    footnote.addEventListener('blur', leave);
    if (!footnote.hasAttribute('href') && !footnote.hasAttribute('tabindex')) {
      footnote.setAttribute('tabindex', '0');
      preventMouseFocus(footnote, () => !footnote.hasAttribute('href'), () => '0');
    }
  }
}
