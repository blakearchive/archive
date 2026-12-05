import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CopyInformationComponent } from './copy-information.component';

describe('CopyInformationComponent', () => {
  let fixture: ComponentFixture<CopyInformationComponent>;
  let component: CopyInformationComponent;

  const source = (title: string, more: any = {}): any => ({
    objdescid: { objtitle: { title: { '#text': title } }, compdate: { '#text': '1794' } },
    objinfo: {},
    provenance: {},
    repository: { institution: { '#text': 'British Museum' }, repositoryid: { '@label': 'Accession number', '#text': '1856,0209.1' } },
    ...more
  });
  const el = (): HTMLElement => fixture.nativeElement;
  const terms = (): string[] => Array.from(el().querySelectorAll('dt')).map(dt => dt.textContent!.trim()).filter(t => t);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CopyInformationComponent] }).compileComponents();
    fixture = TestBed.createComponent(CopyInformationComponent);
    component = fixture.componentInstance;
  });

  it('reads the copy\'s own record', () => {
    component.copy = { virtual: false, source: source('Europe a Prophecy') };
    component.object = { source: source('not this one') };
    fixture.detectChanges();
    expect(el().querySelector('dd')!.innerHTML).toBe('<p>Europe a Prophecy</p>\n');
    expect(terms()).toEqual(['Title', 'Origination', 'Composition Date', 'Institution', 'Accession number', 'Contact Information']);
  });

  it('reads the object\'s record when the copy is a virtual group', () => {
    component.copy = { virtual: true };
    component.object = { source: source('Pestilence') };
    fixture.detectChanges();
    expect(el().querySelector('dd')!.textContent!.trim()).toBe('Pestilence');
  });

  it('takes an object in place of a copy', () => {
    component.copy = { desc_id: 'but185.1.wc.01', source: source('Pestilence') };
    fixture.detectChanges();
    expect(el().querySelector('dd')!.textContent!.trim()).toBe('Pestilence');
  });

  it('marks the words of a search phrase', () => {
    component.copy = { virtual: false, source: source('Europe a Prophecy') };
    component.highlight = 'europe';
    fixture.detectChanges();
    expect(el().querySelector('dd')!.innerHTML).toContain('<span class="highlighted">Europe</span>');
    // passed on to the entries below
    component.highlight = '1794';
    fixture.detectChanges();
    expect(el().querySelector('app-copy-info-dl dd')!.innerHTML).toContain('<span class="highlighted">1794</span>');
  });

  it('lists every collection of a divided copy, with a rule between them', () => {
    component.copy = { virtual: false, source: source('America', {
      repository: undefined,
      repositories: { repository: [
        { institution: { '#text': 'Morgan Library' }, department: { '#text': 'Printed Books' } },
        { institution: { '#text': 'British Museum' }, repositoryid: [{ '@label': 'Accession number', '#text': '1' }, { '@label': 'Register', '#text': '2' }] }
      ] }
    }) };
    fixture.detectChanges();
    const lists = el().querySelectorAll('.col-sm-6:last-child h3 ~ dl');
    // provenance, then one list for each collection
    expect(lists.length).toBe(3);
    expect(lists[1].textContent).toContain('Morgan Library');
    expect(lists[1].textContent).toContain('Printed Books');
    expect(lists[1].querySelector('div[style]')).not.toBeNull();
    expect(Array.from(lists[2].querySelectorAll('dt')).map(dt => dt.textContent!.trim())).toEqual(['Institution', 'Accession number', 'Register', 'Contact Information']);
    expect(lists[2].querySelector('div[style]')).toBeNull();
  });

  it('shows nothing it cannot find, without failing', () => {
    component.copy = undefined;
    expect(() => fixture.detectChanges()).not.toThrow();
    component.copy = { virtual: false, source: {} };
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(component.getOriginationRole(undefined)).toBeUndefined();
    expect(component.getOriginationRole([{ '#text': 'author' }, { '#text': 'etcher' }])).toBe('author etcher');
  });
});
