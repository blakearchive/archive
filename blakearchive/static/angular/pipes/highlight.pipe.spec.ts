import { HighlightPipe } from './highlight.pipe';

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
});
