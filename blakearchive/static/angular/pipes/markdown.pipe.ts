import { Pipe, PipeTransform } from '@angular/core';
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt();

/**
 * Renders Markdown as HTML, as the AngularJS "markdown" filter did (the same
 * markdown-it library with its default options, so HTML in the text is
 * escaped and a line of text comes back wrapped in a paragraph):
 *
 *   <span [innerHTML]="copy.displayTitle.trim() | markdown"></span>
 *
 * Anything that is not a string is passed through untouched.
 */
@Pipe({
  name: 'markdown',
  standalone: true
})
export class MarkdownPipe implements PipeTransform {
  transform(text: any): any {
    return typeof text === 'string' ? markdown.render(text) : text;
  }
}
