import { Component, OnInit } from '@angular/core';
import { ApplicationStateService } from '../services/application-state.service';
import { RegularObjectViewerComponent } from './regular-object-viewer.component';
import { SupplementalImageViewerComponent } from './supplemental-image-viewer.component';
import { ObjectViewerPreviousNextComponent } from './object-viewer-previous-next.component';

/**
 * The object viewer of a copy page in Gallery Mode (AngularJS <object-viewer>):
 * the selected object's image, or its supplemental views, with the links to
 * the previous and the next object at the sides.
 */
@Component({
  selector: 'app-object-viewer',
  standalone: true,
  imports: [RegularObjectViewerComponent, SupplementalImageViewerComponent, ObjectViewerPreviousNextComponent],
  preserveWhitespaces: true,
  template: `<div id="carousel-example-generic" class="carousel slide" data-ride="carousel" data-interval="false">
    <div class="featured-object">
        <div class="carousel-inner" role="listbox">
            <app-regular-object-viewer></app-regular-object-viewer>
            <app-supplemental-image-viewer></app-supplemental-image-viewer>
        </div>
    </div>
    <app-object-viewer-previous-next></app-object-viewer-previous-next>
</div>
`
})
export class ObjectViewerComponent implements OnInit {
  constructor(private appState: ApplicationStateService) {}

  ngOnInit(): void {
    this.appState.updateState({ onWorkPage: false });
  }
}
