import { TextTranscriptionComponent, expandSelfClosingTags } from './text-transcription.component';

describe('expandSelfClosingTags', () => {
  it('gives an element written the XML way an end tag', () => {
    expect(expandSelfClosingTags('<div class="tei-vspace"/>')).toBe('<div class="tei-vspace"></div>');
    expect(expandSelfClosingTags('<td/><span/>')).toBe('<td></td><span></span>');
    expect(expandSelfClosingTags('<span class="tei-hspace" style="width:2em" />')).toBe('<span class="tei-hspace" style="width:2em" ></span>');
  });

  it('leaves the elements HTML has no end tag for', () => {
    const html = '<br/><hr/><img src="/images/a.jpg"/><input type="text"/>';
    expect(expandSelfClosingTags(html)).toBe(html);
  });

  it('leaves ordinary markup and text', () => {
    const html = '<div class="tei-line">The Book of <span class="tei-hi">Thel</span> 3/4</div>';
    expect(expandSelfClosingTags(html)).toBe(html);
  });

  it('keeps what follows the element out of it', () => {
    const container = document.createElement('div');
    container.innerHTML = expandSelfClosingTags('<table><tr><td class="tei-line-number"/><td>THEL</td></tr></table><div class="tei-vspace"/><p>after</p>');

    expect(container.querySelectorAll('td').length).toBe(2);
    expect(container.querySelector('.tei-vspace').children.length).toBe(0);
    expect(container.querySelector('p').parentElement).toBe(container);
  });
});

describe('TextTranscriptionComponent', () => {
  let modal: any;
  let component: TextTranscriptionComponent;

  beforeEach(() => {
    modal = { open: jest.fn() };
    component = new TextTranscriptionComponent(modal);
  });

  it('knows whether the object has a transcription', () => {
    expect(component.hasMarkupText()).toBe(false);
    component.object = { markup_text: '' };
    expect(component.hasMarkupText()).toBe(false);
    component.object = { markup_text: '<div>THEL</div>' };
    expect(component.hasMarkupText()).toBe(true);
  });

  it('prepares the transcription again only when it changes', () => {
    component.object = { markup_text: '<div class="tei-vspace"/>one' };
    expect(component.markupText()).toBe('<div class="tei-vspace"></div>one');

    component.object = { markup_text: '<div class="tei-vspace"/>two' };
    expect(component.markupText()).toBe('<div class="tei-vspace"></div>two');

    component.object = undefined;
    expect(component.markupText()).toBe('');
  });

  it('offers the colour key when the markup uses a convention the key explains', () => {
    expect(component.hasColorKeyMarkup('<span class="tei-del-overstrike">x</span>')).toBe(true);
    expect(component.hasColorKeyMarkup('<span class="tei-gap"></span>')).toBe(true);
    expect(component.hasColorKeyMarkup('<hi rend="i">x</hi>')).toBe(true);
    expect(component.hasColorKeyMarkup('<div class="tei-line">plain</div>')).toBe(false);
    expect(component.hasColorKeyMarkup('')).toBe(false);
    expect(component.hasColorKeyMarkup(undefined)).toBe(false);
  });

  it('opens the colour key in a modal', () => {
    component.colorKeyOpen('lg');
    expect(modal.open).toHaveBeenCalledWith('/static/controllers/modal/colorKeyModal.html', 'lg');
  });
});
