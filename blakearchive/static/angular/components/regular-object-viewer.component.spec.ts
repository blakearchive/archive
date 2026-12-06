import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { RegularObjectViewerComponent } from './regular-object-viewer.component';

describe('RegularObjectViewerComponent (keyboard and screen readers)', () => {
  let bds: any;
  let ovs: any;

  beforeEach(async () => {
    bds = {
      work: { virtual: false, medium: 'illbk' },
      copy: { bad_id: 'thel.b' },
      object: { desc_id: 'thel.b.illbk.02', dbi: 'thel.b.p2', title: 'THE BOOK of THEL', full_object_id: 'Object 2 (Bentley 2)', physical_description: { objsize: { '#text': '15.5 x 10.7 cm' } } }
    };
    ovs = { userestrictOpen: jest.fn(), getNextObject: () => false, getPreviousObject: () => false, changeObject: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [RegularObjectViewerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds }, { provide: ObjectViewerService, useValue: ovs }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
  });

  function render() {
    const fixture = TestBed.createComponent(RegularObjectViewerComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    return { fixture, $ };
  }

  it('the copyright sign is a Tab stop named "Use restriction" that opens a dialog with Enter', () => {
    const { $ } = render();
    const c = $('.object-subtitle a');
    expect(c.textContent).toBe('©');
    expect(c.getAttribute('role')).toBe('button');
    expect(c.getAttribute('tabindex')).toBe('0');
    expect(c.getAttribute('aria-label')).toBe('Use restriction');
    expect(c.getAttribute('aria-haspopup')).toBe('dialog');
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(ovs.userestrictOpen).toHaveBeenCalledWith(bds.copy, bds.object);
  });

  it('the image names the object and says the link opens the full-size image in a new tab', () => {
    const { fixture, $ } = render();
    const img = $('a.object-img-container img');
    expect(img.getAttribute('alt')).toBe('THE BOOK of THEL, Object 2 (Bentley 2) (full-size image, opens in a new tab)');
    // No object yet: no alt text (and no image).
    bds.object = undefined;
    fixture.detectChanges();
    expect(img.hasAttribute('alt')).toBe(false);
  });

  it('the image is marked for Magnify from the keyboard', () => {
    const { $ } = render();
    expect($('a.object-img-container img').hasAttribute('magnify-keyboard')).toBe(true);
  });
});
