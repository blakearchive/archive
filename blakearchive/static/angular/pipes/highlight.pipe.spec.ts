import { HighlightPipe, escapeRegExp } from './highlight.pipe';

/**
 * runReplace() as it was before the phrase was escaped (commit fbaa34df),
 * with the selected tab passed in. Used only to show that ordinary phrases
 * give the same result as before.
 */
function runReplaceBefore(phrase: string, text: string, textMatches: boolean): string {
  if (phrase === '') {
    return text;
  }
  try {
    if (phrase.startsWith('"') && phrase.endsWith('"')) {
      phrase = phrase.replace(/"/g, '');
      return text.replace(new RegExp('(' + phrase + ')', 'gi'), '<span class="highlighted">$1</span>');
    }
    if (!phrase.indexOf(' ')) {
      return text.replace(new RegExp('(' + phrase + ')', 'gi'), '<span class="highlighted">$1</span>');
    }
    if (phrase.indexOf('AND')) {
      phrase = phrase.replace(/AND/g, '');
    }
    const phraseArray = (phrase.match(/\w+|"(?:\\"|[^"])+"/g) || []).map(s => s.replace(/['"]/g, ''));
    phraseArray.forEach(ph => {
      if (textMatches) {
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
          line = line.substring(0, line.length - '[\\s*,!\\.;]*'.length);
          text = text.replace(new RegExp('(\\b' + line + '[a-zA-Z]*\\b)', 'gi'), '<span class="highlightedMatch">$1</span>');
        });
      } else {
        text = text.replace(new RegExp('(\\b' + ph + '[a-zA-Z]*\\b)', 'gi'), '<span class="highlighted">$1</span>');
      }
    });
  } catch (error) {
    // as before
  }
  return text;
}

/** transform() as it was before, built on runReplaceBefore. */
function highlightBefore(text: string, phrase: string, alt: any[] | undefined, textMatches: boolean): string {
  let result = String(text);
  if (alt && alt.length > 0) {
    alt.forEach(spelling => {
      let newPhrase = phrase.toLowerCase();
      if (newPhrase.indexOf(spelling.reg) > -1) {
        newPhrase = newPhrase.replace(spelling.reg, spelling.orig);
        result = runReplaceBefore(newPhrase, result, textMatches);
      }
    });
  }
  return runReplaceBefore(phrase, result, textMatches);
}

// The cases below are the AngularJS "highlight" filter's answers for the same input.
describe('HighlightPipe', () => {
  let selectedTab: string | undefined;
  const pipe = new HighlightPipe(
    { bypassSecurityTrustHtml: (x: string) => x } as any,
    { getCurrentState: () => ({ selectedTab }) } as any
  );
  const hl = (text: any, phrase?: any, alt?: any[]) => pipe.transform(text, phrase, alt) as any as string;
  const text = 'And did those feet in ancient time ANDROID';

  beforeEach(() => (selectedTab = undefined));

  it('returns the text as it is without a phrase', () => {
    expect(hl(text)).toBe(text);
    expect(hl(text, '')).toBe(text);
  });

  it('marks every word of the phrase from a word boundary', () => {
    expect(hl('The Tyger burning bright', 'tyg bright'))
      .toBe('The <span class="highlighted">Tyger</span> burning <span class="highlighted">bright</span>');
  });

  it('matches a quoted phrase whole', () => {
    expect(hl('burning bright, burning', '"burning bright"'))
      .toBe('<span class="highlighted">burning bright</span>, burning');
  });

  it('drops AND between words, but not at the very start of the phrase', () => {
    expect(hl(text, 'feet AND time'))
      .toBe('And did those <span class="highlighted">feet</span> in ancient <span class="highlighted">time</span> ANDROID');
    expect(hl(text, 'AND feet'))
      .toBe('<span class="highlighted">And</span> did those <span class="highlighted">feet</span> in ancient time <span class="highlighted">ANDROID</span>');
  });

  it('matches a phrase that starts with a space as one pattern', () => {
    expect(hl('The Tyger', ' tyger')).toBe('The<span class="highlighted"> Tyger</span>');
  });

  it('also marks the original spelling of a regularised word', () => {
    expect(hl('The Tyger and the tiger', 'tiger', [{ reg: 'tiger', orig: 'tyger' }]))
      .toBe('The <span class="highlighted">Tyger</span> and the <span class="highlighted">tiger</span>');
  });

  it('marks each line of a matching passage on the text-matches tab', () => {
    selectedTab = '#objects-with-text-matches';
    // The passages arrive as the JSON text of bds.fragment_pairs.
    expect(hl('Tyger Tyger, burning bright, In the forests', JSON.stringify(['Tyger Tyger burning<br>In the'])))
      .toBe('<span class="highlightedMatch">Tyger Tyger, burning</span> bright, <span class="highlightedMatch">In the</span> forests');
  });

  describe('with a phrase taken from a link', () => {
    // Pieces of the Archive's HTML as the pipe receives them (titles, transcriptions, notes, copy information).
    const pieces = [
      'And did those feet in ancient time ANDROID',
      '<i title="The Tyger">The Tyger</i> burning bright, in the forests of the night',
      '<span class="tei-line">Tyger Tyger, burning bright,</span><br><span class="tei-line">In the forests of the night;</span>',
      '<p>Thel&apos;s Motto, <b>1789</b>: Does the Eagle know what is in the pit?</p>',
      '<a href="/copy/thel.b?descId=thel.b.illbk.01">The Book of Thel, copy B (1789)</a> and Songs of Innocence and of Experience',
      "<div class=\"note\"><p>Blake's \"Tyger\" (1794) [plate 42], 'tyger' and THE TYGER.</p></div>",
      'Copy AA, Object 5: Europe a Prophecy; 1794 and 1821'
    ];

    // Phrases made of letters, digits, spaces, apostrophes and double quotes.
    const ordinary = [
      'tyger', 'Tyger', 'TYGER', 'tyg', 'tyger bright', 'tyger tyger', 'burning bright', '"burning bright"', '"Tyger Tyger"',
      ' tyger', ' tyger bright', '  two  spaces', 'feet AND time', 'AND feet', 'AND', 'tyger AND', 'ANDROID', "tyger's",
      "'tyger'", "blake's tyger", "\"Blake's\"", '"don\'t"', 'thel 1789', '1789', '1794 1821', 'a', 'i', 'the', 'b',
      'class', 'span', 'title', 'br', 'highlighted', 'note', 'p', 'apos', 'descId', '"tyger', 'tyger"',
      'x"y"z', '"a" "b"', 'tyger "burning bright" forests', 'songs "of innocence" AND experience', 'europe prophecy',
      '"Copy AA"', 'copy aa', "'", "''", '"thel\'s motto"', '0', '42 1794', 'innocence experience 1789',
      // a later word that is also in the markup put in for an earlier one (see the limit in transform())
      'tyger span', 'tyger span span', 'tyger high', 'tyger class', 'bright s', 'tyger s c h', 'the highlighted'
    ];

    const text2000 = (() => {
      let t = '';
      while (t.length < 2000) t += 'Tyger Tyger burning bright In the forests of the night What immortal hand or eye ';
      return t.slice(0, 2000);
    })();

    // The links of findings CF-1 and PR-3 and others of the same kind: a pattern
    // in quotes, or a phrase starting with a space, that backtracks without end.
    const freezing = [
      'tyger "(\\w+\\s?)+#"',
      'blake "(\\w+\\s?)*!"',
      '"(\\w+\\s?)+$$"',
      ' (\\w+\\s?)+#',
      'tyger "([a-z]+\\s?)*!"',
      '"(.*.*)*#"',
      '"((a|b|c|d|e|f|g|h|i|j|k|l|m|n|o|p|q|r|s|t|u|v|w|x|y|z|\\s)+)+#"',
      ' (([A-Za-z]+\\s*)+)+%'
    ];

    it('gives the same result as before for ordinary phrases, on every tab', () => {
      expect(ordinary.length).toBeGreaterThanOrEqual(40);
      let compared = 0;
      [undefined, '#objects-with-text-matches'].forEach(tab => {
        selectedTab = tab;
        pieces.forEach(piece => {
          ordinary.forEach(phrase => {
            const before = highlightBefore(piece, phrase, undefined, !!tab);
            expect([tab, phrase, piece, hl(piece, phrase)]).toEqual([tab, phrase, piece, before]);
            compared++;
          });
        });
      });
      expect(compared).toBe(2 * pieces.length * ordinary.length);
    });

    it('gives the same result as before with alternative spellings and text-match passages', () => {
      const alt = [{ reg: 'tiger', orig: 'tyger' }, { reg: 'experience', orig: 'experiance' }];
      ['tiger', 'tiger bright', '"tiger"', ' tiger', 'songs of experience', 'tiger AND experience', "tiger's"].forEach(phrase => {
        pieces.concat(['The Tyger and the tiger; Songs of Experiance']).forEach(piece => {
          expect(hl(piece, phrase, alt)).toBe(highlightBefore(piece, phrase, alt, false));
        });
      });
      selectedTab = '#objects-with-text-matches';
      [JSON.stringify(['Tyger Tyger burning<br>In the']), JSON.stringify(['the night<br>Does the Eagle', 'In the']), 'tyger bright'].forEach(phrase => {
        pieces.forEach(piece => expect(hl(piece, phrase)).toBe(highlightBefore(piece, phrase, undefined, true)));
      });
    });

    it('finishes in under 50 ms on 2,000 characters for the links of CF-1 and PR-3 and others like them', () => {
      [undefined, '#objects-with-text-matches'].forEach(tab => {
        selectedTab = tab;
        freezing.forEach(phrase => {
          const start = Date.now();
          const result = hl(text2000, phrase);
          const took = Date.now() - start;
          expect([phrase, took < 50]).toEqual([phrase, true]);
          // the pattern characters are not in the text, so only plain words can be marked
          expect(result.replace(/<span class="highlighted(Match)?">|<\/span>/g, '')).toBe(text2000);
        });
      });
    });

    it('marks nothing when words that are also in the pipe\'s own markup would multiply the text', () => {
      // Before: after a marked word, every "span" tripled the markup and every "class" doubled it;
      // four of them made 2,000 characters into more than 100,000, twelve into hundreds of megabytes.
      expect(highlightBefore(text2000, 'tyger span span span span', undefined, false).length).toBeGreaterThan(100000);

      const multiplying = [
        'tyger ' + 'span '.repeat(12), 'tyger ' + 'class '.repeat(14), 'tyger ' + 's '.repeat(12), 'tyger ' + 'h c '.repeat(8),
        'tyger ' + 'highlighted '.repeat(16), 'TYGER SPAN SPAN SPAN SPAN SPAN SPAN', 'tyger sp spa span cl cla hi high s c h sp cl hi'
      ];
      const quick = (tab: string | undefined, phrase: string, alt?: any[]) => {
        selectedTab = tab;
        const start = Date.now();
        const result = hl(text2000, phrase, alt);
        const took = Date.now() - start;
        expect([tab, phrase, took < 50, result === text2000]).toEqual([tab, phrase, true, true]);
      };
      [undefined, '#objects-with-text-matches'].forEach(tab => multiplying.forEach(phrase => quick(tab, phrase)));
      // On the text-matches tab the lines of one quoted passage are marked one after another.
      quick('#objects-with-text-matches', 'tyger "' + 'span<br>'.repeat(12) + 'span"');
      // The limit counts from the text the pipe was given, so it holds across the runs for alternative spellings.
      quick(undefined, 'tyger span span', Array.from({ length: 8 }, () => ({ reg: 'tyger', orig: 'tyger' })));

      // Below the limit nothing changes: the output is what it was, the marked markup included.
      selectedTab = undefined;
      const piece = '<i title="The Tyger">The Tyger</i> burning bright';
      ['tyger span', 'tyger span span', 'tyger class class', 'tyger high'].forEach(phrase => {
        expect(hl(piece, phrase)).toBe(highlightBefore(piece, phrase, undefined, false));
        expect(hl(piece, phrase)).not.toBe(piece);
      });
    });

    it('keeps the marking up to twenty times the text plus 2,000 characters, and drops it just above', () => {
      // A word marked again and again: every pass adds 33 characters to each place it is found.
      const repeat = (word: string, times: number) => Array.from({ length: times }, () => word).join(' ');
      const check = (piece: string, phrase: string, kept: boolean, alt?: any[]) => {
        const before = highlightBefore(piece, phrase, alt, false);
        const limit = 20 * piece.length + 2000;
        expect([phrase.slice(0, 40), before.length <= limit]).toEqual([phrase.slice(0, 40), kept]);
        expect(hl(piece, phrase, alt) === (kept ? before : piece)).toBe(true);
      };
      const tygers = repeat('tyger', 1000) + ' ';                 // 6,000 characters, limit 122,000
      check(tygers, repeat('tyger', 3), true);                    // 105,000 characters: 17.5 times the text
      check(tygers, repeat('tyger', 4), false);                   // 138,000 characters: 23 times the text
      check('tyger', repeat('tyger', 63), true);                  // 2,084 characters, limit 2,100
      check('tyger', repeat('tyger', 64), false);                 // 2,117 characters

      // One quoted character that makes up the whole text passes the limit in a single step.
      check(repeat('a', 100).replace(/ /g, ''), '"a"', true);     // 3,400 characters, limit 4,000
      check(repeat('a', 200).replace(/ /g, ''), '"a"', false);    // 6,800 characters, limit 6,000

      // A run for an alternative spelling that passes the limit ends the marking: the phrase itself
      // is not run again on the text as it was, although alone it would stay below the limit.
      const alt = [{ reg: 'tiger', orig: 'tyger' }];
      const phrase = 'tiger night span span span';
      const alone = highlightBefore(text2000, phrase, undefined, false);
      expect(alone).not.toBe(text2000);
      expect(alone.length).toBeLessThan(20 * text2000.length + 2000);
      check(text2000, phrase, false, alt);

      // A search with possessives on a transcription: every "'s" is a word "s", which also marks the
      // "span" of the markup put in before it. Two are marked as before; with three or four the marking
      // passes the limit on this text (on one with fewer words in "s", only with four), and it is shown as it is.
      const lines = ["Albion's Angel stood beside the Stone of night, and saw", 'The terror like a comet, or more like the planet red',
        "Then Los's hammer fell, and Urizen's nets were torn;", "Enitharmon's loom sang soft among the stars of night"];
      let transcription = '';
      for (let i = 0; transcription.length < 5000; i++) transcription += '<span class="tei-line">' + lines[i % lines.length] + '</span><br>';
      check(transcription, "Albion's Los's", true);
      expect(highlightBefore(transcription, "Albion's Los's", undefined, false).length).toBeGreaterThan(5 * transcription.length + 2000);
      check(transcription, "Albion's Los's Urizen's", false);
      check(transcription, "Albion's Los's Urizen's Enitharmon's", false);
    });

    it('matches a phrase\'s pattern characters as themselves', () => {
      expect(hl('Tyger (1794) [plate 42] cost $5.00? a{2,1} x*y a|b c^d \\e', '"(1794)"'))
        .toBe('Tyger <span class="highlighted">(1794)</span> [plate 42] cost $5.00? a{2,1} x*y a|b c^d \\e');
      expect(hl('burning bright, burning. bright', '"burning."')).toBe('burning bright, <span class="highlighted">burning.</span> bright');
      expect(hl('Is it the pit? or the pot', '"pit?"')).toBe('Is it the <span class="highlighted">pit?</span> or the pot');
      expect(hl('Tyger (1794) [plate 42]', ' [plate 42]')).toBe('Tyger (1794)<span class="highlighted"> [plate 42]</span>');
      expect(hl('cost $5.00 or $500', '"$5.00"')).toBe('cost <span class="highlighted">$5.00</span> or $500');
      expect(hl('the pit.x or the pot', 'the "pit.x"'))
        .toBe('<span class="highlighted">the</span> <span class="highlighted">pit.x</span> or <span class="highlighted">the</span> pot');
    });

    it('cannot remove or reorder parts of the HTML with groups', () => {
      const html = '<i title="The Tyger">The Tyger</i> burning <b>bright</b>, in the forests';
      const unmarked = (s: string) => s.replace(/<span class="highlighted">|<\/span>/g, '');
      // Before, a phrase that closed the pipe's group early kept only that group of what it matched:
      // here the words "The Tyger" and the closing </i> were cut out, and "Tyger" lost its "er".
      expect(unmarked(highlightBefore(html, '"<i[^>]*>)(.*?</i>"', undefined, false))).toBe('<i title="The Tyger"> burning <b>bright</b>, in the forests');
      expect(unmarked(highlightBefore(html, '"Tyg)er("', undefined, false))).toBe('<i title="The Tyg">The Tyg</i> burning <b>bright</b>, in the forests');
      ['"<i[^>]*>)(.*?</i>"', '"Tyg)er("', ' <i[^>]*>)(.*?</i>', '"(.)(.)"', ' (<[^>]+>)(\\w+)', '"$2$1"', '"b>)(bright"', '"[^]*"',
        'x "(\\w+)(\\s)(\\w+)"', 'x "Tyg)er("']
        .forEach(phrase => expect([phrase, hl(html, phrase)]).toEqual([phrase, html]));
      // Words beside such a part are still marked, and nothing else changes.
      const marked = hl(html, 'tyger "(\\w+)(\\s)(\\w+)"');
      expect(unmarked(marked)).toBe(html);
      expect(marked).toBe(html.replace(/Tyger/g, '<span class="highlighted">Tyger</span>'));
    });

    it('builds a valid pattern from any phrase, so the try/catch is not needed to stay quiet', () => {
      const invalid = ['"("', '" ("', ' (', '"[a-"', '"a{2,1}"', '"\\"', '"*"', '"?"', '"+tyger"', '")("', '"(?<"', '"\\k<x>"', 'x "["'];
      invalid.forEach(phrase => {
        const piece = phrase.replace(/"/g, '');
        expect(() => new RegExp('(' + escapeRegExp(piece) + ')', 'gi')).not.toThrow();
        expect(() => new RegExp('(\\b' + escapeRegExp(piece) + '[a-zA-Z]*\\b)', 'gi')).not.toThrow();
      });
      // The pipe marks the characters themselves, which it could not do if the pattern had failed.
      expect(hl('Tyger ( bright', '"("')).toBe('Tyger <span class="highlighted">(</span> bright');
      expect(hl('a{2,1} and a*', '"a{2,1}"')).toBe('<span class="highlighted">a{2,1}</span> and a*');
      expect(hl('a\\b', '"\\"')).toBe('a<span class="highlighted">\\</span>b');
      expect(hl('Tyger ( bright', ' (')).toBe('Tyger<span class="highlighted"> (</span> bright');
    });

    it('escapes every character with a meaning in a pattern, and nothing else', () => {
      expect(escapeRegExp('.*+?^${}()|[]\\')).toBe('\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\');
      expect(escapeRegExp("Tyger tyger 1794 Blake's \"Thel\"")).toBe("Tyger tyger 1794 Blake's \"Thel\"");
    });

    it('marks nothing for a phrase, or a quoted part, of quotation marks, apostrophes or blanks only', () => {
      const html = '<i title="The Tyger">The Tyger</i> burning <b>bright</b>';
      // Before, such a phrase broke up the tags of the HTML: a span between every two characters,
      // around every blank, or around every word and tag name.
      expect(highlightBefore(html, '"', undefined, false)).toContain('<<span class="highlighted"></span>i<span class="highlighted"></span> ');
      expect(highlightBefore(html, '" "', undefined, false)).toContain('<i<span class="highlighted"> </span>title=');
      expect(highlightBefore(html, ' ', undefined, false)).toContain('<i<span class="highlighted"> </span>title=');
      expect(highlightBefore(html, 'x "\'"', undefined, false)).toContain('<<span class="highlighted">i</span>');
      expect(highlightBefore(html, 'x " "', undefined, false)).toContain('<i<span class="highlighted"> title</span>=');

      const nothing = ['"', '""', '"""', '" "', '"   "', ' ', '    ', 'x "\'"', '"\'" x', 'x "\'\'"', 'x " "', 'x "  " y', '\t', ' \t '];
      [undefined, '#objects-with-text-matches'].forEach(tab => {
        selectedTab = tab;
        nothing.forEach(phrase => expect([tab, phrase, hl(html, phrase)]).toEqual([tab, phrase, html]));
      });

      // A word beside such a part is still marked, and a quoted blank between words changes nothing else.
      selectedTab = undefined;
      const bright = html.replace('bright', '<span class="highlighted">bright</span>');
      expect(hl(html, 'bright "\'"')).toBe(bright);
      expect(hl(html, '" " bright')).toBe(bright);
      // An apostrophe in quotes, and a blank before a word, are still found as themselves.
      expect(hl("Thel's Motto", '"\'"')).toBe('Thel<span class="highlighted">\'</span>s Motto');
      expect(hl('The Tyger', ' tyger')).toBe('The<span class="highlighted"> Tyger</span>');
    });
  });
});
