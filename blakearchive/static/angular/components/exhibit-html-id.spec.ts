import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ExhibitComponent } from './exhibit.component';
import { ExhibitViewComponent } from './exhibit-view.component';
import { BlakeDataService } from '../services/blake-data.service';

/**
 * The exhibition article is fetched from /api/exhibit-html/<exhibitId>, and
 * the id comes from the page's address (/exhibit/<id>). It is sent as one
 * path segment (finding CF-3).
 */
describe('the exhibition article request', () => {
  const cases: Array<[string, string]> = [
    ['illuminatedprinting', '/api/exhibit-html/illuminatedprinting'],
    ['fakeblakes', '/api/exhibit-html/fakeblakes'],
    ['../static/controllers/staticpage/meta.json', '/api/exhibit-html/..%2Fstatic%2Fcontrollers%2Fstaticpage%2Fmeta.json'],
    ['a\\b', '/api/exhibit-html/a%5Cb'],
    ['a?b', '/api/exhibit-html/a%3Fb'],
    ['a#b', '/api/exhibit-html/a%23b'],
    ['a%2Fb', '/api/exhibit-html/a%252Fb'],
    ['a b', '/api/exhibit-html/a%20b'],
    ['..', '/api/exhibit-html/%252E%252E'],
    ['.', '/api/exhibit-html/%252E']
  ];

  it('on the exhibition page', () => {
    const params = new BehaviorSubject<any>({ exhibitId: cases[0][0] });
    const bds: any = { getImagesForExhibit: () => of([]), setSelectedExhibit: () => of(void 0), getCaptionsForImage: () => of({}) };
    TestBed.configureTestingModule({
      imports: [ExhibitComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: ActivatedRoute, useValue: { params } }
      ]
    });
    const f = TestBed.createComponent(ExhibitComponent);
    f.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    cases.forEach(([id, url], i) => {
      if (i > 0) params.next({ exhibitId: id });
      http.expectOne(url).flush('');
    });
    http.verify();
    f.destroy();
  });

  it('in the exhibition column beside an object', () => {
    const requested: string[] = [];
    const view = new ExhibitViewComponent({ get: (url: string) => (requested.push(url), of('')) } as any);
    cases.forEach(([id]) => {
      view.exhibitId = id;
      view.ngOnChanges();
    });
    expect(requested).toEqual(cases.map(([, url]) => url));
  });
});
