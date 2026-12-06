import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { MarkdownPipe } from '../pipes/markdown.pipe';

/**
 * The editors' notes on an object: those on the object as a whole, then those
 * on lines of its text (AngularJS <editor-notes>):
 *
 *   <app-editor-notes [object]="bds.object"></app-editor-notes>
 *   <app-editor-notes [object]="obj" [highlight]="searchString"></app-editor-notes>
 *
 * - object: the object, as BlakeDataService delivers it (its notes are shown).
 * - highlight: a search phrase whose words are marked in the notes.
 */
@Component({
  selector: 'app-editor-notes',
  standalone: true,
  imports: [CommonModule, HighlightPipe, MarkdownPipe],
  preserveWhitespaces: true,
  template: `<p><strong>Object</strong></p>

<ul *ngIf="objectNotes()">
    <li *ngFor="let note of notesOfType('desc')">
    	<span style="display:list-item;" [innerHTML]="note.note?.trim() | markdown | highlight:highlight"></span>

    	<div *ngFor="let text_note_image_filename of note.text_note_image_filenames" style="display:inline-flex;">
			<img style="width:100%" src="/images/{{text_note_image_filename}}" alt="Image belonging to this note">
		</div>

    </li>
</ul>
<p *ngIf="!objectNotes()"><em>[There are no object notes for this object.]</em></p>




<p><strong>Text</strong></p>
<ul *ngIf="textNotes()">
    <li *ngFor="let note of notesOfType('text')">
        <span *ngIf="note.line != 'XX'">Line {{ note.line }}: </span><span *ngIf="note.line == 'XX'" style="display:list-item;" [innerHTML]="note.note?.trim() | markdown | highlight:highlight"></span><span *ngIf="note.line != 'XX'" [innerHTML]="note.note?.trim() | markdown | highlight:highlight"></span>


				<div *ngFor="let text_note_image_filename of note.text_note_image_filenames" style="display:inline-flex;">
					<img style="width:100%" src="/images/{{text_note_image_filename}}" alt="Image belonging to this note">
				</div>


    </li>
</ul>
<p *ngIf="!textNotes()"><em>[There are no textual notes for this object.]</em></p>
`
})
export class EditorNotesComponent {
  @Input() object: any;
  @Input() highlight?: string;

  private notes(): any[] {
    return Array.isArray(this.object?.notes) ? this.object.notes : [];
  }

  /** Whether there are notes on the object as a whole. */
  objectNotes(): boolean {
    return this.notes().filter(o => o.type == 'desc').length > 0;
  }

  /** Whether there are notes on lines of the text. */
  textNotes(): boolean {
    return this.notes().filter(o => o.type == 'text').length > 0;
  }

  /** The notes of one kind, in the order the editors gave them (AngularJS filter:{type: ...}). */
  notesOfType(type: string): any[] {
    return this.notes().filter(o => String(o.type ?? '').toLowerCase().indexOf(type) !== -1);
  }
}
