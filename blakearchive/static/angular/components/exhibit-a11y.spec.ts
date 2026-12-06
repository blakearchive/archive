import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ExhibitComponent } from './exhibit.component';
import { BlakeDataService } from '../services/blake-data.service';
import { PreviewSelectionComponent } from './preview-selection.component';
import { SearchService } from '../services/search.service';

/** Exhibition and search preview buttons for screen readers (unit C, C7). */
describe('exhibition buttons: state for screen readers', () => {
  function make(exhibitId: string) {
    const bds: any = {
      getImagesForExhibit: () => of([{ image_id: 1, dbi: 'a', title: 'One' }]),
      setSelectedExhibit: () => of(void 0),
      getCaptionsForImage: () => of({ results: [] })
    };
    TestBed.configureTestingModule({
      imports: [ExhibitComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: ActivatedRoute, useValue: { params: new BehaviorSubject({ exhibitId }) } }
      ]
    });
    const f = TestBed.createComponent(ExhibitComponent);
    f.detectChanges();
    TestBed.inject(HttpTestingController).match(() => true).forEach(r => r.flush(''));
    f.detectChanges();
    const button = (words: string) => Array.from(f.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(b => b.textContent!.includes(words))!;
    return { f, button };
  }

  it('Galleries Only and Magnify say whether they are on', () => {
    const { f, button } = make('songsofinnocence');
    const galleries = button('Galleries Only'), magnify = button('Magnify');
    expect(galleries.getAttribute('type')).toBe('button');
    expect(galleries.getAttribute('aria-pressed')).toBe('false');
    expect(magnify.getAttribute('aria-pressed')).toBe('false');
    galleries.click();
    magnify.click();
    f.detectChanges();
    expect(galleries.getAttribute('aria-pressed')).toBe('true');
    expect(magnify.getAttribute('aria-pressed')).toBe('true');
  });

  it('Exhibition Info says whether the article overlay is open, and which element it is', () => {
    const { f, button } = make('fakeblakes');
    const info = button('Exhibition Info');
    expect(info.getAttribute('aria-expanded')).toBe('true');
    expect(info.getAttribute('aria-controls')).toBe('Overlay');
    info.click();
    f.detectChanges();
    expect(info.getAttribute('aria-expanded')).toBe('false');
    expect(info.getAttribute('aria-controls')).toBeNull();
    expect(button('Magnify').getAttribute('aria-pressed')).toBe('false');
  });
});

describe('exhibition images and thumbnails: names (C10)', () => {
  it('names images by their title as plain text, else "Image N"; thumbnails "Show image N: title"; groups named', () => {
    const bds: any = {
      getImagesForExhibit: () => of([{ image_id: 1, dbi: 'a', title: 'Engraving<br>Tools of <i>engraving</i>' }, { image_id: 2, dbi: 'b', title: '' }]),
      setSelectedExhibit: () => of(void 0),
      getCaptionsForImage: () => of({ results: [] })
    };
    TestBed.configureTestingModule({
      imports: [ExhibitComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: ActivatedRoute, useValue: { params: new BehaviorSubject({ exhibitId: 'biography' }) } }
      ]
    });
    const f = TestBed.createComponent(ExhibitComponent);
    f.detectChanges();
    const imgs = Array.from(f.nativeElement.querySelectorAll('#compare img') as NodeListOf<HTMLImageElement>);
    expect(imgs.map(i => i.getAttribute('alt'))).toEqual(['Engraving, Tools of engraving', 'Image 2']);
    const thumbs = Array.from(f.nativeElement.querySelectorAll('.exhibit-thumb-slide a') as NodeListOf<HTMLElement>);
    expect(thumbs.map(a => a.getAttribute('aria-label'))).toEqual(['Show image 1: Engraving, Tools of engraving', 'Show image 2']);
    expect(f.nativeElement.querySelector('.edit-object').getAttribute('role')).toBe('group');
    expect(f.nativeElement.querySelector('.edit-object').getAttribute('aria-label')).toBe('Gallery controls');
    expect(f.nativeElement.querySelector('app-slide-box').getAttribute('aria-label')).toBe('Image thumbnails');
  });
});

describe('search preview: Add to Lightbox', () => {
  it('is a named button and adding is announced', () => {
    const s: any = {
      type: 'title', selectedWork: 0, addToLightBox: jest.fn(),
      getPreviewHref: () => 'x', getPreviewImage: () => undefined, getPreviewLabel: () => 'Object 1', getPreviewTitle: () => null
    };
    TestBed.configureTestingModule({ imports: [PreviewSelectionComponent], providers: [{ provide: SearchService, useValue: s }] });
    const f = TestBed.createComponent(PreviewSelectionComponent);
    f.componentInstance.tree = 'object';
    f.componentInstance.results = [[{}]];
    f.detectChanges();
    const add = f.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(add.getAttribute('type')).toBe('button');
    expect(add.getAttribute('aria-label')).toBe('Add to Lightbox');
    add.click();
    expect(s.addToLightBox).toHaveBeenCalledWith('object', [[{}]]);
  });

  it('SearchService tells a screen reader the object was added', () => {
    const announce = jest.fn();
    const lightbox: any = { addToCart: jest.fn(), listCartItems: () => of([]) };
    const svc = new SearchService({} as any, { setCartItems: jest.fn() } as any, lightbox, {} as any, { announce } as any);
    svc.selectedWork = 0; svc.selectedCopy = 0; svc.selectedObject = 0;
    const obj = { dbi: 'x', copy_title: 'T', copy_composition_date: '1789', title: 'O', full_object_id: 'id', physical_description: { objsize: { '#text': 's' } } };
    svc.addToLightBox('object', [[null, 1, [[null, 1, [[obj, 1]]]]]]);
    expect(lightbox.addToCart).toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith('Added to Lightbox');
  });
});
