import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ExhibitViewComponent } from './exhibit-view.component';
import { MagnifyImagePreviewDirective } from '../directives/magnify-image-preview.directive';

@Component({
  standalone: true,
  imports: [ExhibitViewComponent, MagnifyImagePreviewDirective],
  template: `<app-exhibit-view exhibitId="biography"></app-exhibit-view><img magnify-image-preview src="/images/previews/x/a.100.jpg">`
})
class HostComponent {}

describe('ExhibitViewComponent and MagnifyImagePreviewDirective', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
  });

  afterEach(() => {
    document.querySelectorAll('.glass-preview').forEach(glass => glass.remove());
  });

  it('shows the exhibition article in its white column', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/exhibit-html/biography').flush('<p>Article</p>');
    fixture.detectChanges();

    const column = fixture.nativeElement.querySelector('app-exhibit-view #compare') as HTMLElement;
    expect(column.style.width).toBe('33%');
    expect(column.textContent).toContain('Article');
    http.verify();
  });

  it('adds its own glass to the page and takes it away with the image', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/exhibit-html/biography').flush('');

    expect(document.querySelectorAll('body > .glass-preview').length).toBe(1);
    fixture.destroy();
    expect(document.querySelectorAll('.glass-preview').length).toBe(0);
  });
});
