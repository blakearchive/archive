import { HighlightPipe, escapeRegExp } from './highlight.pipe';

// The cases below are the AngularJS "highlight" filter's answers for the same
// input, except where that marked the inside of a comment, of a tag, of a
// character reference or of its own marks, missed a word right after a
// reference without its semicolon, used the phrase as a pattern, marked every
// blank or every character for a phrase with nothing to find, or made the
// text longer than the limit.
describe('HighlightPipe', () => {
  let selectedTab: string | undefined;
  const pipe = new HighlightPipe(
    { bypassSecurityTrustHtml: (x: string) => x } as any,
    { getCurrentState: () => ({ selectedTab }) } as any
  );
  const hl = (text: any, phrase?: any, alt?: any[]) => pipe.transform(text, phrase, alt) as any as string;
  const mark = (words: string, name = 'highlighted') => '<span class="' + name + '">' + words + '</span>';
  /** A word marked inside its own mark, so many times. */
  const nested = (word: string, times: number, name = 'highlighted') => {
    for (let i = 0; i < times; i++) word = mark(word, name);
    return word;
  };
  const repeated = (word: string, times: number) => Array.from({ length: times }, () => word).join(' ');
  const textMatches = '#objects-with-text-matches';
  const text = 'And did those feet in ancient time ANDROID';
  const text2000 = 'Tyger Tyger burning bright In the forests of the night What immortal hand or eye '.repeat(25).slice(0, 2000);

  beforeEach(() => (selectedTab = undefined));

  it('returns the text as it is without a phrase', () => {
    expect(hl(text)).toBe(text);
    expect(hl(text, '')).toBe(text);
    expect([hl(null), hl(undefined, 'tyger'), hl('null and void', null)]).toEqual(['', '', 'null and void']);
  });

  it('marks every word of the phrase from a word boundary', () => {
    expect(hl('The Tyger burning bright', 'tyg bright')).toBe('The ' + mark('Tyger') + ' burning ' + mark('bright'));
  });

  it('matches a quoted phrase whole', () => {
    expect(hl('burning bright, burning', '"burning bright"')).toBe(mark('burning bright') + ', burning');
    // A phrase in quotation marks loses every one of them, and a quoted part its apostrophes too.
    expect(hl('a b, thels', '"a" "b"')).toBe(mark('a b') + ', thels');
    expect(hl('a b, thels', 'x "thel\'s"')).toBe('a b, ' + mark('thels'));
  });

  it('drops AND between words, but not at the very start of the phrase', () => {
    expect(hl(text, 'feet AND time AND did')).toBe('And ' + mark('did') + ' those ' + mark('feet') + ' in ancient ' + mark('time') + ' ANDROID');
    expect(hl(text, 'AND feet')).toBe(mark('And') + ' did those ' + mark('feet') + ' in ancient time ' + mark('ANDROID'));
  });

  it('matches a phrase that starts with a space as one pattern', () => {
    expect(hl('The Tyger', ' tyger')).toBe('The' + mark(' Tyger'));
  });

  it('also marks the original spelling of a regularised word', () => {
    // The regular spelling is looked for in the phrase in small letters, and replaced where it first occurs.
    const spelling = [{ reg: 'tiger', orig: 'tyger' }];
    expect(hl('The Tyger and the tiger', 'Tiger', spelling)).toBe('The ' + mark('Tyger') + ' and the ' + mark('tiger'));
    expect(hl('The Tyger', 'tiger tiger', spelling)).toBe('The ' + mark('Tyger'));
  });

  it('marks each line of a matching passage on the text-matches tab', () => {
    selectedTab = textMatches;
    // The passages arrive as the JSON text of bds.fragment_pairs.
    expect(hl('Tyger Tyger, burning bright, In the forests', JSON.stringify(['Tyger Tyger burning<br>In the'])))
      .toBe(mark('Tyger Tyger, burning', 'highlightedMatch') + ' bright, ' + mark('In the', 'highlightedMatch') + ' forests');
  });

  it('marks a word in the text, and not in a tag, a character reference or the marks before it', () => {
    // Marked there too, the page showed pieces of code: "line" is in the class, "left" in the style, "a" begins "amp".
    const row = '<td class="tei-line-text" style="text-align:left"><span>&#160;Satan &amp; Adam: a line of text left</span></td>';
    expect(hl(row, 'line')).toBe(row.replace('a line', 'a ' + mark('line')));
    expect(hl(row, 'text left')).toBe(row.replace('of text left', 'of ' + mark('text') + ' ' + mark('left')));
    expect(hl(row, 'a')).toBe(row.replace('Adam: a ', mark('Adam') + ': ' + mark('a') + ' '));
    expect(hl(row, '":"')).toBe(row.replace('Adam:', 'Adam' + mark(':')));
    ['td class style align span tei', 'amp 160', '"&"', '"<"', '">"', '"="', '";"', '"#"', '"class="', '"</span>"', '"&amp;"', ' <', 'x "-"']
      .forEach(phrase => expect([phrase, hl(row, phrase)]).toEqual([phrase, row]));
    expect(hl('Cherubim & Seraphim &amp; more', '"&"')).toBe('Cherubim ' + mark('&') + ' Seraphim &amp; more');
    // A numeric reference needs no semicolon in a browser, a named one does (the Archive has "&#8230that" and "&c.").
    expect(hl('to Work &amp; find &#8230that Felpham &#x2026 that, &c.', '8230 x2026 that c'))
      .toBe('to Work &amp; find &#8230' + mark('that') + ' Felpham &#x2026 ' + mark('that') + ', &' + mark('c') + '.');
    expect(hl('&frac12; 12 &#xA0;xa0 &#X2a; a', 'frac12 xa0 x2a 12 a'))
      .toBe('&frac12; ' + mark('12') + ' &#xA0;' + mark('xa0') + ' &#X2a; ' + mark('a'));

    // A later word that is also in the marks of an earlier one: "high", "span", "class", the "s" of a possessive.
    const tyger = '<i title="The Tyger">The Tyger</i> burning bright on high';
    expect(hl(tyger, 'tyger high span class')).toBe('<i title="The Tyger">The ' + mark('Tyger') + '</i> burning bright on ' + mark('high'));
    expect(hl("<p>Blake's songs</p>", "Blake's")).toBe('<p>' + mark('Blake') + "'" + mark('s') + ' ' + mark('songs') + '</p>');
    // The same word twice is marked inside its own mark.
    expect(hl('The Tyger', 'tyger tyger')).toBe('The ' + nested('Tyger', 2));

    selectedTab = textMatches;
    expect(hl(row, JSON.stringify(['a line of text<br>Satan'])))
      .toBe(row.replace('Satan', mark('Satan', 'highlightedMatch')).replace('a line of text', mark('a line of text', 'highlightedMatch')));
  });

  it('leaves the markup as the browser reads it, whatever the phrase', () => {
    // What the browser makes of a piece of HTML, and of marked HTML with the marks taken out again.
    const parsed = (html: string) => {
      const box = document.createElement('div');
      box.innerHTML = html;
      box.normalize();
      return box;
    };
    const withoutMarks = (html: string) => {
      const box = parsed(html);
      box.querySelectorAll('span.highlighted, span.highlightedMatch').forEach(m => m.replaceWith(...Array.from(m.childNodes)));
      box.normalize();
      return box.innerHTML;
    };
    // A title, transcriptions, a note and a description, with the markup they have in the Archive's data.
    const pieces = [
      'And did those feet in ancient time ANDROID',
      '<i title="The Tyger">The Tyger</i> burning bright, in the forests of the night',
      '<span class="tei-line">Tyger Tyger, burning bright,</span><br><span class="tei-line">In the forests of the night;</span>',
      '<div class="note"><p>Blake\'s "Tyger" (1794) [plate 42], Thel&apos;s Motto &amp; '
        + '<a href="/copy/thel.b?descId=thel.b.illbk.01">The Book of Thel, copy B</a></p></div>',
      '<div xmlns:exist="http://exist.sourceforge.net/NS/exist"><phystext><table class="tei-table" style="text-align:left">'
        + '<tr><td class="tei-line-number">2</td><td class="tei-line-note"/><td class="tei-line-text" style="text-align:left">'
        + '<span>&#1497;&#1492;<span>&#160;&#160;</span>&amp; his two Sons Satan &amp; Adam as they were copied from the Cherubim; '
        + 'a line of text left in the net</span></td></tr></table></phystext></div>',
      '<illusobjdesc><!-- a note for the editors: line 10 --><p style="font-size: 16px;">Gallery 3: <i>Songs of Innocence &amp; of '
        + 'Experience</i> Copy <span style="text-transform:none">f</span>, a table &#8212; 10 lines &#169; 2027; high class</p></illusobjdesc>'
    ];
    // Ordinary phrases, and words and characters that are also in that markup or in the marks.
    const phrases = [
      'tyger', 'tyg bright', 'tyger tyger', '"burning bright"', ' tyger', 'feet AND time', "blake's tyger", '"thel\'s motto"', 'a', 'the',
      '1794 10', 'line', 'text left', 'number note table net exist', 'style align font size px none', 'amp 160 8212 apos',
      'td tr div href http', 'tei copy b i p', 'class span title br', 'tyger high', 'tyger span span', 'the highlighted', 'high class span',
      'tyger s c h', 'songs a', '"<"', '">"', '"="', '"&"', '";"', '"/"', '"#"', '"-"', '"class="', '"tei-line"', '"&amp;"', '"<br>"',
      '"</i>"', ' <', ' >', ' =', 'x "<"', 'x ">"', 'x "="', 'x "&"', 'x ";"', 'x "-"', 'x "/"'
    ];
    let marked = 0;
    [undefined, textMatches].forEach(tab => {
      selectedTab = tab;
      pieces.forEach(piece => phrases.forEach(phrase => {
        const output = hl(piece, phrase);
        expect([tab, phrase, withoutMarks(output)]).toEqual([tab, phrase, parsed(piece).innerHTML]);
        marked += output === piece ? 0 : 1;
      }));
    });
    expect(marked).toBeGreaterThan(100);
  });

  it('keeps private-use characters, thousands of tags and unclosed tags in their places', () => {
    // Private-use characters stand in for the markup while the text is marked.
    const odd = '\uE000\uF000 Tyger \uF800 burning \uF801\uF802 <b>bright</b> \uE03F\uF03F\uF8FF';
    expect(hl(odd, 'tyger bright')).toBe(odd.replace('Tyger', mark('Tyger')).replace('bright', mark('bright')));
    // A phrase with one of them finds nothing; a word beside it is still marked.
    ['"\uE000\uF000"', '"\uF800"', ' \uF801', '"\uF800 burning"', 'x "\uF000"']
      .forEach(phrase => expect([phrase, hl(odd, phrase)]).toEqual([phrase, odd]));
    expect(hl(odd, 'tyger "\uF000"')).toBe(odd.replace('Tyger', mark('Tyger')));
    // Nor does it find the stand-in of a tag (here of <i>, the first piece), or that of a mark an earlier run put in.
    const tag = String.fromCharCode(0xF000);
    const close = String.fromCharCode(0xF801);
    ['"' + tag + '"', '"' + tag + 'Tyger"'].forEach(phrase => expect([phrase, hl('<i>Tyger</i> burning', phrase)]).toEqual([phrase, '<i>Tyger</i> burning']));
    expect(hl('Tyger', '"' + close + '"', [{ reg: close, orig: 'tyger' }])).toBe(mark('Tyger'));

    // 5,000 tags, each one different: stand-ins of one, two and three characters.
    const lines = Array.from({ length: 5000 }, (_, i) => 'Tyger ' + i + '<br class="line' + i + '">').join('');
    expect(hl(lines, 'tyger line') === lines.replace(/Tyger/g, mark('Tyger'))).toBe(true);

    // A tag, a comment or a quoted value that is not closed runs to the end of the text, a quoted ">" does not
    // end a tag, a comment ends where a browser ends it, and a "<" before a blank or a digit is text.
    [
      ['The Tyger <b class="a > tyger', 'The ' + mark('Tyger') + ' <b class="a > tyger'],
      ['The Tyger <b class = \'a > tyger', 'The ' + mark('Tyger') + ' <b class = \'a > tyger'],
      ['Tyger <!-- a > tyger', mark('Tyger') + ' <!-- a > tyger'],
      ['<!-- a > tyger --> Tyger <!-- b -->', '<!-- a > tyger --> ' + mark('Tyger') + ' <!-- b -->'],
      ['<!--> Tyger <!---> tyger <!-- x --!> tygers -->',
        '<!--> ' + mark('Tyger') + ' <!---> ' + mark('tyger') + ' <!-- x --!> ' + mark('tygers') + ' -->'],
      ['<?xml tyger?><!DOCTYPE tyger> Tyger', '<?xml tyger?><!DOCTYPE tyger> ' + mark('Tyger')],
      ['<p title="a > tyger" lang = "b > tyger">Tyger</p>', '<p title="a > tyger" lang = "b > tyger">' + mark('Tyger') + '</p>'],
      ['<p title=\'a > tyger\' lang = \'b > tyger\'>Tyger</p>', '<p title=\'a > tyger\' lang = \'b > tyger\'>' + mark('Tyger') + '</p>'],
      ['a < tyger > b, x<3 tygers', 'a < ' + mark('tyger') + ' > b, x<3 ' + mark('tygers')]
    ].forEach(([piece, expected]) => expect(hl(piece, 'tyger')).toBe(expected));
  });

  it('matches a phrase\'s pattern characters as themselves', () => {
    expect(hl('Tyger (1794) [plate 42] cost $5.00? a{2,1} x*y a|b c^d \\e', '"(1794)"'))
      .toBe('Tyger ' + mark('(1794)') + ' [plate 42] cost $5.00? a{2,1} x*y a|b c^d \\e');
    expect(hl('Is it the pit? or the pot', '"pit?"')).toBe('Is it the ' + mark('pit?') + ' or the pot');
    expect(hl('Tyger (1794) [plate 42]', ' [plate 42]')).toBe('Tyger (1794)' + mark(' [plate 42]'));
    expect(hl('cost $5.00 or $500', '"$5.00"')).toBe('cost ' + mark('$5.00') + ' or $500');
    expect(hl('the pit.x or the pot', 'the "pit.x"')).toBe(mark('the') + ' ' + mark('pit.x') + ' or ' + mark('the') + ' pot');
    expect(hl('a\\b', '"\\"')).toBe('a' + mark('\\') + 'b');
    expect(escapeRegExp('.*+?^${}()|[]\\')).toBe('\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\');
    expect(escapeRegExp("Tyger tyger 1794 Blake's \"Thel\"")).toBe("Tyger tyger 1794 Blake's \"Thel\"");

    // Used as a pattern, such a phrase cut parts out of the HTML with its groups, or was no pattern at all.
    const html = '<i title="The Tyger">The Tyger</i> burning <b>bright</b>, in the forests';
    ['"<i[^>]*>)(.*?</i>"', '"Tyg)er("', ' <i[^>]*>)(.*?</i>', '"(.)(.)"', ' (<[^>]+>)(\\w+)', '"$2$1"', '"b>)(bright"', '"[^]*"',
      'x "(\\w+)(\\s)(\\w+)"', '"("', ' (', '"[a-"', '"a{2,1}"', '"*"', '"?"', '")("', '"(?<"', '"\\k<x>"', 'x "["']
      .forEach(phrase => expect([phrase, hl(html, phrase)]).toEqual([phrase, html]));
    expect(hl(html, 'tyger "(\\w+)(\\s)(\\w+)"')).toBe(html.replace('The Tyger<', 'The ' + mark('Tyger') + '<'));
  });

  it('marks nothing for a phrase, or a quoted part, of quotation marks, apostrophes or blanks only', () => {
    // Such a phrase put a mark between every two characters, around every blank or around every word.
    const html = '<i title="The Tyger">The Tyger</i> burning <b>bright</b>';
    const nothing = ['"', '""', '"""', '" "', '"   "', ' ', '    ', 'x "\'"', '"\'" x', 'x "\'\'"', 'x " "', 'x "  " y', '\t', ' \t '];
    [undefined, textMatches].forEach(tab => {
      selectedTab = tab;
      nothing.forEach(phrase => expect([tab, phrase, hl(html, phrase)]).toEqual([tab, phrase, html]));
    });
    // A word beside such a part is still marked, and an apostrophe in quotes is found as itself.
    selectedTab = undefined;
    expect(hl(html, 'bright "\'"')).toBe(html.replace('bright', mark('bright')));
    expect(hl(html, '" " bright')).toBe(html.replace('bright', mark('bright')));
    expect(hl("Thel's Motto", '"\'"')).toBe('Thel' + mark("'") + 's Motto');
  });

  it('finishes within a second on 2,000 characters for the phrases that froze the tab', () => {
    // Patterns in quotes, or after a blank, that go back over the text without end (findings CF-1 and PR-3).
    // The limit is wide on purpose: a pause on a shared test machine must not fail the test, a call of seconds must.
    const freezing = ['tyger "(\\w+\\s?)+#"', '"(\\w+\\s?)+$$"', ' (\\w+\\s?)+#', '"(.*.*)*#"', ' (([A-Za-z]+\\s*)+)+%',
      '"((a|b|c|d|e|f|g|h|i|j|k|l|m|n|o|p|q|r|s|t|u|v|w|x|y|z|\\s)+)+#"'];
    [undefined, textMatches].forEach(tab => {
      selectedTab = tab;
      freezing.forEach(phrase => {
        const start = Date.now();
        const result = hl(text2000, phrase);
        expect([phrase, Date.now() - start < 1000]).toEqual([phrase, true]);
        // The pattern characters are not in the text, so only plain words can be marked.
        expect(result.replace(/<span class="highlighted(Match)?">|<\/span>/g, '')).toBe(text2000);
      });
    });
  });

  it('marks a word once when it is also in the marks, and drops a marking that passes the limit', () => {
    // After a marked word, every "span" tripled the marks and every "class" doubled them: four of them made
    // 2,000 characters into more than 100,000, twelve into hundreds of megabytes. The marks are no text now.
    ['tyger ' + 'span '.repeat(12), 'tyger ' + 'class '.repeat(14), 'TYGER SPAN SPAN SPAN SPAN', 'tyger sp spa cl cla hig highl s c'].forEach(phrase => {
      const start = Date.now();
      expect(hl(text2000, phrase)).toBe(text2000.replace(/Tyger/g, mark('Tyger')));
      expect([phrase, Date.now() - start < 1000]).toEqual([phrase, true]);
    });

    // A word that is in the phrase several times is marked inside its own mark: 33 characters more each time,
    // 38 on the text-matches tab. Up to twenty times the text plus 2,000 characters the marking is kept.
    const tygers = 'tyger '.repeat(1000);                                                       // 6,000 characters: the limit is 122,000
    expect(hl(tygers, repeated('tyger', 3))).toBe((nested('tyger', 3) + ' ').repeat(1000));     // 105,000
    expect(hl(tygers, repeated('tyger', 4))).toBe(tygers);                                      // 138,000
    const line = 'The Tyger burning bright.';                                                   // 25 characters: the limit is 2,500
    expect(hl(line, repeated('tyger', 75))).toBe('The ' + nested('Tyger', 75) + ' burning bright.');   // 2,500: just the limit
    expect(hl(line, repeated('tyger', 76))).toBe(line);                                         // 2,533
    // One quoted character that makes up the text passes the limit in a single step.
    expect(hl('a'.repeat(151) + 'bbbbbb', '"a"')).toBe(mark('a').repeat(151) + 'bbbbbb');       // 157 characters; 5,140: just the limit
    expect(hl('a'.repeat(152) + 'bbbbbb', '"a"')).toBe('a'.repeat(152) + 'bbbbbb');             // 158 characters; 5,174: the limit is 5,160
    // The runs for alternative spellings count as well, also for a phrase that starts with a blank.
    const both = 'tyger tiger '.repeat(500);                                                    // 6,000 characters
    const spellings = (times: number, reg = 'tiger') => Array.from({ length: times }, () => ({ reg, orig: 'tyger' }));
    expect(hl(both, 'tiger', spellings(6))).toBe((nested('tyger', 6) + ' ' + mark('tiger') + ' ').repeat(500));   // 121,500
    expect(hl(both, 'tiger', spellings(7))).toBe(both);                                         // 138,000
    expect(hl(line, ' tyger', spellings(74, 'tyger'))).toBe('The' + nested(' Tyger', 75) + ' burning bright.');   // 2,500: just the limit
    expect(hl(line, ' tyger', spellings(75, 'tyger'))).toBe(line);                              // 2,533
    // Once past the limit the marking stays dropped, whatever the runs after it find (here they have no word to find).
    expect(hl(line, '-', [...spellings(76, '-'), { reg: '-', orig: '-' }])).toBe(line);
    selectedTab = textMatches;
    expect(hl('tyger', repeated('tyger', 55))).toBe(nested('tyger', 55, 'highlightedMatch'));   // 2,095
    expect(hl('tyger', repeated('tyger', 56))).toBe('tyger');                                   // 2,133
  });
});
