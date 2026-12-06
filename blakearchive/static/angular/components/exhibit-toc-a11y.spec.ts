import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ExhibitComponent } from './exhibit.component';
import { BlakeDataService } from '../services/blake-data.service';
import { bindFootnoteHoverHandlers, initArticleDropdowns } from './exhibit-article';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';

/** The article's table of contents as the articles have it (illuminatedprinting: an icon-only toggle). */
const ARTICLE = `<ul><li dropdown class="dropdown"><a dropdown-toggle role="button" aria-expanded="false" class="box-shadow-menu"></a>
<ul class="dropdown-menu" role="menu" aria-labelledby="dropdownMenu">
<li><a ng-click="exhibitCtrl.scrollTo(1);" href="javascript:document.getElementById('ENG').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop = 0">Engraving</a></li>
<li><a ng-click="exhibitCtrl.scrollTo(15);" href="javascript:document.getElementById('NPT').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop = 0">New Printing</a></li>
<li><a href="javascript:document.getElementById('CH1').scrollIntoView(false);document.getElementById('exhibit_article_content').scrollTop = 0">Chamber One</a></li>
</ul></li></ul>
<p><b id="ENG">1. ENGRAVING</b> text <a class="footnote">1<span>A note.</span></a></p><p><b id="CH1">3. CHAMBER ONE</b></p>`;

describe('article table of contents and footnotes (unit C, C11, C12)', () => {
  it('initArticleDropdowns: the toggle is a named Tab stop that controls its menu; the menu holds menu items', () => {
    const c = document.createElement('div');
    c.innerHTML = ARTICLE;
    document.body.appendChild(c);
    initArticleDropdowns(c);
    const toggle = c.querySelector('[dropdown-toggle]')!;
    const menu = c.querySelector('.dropdown-menu')!;
    expect(toggle.getAttribute('tabindex')).toBe('0');
    expect(toggle.getAttribute('role')).toBe('button');
    // Not the site's "Table of Contents" button's name: the page would have two of them.
    expect(toggle.getAttribute('aria-label')).toBe('Article contents');
    expect(toggle.getAttribute('aria-controls')).toBe(menu.id);
    expect(menu.getAttribute('aria-labelledby')).toBe(toggle.id);
    expect(Array.from(menu.querySelectorAll('li')).every(li => li.getAttribute('role') === 'none')).toBe(true);
    expect(Array.from(menu.querySelectorAll('a')).every(a => a.getAttribute('role') === 'menuitem')).toBe(true);
    c.remove();
  });

  it('a toggle with words keeps them as its name', () => {
    const c = document.createElement('div');
    c.innerHTML = '<li dropdown><a dropdown-toggle role="button">Table of Contents</a><ul class="dropdown-menu" role="menu"><li><a href="#x">X</a></li></ul></li>';
    initArticleDropdowns(c);
    expect(c.querySelector('[dropdown-toggle]')!.hasAttribute('aria-label')).toBe(false);
  });

  it('footnotes become Tab stops and keyboard focus places their text as hovering does', () => {
    document.body.innerHTML = '<div id="exhibit_article_content"><a class="footnote">1<span>A note.</span></a></div>';
    const a = document.querySelector('a.footnote') as HTMLElement;
    const span = a.querySelector('span') as HTMLElement;
    const container = document.getElementById('exhibit_article_content')!;
    container.getBoundingClientRect = () => ({ x: 100, width: 300 } as DOMRect);
    span.getBoundingClientRect = () => ({ x: 50, width: 100 } as DOMRect);
    bindFootnoteHoverHandlers([a], '#exhibit_article_content');
    expect(a.getAttribute('tabindex')).toBe('0');
    a.focus();
    expect(span.style.marginLeft).toBe('65px');
    a.blur();
    expect(span.getAttribute('style')).toBeNull();
    document.body.innerHTML = '';
  });

  describe('on the exhibition page', () => {
    let f: any;
    beforeEach(() => {
      resetInputModalityForTests();
      const bds: any = { getImagesForExhibit: () => of([]), setSelectedExhibit: () => of(void 0), getCaptionsForImage: () => of({}) };
      TestBed.configureTestingModule({
        imports: [ExhibitComponent],
        providers: [
          provideHttpClient(), provideHttpClientTesting(),
          { provide: BlakeDataService, useValue: bds },
          { provide: ActivatedRoute, useValue: { params: new BehaviorSubject({ exhibitId: 'illuminatedprinting' }) } }
        ]
      });
      f = TestBed.createComponent(ExhibitComponent);
      document.body.appendChild(f.nativeElement);
      f.detectChanges();
      TestBed.inject(HttpTestingController).expectOne('/api/exhibit-html/illuminatedprinting').flush(ARTICLE);
      f.detectChanges();
    });
    afterEach(() => { f.destroy(); document.body.innerHTML = ''; });

    const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

    it('Enter opens, arrows move through the entries, Escape closes and focus goes back to the toggle', async () => {
      await new Promise(r => setTimeout(r, 30));
      const toggle = f.nativeElement.querySelector('[dropdown-toggle]') as HTMLElement;
      const dd = toggle.closest('[dropdown]')!;
      const items = Array.from(dd.querySelectorAll('.dropdown-menu a')) as HTMLElement[];
      simulateInputForTests('key', toggle);
      toggle.focus();
      key(toggle, 'Enter');
      expect(dd.classList.contains('open')).toBe(true);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      key(toggle, 'ArrowDown');
      expect(document.activeElement).toBe(items[0]);
      key(items[0], 'ArrowUp');
      expect(document.activeElement).toBe(items[2]);
      key(items[2], 'Home');
      expect(document.activeElement).toBe(items[0]);
      key(items[0], 'Escape');
      expect(dd.classList.contains('open')).toBe(false);
      expect(document.activeElement).toBe(toggle);
    });

    it('Tab out of the open menu closes it; a chosen entry from the keyboard puts focus on its chapter', async () => {
      await new Promise(r => setTimeout(r, 30));
      const toggle = f.nativeElement.querySelector('[dropdown-toggle]') as HTMLElement;
      const dd = toggle.closest('[dropdown]')!;
      const items = Array.from(dd.querySelectorAll('.dropdown-menu a')) as HTMLElement[];
      simulateInputForTests('key', toggle);
      toggle.focus();
      key(toggle, ' ');
      items[2].focus();
      const outside = f.nativeElement.querySelector('#exhibit_article_content b') as HTMLElement;
      items[2].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
      expect(dd.classList.contains('open')).toBe(false);

      key(toggle, 'Enter');
      items[2].addEventListener('click', e => e.preventDefault());
      items[2].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
      await new Promise(r => setTimeout(r, 120));
      expect(dd.classList.contains('open')).toBe(false);
      expect(document.activeElement!.id).toBe('CH1');
    });
  });
});
