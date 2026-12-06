import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { switchMap, takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ImageManipulationService } from '../services/image-manipulation.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { ShowMeDirective } from '../directives/show-me.directive';
import { ClientPpiModalService, getClientPpi } from './client-ppi.component';
import { AnnouncerService } from '../a11y/announcer.service';

/**
 * The row of tools under the object viewer (AngularJS <object-edit-buttons>):
 * Add To Lightbox, Rotate, Magnify, True Size, Enlargement, Diplomatic
 * Transcription and, for an object that has them, Supplemental Views.
 */
@Component({
  selector: 'app-object-edit-buttons',
  standalone: true,
  imports: [CommonModule, TooltipDirective, ShowMeDirective],
  // The AngularJS directive replaced its element: the tools are laid out as
  // children of #object-view.
  host: { style: 'display: contents' },
  preserveWhitespaces: true,
  template: `<!--Edit buttons-->
<div id="object-tools" class="hidden-xs">
    <div id="object-tools-inner">
        <div class="btn-group edit-object" role="group">
            <button type="button" class="btn btn-default add-lightbox hidden-sm" (click)="addToLightBox()"><span class="edit-icon"></span> Add To Lightbox</button>
            <button *ngIf="bds.object?.desc_id != 'bb128.c.te.01' && bds.object?.desc_id != 'bb128.c.te.02' && bds.copy?.bad_id != 'esxvi.1-1a' && bds.copy?.bad_id != 'esxvi.2-2c' && bds.copy?.bad_id != 'esxvi.3-3i' && bds.copy?.bad_id != 'esxvi.4-4dd'" type="button" class="btn btn-default rotate" (click)="rotate()" aria-label="Rotate image"><span class="edit-icon"></span> Rotate</button>
            <button type="button" class="btn btn-default zoom hidden-sm" [ngClass]="{hover: state.zoom}" (click)="zoom()" [attr.aria-pressed]="!!state.zoom" tooltip="Mouse over the image"  tooltip-trigger="click" tooltip-placement="top"><span class="edit-icon"></span> Magnify</button>
            <button type="button" class="btn btn-default true-size hidden-xs" (click)="trueSizeOpen(bds.object)" [attr.aria-haspopup]="needsPpi() ? 'dialog' : null"><span class="edit-icon"></span> True Size</button>
            <button type="button" class="btn btn-default new-window" aria-label="Enlargement (opens in a new window)" show-me="enlargement" [object]="bds.object" copy-bad="{{bds.copy?.bad_id}}"><span class="edit-icon"></span> Enlargement</button>
            <button type="button" class="btn btn-default show-transcription hidden-sm" (click)="toggleTranscription()" [attr.aria-pressed]="state.view.scope != 'image'"><span class="edit-icon"></span> Diplomatic Transcription</button>
            <button type="button" class="btn btn-default show-supplemental" [ngClass]="{hover: state.supplemental}" *ngIf="bds.object?.supplemental_objects?.length && state.view.mode != 'compare'"  (click)="toggleSupplemental()" [attr.aria-pressed]="!!state.supplemental" aria-controls="suppImages"><span class="edit-icon"></span> Supplemental Views</button>
        </div>
    </div>
</div>
`
})
export class ObjectEditButtonsComponent implements OnInit, OnDestroy {
  state: ApplicationState;

  private destroy$ = new Subject<void>();

  constructor(
    public bds: BlakeDataService,
    private wts: WorkTitleService,
    private lightbox: LightboxService,
    private imageManipulation: ImageManipulationService,
    private clientPpiModal: ClientPpiModalService,
    private appState: ApplicationStateService,
    private announcer: AnnouncerService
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

  /**
   * Shows the object at its real size in a window of its own. That needs the
   * size of the visitor's screen: the first time, the dialog that asks for it
   * is shown instead, and the copy page opens the window once it is saved.
   */
  trueSizeOpen(object: any): void {
    if (getClientPpi() === undefined) {
      this.clientPpiModal.open();
    } else {
      window.open('/new-window/truesize/' + this.bds.copy.bad_id + '?descId=' + object.desc_id, '_blank', 'width=800, height=600');
    }
  }

  /** True Size first asks for the screen's size in a dialog (aria-haspopup tells screen readers so). */
  needsPpi(): boolean {
    return getClientPpi() === undefined;
  }

  rotate(): void {
    this.imageManipulation.rotate();
    // Said to screen readers: the turn is shown only in the picture.
    this.announcer.announce('Image rotated to ' + (this.imageManipulation.transform.rotate % 360) + ' degrees');
  }

  /** Switches the magnifying glass on and off. */
  zoom(): void {
    this.appState.updateState({ zoom: !this.appState.getCurrentState().zoom });
  }

  /** Shows the transcription beside the image, or the image alone again. */
  toggleTranscription(): void {
    const view = this.appState.getCurrentState().view;
    if (view.scope == 'image') {
      this.appState.updateState({ view: { ...view, scope: 'both' } });
    } else {
      this.appState.updateState({ view: { ...view, scope: 'image' } });
    }
  }

  toggleSupplemental(): void {
    this.appState.updateState({ supplemental: !this.appState.getCurrentState().supplemental });
  }

  /**
   * Adds the selected object's image to the lightbox, with the title and
   * caption shown for it here, and brings the banner's count up to date.
   */
  addToLightBox(): void {
    const item: any = {};
    item.url = '/images/' + this.bds.object.dbi + '.300.jpg';
    item.title = this.wts.getFullTitle();
    item.caption = this.wts.getCaptionFromGallery();

    this.lightbox.addToCart(item)
      .pipe(switchMap(() => this.lightbox.listCartItems()))
      .subscribe(data => {
        this.appState.setCartItems(data);
        this.announcer.announce('Added to Lightbox');
      });
  }
}
