import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * Marks the Archive's own HTML (from its database and its static files) as
 * safe to insert as written:
 *
 *   <div [innerHTML]="work.info | safeHtml"></div>
 *
 * Angular's default sanitizing of [innerHTML] removes inline styles, ids and
 * the TEI-derived markup this content relies on. Only use it for content the
 * Archive itself serves, never for anything a visitor typed.
 */
@Pipe({
  name: 'safeHtml',
  standalone: true
})
export class SafeHtmlPipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}

  transform(html: any): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html == null ? '' : String(html));
  }
}
