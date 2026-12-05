import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchService } from '../services/search.service';
import { StaticModalService } from '../services/static-modal.service';
import { SearchBoxComponent } from './search-box.component';

describe('SearchBoxComponent', () => {
  let fixture: ComponentFixture<SearchBoxComponent>;
  let s: any;

  const input = (): HTMLInputElement => fixture.nativeElement.querySelector('input');

  beforeEach(async () => {
    s = { searchConfig: { searchString: 'tyger' }, loadSearchPage: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [SearchBoxComponent],
      providers: [
        { provide: SearchService, useValue: s },
        { provide: StaticModalService, useValue: { open: jest.fn() } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(SearchBoxComponent);
    fixture.detectChanges();
  });

  it('shows the search string of the search service', async () => {
    await fixture.whenStable();
    expect(input().value).toBe('tyger');

    s.searchConfig.searchString = 'songs urizen';
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input().value).toBe('songs urizen');
  });

  it('writes what is typed into the search service', () => {
    input().value = 'lamb';
    input().dispatchEvent(new Event('input'));
    expect(s.searchConfig.searchString).toBe('lamb');
  });

  it('empties the field when it is clicked', async () => {
    await fixture.whenStable();
    input().click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(s.searchConfig.searchString).toBeNull();
    expect(input().value).toBe('');
  });

  it('opens the search page when sent', () => {
    fixture.nativeElement.querySelector('button[type=submit]').click();
    expect(s.loadSearchPage).toHaveBeenCalled();
  });
});
