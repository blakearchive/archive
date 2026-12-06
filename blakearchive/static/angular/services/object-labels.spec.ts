import { TestBed } from '@angular/core/testing';
import { objectLabel } from './object-viewer.service';
import { EditorNotesComponent } from '../components/editor-notes.component';
import { ObjectComparisonComponent } from '../components/object-comparison.component';
import { ReadingModeComponent } from '../components/reading-mode.component';

// Alt text of the object images (B6): the copy page, Compare, Reading Mode
// and the editors' notes.
describe('object labels and alt text', () => {
  it('objectLabel: title and object number, without a title\'s own trailing comma', () => {
    expect(objectLabel({ title: 'THE BOOK of THEL', full_object_id: 'Object 2 (Bentley 2)' })).toBe('THE BOOK of THEL, Object 2 (Bentley 2)');
    expect(objectLabel({ title: "THEL's Motto, ", full_object_id: 'Object 1' })).toBe("THEL's Motto, Object 1");
    expect(objectLabel({ full_object_id: 'Object 3' })).toBe('Object 3');
    expect(objectLabel({ title: 'Only a title' })).toBe('Only a title');
    expect(objectLabel(null)).toBe('');
  });

  it('objectLabel: an id written over several lines reads as one line (B15)', () => {
    expect(objectLabel({ title: 'THEL', full_object_id: 'Object 2 \n                    (Bentley 3, \n                    Erdman 1)' }))
      .toBe('THEL, Object 2 (Bentley 3, Erdman 1)');
  });

  it('Compare and Reading Mode name their images the same way', () => {
    const compare = Object.create(ObjectComparisonComponent.prototype) as ObjectComparisonComponent;
    expect(compare.label({ title: 'Tyger', full_object_id: 'Object 42' })).toBe('Tyger, Object 42');
    const reading = Object.create(ReadingModeComponent.prototype) as ReadingModeComponent;
    expect(reading.label({ title: 'Tyger', full_object_id: 'Object 42' })).toBe('Tyger, Object 42');
  });

  it('Reading Mode names a related object by its copy and number, or "Related object"', () => {
    const reading = Object.create(ReadingModeComponent.prototype) as ReadingModeComponent;
    expect(reading.relatedLabel({ copy_title: 'The Book of Thel, copy D', full_object_id: 'Object 5' })).toBe('The Book of Thel, copy D, Object 5');
    expect(reading.relatedLabel({ title: 'Songs', full_object_id: '' })).toBe('Songs');
    expect(reading.relatedLabel({})).toBe('Related object');
  });

  it('an image in the editors\' notes has alt text', () => {
    TestBed.configureTestingModule({ imports: [EditorNotesComponent] });
    const fixture = TestBed.createComponent(EditorNotesComponent);
    fixture.componentInstance.object = { notes: [{ type: 'desc', note: 'n', text_note_image_filenames: ['a.jpg'] }] };
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('alt')).toBe('Image belonging to this note');
  });
});
