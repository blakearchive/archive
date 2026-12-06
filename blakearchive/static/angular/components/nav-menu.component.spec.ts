import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { NavMenuComponent } from './nav-menu.component';
import { BlakeDataService } from '../services/blake-data.service';

describe('NavMenuComponent', () => {
  beforeEach(() => sessionStorage.clear());

  const work = (bad_id: string, medium: string, menuTitle: string, composition_date_value: number, image?: string) =>
    ({ bad_id, medium, menuTitle, title: menuTitle, composition_date_value, composition_date_string: String(composition_date_value), image });

  const create = (works: any[], exhibits: any[] = []) => {
    const bds: any = { getWorks: jest.fn().mockReturnValue(of(works)), getExhibits: jest.fn().mockReturnValue(of(exhibits)) };
    const component = new NavMenuComponent(bds);
    component.ngOnInit();
    return { component, bds };
  };

  it('sorts each list by composition date and puts works in their categories', () => {
    const { component } = create([
      work('b', 'illbk', 'B', 1795),
      work('a', 'illbk', 'A', 1789),
      work('p', 'penc', 'Sketch', 1780, 'preview'),
      work('x', 'unknown', 'X', 1700)
    ], [{ exhibit_id: 'ex', title: 'Exhibit', composition_date_string: '2020' }, { exhibit_id: 'illuminatingvala', title: 'Hidden' }]);

    expect(component.lists.illuminated_books.map(w => w.bad_id)).toEqual(['a', 'b']);
    expect(component.lists.drawings_pencil.map(w => w.bad_id)).toEqual(['p']);
    expect(component.lists.exhibits.map(w => w.bad_id)).toEqual(['ex']);
    expect(component.allWorksCompDateValue.map(w => w.bad_id)).toEqual(['x', 'p', 'a', 'b', 'ex']);
  });

  it('files titles without leading articles and quotation marks, keeping works of the same title in date order', () => {
    const { component } = create([
      work('late', 'ltr', 'Letter', 1805),
      work('the', 'illbk', 'The Book of Thel', 1789),
      work('early', 'ltr', 'Letter', 1791),
      work('q', 'ms', '"An Island in the Moon"', 1784)
    ]);

    expect(component.allWorksAlpha.map(w => w.bad_id)).toEqual(['the', 'q', 'early', 'late']);
  });

  it('leaves the lists empty and keeps nothing when the exhibitions cannot be read', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const bds: any = {
      getWorks: jest.fn().mockReturnValue(of([work('a', 'illbk', 'A', 1789)])),
      getExhibits: jest.fn().mockReturnValue(throwError(() => new Error('404')))
    };
    const component = new NavMenuComponent(bds);
    component.ngOnInit();

    expect(component.lists.illuminated_books).toEqual([]);
    expect(component.allWorksAlpha).toEqual([]);
    expect(sessionStorage.getItem('blake-nav-menu-v1')).toBeNull();
    errors.mockRestore();
  });

  it('stretches the list of a clicked heading across the window', () => {
    const { component } = create([]);
    const item = document.createElement('li');
    const menu = document.createElement('ul');
    menu.className = 'dropdown-menu';
    item.appendChild(menu);
    item.getBoundingClientRect = () => ({ left: 120 } as DOMRect);
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1385 });

    component.stretch(item);

    expect(menu.style.width).toBe('1385px');
    expect(menu.style.left).toBe('-120px');
  });
});

describe('NavMenuComponent for screen readers (disclosures, not ARIA menus)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => (document.body.innerHTML = ''));

  function render() {
    const works = [
      { bad_id: 'thel', medium: 'illbk', menuTitle: 'The Book of Thel', composition_date_value: 1789, composition_date_string: '1789' },
      { bad_id: 'p1', medium: 'paint', menuTitle: 'A Painting', composition_date_value: 1800, composition_date_string: '1800' }
    ];
    TestBed.configureTestingModule({
      providers: [
        { provide: BlakeDataService, useValue: { getWorks: () => of(works), getExhibits: () => of([]) } },
        { provide: Router, useValue: { events: new Subject() } }
      ]
    });
    const fixture = TestBed.createComponent(NavMenuComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('gives the menu the id the Table of Contents button points at', () => {
    const { el } = render();
    expect(el.querySelector('ul.blake-menu')!.id).toBe('works-menu');
  });

  it('has no menu roles on the lists, and the scrolling column wrappers are presentation', () => {
    const { el } = render();
    const lists = Array.from(el.querySelectorAll('ul.dropdown-menu'));
    expect(lists.length).toBe(8);
    lists.forEach(list => expect(list.getAttribute('role')).toBeNull());
    const columns = Array.from(el.querySelectorAll('ul.dropdown-menu > div'));
    expect(columns.length).toBe(4);
    columns.forEach(div => expect(div.getAttribute('role')).toBe('presentation'));
  });

  it('each heading is a collapsed button that controls its list and announces no pop-up menu', () => {
    const { el } = render();
    const heads = Array.from(el.querySelectorAll('ul.blake-menu > li > a[dropdown-toggle]'));
    expect(heads.length).toBe(8);
    heads.forEach(head => {
      expect(head.getAttribute('role')).toBe('button');
      expect(head.getAttribute('aria-expanded')).toBe('false');
      expect(head.getAttribute('aria-haspopup')).toBeNull();
      const list = head.parentElement!.querySelector('ul.dropdown-menu')!;
      expect(head.getAttribute('aria-controls')).toBe(list.id);
    });
  });
});
