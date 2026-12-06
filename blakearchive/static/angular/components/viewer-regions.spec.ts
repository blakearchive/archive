import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { ApplicationStateService } from '../services/application-state.service';
import { ObjectComparisonComponent } from './object-comparison.component';
import { SupplementalImageViewerComponent } from './supplemental-image-viewer.component';

// The build loads Sortable with a webpack-only "!!" path.
jest.mock('!!../../js/Sortable/Sortable.js', () => ({ create: () => ({ destroy: () => {} }) }), { virtual: true });

// B9: the comparison and the supplemental views are named regions; the
// compared images have alt text (B6).
describe('viewer regions', () => {
  const object = { object_id: 1, desc_id: 'thel.b.illbk.02', dbi: 'thel.b.p2', title: 'THEL', full_object_id: 'Object 2', copy_bad_id: 'thel.b',
    supplemental_objects: [{ desc_id: 'thel.b.illbk.02.s', dbi: 's', full_object_id: 'Object 2s' }] };
  const bds: any = { object, copy: { bad_id: 'thel.b' }, work: { medium: 'illbk' }, fragment_pairs: [], copyObjects: [object] };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ObjectComparisonComponent, SupplementalImageViewerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: BlakeDataService, useValue: bds },
        { provide: ObjectViewerService, useValue: { userestrictOpen: jest.fn(), changeObject: jest.fn() } }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
  });

  it('Compare is a region named "Compare objects", its images named by object', () => {
    const fixture = TestBed.createComponent(ObjectComparisonComponent);
    fixture.detectChanges();
    const compare = fixture.nativeElement.querySelector('#compare') as HTMLElement;
    expect(compare.getAttribute('role')).toBe('region');
    expect(compare.getAttribute('aria-label')).toBe('Compare objects');
    expect((fixture.nativeElement.querySelector('#compare img') as HTMLElement).getAttribute('alt')).toBe('THEL, Object 2');
    fixture.destroy();
  });

  it('the supplemental views are a region named "Supplemental views"', () => {
    const fixture = TestBed.createComponent(SupplementalImageViewerComponent);
    fixture.detectChanges();
    const supp = fixture.nativeElement.querySelector('#suppImages') as HTMLElement;
    expect(supp.getAttribute('role')).toBe('region');
    expect(supp.getAttribute('aria-label')).toBe('Supplemental views');
    fixture.destroy();
  });
});
