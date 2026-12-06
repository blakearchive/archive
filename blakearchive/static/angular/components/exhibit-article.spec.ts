import {
  bindFootnoteHoverHandlers,
  closeArticleDropdowns,
  initArticleClickLinks,
  initArticleDropdowns,
  inlineJQuery,
  provideInlineJQuery,
  restrictArticleCode,
  runNgClick,
  toggleArticleDropdown
} from './exhibit-article';

describe('exhibition article helpers', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('runNgClick', () => {
    it('carries out the statements the articles use, in order', () => {
      const calls: any[] = [];
      const actions = {
        scrollTo: (id: any) => calls.push(['scrollTo', id]),
        setRoot: (name: string, value: any) => calls.push(['setRoot', name, value])
      };

      runNgClick('exhibitCtrl.scrollTo(7);', actions);
      runNgClick("exhibitCtrl.scrollTo('18galleryheader');$root.showArticle = false;", actions);
      runNgClick('exhibitCtrl.scrollTo(3); ', actions);
      runNgClick('$root.showArticle = true', actions);
      runNgClick('somethingElse(); ', actions);

      expect(calls).toEqual([
        ['scrollTo', 7],
        ['scrollTo', '18galleryheader'],
        ['setRoot', 'showArticle', false],
        ['scrollTo', 3],
        ['setRoot', 'showArticle', true]
      ]);
    });
  });

  describe('restrictArticleCode', () => {
    const container = (html: string) => {
      const div = document.createElement('div');
      div.innerHTML = restrictArticleCode(html);
      return div;
    };

    it('keeps the handlers the articles use, their styles, ids and ng-click', () => {
      const onclick = "$('#exhibit_article_content').animate({'scrollTop':$('#g2').offset().top-150});";
      const onclick2 = "$('#exhibit_article_content').animate({'scrollTop':$('#Jones').offset().top});";
      const href = "javascript:document.getElementById('CH1').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop += parseInt(document.getElementById('exhibit_article_content').style.height) - 100";
      const href2 = "javascript:document.getElementById('Int').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop = 0";
      const div = container(
        `<ul><li id="a" style="color:red" onclick="${onclick}"><a ng-click="exhibitCtrl.scrollTo(7);">x</a></li>` +
        `<li onclick="${onclick2}"></li><li><a href="${href}">c</a><a href="${href2}">i</a></li></ul><!-- note -->`);

      expect(div.querySelector('#a')!.getAttribute('onclick')).toBe(onclick);
      expect(div.querySelector('#a')!.getAttribute('style')).toBe('color:red');
      expect(div.querySelectorAll('[onclick]').length).toBe(2);
      expect(div.querySelector('[ng-click]')!.getAttribute('ng-click')).toBe('exhibitCtrl.scrollTo(7);');
      expect(Array.from(div.querySelectorAll('a[href]')).map(a => a.getAttribute('href'))).toEqual([href, href2]);
      expect(div.innerHTML).toContain('<!-- note -->');
    });

    it('leaves out any other code', () => {
      const div = container(
        '<p onclick="alert(1)" onmouseover="$(\'#x\').animate({\'scrollTop\':1})">a</p>' +
        '<img src="x.jpg" onerror="alert(2)"><a href="javascript:alert(3)">b</a><a href=" JAVA\tSCRIPT:alert(4)">c</a>' +
        '<script>alert(5)</script><iframe srcdoc="<script>alert(6)</script>"></iframe><object data="x"></object>' +
        '<a href="/copy/thel.b">d</a><form action="javascript:alert(7)"></form>');

      expect(div.querySelectorAll('script, iframe, object').length).toBe(0);
      expect(div.querySelector('p')!.attributes.length).toBe(0);
      expect(div.querySelector('img')!.getAttribute('onerror')).toBeNull();
      expect(div.querySelector('img')!.getAttribute('src')).toBe('x.jpg');
      expect(Array.from(div.querySelectorAll('a')).map(a => a.getAttribute('href'))).toEqual([null, null, '/copy/thel.b']);
      expect(div.querySelector('form')!.getAttribute('action')).toBeNull();
    });
  });

  describe('drop-down', () => {
    function build(): { container: HTMLElement; toggle: HTMLElement; li: HTMLElement } {
      const container = document.createElement('div');
      container.innerHTML =
        '<ul><li dropdown class="dropdown"><a dropdown-toggle role="button" aria-expanded="false"></a>' +
        '<ul class="dropdown-menu"><li><a>One</a></li></ul></li></ul>';
      document.body.appendChild(container);
      return {
        container,
        toggle: container.querySelector('[dropdown-toggle]') as HTMLElement,
        li: container.querySelector('[dropdown]') as HTMLElement
      };
    }

    it('marks the toggle as ui-bootstrap did', () => {
      const { container, toggle } = build();
      initArticleDropdowns(container);
      expect(toggle.getAttribute('aria-haspopup')).toBe('true');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });

    it('opens and closes with the toggle, and closes from outside', () => {
      const { container, toggle, li } = build();

      toggleArticleDropdown(toggle, container);
      expect(li.classList.contains('open')).toBe(true);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');

      toggleArticleDropdown(toggle, container);
      expect(li.classList.contains('open')).toBe(false);

      toggleArticleDropdown(toggle, container);
      closeArticleDropdowns(container);
      expect(li.classList.contains('open')).toBe(false);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('initArticleClickLinks', () => {
    it('makes ng-click links without href Tab stops that Enter follows, once, and leaves the rest alone', () => {
      const container = document.createElement('div');
      container.innerHTML =
        '<a id="g" style="color:#eabd39" ng-click="exhibitCtrl.scrollTo(1);$root.showArticle = false;">Gallery 1</a>' +
        '<a id="h" href="#x" ng-click="exhibitCtrl.scrollTo(2)">With href</a>' +
        '<a id="t" dropdown-toggle ng-click="x()"></a>';
      document.body.appendChild(container);
      initArticleClickLinks(container);
      initArticleClickLinks(container);
      const g = container.querySelector('#g') as HTMLElement;
      expect(g.getAttribute('tabindex')).toBe('0');
      expect(g.getAttribute('role')).toBe('link');
      expect(container.querySelector('#h')!.hasAttribute('tabindex')).toBe(false);
      expect(container.querySelector('#h')!.hasAttribute('role')).toBe(false);
      expect(container.querySelector('#t')!.hasAttribute('role')).toBe(false);
      const clicks = jest.fn();
      g.addEventListener('click', clicks);
      g.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      expect(clicks).toHaveBeenCalledTimes(1);
      g.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
      expect(clicks).toHaveBeenCalledTimes(1);
    });

    it('a mouse press does not focus such a link', () => {
      const container = document.createElement('div');
      container.innerHTML = '<a id="g" ng-click="exhibitCtrl.scrollTo(1)">Gallery 1</a>';
      document.body.appendChild(container);
      initArticleClickLinks(container);
      const g = container.querySelector('#g') as HTMLElement;
      g.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(g.hasAttribute('tabindex')).toBe(false);
    });
  });

  describe('inline jQuery', () => {
    it('finds elements by id, including ids that start with a digit, and animates scrollTop', () => {
      document.body.innerHTML = '<div id="exhibit_article_content"></div><h2 id="1757"></h2>';
      const animate = jest.fn();
      const $ = inlineJQuery(animate);

      expect(isFinite($('#1757').offset().top)).toBe(true);
      $('#exhibit_article_content').animate({ scrollTop: 120 });
      expect(animate).toHaveBeenCalledWith(document.getElementById('exhibit_article_content'), 120, 400);
    });

    it('does nothing, without an error, for a section the article does not have', () => {
      document.body.innerHTML = '<div id="exhibit_article_content"></div>';
      const animate = jest.fn();
      const $ = inlineJQuery(animate);

      expect(() => $('#exhibit_article_content').animate({ scrollTop: $('#g9').offset().top - 150 })).not.toThrow();
      $('#missing').animate({ scrollTop: 10 });
      expect(animate).not.toHaveBeenCalled();
    });

    it('is given to the elements that have an inline handler, not to the window', () => {
      const container = document.createElement('div');
      container.innerHTML = '<li onclick="x()"></li><li></li>';
      const $ = inlineJQuery(jest.fn());
      provideInlineJQuery(container, $);

      const items = container.querySelectorAll('li');
      expect((items[0] as any).$).toBe($);
      expect((items[1] as any).$).toBeUndefined();
      expect((window as any).$).toBeUndefined();
    });
  });

  describe('bindFootnoteHoverHandlers', () => {
    function rect(x: number, width: number): DOMRect {
      return { x, y: 0, width, height: 10, top: 0, left: x, right: x + width, bottom: 10, toJSON: () => ({}) } as DOMRect;
    }

    function footnote(spanX: number, spanWidth: number): { a: HTMLElement; span: HTMLElement } {
      document.body.innerHTML = '<div id="exhibit_article_content"><a class="footnote">1<span>note</span></a></div>';
      const container = document.getElementById('exhibit_article_content') as HTMLElement;
      const a = container.querySelector('a') as HTMLElement;
      const span = a.querySelector('span') as HTMLElement;
      container.getBoundingClientRect = () => rect(100, 400);
      span.getBoundingClientRect = () => rect(spanX, spanWidth);
      bindFootnoteHoverHandlers([a], '#exhibit_article_content');
      return { a, span };
    }

    it('moves a note that sticks out on the left back in, and resets it on leaving', () => {
      const { a, span } = footnote(60, 100);
      a.dispatchEvent(new MouseEvent('mouseenter'));
      expect(span.style.marginLeft).toBe('55px');
      a.dispatchEvent(new MouseEvent('mouseleave'));
      expect(span.getAttribute('style')).toBeNull();
    });

    it('moves a note that sticks out on the right back in, clear of the scroll bar', () => {
      const { a, span } = footnote(420, 100);
      a.dispatchEvent(new MouseEvent('mouseenter'));
      // container right 500, note right 520: 500 - 520 - (15 + 30)
      expect(span.style.marginLeft).toBe('-65px');
    });

    it('leaves a note that fits alone', () => {
      const { a, span } = footnote(200, 100);
      a.dispatchEvent(new MouseEvent('mouseenter'));
      expect(span.getAttribute('style')).toBeNull();
    });
  });
});
