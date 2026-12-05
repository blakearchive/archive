import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { MarkdownPipe } from '../pipes/markdown.pipe';

/**
 * One entry of the copy information's definition lists: the term, its value
 * and the notes attached to the value (AngularJS <copy-info-dl>).
 *
 *   <app-copy-info-dl dt="Composition Date" [highlight]="highlight" [infoObject]="source?.objdescid?.compdate"></app-copy-info-dl>
 *
 * infoObject is an element of the copy's source record as the API gives it:
 * { '#text': '1789', note: { '#text': '...' } }, where note may also be a list
 * of notes. Nothing is shown when there is no value.
 */
@Component({
  selector: 'app-copy-info-dl',
  standalone: true,
  imports: [CommonModule, HighlightPipe, MarkdownPipe],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <div *ngIf="infoObject?.['#text']">
        <dt *ngIf="dt == 'Publisher'" style="margin-top:-18px">{{ dt }} </dt>
        <dt *ngIf="dt != 'Publisher'">{{ dt }} </dt>
        <dd [innerHTML]="trim(infoObject['#text']) | markdown | highlight:highlight"></dd>
        <div *ngIf="infoObject.note" class="indent-dl">
            <dt *ngIf="!infoObject.note[0]"><li style="margin-left:90%"></li></dt>
            <dd *ngIf="!infoObject.note[0]" [innerHTML]="trim(getNote(infoObject.note)) | highlight:highlight | markdown"></dd>
        </div>
        <ng-container *ngIf="infoObject.note?.[0]">
            <div *ngFor="let note of infoObject.note" class="indent-dl">
                <dt><li style="margin-left:90%"></li></dt>
                <dd [innerHTML]="trim(getNote(note)) | highlight:highlight | markdown"></dd>
            </div>
        </ng-container>
    </div>
  `
})
export class CopyInfoDlComponent {
  @Input() infoObject: any;
  @Input() dt = '';
  /** A search phrase to highlight in the value and its notes. */
  @Input() highlight?: string;

  /** A note's text with its ^superscript^ and *italic* marks turned into HTML. */
  getNote(note: any): string | undefined {
    if (note) {
      let noteText: any = note['#text'];
      if (typeof noteText !== 'string') {
        return noteText;
      }
      while (noteText.indexOf('^') > -1) {
        noteText = noteText.replace('^', '<sup>');
        noteText = noteText.replace('^', '</sup>');
      }
      while (noteText.indexOf('*') > -1) {
        noteText = noteText.replace('*', '<i>');
        noteText = noteText.replace('*', '</i>');
      }
      return noteText;
    }
    return undefined;
  }

  trim(text: any): any {
    return typeof text === 'string' ? text.trim() : text;
  }
}
