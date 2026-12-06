import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { StaticModalService } from './static-modal.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick } from '../a11y/virtual-press.testing';

describe('StaticModalService', () => {
  let service: StaticModalService;
  let http: HttpTestingController;
  const modal = () => document.querySelector('.modal') as HTMLElement | null;
  const backdrop = () => document.querySelector('.modal-backdrop') as HTMLElement | null;
  const html = '<div class="modal-header"><button class="close" ng-click="close()">x</button></div>';

  beforeEach(() => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(StaticModalService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.close();
    jest.advanceTimersByTime(450);
    jest.useRealTimers();
    document.body.className = '';
  });

  it('opens the dialog with the focus, over a backdrop', () => {
    service.openHtml(html, 'lg');
    expect(modal()!.className).toBe('modal fade in');
    expect(modal()!.style.zIndex).toBe('1050');
    expect(document.querySelector('.modal-dialog')!.className).toBe('modal-dialog modal-lg');
    expect(backdrop()!.className).toBe('modal-backdrop fade in');
    expect(document.body.classList.contains('modal-open')).toBe(true);
    expect(document.activeElement).toBe(modal());
  });

  it('closes as ui-bootstrap 0.12 did: the dialog after 300 ms, then the backdrop 150 ms later', () => {
    service.openHtml(html);
    (document.querySelector('.modal .close') as HTMLElement).click();

    expect(modal()!.className).toBe('modal fade');
    expect(backdrop()!.style.zIndex).toBe('1031');
    // A transition that ends does not shorten it.
    modal()!.dispatchEvent(new Event('transitionend'));
    jest.advanceTimersByTime(299);
    expect(modal()).not.toBeNull();
    expect(document.body.classList.contains('modal-open')).toBe(true);
    jest.advanceTimersByTime(1);
    expect(modal()).toBeNull();
    expect(document.body.classList.contains('modal-open')).toBe(false);
    expect(backdrop()!.className).toBe('modal-backdrop fade');
    jest.advanceTimersByTime(150);
    expect(backdrop()).toBeNull();
  });

  it('closes on Escape and on a click beside the dialog, not on a click inside it', () => {
    service.openHtml(html);
    document.querySelector('.modal-header')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(modal()!.classList.contains('in')).toBe(true);

    const outside = new MouseEvent('click', { bubbles: true, cancelable: true });
    const seen = jest.fn();
    document.addEventListener('click', seen);
    modal()!.dispatchEvent(outside);
    document.removeEventListener('click', seen);
    expect(modal()!.classList.contains('in')).toBe(false);
    expect(seen).not.toHaveBeenCalled();
    jest.advanceTimersByTime(450);

    service.openHtml(html);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(modal()!.classList.contains('in')).toBe(false);
  });

  it('fetches each fragment once', () => {
    service.open('/static/html/help.html');
    http.expectOne('/static/html/help.html').flush('<p>help</p>');
    expect(modal()!.textContent).toBe('help');
    service.close();
    jest.advanceTimersByTime(450);

    service.open('/static/html/help.html');
    http.expectNone('/static/html/help.html');
    expect(modal()!.textContent).toBe('help');
    http.verify();
  });

  describe('dialog semantics and keyboard', () => {
    const help = '<div class="modal-header"><button class="close" ng-click="close()">x</button><h4 class="modal-title">Object View</h4></div>' +
      '<div class="modal-body"><a href="#figure" id="to-figure">Figures</a><p id="figure">figures</p><button id="last">ok</button></div>';
    let opener: HTMLButtonElement;
    let root: HTMLElement;

    beforeEach(() => {
      resetInputModalityForTests();
      root = document.createElement('app-root');
      opener = document.createElement('button');
      opener.textContent = '?';
      root.appendChild(opener);
      document.body.appendChild(root);
      opener.focus();
      simulateInputForTests('key');
    });

    afterEach(() => {
      root.remove();
    });

    it('is a modal dialog named by its title, which has focus a moment after opening', () => {
      service.openHtml(help);
      expect(modal()!.getAttribute('role')).toBe('dialog');
      expect(modal()!.getAttribute('aria-modal')).toBe('true');
      jest.advanceTimersByTime(0);
      const title = document.querySelector('.modal .modal-title') as HTMLElement;
      expect(modal()!.getAttribute('aria-labelledby')).toBe(title.id);
      expect(title.id).toMatch(/^a11y-modal-title-\d+$/);
      expect(document.activeElement).toBe(title);
      expect(root.hasAttribute('inert')).toBe(true);
    });

    it('names embedded frames that have no title', () => {
      service.openHtml('<iframe src="about:blank"></iframe><iframe src="about:blank" title="Own"></iframe>');
      const frames = Array.from(document.querySelectorAll('.modal iframe'));
      expect(frames.map(f => f.getAttribute('title'))).toEqual(['Video (YouTube player)', 'Own']);
    });

    it('names content added right after openHtml() (as ClientPpiModalService does)', () => {
      service.openHtml('<app-client-ppi></app-client-ppi>');
      document.querySelector('.modal app-client-ppi')!.innerHTML = '<h4 class="modal-title">Client PPI</h4>';
      jest.advanceTimersByTime(0);
      const title = document.querySelector('.modal .modal-title') as HTMLElement;
      expect(modal()!.getAttribute('aria-labelledby')).toBe(title.id);
    });

    it('Tab wraps inside (past the invisible ends), Escape closes with the same timing and focus goes back at once', () => {
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      const last = document.getElementById('last') as HTMLElement;
      last.focus();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      last.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
      expect((document.activeElement as HTMLElement).className).toBe('close');
      expect(modal()!.querySelectorAll('[data-a11y-sentinel]').length).toBe(2);

      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(modal()!.classList.contains('in')).toBe(false);
      expect(document.activeElement).toBe(opener);
      expect(root.hasAttribute('inert')).toBe(false);
      jest.advanceTimersByTime(299);
      expect(modal()).not.toBeNull();
      jest.advanceTimersByTime(1);
      expect(modal()).toBeNull();
      jest.advanceTimersByTime(150);
      expect(backdrop()).toBeNull();
    });

    it('closed with the mouse, focus is not put back (as before)', () => {
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      const close = document.querySelector('.modal .close') as HTMLElement;
      simulateInputForTests('pointer', close);
      close.click();
      expect(document.activeElement).not.toBe(opener);
      expect(root.hasAttribute('inert')).toBe(false);
    });

    it('opened with the mouse and closed with Escape before any Tab: focus is not put back (no ring for a mouse user)', () => {
      simulateInputForTests('pointer', opener);
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      simulateInputForTests('key');
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(modal()!.classList.contains('in')).toBe(false);
      expect(document.activeElement).not.toBe(opener);
      expect(root.hasAttribute('inert')).toBe(false);
    });

    it('opened with the mouse, Tab pressed in it, then Escape: focus goes back to the opener', () => {
      simulateInputForTests('pointer', opener);
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      // Opened with the mouse: the page is made inert only when Tab is pressed in the dialog.
      expect(root.hasAttribute('inert')).toBe(false);
      simulateInputForTests('key');
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      expect(root.hasAttribute('inert')).toBe(true);
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(opener);
    });

    it('opened by a screen reader click (Chrome) after a mouse click, closed with Escape: focus goes back to the opener', () => {
      simulateInputForTests('pointer', root);
      opener.addEventListener('click', () => service.openHtml(help), { once: true });
      chromeScreenReaderClick(opener);
      jest.advanceTimersByTime(0);
      expect(document.activeElement).toBe(document.querySelector('.modal .modal-title'));
      expect(root.hasAttribute('inert')).toBe(true);
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(opener);
      expect(root.hasAttribute('inert')).toBe(false);
    });

    it('closed by a screen reader click on its close button: focus goes back to the opener', () => {
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      chromeScreenReaderClick(document.querySelector('.modal .close') as HTMLElement);
      expect(document.activeElement).toBe(opener);
      expect(root.hasAttribute('inert')).toBe(false);
    });

    it('a #name link inside, followed by a screen reader click, moves focus to its target', () => {
      (Element.prototype as any).scrollIntoView = jest.fn();
      if (typeof (window as any).CSS === 'undefined') {
        (window as any).CSS = { escape: (value: string) => value };
      }
      simulateInputForTests('pointer', root);
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      chromeScreenReaderClick(document.getElementById('to-figure') as HTMLElement);
      expect(document.activeElement).toBe(document.getElementById('figure'));
    });

    it('a #name link inside, followed from the keyboard, moves focus to its target', () => {
      (Element.prototype as any).scrollIntoView = jest.fn();
      // jsdom has no CSS.escape.
      if (typeof (window as any).CSS === 'undefined') {
        (window as any).CSS = { escape: (value: string) => value };
      }
      service.openHtml(help);
      jest.advanceTimersByTime(0);
      (document.getElementById('to-figure') as HTMLElement).click();
      const figure = document.getElementById('figure') as HTMLElement;
      expect(document.activeElement).toBe(figure);
      expect(figure.classList.contains('a11y-focus-target')).toBe(true);
    });
  });
});
