import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ApplicationStateService } from '../services/application-state.service';

/**
 * Wraps the words of a search phrase in <span class="highlighted"> wherever
 * they occur in a piece of the Archive's HTML, and returns it ready for
 * [innerHTML] (the AngularJS "highlight" filter):
 *
 *   <div [innerHTML]="object.title | highlight:searchString"></div>
 *   <div [innerHTML]="text | highlight:phrase:object.text_alt_spellings"></div>
 *
 * - A phrase in double quotes is matched as a whole.
 * - Otherwise each word is matched from a word boundary, with whatever letters
 *   follow it ("tyg" highlights "Tyger").
 * - alt is the object's list of alternative spellings ({ reg, orig }): when
 *   the phrase contains the regular spelling, the original is highlighted too.
 * - On the copy page's "Objects with Text Matches" tab the phrase is the
 *   matching passage itself, highlighted with class "highlightedMatch".
 *
 * With no phrase the text is returned unchanged (but still marked safe).
 */
@Pipe({
  name: 'highlight',
  standalone: true
})
export class HighlightPipe implements PipeTransform {
  constructor(
    private sanitizer: DomSanitizer,
    private appState: ApplicationStateService
  ) {}

  transform(text: any, phrase?: any, alt?: any[]): SafeHtml {
    if (text === undefined || text === null) {
      return this.sanitizer.bypassSecurityTrustHtml('');
    }

    const original = String(text);

    if (phrase === undefined || phrase === null) {
      return this.sanitizer.bypassSecurityTrustHtml(original);
    }

    phrase = String(phrase);

    // The words of a phrase are marked one after another, each in the text as
    // the words before it left it, with their markup. A word that is also in
    // that markup ("span", "class", "highlighted", or the beginning of one)
    // marks the markup too, so every repetition of such a word multiplied the
    // text: a link with a dozen of them made a text of hundreds of megabytes
    // and froze the tab. Marking a real phrase stays far below this limit; a
    // phrase that passes it marks nothing, and the text is shown as it is.
    // What passes it in practice: three or four such words after a marked
    // word (a search with three or four possessives, each "'s" being a word
    // "s"), or one quoted character that makes up most of the text. The limit
    // bounds the size of the text, not the number of words: the longest
    // phrase an address can carry takes under a tenth of a second on the
    // Archive's longest transcription (42,000 characters).
    const limit = 20 * original.length + 2000;
    let result: string | null = original;

    if (alt && alt.length > 0) {
      alt.forEach(spelling => {
        let newPhrase = phrase.toLowerCase();
        if (result !== null && newPhrase.indexOf(spelling.reg) > -1) {
          newPhrase = newPhrase.replace(spelling.reg, spelling.orig);
          result = this.runReplace(newPhrase, result, limit);
        }
      });
    }
    if (result !== null) {
      result = this.runReplace(phrase, result, limit);
    }

    return this.sanitizer.bypassSecurityTrustHtml(result === null ? original : result);
  }

  /**
   * The text with the phrase marked in it, or null as soon as the marking has
   * made the text longer than limit characters (see transform()).
   */
  private runReplace(phrase: string, text: string, limit: number): string | null {
    // Nothing to find in an empty phrase or in one of blanks only. A phrase of
    // blanks was matched whole (see below), which marked every blank in the
    // text and so broke up every tag that has an attribute.
    if (phrase.trim() === '') {
      return text;
    }
    let tooLong = false;

    // The phrase comes from the visitor, and from links (?search=...): each
    // piece of it is put into the patterns below with escapeRegExp(), so that
    // it is matched as the text it is. Used as a pattern, a phrase such as
    // "(\w+\s?)+#" took minutes to run (the tab froze), and groups in it
    // could cut parts out of the Archive's HTML.
    try {
      if (phrase.startsWith('"') && phrase.endsWith('"')) {
        phrase = phrase.replace(/"/g, '');
        // Only quotation marks (a link with ?search=%22), or blanks between
        // them: the empty pattern matched between every two characters of the
        // text, inside its tags too, and the page showed broken markup.
        if (phrase.trim() === '') {
          return text;
        }
        text = text.replace(new RegExp('(' + escapeRegExp(phrase) + ')', 'gi'), '<span class="highlighted">$1</span>');
        return text.length > limit ? null : text;
      }

      // The AngularJS filter tested indexOf(' ') and indexOf('AND') for
      // truth, so a phrase that starts with a space is matched whole, as one
      // pattern, and an "AND" at the very start is kept as a word to find.
      if (!phrase.indexOf(' ')) {
        text = text.replace(new RegExp('(' + escapeRegExp(phrase) + ')', 'gi'), '<span class="highlighted">$1</span>');
        return text.length > limit ? null : text;
      }
      if (phrase.indexOf('AND')) {
        phrase = phrase.replace(/AND/g, '');
      }
      const phraseArray = (phrase.match(/\w+|"(?:\\"|[^"])+"/g) || []).map(s => s.replace(/['"]/g, ''));
      const textMatches = this.appState.getCurrentState().selectedTab === '#objects-with-text-matches';

      phraseArray.forEach(ph => {
        if (tooLong) {
          return;
        }
        // A quoted part with nothing in it but apostrophes or blanks ("'",
        // " "): with nothing to find, the word pattern below marked every
        // word of the text, the names of its tags included.
        if (ph.trim() === '') {
          return;
        }
        if (textMatches) {
          // The phrase is a passage of text, its lines separated by <br>:
          // highlight each line, allowing for the punctuation between words.
          // The pattern is made of \w+ words only, which need no escaping.
          const words = ph.match(/\w+/g) || [];
          const lines: string[] = [];
          let i = 0;
          words.forEach(word => {
            if (word === 'br') {
              i++;
              return;
            }
            if (lines[i] === undefined) {
              lines[i] = '';
            }
            lines[i] += word + '[\\s*,!\\.;]*';
          });
          lines.forEach(line => {
            if (tooLong) {
              return;
            }
            // Drop the separator pattern after the last word.
            line = line.substring(0, line.length - '[\\s*,!\\.;]*'.length);
            text = text.replace(new RegExp('(\\b' + line + '[a-zA-Z]*\\b)', 'gi'), '<span class="highlightedMatch">$1</span>');
            tooLong = text.length > limit;
          });
        } else {
          text = text.replace(new RegExp('(\\b' + escapeRegExp(ph) + '[a-zA-Z]*\\b)', 'gi'), '<span class="highlighted">$1</span>');
          tooLong = text.length > limit;
        }
      });
    } catch (error) {
      // Kept as a safety net: with the phrase escaped, every pattern above is valid.
    }

    return tooLong ? null : text;
  }
}

/**
 * The text with a backslash before every character that has a meaning in a
 * regular expression, so that new RegExp() matches the text itself. Letters,
 * digits, spaces, apostrophes and double quotes are left as they are.
 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
