import { TestBed } from '@angular/core/testing';
import { SearchService } from '../services/search.service';
import { StaticModalService } from '../services/static-modal.service';
import { SearchBoxComponent } from './search-box.component';
import { DateSearchComponent } from './date-search.component';
import { FieldSearchComponent } from './field-search.component';
import { MediumSearchComponent } from './medium-search.component';

/** Accessibility of the banner search box and the search page's filters (unit C: C1, C2). */
describe('search box and filters: names and roles', () => {
  const searchService: any = {
    searchConfig: { searchString: '', minDate: 1772, maxDate: 1827, useCompDate: true, usePrintDate: false, searchAllFields: true, searchAllTypes: true },
    loadSearchPage: jest.fn(), search: jest.fn(), allFields: jest.fn(), changeField: jest.fn(), allTypes: jest.fn(), changeType: jest.fn()
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchBoxComponent, DateSearchComponent, FieldSearchComponent, MediumSearchComponent],
      providers: [
        { provide: SearchService, useValue: searchService },
        { provide: StaticModalService, useValue: { open: jest.fn() } }
      ]
    }).compileComponents();
  });

  it('names the banner field, the submit button and the image-tag button', () => {
    const f = TestBed.createComponent(SearchBoxComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('input')!.getAttribute('aria-label')).toBe('Search the Archive');
    expect(el.querySelector('input')!.getAttribute('placeholder')).toBe('Search');
    expect(el.querySelector('button[type=submit]')!.getAttribute('aria-label')).toBe('Search');
    const it = [...el.querySelectorAll('button')].find(b => b.textContent!.trim() === 'IT')!;
    expect(it.getAttribute('aria-label')).toBe('IT: searchable image tags');
    expect(it.getAttribute('aria-haspopup')).toBe('dialog');
    // The <a> around it (no href; it only carries the click listener) is no second control "IT".
    expect(it.parentElement!.tagName).toBe('A');
    expect(it.parentElement!.getAttribute('role')).toBe('none');
  });

  const filters: Array<[string, any, string, number]> = [
    ['Date', DateSearchComponent, 'Date filter', 2],
    ['Type', FieldSearchComponent, 'Type filter', 8],
    ['Medium', MediumSearchComponent, 'Medium filter', 7]
  ];
  for (const [name, type, groupName, boxes] of filters) {
    it(`gives the ${name} filter a named group (not a menu) and a name to each box that holds its visible words`, () => {
      const f = TestBed.createComponent(type);
      f.detectChanges();
      const el: HTMLElement = f.nativeElement;
      const menu = el.querySelector('ul.dropdown-menu')!;
      expect(menu.getAttribute('role')).toBe('group');
      expect(menu.getAttribute('aria-label')).toBe(groupName);
      expect(el.querySelector('[role=menu]')).toBeNull();
      // A group holds no list items: its <li> are role="none" (axe listitem), the divider a separator.
      expect([...menu.querySelectorAll(':scope > li')].every(li => ['none', 'separator'].includes(li.getAttribute('role') || ''))).toBe(true);
      const inputs = [...menu.querySelectorAll('input[type=checkbox]')];
      expect(inputs.length).toBe(boxes);
      for (const input of inputs) {
        const label = input.getAttribute('aria-label') || '';
        const visible = (input.parentElement!.textContent || '').replace(/\s+/g, ' ').trim();
        expect(label.length).toBeGreaterThan(2);
        // The visible words are in the name (WCAG 2.5.3): "Any" is "Any type" / "Any medium".
        expect(label.startsWith(visible)).toBe(true);
      }
    });
  }

  it('names the two handles of the date range (C2)', () => {
    const f = TestBed.createComponent(DateSearchComponent);
    f.detectChanges();
    const handles = [...f.nativeElement.querySelectorAll('.ngrs-handle')] as HTMLElement[];
    expect(handles.map(h => h.getAttribute('aria-label'))).toEqual(['Earliest year', 'Latest year']);
    expect(handles.every(h => h.getAttribute('role') === 'slider')).toBe(true);
  });
});
