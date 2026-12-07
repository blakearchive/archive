import { of } from 'rxjs';
import { LightboxComponent } from './lightbox.component';

// fabric.js draws on a real <canvas>, which the test environment does not
// have. This stand-in keeps what the component asks of it: a list of objects,
// one active object, event handlers, and images with a size and a position.
jest.mock('fabric', () => {
  class FakeImage {
    top = 0;
    left = 0;
    scaleX = 1;
    scaleY = 1;
    canvas: any = null;
    alt: any;
    lockUniScaling: any;

    constructor(public src: string, public width: number, public height: number) {}

    scaleToWidth(width: number) { this.scaleX = this.scaleY = width / this.width; }
    set(values: any) { Object.assign(this, values); return this; }
    center() { return this; }
    getSrc() { return 'http://localhost' + this.src; }
    bringToFront() { this.canvas.objects.splice(this.canvas.objects.indexOf(this), 1); this.canvas.objects.push(this); }
    remove() { this.canvas.objects.splice(this.canvas.objects.indexOf(this), 1); this.canvas.active = null; }
  }

  class FakeCanvas {
    objects: any[] = [];
    active: any = null;
    handlers: { [name: string]: Array<(evt?: any) => void> } = {};
    width = 0;
    height = 0;
    selection = true;
    backgroundColor = '';

    constructor(public element: any) {}

    on(name: string, handler: (evt?: any) => void) { (this.handlers[name] = this.handlers[name] || []).push(handler); }
    fire(name: string, evt?: any) { (this.handlers[name] || []).forEach(handler => handler(evt)); }
    add(object: any) { object.canvas = this; this.objects.push(object); }
    getObjects() { return this.objects; }
    getActiveObject() { return this.active; }
    setBackgroundColor(color: string) { this.backgroundColor = color; }
    setWidth(width: number) { this.width = width; }
    setHeight(height: number) { this.height = height; }
    calcOffset() {}
    renderAll() {}
    dispose() {}
    toDatalessJSON(extra: string[]) { return { objects: this.objects.map(o => ({ src: o.getSrc(), alt: o.alt })), extra }; }
    loadFromJSON = jest.fn();
  }

  // The size of each test image: thel.<width>x<height>.jpg
  const fromURL = (url: string, callback: (image: any) => void) => {
    const size = /(\d+)x(\d+)/.exec(url) || ['', '100', '100'];
    callback(new FakeImage(url, Number(size[1]), Number(size[2])));
  };

  return { fabric: { Canvas: FakeCanvas, Image: Object.assign(FakeImage, { fromURL }), Object: { prototype: {} } } };
});

describe('LightboxComponent', () => {
  let component: LightboxComponent;
  let lightbox: any;
  let modal: any;
  let cartItems: any[];
  let cropButton: HTMLElement;
  let trashButton: HTMLElement;
  let caption: HTMLElement;
  let saver: HTMLAnchorElement;
  let loadFile: HTMLInputElement;

  const item = (n: number, size = '500x1000') => ({ id: n, url: `/images/thel.${n}.${size}.jpg`, title: 'The Book of Thel', caption: 'Copy B, Object ' + n });

  /** Builds the component around stand-ins for the elements of its template and starts it. */
  const start = () => {
    lightbox = {
      listCartItems: jest.fn(() => of(cartItems)),
      getCroppedImage: jest.fn(() => of({ id: 1, url: 'data:image/png;base64,400x200', fullCaption: 'The Book of Thel: Copy B, Object 1' })),
      setImageToCrop: jest.fn(() => of(undefined))
    };
    modal = { open: jest.fn() };
    const sanitizer = { sanitize: (context: any, html: string) => html.replace(/<script.*?<\/script>/g, '') };
    const zone = { runOutsideAngular: (work: () => any) => work() };

    component = new LightboxComponent(lightbox, modal, sanitizer as any, zone as any);
    cropButton = document.createElement('a');
    trashButton = document.createElement('a');
    caption = document.createElement('div');
    saver = document.createElement('a');
    loadFile = document.createElement('input');
    Object.assign(component as any, {
      canvasElement: { nativeElement: document.createElement('canvas') },
      cropButton: { nativeElement: cropButton },
      trashButton: { nativeElement: trashButton },
      caption: { nativeElement: caption },
      saver: { nativeElement: saver },
      loadFile: { nativeElement: loadFile }
    });
    component.ngAfterViewInit();
  };

  const select = (object: any) => {
    component.canvas.active = object;
    component.canvas.fire('object:selected');
    component.canvas.fire('mouse:up');
  };

  const storageEvent = (key: string, newValue: string | null, oldValue: string | null = null) => {
    const event: any = new Event('storage');
    Object.assign(event, { key, newValue, oldValue });
    window.dispatchEvent(event);
  };

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { value: 1400, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
    cartItems = [];
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('makes a white canvas the size of the window, with a new id', () => {
    start();

    expect(component.canvas.width).toBe(1400);
    expect(component.canvas.height).toBe(900);
    expect(component.canvas.backgroundColor).toBe('#ffffff');
    expect(component.canvas.selection).toBe(false);
    expect(/^fabric-canvas-\d+$/.test(component.canvas.element.id)).toBe(true);
    expect(component.canvas.getObjects().length).toBe(0);
  });

  it('gives the images a width that lets up to four fill the window with room for one more', () => {
    start();

    expect(component.determineLoadingWidth(0, 1400)).toBe(700);
    expect(component.determineLoadingWidth(1, 1400)).toBe(700);
    expect(component.determineLoadingWidth(3, 1400)).toBe(350);
    expect(component.determineLoadingWidth(4, 1400)).toBe(280);
    expect(component.determineLoadingWidth(12, 1400)).toBe(280);
  });

  it('lays the collected images out in rows of five', () => {
    cartItems = [1, 2, 3, 4, 5, 6, 7].map(n => item(n));
    start();

    const placed = component.canvas.getObjects().map((o: any) => [o.left, o.top, o.scaleX, o.alt, o.lockUniScaling]);
    // 1400 / 5 = 280 wide; 500 x 1000 images are 560 high at that width
    expect(placed[0]).toEqual([0, 0, 0.56, 'The Book of Thel: Copy B, Object 1', true]);
    expect(placed[4]).toEqual([1120, 0, 0.56, 'The Book of Thel: Copy B, Object 5', true]);
    expect(placed[5]).toEqual([0, 560, 0.56, 'The Book of Thel: Copy B, Object 6', true]);
    expect(placed[6]).toEqual([280, 560, 0.56, 'The Book of Thel: Copy B, Object 7', true]);
  });

  it('makes a row as high as the tallest image so far', () => {
    cartItems = [item(1, '1000x1000'), item(2, '500x2000'), item(3), item(4), item(5), item(6)];
    start();

    expect(component.maxHeight).toBe(1120);
    expect(component.canvas.getObjects()[5].top).toBe(1120);
  });

  it('shows an image added in the main window while the lightbox is open', () => {
    cartItems = [item(1)];
    start();

    cartItems = [item(1), item(2, '800x1200')];
    storageEvent('cart-item-added', '2', '1');

    const objects = component.canvas.getObjects();
    expect(objects.length).toBe(2);
    expect(objects[1].alt).toBe('The Book of Thel: Copy B, Object 2');
    expect([objects[1].left, objects[1].top]).toEqual([0, 0]);
    expect(objects[1].scaleX * objects[1].width).toBe(400); // 1400 / 3.5
    expect(objects[1].lockUniScaling).toBe(true);
  });

  it('shows the image the cropper sends back', () => {
    start();

    storageEvent('image-cropped-indicator', '1700000000001', '1700000000000');

    const objects = component.canvas.getObjects();
    expect(objects.length).toBe(1);
    expect(objects[0].src).toBe('data:image/png;base64,400x200');
    expect(objects[0].alt).toBe('The Book of Thel: Copy B, Object 1');
  });

  it('ignores what other parts of the site keep in localStorage', () => {
    start();

    storageEvent('something-else', '1');
    storageEvent('cart-item-added', null, '5');
    storageEvent('image-cropped-indicator', '7', '7');

    expect(component.canvas.getObjects().length).toBe(0);
    expect(lightbox.listCartItems).toHaveBeenCalledTimes(1);
    expect(lightbox.getCroppedImage).not.toHaveBeenCalled();
  });

  it('stops listening to the other windows when it is destroyed', () => {
    start();
    component.ngOnDestroy();

    storageEvent('image-cropped-indicator', '2', '1');

    expect(lightbox.getCroppedImage).not.toHaveBeenCalled();
    expect(window.onbeforeunload).toBeNull();
  });

  it('enables the crop and remove buttons for a selected image and brings it to the front', () => {
    cartItems = [item(1), item(2)];
    start();
    const [first, second] = component.canvas.getObjects();

    // as on the AngularJS page, the buttons only look disabled after a click that selects nothing
    expect(cropButton.classList.contains('disabled')).toBe(false);
    component.canvas.fire('mouse:up');
    expect(cropButton.classList.contains('disabled')).toBe(true);
    expect(trashButton.classList.contains('disabled')).toBe(true);
    // B14: screen readers are told the same (aria-disabled follows the class)
    expect(cropButton.getAttribute('aria-disabled')).toBe('true');
    expect(trashButton.getAttribute('aria-disabled')).toBe('true');

    select(first);
    expect(cropButton.classList.contains('disabled')).toBe(false);
    expect(trashButton.classList.contains('disabled')).toBe(false);
    expect(cropButton.hasAttribute('aria-disabled')).toBe(false);
    expect(trashButton.hasAttribute('aria-disabled')).toBe(false);
    expect(component.canvas.getObjects()).toEqual([second, first]);
  });

  it('shows the caption of the image under the mouse, without anything that could run', () => {
    cartItems = [{ id: 1, url: '/images/a.100x100.jpg', title: 'The Book of <i>Thel</i><script>alert(1)</script>', caption: 'Object 1' }];
    start();
    const image = component.canvas.getObjects()[0];

    component.canvas.fire('mouse:over', { target: image });
    expect(caption.innerHTML).toBe('The Book of <i>Thel</i>: Object 1');
    expect(caption.style.display).toBe('block');
    expect(component.focusedImage).toBe(image);

    component.canvas.fire('mouse:out', { target: image });
    expect(caption.style.display).toBe('none');
    expect(component.focusedImage).toBeNull();

    // moving over the empty canvas changes nothing
    component.canvas.fire('mouse:over', { target: undefined });
    expect(caption.style.display).toBe('none');
  });

  it('hands the selected image to the cropper window', () => {
    cartItems = [item(1)];
    start();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);

    component.cropButtonClicked();
    expect(lightbox.setImageToCrop).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();

    select(component.canvas.getObjects()[0]);
    component.cropButtonClicked();
    expect(lightbox.setImageToCrop).toHaveBeenCalledWith({
      url: 'http://localhost/images/thel.1.500x1000.jpg',
      fullCaption: 'The Book of Thel: Copy B, Object 1'
    });
    expect(open).toHaveBeenCalledWith('/cropper/crop', '_blank', 'toolbar=no,scrollbars=yes,resizable=yes,width=1200,height=800');
    open.mockRestore();
  });

  it('removes the selected image from the canvas only', () => {
    cartItems = [item(1), item(2)];
    start();

    component.trashButtonClicked();
    expect(component.canvas.getObjects().length).toBe(2);

    select(component.canvas.getObjects()[0]);
    component.trashButtonClicked();
    expect(component.canvas.getObjects().map((o: any) => o.alt)).toEqual(['The Book of Thel: Copy B, Object 2']);
    expect(trashButton.classList.contains('disabled')).toBe(true);
    expect(cropButton.classList.contains('disabled')).toBe(true);
  });

  it('saves the arrangement, captions included, as lightbox.json', () => {
    cartItems = [item(1)];
    start();
    const clicked = jest.spyOn(saver, 'click').mockImplementation(() => undefined);

    component.saveButtonClicked();

    expect(saver.getAttribute('download')).toBe('lightbox.json');
    const href = saver.getAttribute('href') || '';
    expect(href.startsWith('data:text/json;charset=utf-8,')).toBe(true);
    expect(JSON.parse(decodeURIComponent(href.slice('data:text/json;charset=utf-8,'.length)))).toEqual({
      objects: [{ src: 'http://localhost/images/thel.1.500x1000.jpg', alt: 'The Book of Thel: Copy B, Object 1' }],
      extra: ['alt']
    });
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('opens the file dialog and the help', () => {
    start();
    const clicked = jest.spyOn(loadFile, 'click').mockImplementation(() => undefined);

    component.loadButtonClicked();
    expect(clicked).toHaveBeenCalledTimes(1);

    component.helpButtonClicked();
    expect(modal.open).toHaveBeenCalledWith('/static/html/help-lightbox.html');
  });

  describe('loading a file', () => {
    /**
     * Chooses a file with the given text in the hidden input and waits until
     * it has been read. Returns what the component's 'load' listener threw
     * (jsdom would only report it on the console).
     */
    const choose = async (text: string) => {
      Object.defineProperty(loadFile, 'files', { value: [new File([text], 'lightbox.json')], configurable: true });
      const thrown: any[] = [];
      const addListener = FileReader.prototype.addEventListener;
      const listen = jest.spyOn(FileReader.prototype, 'addEventListener').mockImplementation(function (this: FileReader, type: string, listener: any, options?: any) {
        const watched = (event: Event) => {
          try {
            listener(event);
          } catch (error) {
            thrown.push(error);
          }
        };
        return addListener.call(this, type, watched, options);
      });
      const read = new Promise<void>(resolve => {
        const readAsText = FileReader.prototype.readAsText;
        jest.spyOn(FileReader.prototype, 'readAsText').mockImplementationOnce(function (this: FileReader, blob: Blob) {
          addListener.call(this, 'loadend', () => setTimeout(resolve));
          return readAsText.call(this, blob);
        });
      });
      component.loadFileSelected();
      listen.mockRestore();
      await read;
      return thrown;
    };

    const saved = {
      objects: [{
        type: 'image', originX: 'left', originY: 'top', left: 280, top: 0, width: 500, height: 1000, fill: 'rgb(0,0,0)',
        stroke: null, strokeWidth: 0, strokeDashArray: null, strokeLineCap: 'butt', strokeLineJoin: 'miter', strokeMiterLimit: 10,
        scaleX: 0.56, scaleY: 0.56, angle: 30, flipX: true, flipY: false, opacity: 1, shadow: null, visible: true, clipTo: null,
        backgroundColor: '', fillRule: 'nonzero', globalCompositeOperation: 'source-over', transformMatrix: null, skewX: 0, skewY: 0,
        crossOrigin: '', alignX: 'none', alignY: 'none', meetOrSlice: 'meet', alt: 'The Book of Thel: Copy B, Object 1',
        src: 'https://www.blakearchive.org/images/thel.b.p1.100.jpg', filters: [], resizeFilters: []
      }],
      background: '#ffffff'
    };

    it('hands fabric the arrangement rebuilt from plain values, and the reviver still locks the proportions', async () => {
      start();
      await choose(JSON.stringify(saved));

      const load = component.canvas.loadFromJSON;
      expect(load).toHaveBeenCalledTimes(1);
      const [arrangement, done, reviver] = load.mock.calls[0];
      expect(typeof arrangement).toBe('object');
      expect(arrangement).toEqual({
        objects: [{
          type: 'image', originX: 'left', originY: 'top', left: 280, top: 0, width: 500, height: 1000, fill: 'rgb(0,0,0)',
          strokeWidth: 0, strokeMiterLimit: 10, scaleX: 0.56, scaleY: 0.56, angle: 30, flipX: true, flipY: false, opacity: 1,
          visible: true, backgroundColor: '', skewX: 0, skewY: 0, alt: 'The Book of Thel: Copy B, Object 1',
          src: 'https://www.blakearchive.org/images/thel.b.p1.100.jpg'
        }],
        background: '#ffffff'
      });
      expect(typeof done).toBe('function');
      const image: any = {};
      reviver(arrangement.objects[0], image);
      expect(image.lockUniScaling).toBe(true);
    });

    it('still places the other images when one image of the file cannot be loaded', async () => {
      start();
      const gone = { ...saved.objects[0], src: 'https://gone.example/a.jpg', left: 10 };
      const third = { ...saved.objects[0], src: '/images/thel.b.p2.100.jpg', left: 20 };
      await choose(JSON.stringify({ objects: [saved.objects[0], gone, third] }));
      const [arrangement, , reviver] = component.canvas.loadFromJSON.mock.calls[0];
      expect(arrangement.objects.length).toBe(3);

      // fabric 1.7.22 calls the reviver with no object, and an error, for an image it could not load.
      expect(() => reviver(arrangement.objects[1], null, true)).not.toThrow();

      // The real fabric.util.enlivenObjects, which loadFromJSON runs, with the loading of images
      // replaced: the second address fails. Before, the reviver threw there and fabric never
      // finished, so none of the file's images were shown.
      const noContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      const realFabric: any = jest.requireActual('fabric').fabric;
      noContext.mockRestore();
      const loadImage = jest.spyOn(realFabric.util, 'loadImage').mockImplementation((...args: any[]) => {
        const [url, callback] = args;
        if (String(url).indexOf('gone.example') > -1) {
          callback(null, true);
          return;
        }
        const img = document.createElement('img');
        img.src = url;
        img.width = 500;
        img.height = 1000;
        callback(img);
      });
      const finished = jest.fn();
      realFabric.util.enlivenObjects(arrangement.objects, finished, null, reviver);
      loadImage.mockRestore();

      expect(finished).toHaveBeenCalledTimes(1);
      const built = finished.mock.calls[0][0];
      expect(built.length).toBe(3);
      expect(1 in built).toBe(false);
      expect([built[0].left, built[2].left]).toEqual([280, 20]);
      expect([built[0].lockUniScaling, built[2].lockUniScaling]).toEqual([true, true]);
    });

    it('never hands fabric clipTo or a pattern from the file', async () => {
      start();
      const evil = 'function(ctx){alert(document.domain)}';
      await choose(JSON.stringify({
        objects: [
          { type: 'rect', width: 10, height: 10, clipTo: evil },
          { ...saved.objects[0], clipTo: evil, fill: { source: evil } }
        ],
        clipTo: evil,
        backgroundImage: { type: 'image', src: '/a.jpg', clipTo: evil },
        overlayImage: { type: 'image', src: '/a.jpg', fill: { source: evil } }
      }));

      const arrangement = component.canvas.loadFromJSON.mock.calls[0][0];
      expect(Object.keys(arrangement)).toEqual(['objects']);
      expect(arrangement.objects.length).toBe(1);
      expect(JSON.stringify(arrangement)).not.toContain('clipTo');
      expect(JSON.stringify(arrangement)).not.toContain('source');
      expect(arrangement.objects[0].fill).toBeUndefined();
    });

    it('leaves the canvas alone, and throws nothing, for a file that is not a lightbox file', async () => {
      start();
      for (const text of ['not json', '[]', '{}', '{"objects": 5}', '', 'null']) {
        expect([text, await choose(text)]).toEqual([text, []]);
      }
      expect(component.canvas.loadFromJSON).not.toHaveBeenCalled();
    });
  });

  it('asks before the page is left once something has been selected or changed', () => {
    jest.useFakeTimers();
    cartItems = [item(1)];
    start();
    const leaving = () => (window.onbeforeunload as any)({});

    expect(leaving()).toBeUndefined();
    select(component.canvas.getObjects()[0]);
    jest.runAllTimers();
    expect(leaving()).toContain('unsaved changes');
    jest.useRealTimers();
  });
});
