import { of } from 'rxjs';
import { CropperComponent } from './cropper.component';

describe('CropperComponent', () => {
  let component: CropperComponent;
  let lightbox: any;
  let image: HTMLImageElement;
  let created: any[];

  /** Stands in for Cropper.js, which html/lightbox.html loads into the page. */
  class FakeCropper {
    zoomTo = jest.fn();
    destroy = jest.fn();
    getCroppedCanvas = jest.fn(() => ({ toDataURL: () => 'data:image/png;base64,CROPPED' }));

    constructor(public element: HTMLImageElement, public options: any) {
      created.push(this);
    }
  }

  const start = (imageToCrop: any = { id: 1, url: '/images/thel.b.p2.300.jpg', fullCaption: 'The Book of Thel: Copy B, Object 2' }) => {
    lightbox = {
      getImageToCrop: jest.fn(() => of(imageToCrop)),
      setCroppedImage: jest.fn(() => of(undefined))
    };
    const zone = { runOutsideAngular: (work: () => any) => work() };
    component = new CropperComponent(lightbox, zone as any);
    image = document.createElement('img');
    (component as any).imageElement = { nativeElement: image };
    component.ngOnInit();
  };

  beforeEach(() => {
    created = [];
    (window as any).Cropper = FakeCropper;
    (window.localStorage.setItem as jest.Mock).mockClear();
  });

  afterEach(() => {
    component.ngOnDestroy();
    delete (window as any).Cropper;
  });

  it('takes the image to crop from the database', () => {
    start();

    expect(component.imageToCrop).toBe('/images/thel.b.p2.300.jpg');
    expect(component.imageToCropCaption).toBe('The Book of Thel: Copy B, Object 2');
    expect(created.length).toBe(0); // not before the image has loaded
  });

  it('shows no image when the window was not opened from the lightbox', () => {
    start(null);

    expect(component.imageToCrop).toBeNull();
    component.cropButtonClicked();
    expect(lightbox.setCroppedImage).not.toHaveBeenCalled();
  });

  it('starts Cropper.js once, when the image has loaded', () => {
    start();

    component.init();
    component.init();

    expect(created.length).toBe(1);
    expect(created[0].element).toBe(image);
    expect(created[0].options.viewMode).toBe(0);
    expect(created[0].options.autoCropArea).toBe(0.4);
    expect(created[0].options.dragMode).toBe('move');
    expect(created[0].options.checkOrientation).toBe(false);
  });

  it('does not let the image be enlarged beyond its own size', () => {
    start();
    component.init();
    const zoom = created[0].options.zoom;

    const smaller = { detail: { ratio: 0.8 }, preventDefault: jest.fn() };
    zoom(smaller);
    expect(smaller.preventDefault).not.toHaveBeenCalled();
    expect(created[0].zoomTo).not.toHaveBeenCalled();

    const larger = { detail: { ratio: 1.3 }, preventDefault: jest.fn() };
    zoom(larger);
    expect(larger.preventDefault).toHaveBeenCalledTimes(1);
    expect(created[0].zoomTo).toHaveBeenCalledWith(1.0);
  });

  it('hands the cropped image, with the caption of the original, back to the lightbox', () => {
    start();
    component.init();

    component.cropButtonClicked();

    expect(lightbox.setCroppedImage).toHaveBeenCalledWith(
      { id: 1, fullCaption: 'The Book of Thel: Copy B, Object 2', url: 'data:image/png;base64,CROPPED' },
      window
    );
    const signal = (window.localStorage.setItem as jest.Mock).mock.calls[0];
    expect(signal[0]).toBe('image-cropped-indicator');
    expect(/^\d+$/.test(signal[1])).toBe(true);
  });

  it('does nothing while Cropper.js has not been loaded', () => {
    delete (window as any).Cropper;
    start();

    component.init();
    component.cropButtonClicked();

    expect(component.cropper).toBeUndefined();
    expect(lightbox.setCroppedImage).not.toHaveBeenCalled();
  });
});
