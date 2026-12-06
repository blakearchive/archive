import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { ObjectEditButtonsComponent } from './object-edit-buttons.component';

describe('ObjectEditButtonsComponent (keyboard and screen readers)', () => {
  let bds: any;
  let lightbox: any;
  let announce: jest.SpyInstance;

  beforeEach(async () => {
    bds = {
      copy: { bad_id: 'thel.b' },
      object: { desc_id: 'thel.b.illbk.02', dbi: 'thel.b.p2', supplemental_objects: [{ desc_id: 's' }] }
    };
    lightbox = { addToCart: jest.fn(() => of({})), listCartItems: jest.fn(() => of([1, 2])) };
    await TestBed.configureTestingModule({
      imports: [ObjectEditButtonsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: LightboxService, useValue: lightbox },
        { provide: WorkTitleService, useValue: { getFullTitle: () => 'T', getCaptionFromGallery: () => 'C' } }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
    announce = jest.spyOn(TestBed.inject(AnnouncerService), 'announce').mockImplementation(() => {});
    document.cookie = 'clientPpi=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  function render() {
    const fixture = TestBed.createComponent(ObjectEditButtonsComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    return { fixture, $ };
  }

  it('the toggles say whether they are on (aria-pressed), and follow the state', () => {
    const { fixture, $ } = render();
    expect($('button.zoom').getAttribute('aria-pressed')).toBe('false');
    expect($('button.show-transcription').getAttribute('aria-pressed')).toBe('false');
    expect($('button.show-supplemental').getAttribute('aria-pressed')).toBe('false');
    expect($('button.show-supplemental').getAttribute('aria-controls')).toBe('suppImages');
    $('button.zoom').click();
    $('button.show-transcription').click();
    $('button.show-supplemental').click();
    fixture.detectChanges();
    expect($('button.zoom').getAttribute('aria-pressed')).toBe('true');
    expect($('button.show-transcription').getAttribute('aria-pressed')).toBe('true');
    expect($('button.show-supplemental').getAttribute('aria-pressed')).toBe('true');
  });

  it('names: Rotate image; Enlargement says it opens a new window; True Size says it opens a dialog first', () => {
    const { $ } = render();
    expect($('button.rotate').getAttribute('aria-label')).toBe('Rotate image');
    expect($('button.new-window').getAttribute('aria-label')).toBe('Enlargement (opens in a new window)');
    expect($('button.true-size').getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('Rotate and Add To Lightbox are announced', () => {
    const { $ } = render();
    $('button.rotate').click();
    expect(announce).toHaveBeenCalledWith('Image rotated to 90 degrees');
    $('button.add-lightbox').click();
    expect(lightbox.addToCart).toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith('Added to Lightbox');
  });
});
