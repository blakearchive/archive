/**
 * Reads a file written by the lightbox's Save button (lightbox.json: what
 * fabric.js's canvas.toDatalessJSON(['alt']) returns) before the Load button
 * hands it to fabric's canvas.loadFromJSON.
 *
 * fabric 1.x turns some strings of such a file into JavaScript and runs it:
 * "clipTo" on an object or on the canvas (new Function('ctx', ...), called at
 * every render) and "source" in a fill or stroke pattern (new Function). So a
 * file someone else made could run their script on the Archive's pages. The
 * file is therefore never given to fabric as it is: readLightboxFile() builds
 * a new object from scratch that holds only what the lightbox itself saves,
 * each value of the type fabric writes for it.
 *
 * What is kept:
 * - "objects": the images, in their order. The lightbox only ever puts images
 *   on its canvas (fabric.Image.fromURL), so an object of any other type
 *   (a rectangle, a group, a path...) is left out.
 * - "background": the canvas's colour, when it is a plain colour string.
 * For each image, the properties listed below, and only when the value has
 * the right type. Everything else that fabric's toObject() writes for an
 * image is left out: for an image the lightbox made it holds fabric's default,
 * and leaving it out gives the same default (see lightbox-file.spec.ts).
 *
 * This file imports nothing, so that it can be tested without Angular or fabric.
 */

/** A lightbox file as readLightboxFile() returns it: only plain values. */
export interface LightboxFile {
  objects: LightboxImage[];
  background?: string;
}

export interface LightboxImage {
  type: 'image';
  src: string;
  [property: string]: string | number | boolean;
}

/** Numbers that place and draw an image (fabric's Object.toObject writes them with toFixed). */
const NUMBERS = [
  'left', 'top', 'width', 'height', 'scaleX', 'scaleY', 'angle', 'opacity',
  'skewX', 'skewY', 'strokeWidth', 'strokeMiterLimit'
];

/** Booleans fabric's toObject writes for an image. */
const BOOLEANS = ['flipX', 'flipY', 'visible'];

/** Properties fabric uses as a colour (ctx.fillStyle / strokeStyle). Kept only as a plain colour string. */
const COLOURS = ['fill', 'stroke', 'backgroundColor'];

/** The words fabric 1.7 understands for an object's origin. */
const ORIGIN_X = ['left', 'center', 'right'];
const ORIGIN_Y = ['top', 'center', 'bottom'];

/**
 * A colour as CSS writes it: #rgb to #rrggbbaa, rgb()/rgba()/hsl()/hsla()
 * with numbers in them, a colour's name, or nothing (fabric's "no colour").
 */
const COLOUR = /^(#[0-9a-f]{3,8}|(rgba?|hsla?)\([\d\s.,%+-]*\)|[a-z]+|)$/i;

/**
 * Where an image may come from: a data: image (a cropped image), an http(s)
 * address (what fabric's getSrc() saves), or an address on the Archive's own
 * site that starts with one slash. A second slash, a backslash, a tab or a
 * line break right after that slash is refused: a browser reads "/\host/x"
 * and "/<tab>/host/x" as "//host/x", an address on another site.
 */
const SOURCE = /^(data:image\/|https?:\/\/|\/(?![\/\\\t\n\r]))/;

const has = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);

const isPlainObject = (value: unknown): value is { [key: string]: unknown } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Returns the arrangement in a lightbox file's text, rebuilt from plain values,
 * or null when the text is not a lightbox file (not JSON, or no list of objects).
 * It never throws.
 */
export function readLightboxFile(text: unknown): LightboxFile | null {
  if (typeof text !== 'string') {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return null;
  }

  if (!isPlainObject(parsed) || !has(parsed, 'objects') || !Array.isArray(parsed['objects'])) {
    return null;
  }

  const file: LightboxFile = { objects: [] };
  (parsed['objects'] as unknown[]).forEach(object => {
    const image = readImage(object);
    if (image) {
      file.objects.push(image);
    }
  });

  const background = has(parsed, 'background') ? parsed['background'] : undefined;
  if (typeof background === 'string' && COLOUR.test(background)) {
    file.background = background;
  }

  return file;
}

/** One image of the file, rebuilt; null for anything that is not an image with an acceptable source. */
function readImage(object: unknown): LightboxImage | null {
  if (!isPlainObject(object) || !has(object, 'type') || object['type'] !== 'image') {
    return null;
  }
  const src = has(object, 'src') ? object['src'] : undefined;
  if (typeof src !== 'string' || !SOURCE.test(src)) {
    return null;
  }

  const image: LightboxImage = { type: 'image', src };
  const value = (key: string) => (has(object, key) ? object[key] : undefined);

  NUMBERS.forEach(key => {
    const v = value(key);
    if (typeof v === 'number' && Number.isFinite(v)) {
      image[key] = v;
    }
  });
  BOOLEANS.forEach(key => {
    const v = value(key);
    if (typeof v === 'boolean') {
      image[key] = v;
    }
  });
  COLOURS.forEach(key => {
    const v = value(key);
    if (typeof v === 'string' && COLOUR.test(v)) {
      image[key] = v;
    }
  });

  const originX = value('originX');
  if (typeof originX === 'string' && ORIGIN_X.indexOf(originX) > -1) {
    image['originX'] = originX;
  }
  const originY = value('originY');
  if (typeof originY === 'string' && ORIGIN_Y.indexOf(originY) > -1) {
    image['originY'] = originY;
  }

  // The caption shown under the image (the Save button adds it with toDatalessJSON(['alt'])).
  const alt = value('alt');
  if (typeof alt === 'string') {
    image['alt'] = alt;
  }

  return image;
}
