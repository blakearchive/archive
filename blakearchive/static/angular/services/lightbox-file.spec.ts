import { readLightboxFile } from './lightbox-file';

// The real fabric.js 1.7.22, without a canvas: while it loads it asks the
// browser for a 2D context, which jsdom does not have (and would say so on
// the console), so the question is answered "none" here.
const noContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
const fabric: any = require('fabric').fabric;
noContext.mockRestore();

/** Every key and value in a value, however deep. */
const walk = (value: any, visit: (key: string, value: any) => void) => {
  if (value && typeof value === 'object') {
    Reflect.ownKeys(value).forEach(key => {
      const v = value[key as any];
      visit(String(key), v);
      walk(v, visit);
    });
  }
};

const evil = 'function(ctx){ globalThis.ran = true }';

describe('readLightboxFile', () => {
  // ---------------------------------------------------------------
  // A file written by the Save button loads to the same picture
  // ---------------------------------------------------------------
  describe('with a file written by the Save button', () => {
    /** An <img> as fabric.Image.fromURL makes one (jsdom does not load it; it only keeps the address and size). */
    const element = (src: string, width = 500, height = 1000) => {
      const img = document.createElement('img');
      img.src = src;
      img.width = width;
      img.height = height;
      return img;
    };

    /**
     * The images as the lightbox puts them on its canvas (addImageMyWay,
     * addImageOnTheFly), then moved, resized, turned and flipped as a visitor can.
     */
    const lightboxImages = () => {
      const first = new fabric.Image(element('https://www.blakearchive.org/images/thel.b.p1.100.jpg'));
      first.top = 0;
      first.left = 280;
      first.scaleToWidth(280);
      first.lockUniScaling = true;
      first.set({ alt: 'The Book of <i>Thel</i>: Copy B, Object 1' });

      const second = new fabric.Image(element('http://www.blakearchive.org/images/songsie.aa.p5.100.jpg', 640, 480));
      second.scaleToWidth(1400 / 3.5);
      second.lockUniScaling = true;
      second.center();
      second.set({ alt: 'Songs of Innocence and of Experience: Copy AA, Object 5' });
      // what the visitor does with the mouse
      second.set({ left: 123.456, top: 78.9, angle: 33.3, flipX: true, flipY: true, scaleX: 0.75, scaleY: 0.75 });

      // a cropped image comes back from the cropper as a data: URL
      const cropped = new fabric.Image(element('data:image/png;base64,iVBORw0KGgo=', 120, 90));
      cropped.scaleToWidth(400);
      cropped.set({ alt: 'Cropped: Object 7', angle: -12 });

      return [first, second, cropped];
    };

    /**
     * The text of lightbox.json as saveButtonClicked() writes it:
     * JSON.stringify(canvas.toDatalessJSON(['alt'])), run with fabric's own
     * StaticCanvas code over a canvas that holds the images and the lightbox's
     * white background (jsdom has no 2D context, so no real canvas is made).
     */
    const savedFile = (images: any[]) => {
      const canvas = Object.create(fabric.StaticCanvas.prototype);
      canvas._objects = images;
      canvas.backgroundColor = '#ffffff';
      canvas.includeDefaultValues = true;
      return JSON.stringify(canvas.toDatalessJSON(['alt']));
    };

    /** Builds fabric objects from a list as loadFromJSON does (enlivenObjects), with the lightbox's reviver. */
    const enliven = (objects: any[]) => {
      const loadImage = jest.spyOn(fabric.util, 'loadImage').mockImplementation((...args: any[]) => {
        const [url, callback] = args;
        callback(element(url));
      });
      let result: any[] = [];
      fabric.util.enlivenObjects(objects, (enlivened: any[]) => (result = enlivened), null, (o: any, object: any) => {
        object.lockUniScaling = true;
      });
      loadImage.mockRestore();
      return result;
    };

    // What fabric's Object.toObject and Image.toObject (fabric.js 1.7.22) write for an image,
    // with 'alt' from toDatalessJSON(['alt']). Read from the saved file, not typed in.
    const imageKeys = () => Object.keys(JSON.parse(savedFile(lightboxImages())).objects[0]).sort();

    /** The properties left out, with the reason each cannot change the picture. */
    const dropped = [
      'clipTo',                   // null: no clipping (and a string here is what runs script)
      'crossOrigin',              // '': fromURL is called without one
      'alignX', 'alignY',         // 'none': only used when an SVG image is parsed
      'meetOrSlice',              // 'meet': as alignX
      'filters', 'resizeFilters', // []: the lightbox applies no filters
      'shadow',                   // null: no shadow
      'stroke',                   // null: no outline (a colour string would be kept)
      'strokeDashArray',          // null: only used with a stroke
      'strokeLineCap',            // 'butt': only used with a stroke
      'strokeLineJoin',           // 'miter': only used with a stroke
      'fillRule',                 // 'nonzero': only used by paths
      'globalCompositeOperation', // 'source-over': the canvas's normal drawing
      'transformMatrix'           // null: only set by SVG parsing
    ];

    it('knows every property fabric writes for an image', () => {
      expect(imageKeys()).toEqual([
        'alignX', 'alignY', 'alt', 'angle', 'backgroundColor', 'clipTo', 'crossOrigin', 'fill', 'fillRule', 'filters',
        'flipX', 'flipY', 'globalCompositeOperation', 'height', 'left', 'meetOrSlice', 'opacity', 'originX', 'originY',
        'resizeFilters', 'scaleX', 'scaleY', 'shadow', 'skewX', 'skewY', 'src', 'stroke', 'strokeDashArray',
        'strokeLineCap', 'strokeLineJoin', 'strokeMiterLimit', 'strokeWidth', 'top', 'transformMatrix', 'type',
        'visible', 'width'
      ]);
    });

    it('keeps the canvas colour and every image, in order, with each kept value unchanged', () => {
      const text = savedFile(lightboxImages());
      const saved = JSON.parse(text);
      const read = readLightboxFile(text)!;

      expect(Object.keys(read).sort()).toEqual(['background', 'objects']);
      expect(read.background).toBe('#ffffff');
      expect(read.objects.length).toBe(3);
      read.objects.forEach((image, i) => {
        const original = saved.objects[i];
        Object.keys(image).forEach(key => expect([key, image[key]]).toEqual([key, original[key]]));
        // every property not kept is one of the list above, and holds what a new image holds
        const fresh = new fabric.Image(element('/x.jpg')).toObject();
        Object.keys(original).filter(key => !(key in image)).forEach(key => {
          expect(dropped).toContain(key);
          expect([key, original[key]]).toEqual([key, fresh[key]]);
        });
      });
      expect(read.objects.map(o => o['alt'])).toEqual([
        'The Book of <i>Thel</i>: Copy B, Object 1',
        'Songs of Innocence and of Experience: Copy AA, Object 5',
        'Cropped: Object 7'
      ]);
    });

    it('gives fabric the same images, places, sizes, turns, flips and captions as the whole file', () => {
      const text = savedFile(lightboxImages());
      const fromFile = enliven(JSON.parse(text).objects);
      const fromRead = enliven(readLightboxFile(text)!.objects);

      expect(fromRead.length).toBe(3);
      fromRead.forEach((object, i) => {
        // the state fabric draws from, property by property
        expect(object.toObject(['alt'])).toEqual(fromFile[i].toObject(['alt']));
        expect(object.getSrc()).toBe(fromFile[i].getSrc());
        expect(object.lockUniScaling).toBe(true);
        expect(object.clipTo).toBeFalsy();
      });
      expect(fromRead[1].flipX).toBe(true);
      expect(fromRead[1].angle).toBe(33.3);
    });

    it('reads the same from a file the old site saved (fabric 1.7.19 wrote the same properties)', () => {
      // The AngularJS lightbox called toDatalessJSON(['alt']) too; 1.7.19's toObject has the same
      // list. Such a file, with the number formatting of toFixed.
      const text = JSON.stringify({
        objects: [{
          type: 'image', originX: 'left', originY: 'top', left: 560, top: 0, width: 800, height: 1200, fill: 'rgb(0,0,0)',
          stroke: null, strokeWidth: 0, strokeDashArray: null, strokeLineCap: 'butt', strokeLineJoin: 'miter',
          strokeMiterLimit: 10, scaleX: 0.35, scaleY: 0.35, angle: 0, flipX: false, flipY: false, opacity: 1, shadow: null,
          visible: true, clipTo: null, backgroundColor: '', fillRule: 'nonzero', globalCompositeOperation: 'source-over',
          transformMatrix: null, skewX: 0, skewY: 0, crossOrigin: '', alignX: 'none', alignY: 'none', meetOrSlice: 'meet',
          alt: 'Jerusalem: Copy E, Object 1', src: 'http://www.blakearchive.org/images/jerusalem.e.p1.100.jpg',
          filters: [], resizeFilters: []
        }],
        background: '#ffffff'
      });
      const fromFile = enliven(JSON.parse(text).objects);
      const fromRead = enliven(readLightboxFile(text)!.objects);
      expect(fromRead[0].toObject(['alt'])).toEqual(fromFile[0].toObject(['alt']));
    });

    it('keeps an empty arrangement', () => {
      expect(readLightboxFile(savedFile([]))).toEqual({ objects: [], background: '#ffffff' });
    });
  });

  // ---------------------------------------------------------------
  // What a file someone else made cannot do
  // ---------------------------------------------------------------
  describe('with a file made to run script', () => {
    const image = (extra: any = {}) => ({ type: 'image', src: '/images/a.jpg', left: 10, top: 20, ...extra });
    const read = (file: any) => readLightboxFile(JSON.stringify(file));

    it('drops clipTo from an image and keeps the image', () => {
      const result = read({ objects: [image({ clipTo: evil })] })!;
      expect(result.objects).toEqual([{ type: 'image', src: '/images/a.jpg', left: 10, top: 20 }]);
    });

    it('drops a rectangle (the reviewer\'s file) and any other kind of object', () => {
      const result = read({ objects: [
        { type: 'rect', width: 10, height: 10, clipTo: 'function(){alert(document.domain)}' },
        { type: 'circle', radius: 5, clipTo: evil },
        { type: 'i-text', text: 'x', clipTo: evil },
        { type: 'Image', src: '/images/a.jpg' },
        image()
      ] })!;
      expect(result.objects).toEqual([image()]);
    });

    it('drops clipTo, overlay and any other property of the canvas itself', () => {
      const result = read({ objects: [], clipTo: evil, overlay: '#000', backgroundColor: '#fff', width: 5, onload: evil })!;
      expect(result).toEqual({ objects: [] });
    });

    it('drops a fill or stroke pattern or gradient, on an image and on the canvas', () => {
      const pattern = { type: 'pattern', source: 'function(){ globalThis.ran = true }', repeat: 'repeat' };
      const gradient = { type: 'linear', colorStops: [{ offset: 0, color: 'red' }], coords: { x1: 0 } };
      const result = read({ objects: [image({ fill: pattern, stroke: gradient }), image({ fill: gradient, stroke: pattern })], background: pattern })!;
      expect(result).toEqual({ objects: [image(), image()] });
      expect(read({ objects: [], background: gradient })).toEqual({ objects: [] });
    });

    it('drops backgroundImage and overlayImage, with whatever they hold', () => {
      const result = read({
        objects: [image()],
        backgroundImage: image({ clipTo: evil, fill: { source: evil } }),
        overlayImage: { type: 'rect', clipTo: evil, fill: { source: evil } }
      })!;
      expect(result).toEqual({ objects: [image()] });
    });

    it('drops a group or path-group with a poisoned object inside, and nested objects of an image', () => {
      const result = read({ objects: [
        { type: 'group', objects: [image({ clipTo: evil })] },
        { type: 'path-group', paths: [{ type: 'path', path: [], clipTo: evil }], clipTo: evil },
        image({ objects: [image({ clipTo: evil })], paths: [{ clipTo: evil }], shadow: { color: evil } })
      ] })!;
      expect(result.objects).toEqual([image()]);
    });

    it('drops filters, resizeFilters, shadow and every property it does not know', () => {
      const result = read({ objects: [image({
        filters: [{ type: 'Mask', mask: image({ clipTo: evil }) }], resizeFilters: [{ type: 'Resize' }],
        shadow: 'rgba(0,0,0,0.3) 5px 5px 10px', crossOrigin: 'use-credentials', onerror: evil, id: 'x', lockUniScaling: false
      })] })!;
      expect(result.objects).toEqual([image()]);
    });

    it('ignores "__proto__" and "constructor" keys: nothing gets a prototype from the file', () => {
      const text = '{"__proto__": {"clipTo": "' + evil + '"}, "constructor": {"prototype": {"clipTo": "' + evil + '"}},' +
        ' "objects": [{"type": "image", "src": "/images/a.jpg", "__proto__": {"clipTo": "' + evil + '", "type": "rect"},' +
        ' "constructor": {"prototype": {"clipTo": "' + evil + '"}}, "left": 1}]}';
      const result = readLightboxFile(text)!;
      expect(result.objects).toEqual([{ type: 'image', src: '/images/a.jpg', left: 1 }]);
      expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
      expect(Object.getPrototypeOf(result.objects[0])).toBe(Object.prototype);
      expect(Object.keys(result.objects[0])).not.toContain('__proto__');
      expect(Object.keys(result)).not.toContain('constructor');
      expect((result.objects[0] as any).clipTo).toBeUndefined();
      expect(({} as any).clipTo).toBeUndefined();
      // an inherited "type" does not count
      expect(readLightboxFile('{"objects": [{"__proto__": {"type": "image", "src": "/a.jpg"}}]}')).toEqual({ objects: [] });
    });

    it('drops values of the wrong type', () => {
      const result = read({ objects: [image({
        left: '10', top: null, width: [500], height: { valueOf: 5 }, scaleX: true, angle: '30',
        flipX: 'true', flipY: 1, visible: 'false', opacity: '1',
        originX: 'function(){}', originY: 5, alt: 5, fill: 7, backgroundColor: ['red'], stroke: true
      })] })!;
      expect(result.objects).toEqual([{ type: 'image', src: '/images/a.jpg' }]);
      expect(read({ objects: [image({ originX: 'leftish', originY: 'middle' })] })!.objects).toEqual([image()]);
      expect(read({ objects: [image({ alt: { toString: evil } })] })!.objects).toEqual([image()]);
    });

    it('drops colours that are not plain colours', () => {
      const result = read({ objects: [image({ fill: 'url(javascript:alert(1))', stroke: 'red; x', backgroundColor: 'expression(alert(1))' })],
        background: 'function(){}' })!;
      expect(result).toEqual({ objects: [image()] });
      const plain = read({ objects: [image({ fill: 'rgb(0,0,0)', stroke: '#ff000080', backgroundColor: '' })], background: 'white' })!;
      expect(plain).toEqual({ objects: [image({ fill: 'rgb(0,0,0)', stroke: '#ff000080', backgroundColor: '' })], background: 'white' });
    });

    it('drops numbers that are not finite (JSON can write 1e999)', () => {
      const result = readLightboxFile('{"objects": [{"type": "image", "src": "/a.jpg", "left": 1e999, "top": -1e999, "scaleX": 2, "angle": 1e308}]}')!;
      expect(result.objects).toEqual([{ type: 'image', src: '/a.jpg', scaleX: 2, angle: 1e308 }]);
      // NaN cannot be written in JSON, and JSON.stringify writes it as null: dropped as well
      expect(read({ objects: [image({ left: NaN, top: Infinity })] })!.objects).toEqual([{ type: 'image', src: '/images/a.jpg' }]);
    });

    it('keeps only images from the Archive, from http(s) addresses, or data: images', () => {
      const srcs = (list: any[]) => read({ objects: list.map(src => ({ type: 'image', src })) })!.objects.map(o => o.src);
      expect(srcs([
        '/images/a.jpg', 'https://example.org/a.jpg', 'http://example.org/a.jpg', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,AA'
      ])).toEqual([
        '/images/a.jpg', 'https://example.org/a.jpg', 'http://example.org/a.jpg', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,AA'
      ]);
      expect(srcs([
        'javascript:alert(1)', ' javascript:alert(1)', '//evil.example/a.jpg', 'data:text/html,<script>alert(1)</script>',
        'images/a.jpg', 'file:///etc/passwd', 'blob:x', '', 5, null, { source: evil },
        // a browser reads each of these as //evil.example/a.jpg
        '/\\evil.example/a.jpg', '/\t/evil.example/a.jpg', '/\n/evil.example/a.jpg', '/\r/evil.example/a.jpg', '\\/evil.example/a.jpg',
        '\t//evil.example/a.jpg'
      ])).toEqual([]);
      // a backslash or a tab further on stays inside the Archive's own site
      expect(srcs(['/images\\a.jpg', '/images/a\tb.jpg'])).toEqual(['/images\\a.jpg', '/images/a\tb.jpg']);
    });

    it('loads a 5 MB data: image', () => {
      const src = 'data:image/png;base64,' + 'A'.repeat(5 * 1024 * 1024);
      const result = read({ objects: [image({ src })] })!;
      expect(result.objects.length).toBe(1);
      expect(result.objects[0].src).toBe(src);
    });

    it('returns null, and throws nothing, for what is not a lightbox file', () => {
      ['', 'not json', '{"objects": [', '<html></html>', '[]', '[{"type": "image", "src": "/a.jpg"}]', 'null', '5', '"x"',
        'true', '{}', '{"objects": {"0": {"type": "image", "src": "/a.jpg"}}}', '{"objects": "x"}', '{"objects": null}',
        '{"__proto__": {"objects": []}}'
      ].forEach(text => expect([text, readLightboxFile(text)]).toEqual([text, null]));
      [undefined, null, 5, new ArrayBuffer(4), {}, { objects: [] }].forEach(value => expect(readLightboxFile(value)).toBeNull());
    });

    it('leaves no key named clipTo or source and no function anywhere in what it returns', () => {
      const all = {
        clipTo: evil, background: { source: evil }, overlay: { source: evil },
        backgroundImage: image({ clipTo: evil }), overlayImage: image({ clipTo: evil }),
        objects: [
          image({ clipTo: evil, fill: { source: evil }, stroke: { source: evil, type: 'pattern' } }),
          { type: 'rect', clipTo: evil },
          { type: 'group', objects: [image({ clipTo: evil })] },
          { type: 'path-group', paths: [image({ clipTo: evil })] },
          image({ source: evil, filters: [{ source: evil }], shadow: { clipTo: evil }, alt: 'kept' }),
          'clipTo', null, 5, [image({ clipTo: evil })]
        ]
      };
      const text = JSON.stringify(all).replace('"objects":[', '"__proto__":{"clipTo":"' + evil + '"},"objects":[');
      const result = readLightboxFile(text)!;
      const found: string[] = [];
      walk(result, (key, value) => {
        if (key === 'clipTo' || key === 'source') found.push(key);
        if (typeof value === 'function') found.push(key + ': function');
        if (value && typeof value === 'object' && key !== 'objects' && !/^\d+$/.test(key)) found.push(key + ': object');
      });
      expect(found).toEqual([]);
      expect(result.objects.length).toBe(2);
      expect(result.objects[1]['alt']).toBe('kept');
    });

    it('gives fabric nothing it turns into a function', () => {
      const text = JSON.stringify({ objects: [image({ clipTo: evil, fill: { source: evil } })] });
      (globalThis as any).ran = false;
      const loadImage = jest.spyOn(fabric.util, 'loadImage').mockImplementation((...args: any[]) => {
        const img = document.createElement('img');
        img.src = args[0];
        args[1](img);
      });
      const enliven = (list: any[]) => {
        let objects: any[] = [];
        fabric.util.enlivenObjects(list, (o: any[]) => (objects = o));
        return objects;
      };
      // The file as it is: fabric makes clipTo and the pattern's source into functions.
      const raw = enliven(JSON.parse(text).objects);
      expect(typeof raw[0].clipTo).toBe('function');
      expect(typeof raw[0].fill.source).toBe('function');
      // The file as readLightboxFile returns it: no function, and nothing ran.
      const objects = enliven(readLightboxFile(text)!.objects);
      loadImage.mockRestore();
      expect(objects.length).toBe(1);
      expect(objects[0].clipTo).toBeFalsy();
      expect(typeof objects[0].fill).toBe('string');
      expect((globalThis as any).ran).toBe(false);
    });
  });
});
