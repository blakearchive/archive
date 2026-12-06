import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { HandprintBlockComponent } from './handprint-block.component';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';

/**
 * The supplemental views of the selected object (AngularJS
 * <supplemental-image-viewer>): thumbnails of the object itself and of its
 * other views, such as the whole sheet with its mount or an inscription.
 * Shown in place of the image while "Supplemental Views" is switched on;
 * choosing a thumbnail shows that view in the object viewer.
 */
@Component({
  selector: 'app-supplemental-image-viewer',
  standalone: true,
  imports: [CommonModule, AutoHeightDirective, HandprintBlockComponent, PressableDirective],
  preserveWhitespaces: true,
  template: `<!-- supplemental image viewer -->
<div class="item col-xs-12 col-md-8 col-md-offset-2 active" id="suppImages" role="region" aria-label="Supplemental views" [ngClass]="{hidden: !state.supplemental || !bds.object?.supplemental_objects?.length}">
    <div class="flexsupp" auto-height adjust="270" breakpoint="992">
        <!-- original image for supplemental view-->
        <ng-container *ngIf="bds.object?.supplemental"><handprint-block *ngFor="let obj of originals()"
                     (action)="choose(obj)"
                     image="{{ obj.dbi }}.100.jpg"
                     footer="{{obj.full_object_id}}">
        </handprint-block></ng-container>

        <!-- original image for original view-->
        <handprint-block *ngIf="!bds.object?.supplemental"
                         (action)="choose(bds.object)"
                         image="{{ bds.object?.dbi }}.100.jpg"
                         footer="{{bds.object?.full_object_id}}">
        </handprint-block>

        <!-- the supplemental views -->
        <ng-container *ngFor="let obj of supplementalObjects()"><handprint-block *ngIf="obj.full_object_id?.includes('full view')"
                         (action)="choose(obj)"
                         image="{{ obj.dbi }}.100.jpg"
                         footer="{{ obj.full_object_id }}, leaf {{ovs.getSource()?.objinfo?.leafsize?.['#text']?.trim()}}">
        </handprint-block></ng-container>
        <ng-container *ngFor="let obj of supplementalObjects()"><handprint-block *ngIf="obj.full_object_id?.includes('full view') == false"
                         (action)="choose(obj)"
                         image="{{ obj.dbi }}.100.jpg"
                         footer="{{ obj.full_object_id }}">
        </handprint-block></ng-container>
    </div>
    <p *ngIf="bds.object?.title" class="object-subtitle">{{bds.object?.title}}, {{ bds.object?.full_object_id }}, <span>{{ bds.object?.physical_description?.objsize?.['#text'] }} </span>
        <a style="color:#168bc1" (click)="ovs.userestrictOpen(bds.copy)" a11yPressable aria-label="Use restriction" aria-haspopup="dialog">&#169;</a>
    </p>
    <p *ngIf="!bds.object?.title" class="object-subtitle">{{ bds.object?.full_object_id }}, <span>{{ bds.object?.physical_description?.objsize?.['#text'] }} </span>
        <a style="color:#168bc1" (click)="ovs.userestrictOpen(bds.copy)" a11yPressable aria-label="Use restriction" aria-haspopup="dialog">&#169;</a>
    </p>
</div>
`
})
export class SupplementalImageViewerComponent implements OnInit, OnDestroy {
  state: ApplicationState;

  private destroy$ = new Subject<void>();

  constructor(
    public bds: BlakeDataService,
    public ovs: ObjectViewerService,
    private appState: ApplicationStateService,
    private focusRestore: FocusRestoreService
  ) {
    this.state = this.appState.getCurrentState();
  }

  /**
   * A thumbnail was chosen: that object is shown and the supplemental views
   * close. Their thumbnails are hidden then, so keyboard focus goes to the
   * image link (only when it was lost, and only after a key).
   */
  choose(obj: any): void {
    this.ovs.changeObject(obj);
    this.ovs.toggleSupplemental();
    this.focusRestore.focusIfLost(() => document.querySelector<HTMLElement>('#object-view a.object-img-container'));
  }

  ngOnInit(): void {
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** While a supplemental view is selected: the object of the copy it is a view of. */
  originals(): any[] {
    const descId = this.bds.object?.supplemental;
    return (this.bds.copyObjects || []).filter(obj => obj.desc_id === descId);
  }

  /** The selected object's supplemental views (an empty list until they have been loaded). */
  supplementalObjects(): any[] {
    const objects = this.bds.object?.supplemental_objects;
    return Array.isArray(objects) ? objects : [];
  }
}
