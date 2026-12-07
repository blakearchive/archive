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
 * - Only the text is marked: never the inside of a comment, a tag, a character
 *   reference such as &amp; or &#160;, or the marks themselves (see MarkedText).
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

    // The words of a phrase are marked one after another, and a word that is
    // in the phrase several times is marked again inside its own mark. With
    // no limit, a link with one word a few thousand times would make a text
    // of many megabytes that way. Marking a real phrase stays far below this
    // limit; a phrase that passes it marks nothing, and the text is shown as
    // it is. (One quoted character that makes up most of the text passes it
    // too.) The limit bounds the size of the text, not the number of words:
    // the longest phrase an address can carry takes about 40 ms on the
    // Archive's longest transcription (42,000 characters), and about as much
    // again for each of the object's alternative spellings that is in it
    // (0.7 s in all, measured on a letter with 34 of them).
    const limit = 20 * original.length + 2000;
    const marked = new MarkedText(original);
    let kept = true;

    if (alt && alt.length > 0) {
      alt.forEach(spelling => {
        let newPhrase = phrase.toLowerCase();
        if (kept && newPhrase.indexOf(spelling.reg) > -1) {
          newPhrase = newPhrase.replace(spelling.reg, spelling.orig);
          kept = this.runReplace(newPhrase, marked, limit);
        }
      });
    }
    if (kept) {
      kept = this.runReplace(phrase, marked, limit);
    }

    return this.sanitizer.bypassSecurityTrustHtml(kept ? marked.html() : original);
  }

  /**
   * Marks the phrase in the text. False as soon as the marking has made the
   * text longer than limit characters (see transform()).
   */
  private runReplace(phrase: string, marked: MarkedText, limit: number): boolean {
    // Nothing to find in an empty phrase or in one of blanks only. A phrase of
    // blanks was matched whole (see below), which marked every blank in the
    // text.
    if (phrase.trim() === '') {
      return true;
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
        // text.
        if (phrase.trim() === '') {
          return true;
        }
        marked.mark('(' + escapeRegExp(phrase) + ')', 'highlighted');
        return marked.length <= limit;
      }

      // The AngularJS filter tested indexOf(' ') and indexOf('AND') for
      // truth, so a phrase that starts with a space is matched whole, as one
      // pattern, and an "AND" at the very start is kept as a word to find.
      if (!phrase.indexOf(' ')) {
        marked.mark('(' + escapeRegExp(phrase) + ')', 'highlighted');
        return marked.length <= limit;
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
        // word of the text.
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
            marked.mark('(\\b' + line + '[a-zA-Z]*\\b)', 'highlightedMatch');
            tooLong = marked.length > limit;
          });
        } else {
          marked.mark('(\\b' + escapeRegExp(ph) + '[a-zA-Z]*\\b)', 'highlighted');
          tooLong = marked.length > limit;
        }
      });
    } catch (error) {
      // Kept as a safety net: with the phrase escaped, every pattern above is valid.
    }

    return !tooLong;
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

// What the marking must leave alone: comments, tags, character references,
// and any private-use character that is in the text already, each as a
// browser reads it. A comment ends at "-->" or "--!>" ("<!-->" and "<!--->"
// are whole comments), and a numeric reference needs no semicolon. A comment,
// a tag or a quoted attribute value that is not closed runs to the end of
// the text, so the pattern never has to go back over a comment or tag it has
// begun. Pieces that follow each other with no text between them (a run of
// &#160;) are taken as one.
//
// Three things are taken as the Archive's HTML has them, where a browser
// reads other HTML differently: in a tag, a quotation mark after "=" opens a
// value (a tag such as <a ="x>y"> may be cut in another place); a name after
// "&" is a reference only with its semicolon ("&c." is text, and so is
// "&copy"); and what is inside <textarea>, <title>, <style> or <script> is
// marked like any other text.
const MARKUP = /(?:<!--(?:-?>|[\s\S]*?(?:--!?>|$))|<[a-zA-Z\/!?](?:=\s*"[^"]*(?:"|$)|=\s*'[^']*(?:'|$)|[^>])*(?:>|$)|&(?:[a-zA-Z][a-zA-Z0-9]*;|#[0-9]+;?|#[xX][0-9a-fA-F]+;?)|[\uE000-\uF8FF])+/g;
const PRIVATE_USE = /[\uE000-\uF8FF]/;

// While a text is marked, private-use characters stand in for its markup:
// for a piece of markup its number, in digits to the base 64 from U+E000
// with the last digit from U+F000; for the tags of a mark one character each.
const STAND_IN = /[\uE000-\uE03F]*[\uF000-\uF03F]|[\uF800-\uF802]/g;
// (Written with their numbers, so that the built file holds no such character itself.)
const CLOSE = String.fromCharCode(0xF801);
const OPEN = { highlighted: String.fromCharCode(0xF800), highlightedMatch: String.fromCharCode(0xF802) };
const TAGS: { [standIn: string]: string } = {
  [OPEN.highlighted]: '<span class="highlighted">',
  [OPEN.highlightedMatch]: '<span class="highlightedMatch">',
  [CLOSE]: '</span>'
};

/** The stand-in for the piece of markup with this number. */
function standInFor(number: number): string {
  let standIn = String.fromCharCode(0xF000 + (number & 63));
  for (number >>= 6; number > 0; number >>= 6) {
    standIn = String.fromCharCode(0xE000 + (number & 63)) + standIn;
  }
  return standIn;
}

/**
 * A piece of the Archive's HTML while its words are being marked.
 *
 * The words were looked for in the HTML as it stood, so a word that is also
 * in a tag ("line" in class="tei-line", "left" in a style, "net" in a
 * namespace address), in a character reference ("a" finds the "amp" of
 * &amp;) or in the marks already put in ("high", "class", the "s" of a
 * possessive) was marked there too, and the page showed pieces of code. Here
 * every tag, comment and character reference is first replaced by a stand-in
 * of private-use characters, which no word and no phrase can match, and the
 * marks themselves are put in as stand-ins as well. html() puts everything
 * back. What is found in the text between the markup, and where a word begins
 * and ends, is the same as before: every piece of markup begins and ends with
 * a character that is not part of a word, and so does a stand-in.
 */
class MarkedText {
  /** The text with stand-ins for its markup and for the marks, once there is something to mark. */
  private text: string | undefined;
  /** The markup the stand-ins stand for, by number. */
  private pieces: string[] = [];
  /** The length the marked HTML has. */
  length: number;

  constructor(private original: string) {
    this.length = original.length;
  }

  /** Marks what the first group of the pattern finds, with a span of the class given. */
  mark(pattern: string, name: 'highlighted' | 'highlightedMatch'): void {
    // A phrase with a private-use character in it could find the stand-ins.
    if (PRIVATE_USE.test(pattern)) {
      return;
    }
    if (this.text === undefined) {
      this.text = this.original.replace(MARKUP, piece => standInFor(this.pieces.push(piece) - 1));
    }
    const before = this.text.length;
    this.text = this.text.replace(new RegExp(pattern, 'gi'), OPEN[name] + '$1' + CLOSE);
    // Each mark adds two stand-ins here, and its two tags to the HTML.
    this.length += (this.text.length - before) / 2 * (TAGS[OPEN[name]].length + TAGS[CLOSE].length);
  }

  /** The marked HTML. */
  html(): string {
    if (this.text === undefined) {
      return this.original;
    }
    return this.text.replace(STAND_IN, standIn => {
      const tag = TAGS[standIn];
      if (tag !== undefined) {
        return tag;
      }
      let number = 0;
      for (let i = 0; i < standIn.length; i++) {
        number = number * 64 + (standIn.charCodeAt(i) & 63);
      }
      return this.pieces[number];
    });
  }
}
