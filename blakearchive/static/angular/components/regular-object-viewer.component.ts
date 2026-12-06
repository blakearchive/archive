import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService, objectLabel } from '../services/object-viewer.service';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { OvpImageDirective } from '../directives/ovp-image.directive';
import { MagnifyImageDirective } from '../directives/magnify-image.directive';
import { ToTopOnBroadcastDirective } from '../directives/to-top-on-broadcast.directive';
import { TextTranscriptionComponent } from './text-transcription.component';
import { PressableDirective } from '../a11y/pressable.directive';
import { ScrollRegionDirective } from '../directives/scroll-region.directive';

// What counts as a swipe (the values of AngularJS's ngTouch).
// The maximum vertical delta for a swipe should be less than 75px.
const MAX_VERTICAL_DISTANCE = 75;
// Vertical distance should not be more than a fraction of the horizontal distance.
const MAX_VERTICAL_RATIO = 0.3;
// At least a 30px lateral motion is necessary for a swipe.
const MIN_HORIZONTAL_DISTANCE = 30;
// The total distance in any direction before we make the call on swipe vs. scroll.
const MOVE_BUFFER_RADIUS = 10;

/**
 * The selected object in the object viewer (AngularJS <regular-object-viewer>):
 * its image, linked to the image file itself, with the diplomatic transcription
 * beside it when that has been switched on, and the caption below. On a touch
 * screen a swipe to the left or right moves to the next or previous object.
 */
@Component({
  selector: 'app-regular-object-viewer',
  standalone: true,
  imports: [CommonModule, AutoHeightDirective, OvpImageDirective, MagnifyImageDirective, ToTopOnBroadcastDirective, TextTranscriptionComponent, PressableDirective, ScrollRegionDirective],
  preserveWhitespaces: true,
  template: `<!-- regular object viewer -->
<div class="item col-xs-12 col-md-8 col-md-offset-2 active" [ngClass]="{hidden: state.supplemental && bds.object?.supplemental_objects?.length}" (touchstart)="swipeStart($event)" (touchmove)="swipeMove($event)" (touchend)="swipeEnd($event)" (touchcancel)="swipeCancel()">
    <div class="flex" auto-height adjust="270" breakpoint="992">
        <a href="/images/{{ bds.object?.dbi }}.{{state.dpiValue}}.jpg" target="_blank" class="object-img-container" [ngClass]="{hidden: state.view.scope == 'text'}" ovp-image>
            <img [attr.src]="imageSrc()" [attr.alt]="imageAlt()" magnify-image magnify-keyboard>
        </a>
        <div to-top-on-broadcast="change::selectedObject" class="reading-copy" [ngClass]="{hidden: state.view.scope == 'image'}" [a11yScrollRegion]="transcriptionLabel()">
            <div class="reading-copy-inner">
                <app-text-transcription [object]="bds.object"></app-text-transcription>
            </div>
        </div>
    </div>
    <p class="object-subtitle">
        <span *ngIf="bds.work?.virtual && bds.copy?.bad_id != 'letters' && bds.work?.virtual && bds.copy?.bad_id != 'shakespearewc'"><span>{{ bds.object?.title }}, </span><span class="object-no">Object {{ bds.object?.object_number }}, {{bds.object?.source?.objdescid?.compdate?.['#text']}}, {{bds.object?.source?.repository?.institution?.['#text']}}, </span></span>
        <span *ngIf="bds.work?.virtual && bds.copy?.bad_id == 'letters' || bds.work?.virtual && bds.copy?.bad_id == 'shakespearewc'"><span>{{ bds.object?.title }}, </span><span class="object-no">{{ bds.object?.full_object_id }}, </span></span>
        <span class="object-no" *ngIf="!bds.work?.virtual && !bds.object?.title">{{ bds.object?.full_object_id }}, </span>
        <span class="object-no" *ngIf="!bds.work?.virtual && bds.object?.title && bds.work?.medium != 'exhibit'">{{bds.object?.title}}, {{ bds.object?.full_object_id }}, </span>
        <span class="object-no" *ngIf="!bds.work?.virtual && bds.object?.title && bds.work?.medium == 'exhibit'">{{bds.object?.title}}</span>
        <span *ngIf="bds.work?.medium != 'exhibit'">{{ bds.object?.physical_description?.objsize?.['#text'] }} </span>
        <a *ngIf="bds.work?.medium != 'exhibit'" style="color:#168bc1" (click)="ovs.userestrictOpen(bds.copy,bds.object)" a11yPressable aria-label="Use restriction" aria-haspopup="dialog">&#169;</a>
    </p>
</div>
`
})
export class RegularObjectViewerComponent implements OnInit, OnDestroy {
  state: ApplicationState;

  // The swipe in progress, if any.
  private startCoords: { x: number, y: number } | null = null;
  private lastPos: { x: number, y: number } | null = null;
  private totalX = 0;
  private totalY = 0;
  private active = false;
  private valid = false;

  private destroy$ = new Subject<void>();

  constructor(
    public bds: BlakeDataService,
    public ovs: ObjectViewerService,
    private appState: ApplicationStateService
  ) {
    this.state = this.appState.getCurrentState();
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

  /** The image at the resolution chosen in the banner; none until an object is selected. */
  imageSrc(): string | null {
    const dbi = this.bds.object?.dbi;
    return dbi !== undefined && dbi !== null ? '/images/' + dbi + '.' + this.state.dpiValue + '.jpg' : null;
  }

  /**
   * The image's alt text, which is also the name of the link around it: the
   * object, and where the link goes. None until an object is selected.
   */
  imageAlt(): string | null {
    const label = this.bds.object ? objectLabel(this.bds.object) : '';
    return label ? label + ' (full-size image, opens in a new tab)' : null;
  }

  /** The name of the scrolling transcription beside the image. */
  transcriptionLabel(): string {
    const label = this.bds.object ? objectLabel(this.bds.object) : '';
    return label ? 'Transcription of ' + label : 'Transcription';
  }

  /*
   * Swiping (AngularJS ng-swipe-left / ng-swipe-right, for touch only).
   */
  swipeStart(event: TouchEvent): void {
    this.startCoords = this.getCoordinates(event);
    this.active = true;
    this.valid = true;
    this.totalX = 0;
    this.totalY = 0;
    this.lastPos = this.startCoords;
  }

  swipeMove(event: TouchEvent): void {
    if (!this.active || !this.startCoords || !this.lastPos) {
      return;
    }

    // Android will send a touchcancel if it thinks we're starting to scroll.
    // So when the total distance (+ or - or both) exceeds 10px in either direction,
    // we either:
    // - On totalX > totalY, we send preventDefault() and treat this as a swipe.
    // - On totalY > totalX, we let the browser handle it as a scroll.
    const coords = this.getCoordinates(event);

    this.totalX += Math.abs(coords.x - this.lastPos.x);
    this.totalY += Math.abs(coords.y - this.lastPos.y);

    this.lastPos = coords;

    if (this.totalX < MOVE_BUFFER_RADIUS && this.totalY < MOVE_BUFFER_RADIUS) {
      return;
    }

    // One of totalX or totalY has exceeded the buffer, so decide on swipe vs. scroll.
    if (this.totalY > this.totalX) {
      // Allow native scrolling to take over.
      this.active = false;
      this.valid = false;
    } else if (event.cancelable) {
      // Prevent the browser from scrolling.
      event.preventDefault();
    }
  }

  swipeEnd(event: TouchEvent): void {
    if (!this.active) {
      return;
    }
    this.active = false;

    const coords = this.getCoordinates(event);

    if (this.validSwipe(coords, -1)) {
      // To the left: the next object.
      this.change(this.ovs.getNextObject());
    } else if (this.validSwipe(coords, 1)) {
      // To the right: the previous one.
      this.change(this.ovs.getPreviousObject());
    }
  }

  swipeCancel(): void {
    this.active = false;
    this.valid = false;
  }

  private change(object: any): void {
    if (object) {
      this.ovs.changeObject(object);
    }
  }

  private getCoordinates(event: TouchEvent): { x: number, y: number } {
    const touches = event.touches && event.touches.length ? event.touches : event.changedTouches;
    const e = touches[0];

    return {
      x: e.clientX,
      y: e.clientY
    };
  }

  private validSwipe(coords: { x: number, y: number }, direction: number): boolean {
    // Check that it's within the coordinates.
    // Absolute vertical distance must be within tolerances.
    // Horizontal distance, we take the current X - the starting X.
    // This is negative for leftward swipes and positive for rightward swipes.
    // After multiplying by the direction (-1 for left, +1 for right), legal swipes
    // (ie. same direction as the directive wants) will have a positive delta and
    // illegal ones a negative delta.
    // Therefore this delta must be positive, and larger than the minimum.
    if (!this.startCoords) {
      return false;
    }
    const deltaY = Math.abs(coords.y - this.startCoords.y);
    const deltaX = (coords.x - this.startCoords.x) * direction;
    return this.valid && // Short circuit for already-invalidated swipes.
      deltaY < MAX_VERTICAL_DISTANCE &&
      deltaX > 0 &&
      deltaX > MIN_HORIZONTAL_DISTANCE &&
      deltaY / deltaX < MAX_VERTICAL_RATIO;
  }
}
