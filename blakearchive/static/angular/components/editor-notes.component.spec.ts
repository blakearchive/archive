import { EditorNotesComponent } from './editor-notes.component';

describe('EditorNotesComponent', () => {
  let component: EditorNotesComponent;

  beforeEach(() => {
    component = new EditorNotesComponent();
  });

  it('has no notes of either kind without an object, or when the object has none', () => {
    expect(component.objectNotes()).toBe(false);
    expect(component.textNotes()).toBe(false);
    expect(component.notesOfType('desc')).toEqual([]);

    component.object = { notes: [] };
    expect(component.objectNotes()).toBe(false);
    expect(component.textNotes()).toBe(false);

    component.object = { notes: null };
    expect(component.notesOfType('text')).toEqual([]);
  });

  it('separates the notes on the object from the notes on lines of the text, keeping their order', () => {
    component.object = {
      notes: [
        { type: 'text', line: '01', note: 'first line' },
        { type: 'desc', note: 'about the object' },
        { type: 'text', line: 'XX', note: 'whole text' }
      ]
    };

    expect(component.objectNotes()).toBe(true);
    expect(component.textNotes()).toBe(true);
    expect(component.notesOfType('desc').map(n => n.note)).toEqual(['about the object']);
    expect(component.notesOfType('text').map(n => n.note)).toEqual(['first line', 'whole text']);
  });

  it('says which kind is missing', () => {
    component.object = { notes: [{ type: 'desc', note: 'about the object' }] };
    expect(component.objectNotes()).toBe(true);
    expect(component.textNotes()).toBe(false);
  });
});
