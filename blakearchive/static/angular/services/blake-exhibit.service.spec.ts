import { GenericService } from './generic.service';
import { BlakeExhibitService } from './blake-exhibit.service';
import { BlakeExhibitImageService } from './blake-exhibit-image.service';
import { BlakeExhibitCaptionService } from './blake-exhibit-caption.service';
import { BlakePreviewService } from './blake-preview.service';
import { BlakePreviewImageService } from './blake-preview-image.service';

describe('exhibition and preview record services', () => {
  const generic = new GenericService();

  it('copy exhibition records as they are, one or a list', () => {
    const record = { exhibit: { exhibit_id: 'biography', title: 'Biography' }, images: [{ dbi: 'a' }] };
    const exhibit = new BlakeExhibitService(generic).create(record);
    expect(exhibit).toEqual(record);
    expect(exhibit).not.toBe(record);
    expect(exhibit.images).not.toBe(record.images);

    const images = [{ dbi: 'K.35.WD.100', image_id: 1 }, { dbi: '', image_id: 2 }];
    const copies = new BlakeExhibitImageService(generic).create(images);
    expect(copies).toEqual(images);
    expect(copies[0]).not.toBe(images[0]);
  });

  it('copy a captions answer whole, so the page can go through its values', () => {
    const answer = { results: [{ caption: '<p>x</p>', title: null }] };
    const captions = new BlakeExhibitCaptionService(generic).create(answer);
    expect(Object.values(captions)).toEqual([answer.results]);
  });

  it('parse the source of a preview record', () => {
    const preview = new BlakePreviewService(generic).create({ preview: { title: 'T', source: '{"a": 1}' } });
    expect(preview.source).toEqual({ a: 1 });
    expect(preview.preview.title).toBe('T');

    const parsed = new BlakePreviewService(generic).create({ preview: { source: { b: 2 } } });
    expect(parsed.source).toEqual({ b: 2 });
  });

  it('copy preview images', () => {
    expect(new BlakePreviewImageService(generic).create([{ dbi: 'x' }])).toEqual([{ dbi: 'x' }]);
  });
});
