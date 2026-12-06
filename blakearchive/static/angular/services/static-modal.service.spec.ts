import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { StaticModalService } from './static-modal.service';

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
});
