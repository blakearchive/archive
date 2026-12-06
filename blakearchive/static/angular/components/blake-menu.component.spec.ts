import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { RouterModule, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { BlakeMenuComponent } from './blake-menu.component';
import { TooltipDirective } from '../directives/tooltip.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { ApplicationStateService } from '../services/application-state.service';
import { CartStorageService } from '../services/cart-storage.service';
import { LightboxService } from '../services/lightbox.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { POINTER_FOCUS_ATTR, installInputModality, resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';

/**
 * The banner for keyboard and screen-reader users (plan unit A): the order of
 * its controls in the DOM (= the Tab order), the names and states of the
 * Table of Contents button and the lightbox controls. The child components are
 * left as empty custom elements; only their place matters here.
 */
describe('BlakeMenuComponent for the keyboard', () => {
  let current: any;
  let uiState$: BehaviorSubject<any>;
  let cartItems$: BehaviorSubject<any[]>;
  let lightbox: any;

  function render(state: any = {}) {
    current = {
      worksNavState: false, showmePage: false, persistentMode: 'gallery', showWorkTitle: false,
      help: 'work', showmeType: undefined, ...state
    };
    uiState$ = new BehaviorSubject(current);
    cartItems$ = new BehaviorSubject<any[]>([]);
    lightbox = { listCartItems: jest.fn(() => of([])), clearCart: jest.fn(() => of(null)) };
    const appState: any = {
      getCurrentState: () => current,
      uiState$,
      setWorksNavState: jest.fn((value: boolean) => {
        current = { ...current, worksNavState: value };
        uiState$.next(current);
      })
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ApplicationStateService, useValue: appState },
        { provide: CartStorageService, useValue: { cartItems$ } },
        { provide: LightboxService, useValue: lightbox }
      ]
    });
    TestBed.overrideComponent(BlakeMenuComponent, {
      set: { imports: [CommonModule, RouterModule, TooltipDirective, PressableDirective], schemas: [CUSTOM_ELEMENTS_SCHEMA] }
    });
    const fixture = TestBed.createComponent(BlakeMenuComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    return { fixture, appState, $ };
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('puts the lightbox before the Table of Contents button, and the works menu before G/R/? and the search box', () => {
    const { $ } = render();
    const toggle = $('button.collapse-archive');
    expect(before($('.lightbox a.lb-amount'), toggle)).toBe(true);
    expect(before($('.navbar-brand'), $('.lightbox'))).toBe(true);
    expect(before($('app-nav-menu'), $('app-view-sub-menu'))).toBe(true);
    expect(before($('app-nav-menu'), $('app-search-box'))).toBe(true);
    expect(before(toggle, $('app-nav-menu'))).toBe(true);
  });

  it('keeps an empty absolutely placed box right after the floated button (holds the old layout)', () => {
    const { $ } = render();
    let next = $('button.collapse-archive').nextSibling;
    while (next && next.nodeType !== Node.ELEMENT_NODE) {
      next = next.nextSibling;
    }
    const anchor = next as HTMLElement;
    expect(anchor.tagName).toBe('SPAN');
    expect(anchor.getAttribute('aria-hidden')).toBe('true');
    expect(anchor.style.position).toBe('absolute');
    expect(anchor.style.top).toBe('0px');
    expect(anchor.childNodes.length).toBe(0);
  });

  it('the Table of Contents button is named and says whether the menu is open', () => {
    const { fixture, $, appState } = render();
    const toggle = $('button.collapse-archive');
    expect(toggle.querySelector('.sr-only')!.textContent!.trim()).toBe('Table of Contents');
    expect(toggle.getAttribute('aria-controls')).toBe('works-menu');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(appState.setWorksNavState).toHaveBeenCalledWith(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.classList.contains('menu-open')).toBe(true);
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('the works menu is the "Table of Contents" navigation while open; the bar that also holds G/R/? and search is no landmark', () => {
    const { fixture, $ } = render();
    const bar = $('nav.navbar-fixed-top > nav.navbar');
    expect(bar.getAttribute('role')).toBe('none');
    expect(bar.hasAttribute('aria-label')).toBe(false);
    expect($('app-nav-menu').hasAttribute('role')).toBe(false);
    $('button.collapse-archive').click();
    fixture.detectChanges();
    expect($('app-nav-menu').getAttribute('role')).toBe('navigation');
    expect($('app-nav-menu').getAttribute('aria-label')).toBe('Table of Contents');
    expect($('app-nav-menu').contains($('app-search-box'))).toBe(false);
  });

  function key(target: HTMLElement, k: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  function withMenu(state: any = {}) {
    const r = render({ worksNavState: true, ...state });
    r.$('app-nav-menu').innerHTML =
      '<ul id="works-menu"><li dropdown><a id="h1" tabindex="0" dropdown-toggle>One</a></li>' +
      '<li dropdown><a id="h2" tabindex="0" dropdown-toggle>Two</a></li></ul>';
    return r;
  }

  it('open menu: Tab from the button goes to the first heading, Shift+Tab from it back to the button', () => {
    const { $ } = withMenu();
    const toggle = $('button.collapse-archive');
    const first = $('#h1');
    toggle.focus();
    expect(key(toggle, 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(key(first, 'Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(toggle);
    // Other Tabs are the browser's.
    expect(key($('#h2'), 'Tab').defaultPrevented).toBe(false);
    expect(key(toggle, 'Tab', true).defaultPrevented).toBe(false);
  });

  it('closed menu: Tab is left to the browser', () => {
    const { $ } = withMenu({ worksNavState: false });
    expect(key($('button.collapse-archive'), 'Tab').defaultPrevented).toBe(false);
  });

  it('Escape on the button or a heading closes the menu and puts focus on the button; not while a sub-menu is open', () => {
    const { fixture, $, appState } = withMenu();
    const toggle = $('button.collapse-archive');
    $('#h1').parentElement!.classList.add('open');
    $('#h1').focus();
    key($('#h1'), 'Escape');
    expect(appState.setWorksNavState).not.toHaveBeenCalled();
    $('#h1').parentElement!.classList.remove('open');
    key($('#h1'), 'Escape');
    fixture.detectChanges();
    expect(appState.setWorksNavState).toHaveBeenCalledWith(false);
    expect(document.activeElement).toBe(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape elsewhere in the banner does not close the menu', () => {
    const { $, appState } = withMenu();
    key($('.lightbox a.lb-amount'), 'Escape');
    expect(appState.setWorksNavState).not.toHaveBeenCalled();
  });

  describe('Escape on G/R/? and the search form', () => {
    const original = window.matchMedia;
    const narrow = (matches: boolean) => {
      (window as any).matchMedia = jest.fn((q: string) => ({ matches: matches && q === '(max-width: 767px)', media: q }));
    };
    afterEach(() => {
      (window as any).matchMedia = original;
    });
    const withForms = () => {
      const r = withMenu();
      r.$('app-view-sub-menu').innerHTML = '<form class="navbar-form"><button id="g" type="button">G</button></form>';
      r.$('app-search-box').innerHTML = '<form class="navbar-form"><input id="q" type="text"></form>';
      return r;
    };

    it('below 768px (drawn in the open panel) closes the Table of Contents and puts focus on its button', () => {
      narrow(true);
      for (const id of ['#g', '#q']) {
        const { fixture, $, appState } = withForms();
        $(id).focus();
        expect(key($(id), 'Escape').defaultPrevented).toBe(true);
        fixture.detectChanges();
        expect(appState.setWorksNavState).toHaveBeenCalledWith(false);
        expect(document.activeElement).toBe($('button.collapse-archive'));
        TestBed.resetTestingModule();
        document.body.innerHTML = '';
      }
    });

    it('below 768px, after a mouse click into the field or on G: Escape leaves the panel open and focus where it is', () => {
      narrow(true);
      installInputModality();
      try {
        for (const id of ['#g', '#q']) {
          const { $, appState } = withForms();
          resetInputModalityForTests();
          simulateInputForTests('pointer', $(id));
          $(id).focus();
          expect($(id).hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
          // A key after the click does not take the mark away (it stays until focus leaves).
          simulateInputForTests('key');
          expect(key($(id), 'Escape').defaultPrevented).toBe(false);
          expect(appState.setWorksNavState).not.toHaveBeenCalled();
          expect(document.activeElement).toBe($(id));
          TestBed.resetTestingModule();
          document.body.innerHTML = '';
        }
      } finally {
        resetInputModalityForTests();
      }
    });

    it('below 768px, keys only (Tab into the field): Escape still closes the panel', () => {
      narrow(true);
      installInputModality();
      try {
        const { fixture, $, appState } = withForms();
        resetInputModalityForTests();
        simulateInputForTests('key');
        $('#q').focus();
        expect($('#q').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
        expect(key($('#q'), 'Escape').defaultPrevented).toBe(true);
        fixture.detectChanges();
        expect(appState.setWorksNavState).toHaveBeenCalledWith(false);
        expect(document.activeElement).toBe($('button.collapse-archive'));
      } finally {
        resetInputModalityForTests();
      }
    });

    it('from 768px (drawn apart from the menu) leaves the Table of Contents open', () => {
      narrow(false);
      const { $, appState } = withForms();
      $('#q').focus();
      expect(key($('#q'), 'Escape').defaultPrevented).toBe(false);
      expect(appState.setWorksNavState).not.toHaveBeenCalled();
      expect(document.activeElement).toBe($('#q'));
    });
  });

  it('names the lightbox link with its count and says it opens a new window', () => {
    const { fixture, $ } = render();
    const link = $('a.lb-amount');
    expect(link.getAttribute('aria-label')).toBe('Open Lightbox, 0 items (opens in a new window)');
    cartItems$.next([{}]);
    fixture.detectChanges();
    expect(link.getAttribute('aria-label')).toBe('Open Lightbox, 1 item (opens in a new window)');
    cartItems$.next([{}, {}, {}]);
    fixture.detectChanges();
    expect(link.getAttribute('aria-label')).toBe('Open Lightbox, 3 items (opens in a new window)');
    expect(link.textContent!.trim()).toBe('3');
  });

  it('Clear is a named button reached by Tab, and Enter or Space clears the lightbox and says so', () => {
    const { $ } = render();
    const announce = jest.spyOn(TestBed.inject(AnnouncerService), 'announce').mockImplementation(() => {});
    const clear = $('#clear-cart-link');
    expect(clear.getAttribute('role')).toBe('button');
    expect(clear.getAttribute('tabindex')).toBe('0');
    expect(clear.getAttribute('aria-label')).toBe('Clear Lightbox');
    expect(clear.textContent).toBe('X');
    clear.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(lightbox.clearCart).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Lightbox cleared');
    clear.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    clear.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    expect(lightbox.clearCart).toHaveBeenCalledTimes(2);
  });

  it('names the navigation landmarks: "Site", and "Table of Contents" (the open works menu)', () => {
    const { fixture, $ } = render();
    expect($('nav.navbar-fixed-top').getAttribute('aria-label')).toBe('Site');
    $('button.collapse-archive').click();
    fixture.detectChanges();
    expect($('nav.navbar-fixed-top app-nav-menu').getAttribute('aria-label')).toBe('Table of Contents');
  });
});
