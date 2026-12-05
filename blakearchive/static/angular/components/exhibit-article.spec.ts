import {
  bindFootnoteHoverHandlers,
  closeArticleDropdowns,
  initArticleDropdowns,
  inlineJQuery,
  provideInlineJQuery,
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
