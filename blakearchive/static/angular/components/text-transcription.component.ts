import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { StaticModalService } from '../services/static-modal.service';

// The classes the transcriptions' markup uses for what the colour key explains.
const teiClasses = [
  'tei-sic',
  'tei-rep-overwrite',
  'tei-rep',
  'tei-del-overwrite',
  'tei-del-erasure',
  'tei-del-obscured',
  'tei-del-overstrike',
  'tei-del',
  'tei-instr-pencil',
  'tei-unclear-hi',
  'tei-subst',
  'tei-addspan-substspan',
  'tei-add-substspan',
  'tei-add',
  'tei-gap-cancellation',
  'tei-gap',
  'tei-hspace',
  'tei-preceding-delspan-substspan',
  'tei-preceding-delspan',
  'tei-preceding-addspan-substspan',
  'tei-preceding-addspan',
  'tei-handShift',
  '<hi'
];

// An element written the XML way, <div class="tei-vspace"/>, other than those HTML has no end tag for.
const selfClosingTag = /<(?!area|br|col|embed|hr|img|input|link|meta|param)(([a-z][^\/\0>\x20\t\r\n\f]*)[^>]*)\/>/gi;

/**
 * Gives every element written the XML way an end tag: <div class="tei-vspace"/>
 * becomes <div class="tei-vspace"></div>. The transcriptions are converted
 * from TEI and contain such elements; left as they are, a browser reads each
 * as an opening tag and puts the rest of the text inside it. (On the
 * AngularJS site jQuery made this change whenever HTML was inserted.)
 */
export function expandSelfClosingTags(html: string): string {
  return html.replace(selfClosingTag, '<$1></$2>');
}

/**
 * The diplomatic transcription of an object (AngularJS <text-transcription>):
 *
 *   <app-text-transcription [object]="bds.object"></app-text-transcription>
 *   <app-text-transcription [object]="obj" [highlight]="searchString"></app-text-transcription>
 *
 * - object: the object, as BlakeDataService delivers it (its markup_text is shown).
 * - highlight: a search phrase whose words are marked in the text.
 *
 * Below the text there is a link to the colour key when the markup uses any of
 * the conventions the key explains.
 */
@Component({
  selector: 'app-text-transcription',
  standalone: true,
  imports: [CommonModule, HighlightPipe],
  preserveWhitespaces: true,
  template: `<div *ngIf="hasMarkupText() && object.copy_bad_id == 'bb49.a'" class="tei-wrapper" [innerHTML]="markupText() | highlight:highlight:object.alt_spellings" style="width:790px"></div>
<div *ngIf="hasMarkupText() && object.copy_bad_id != 'bb49.a'" class="tei-wrapper" [innerHTML]="markupText() | highlight:highlight:object.alt_spellings"></div>
<div *ngIf="!hasMarkupText()" class="tei-wrapper">[There is no transcription for this object.]</div>
<p *ngIf="hasColorKeyMarkup(object?.markup_text)"><a href="#" (click)="colorKeyOpen('lg')" aria-haspopup="dialog">Color key for transcriptions</a></p>
`
})
export class TextTranscriptionComponent {
  @Input() object: any;
  @Input() highlight?: string;

  // The text last prepared for display, and what it was prepared from.
  private markupSource: any;
  private markup = '';

  constructor(private modal: StaticModalService) {}

  /** The object's transcription as HTML a browser reads the way it was meant. */
  markupText(): string {
    const source = this.object?.markup_text;
    if (source !== this.markupSource) {
      this.markupSource = source;
      this.markup = expandSelfClosingTags(String(source ?? ''));
    }
    return this.markup;
  }

  colorKeyOpen(size: 'sm' | 'lg'): void {
    this.modal.open('/static/controllers/modal/colorKeyModal.html', size);
  }

  hasColorKeyMarkup(teiMarkup: any): boolean {
    const regex = new RegExp('(' + teiClasses.join('|') + ')', 'g');

    if (teiMarkup) {
      if (String(teiMarkup).match(regex)) {
        return true;
      }
    }
    return false;
  }

  hasMarkupText(): boolean {
    return !!(this.object && this.object.markup_text);
  }
}
