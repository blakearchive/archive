import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { BlakeDataService } from '../services/blake-data.service';
import { PressableDirective } from '../a11y/pressable.directive';
import { ClientPpiModalService } from './client-ppi.component';
import { ApplicationStateService } from '../services/application-state.service';
import { ShowmeComponent } from './showme.component';

describe('ShowmeComponent', () => {
  let appState: ApplicationStateService;
  let bds: any;
  let showme: ShowmeComponent;

  const l1 = { desc_id: 'l1.01', object_group: 'Letter 1', supplemental: null };
  const l2 = { desc_id: 'l1.02', object_group: 'Letter 1', supplemental: null };
  const m1 = { desc_id: 'l2.01', object_group: 'Letter 2', supplemental: null };

  beforeEach(() => {
    appState = new ApplicationStateService();
    bds = {
      work: { bad_id: 'thel', virtual: false },
      copy: { bad_id: 'thel.b', archive_copy_id: 'B', header: { filedesc: { titlestmt: { title: { '@reg': 'Book of Thel, The' } } } } },
      copyObjects: [l1, l2, m1],
      object: l1,
      setSelectedCopy: jest.fn(() => of(undefined)),
      changeObject: jest.fn(() => of(undefined))
    };
    const route: any = { params: of({ what: 'text', copyId: 'thel.b' }), snapshot: { queryParams: { descId: 'l1.02' } } };
    showme = new ShowmeComponent(route, bds, appState, { open: jest.fn() } as any);
    showme.ngOnInit();
  });

  afterEach(() => showme.ngOnDestroy());

  it('marks the window and loads the copy and object from the address', () => {
    expect(appState.getCurrentState().showmePage).toBe(true);
    expect(appState.getCurrentState().showmeType).toBe('text');
    expect(showme.what).toBe('text');
    expect(bds.setSelectedCopy).toHaveBeenCalledWith('thel.b', 'l1.02');
  });

  it('titles the window with the work and copy, "The" put first', () => {
    expect(showme.getOvpTitle()).toBe('The Book of Thel Copy B');
    bds.work = { bad_id: 'letters', virtual: true, title: 'Letters' };
    bds.copy = { bad_id: 'letters' };
    expect(showme.getOvpTitle()).toBe('Letter 1');
    bds.work = { bad_id: 'gravepd', virtual: true, title: 'Designs for The Grave' };
    bds.copy = { bad_id: 'gravepd' };
    expect(showme.getOvpTitle()).toBe('Designs for The Grave');
  });

  it('moves through the copy, or through the letter for the letters', () => {
    expect(showme.getPreviousObject()).toBe(false);
    expect(showme.getNextObject()).toBe(l2);
    bds.object = l2;
    expect(showme.getNextObject()).toBe(m1);
    bds.work = { bad_id: 'letters', virtual: true };
    expect(showme.getNextObject()).toBe(false);
    expect(showme.getPreviousObject()).toBe(l1);
    // a supplemental view moves from the object it belongs to
    bds.object = { desc_id: 'l1.01.s', supplemental: 'l1.01', object_group: 'Letter 1' };
    expect(showme.getNextObject()).toBe(l2);
  });

  it('gives no image address before the object is there', () => {
    expect(showme.imageSrc(undefined, '300')).toBeNull();
    expect(showme.imageSrc('thel.b.p1', '300')).toBe('/images/thel.b.p1.300.jpg');
  });

  it('sizes the true-size image only when the screen has been described', () => {
    document.cookie = 'clientPpi=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    bds.object = { physical_description: { objsize: { '#text': '15.24 x 10.16 cm.' } } };
    expect(showme.trueSize()).toBeUndefined();
    document.cookie = 'clientPpi=' + encodeURIComponent(JSON.stringify({ x: 1, y: 1, d: 1, ppi: 100 })) + ';path=/';
    const style = showme.trueSize()!;
    expect(style['height']).toBe('600px');
    expect(style['width']).toBe('400px');
    // the same object while nothing changes
    expect(showme.trueSize()).toBe(style);
    document.cookie = 'clientPpi=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });
});

describe('ShowmeComponent Previous and Next for keyboard users', () => {
  afterEach(() => (document.body.innerHTML = ''));

  function render() {
    const objects = [
      { desc_id: 'thel.b.illbk.01', supplemental: null },
      { desc_id: 'thel.b.illbk.02', supplemental: null },
      { desc_id: 'thel.b.illbk.03', supplemental: null }
    ];
    const bds: any = {
      work: { bad_id: 'thel', virtual: false },
      copy: { bad_id: 'thel.b', archive_copy_id: 'B', header: { filedesc: { titlestmt: { title: { '@reg': 'Book of Thel, The' } } } } },
      copyObjects: objects,
      object: objects[1],
      setSelectedCopy: jest.fn(() => of(undefined)),
      changeObject: jest.fn(() => of(undefined))
    };
    const route: any = { params: of({ what: 'enlargement', copyId: 'thel.b' }), snapshot: { queryParams: { descId: 'thel.b.illbk.02' } } };
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: route },
        { provide: BlakeDataService, useValue: bds },
        { provide: ApplicationStateService, useValue: new ApplicationStateService() },
        { provide: ClientPpiModalService, useValue: { open: jest.fn() } }
      ]
    });
    TestBed.overrideComponent(ShowmeComponent, {
      set: { imports: [CommonModule, PressableDirective], schemas: [CUSTOM_ELEMENTS_SCHEMA] }
    });
    const fixture = TestBed.createComponent(ShowmeComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { fixture, bds, el: fixture.nativeElement as HTMLElement, objects };
  }

  it('Previous and Next, at the top and at the bottom, are buttons in the Tab order', () => {
    const { el } = render();
    const links = Array.from(el.querySelectorAll('.showme-nav a')) as HTMLElement[];
    expect(links.map(a => a.textContent!.trim())).toEqual(['Previous', 'Next', 'Previous', 'Next']);
    links.forEach(a => {
      expect(a.getAttribute('role')).toBe('button');
      expect(a.getAttribute('tabindex')).toBe('0');
      expect(a.hasAttribute('href')).toBe(false);
    });
  });

  it('Enter on Next and Space on Previous move to that object', () => {
    const { el, bds, objects } = render();
    const [previous, next] = Array.from(el.querySelectorAll('.showme-nav a')) as HTMLElement[];
    next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(bds.changeObject).toHaveBeenCalledWith(objects[2]);
    previous.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    previous.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    expect(bds.changeObject).toHaveBeenCalledWith(objects[0]);
  });
});
