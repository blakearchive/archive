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

  it('names the two navigation landmarks', () => {
    const { $ } = render();
    expect($('nav.navbar-fixed-top').getAttribute('aria-label')).toBe('Site');
    expect($('nav.navbar-fixed-top > nav.navbar').getAttribute('aria-label')).toBe('Table of Contents');
  });
});
