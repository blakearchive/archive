import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LightboxService } from '../services/lightbox.service';
import { StaticModalService } from '../services/static-modal.service';
import { CropperComponent } from './cropper.component';
import { LightboxComponent } from './lightbox.component';

// B14: the lightbox's and the cropper's buttons for the keyboard and screen readers.
describe('lightbox and cropper buttons (rendered)', () => {
  let service: any;

  beforeEach(async () => {
    service = {
      listCartItems: jest.fn(() => of([])),
      getCroppedImage: jest.fn(() => of(null)),
      getImageToCrop: jest.fn(() => of(null)),
      setImageToCrop: jest.fn(() => of(undefined))
    };
    await TestBed.configureTestingModule({
      imports: [LightboxComponent, CropperComponent],
      providers: [{ provide: LightboxService, useValue: service }, { provide: StaticModalService, useValue: { open: jest.fn() } }]
    }).compileComponents();
  });

  it('the lightbox buttons are named buttons; Space presses them', () => {
    // The canvas (fabric.js) is not started: jsdom has no 2D context. Only the template is read here.
    jest.spyOn(LightboxComponent.prototype, 'ngAfterViewInit').mockImplementation(() => {});
    const fixture = TestBed.createComponent(LightboxComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    const names = ['#lb-crop-btn', '#lb-trash-btn', '#lb-save-btn', '#lb-load-btn'].map(id => [$(id).getAttribute('role'), $(id).getAttribute('aria-label')]);
    expect(names).toEqual([
      ['button', 'Crop the selected image'], ['button', 'Remove the selected image'],
      ['button', 'Save the lightbox session'], ['button', 'Restore a lightbox session']]);
    expect($('#lb-help').getAttribute('aria-label')).toBe('Help');
    const load = jest.spyOn(fixture.componentInstance, 'loadButtonClicked').mockImplementation(() => {});
    const button = $('#lb-load-btn');
    button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    button.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    expect(load).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('the cropper button is a named button; the image gets alt text only once there is one', () => {
    const fixture = TestBed.createComponent(CropperComponent);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    expect($('#lb-crop-btn').getAttribute('role')).toBe('button');
    expect($('#lb-crop-btn').getAttribute('aria-label')).toBe('Execute the crop');
    // No image yet: no alt (an <img> without src would draw its alt text).
    expect($('#image').hasAttribute('alt')).toBe(false);
    fixture.componentInstance.imageToCrop = '/images/a.300.jpg';
    fixture.detectChanges();
    expect($('#image').getAttribute('alt')).toBe('Image to crop');
    fixture.destroy();
  });
});
