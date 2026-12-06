import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { TextTranscriptionComponent } from './text-transcription.component';
import { IllustrationDescriptionComponent } from './illustration-description.component';
import { EditorNotesComponent } from './editor-notes.component';
import { ClientPpiModalService, getClientPpi } from './client-ppi.component';
import { trueSize } from './reading-mode.component';
import { PressableDirective } from '../a11y/pressable.directive';

/**
 * The pop-up windows a copy page opens for one object (AngularJS
 * ShowMeController, controllers/showme/): /new-window/<what>/<copyId>?descId=...
 * where <what> is
 *
 * - enlargement: the 300 dpi image;
 * - text, desc, note: the transcription, illustration description or editors' notes;
 * - truesize: the image at the size of the original on this screen, from the
 *   clientPpi cookie, with a button to describe the screen again.
 *
 * Previous and Next move through the objects of the copy (of the letter, for
 * the letters and Shakespeare watercolours). The window has no footer and a
 * reduced banner (showmePage and showmeType in the application state).
 *
 * Previous and Next are <a> without href, as on the AngularJS site; the
 * a11yPressable directive makes them buttons in the Tab order that Enter and
 * Space press, and keeps a mouse click from focusing them.
 */
@Component({
  selector: 'app-showme',
  standalone: true,
  imports: [CommonModule, TextTranscriptionComponent, IllustrationDescriptionComponent, EditorNotesComponent, PressableDirective],
  template: `<div id="showme" class="container-fluid main">

    <div class="row showme-nav">
        <header class="page-header">
            <h1>
                {{ getOvpTitle() }}
                <span *ngIf="work?.virtual">{{ work?.title }}</span>
            </h1>
            <p class="subhead">
                {{ bds.object?.title }}
            </p>
            <p class="subhead">
                {{ bds.object?.full_object_id }}
            </p>
            <div class="row showme-nav" *ngIf="bds.copyObjects?.length > 1">
                <ul class="nav nav-justified">
                    <li>
                        <a (click)="changeObject(getPreviousObject())" *ngIf="getPreviousObject()" a11yPressable>Previous</a>
                    </li>
                    <li>
                        <a (click)="changeObject(getNextObject())" *ngIf="getNextObject()" a11yPressable>Next</a>
                    </li>
                </ul>
            </div>
        </header>
    </div>

    <hr>



    <!-- Object -->
    <div class="row" id="objectImg" *ngIf="what == 'enlargement'">
        <div class="col-xs-12 text-center img-enlarge-container">
            <img class="img-enlarge" [attr.src]="imageSrc(bds.object?.dbi, '300')">
        </div>
    </div>

    <!-- Text Transcription -->
    <div class="container">
        <div class="row" id="textTranscription" *ngIf="what == 'text'">
            <div class="col-xs-12 col-sm-10 col-sm-offset-1 col-md-8 col-md-offset-2">
                <app-text-transcription [object]="bds.object"></app-text-transcription>
            </div>
        </div>

        <!-- Illustration Description -->
        <div class="row" id="illustrationDescription" *ngIf="what == 'desc'">
            <div class="col-xs-12 col-sm-10 col-sm-offset-1 col-md-8 col-md-offset-2">
                <app-illustration-description [object]="bds.object"></app-illustration-description>
            </div>
        </div>

        <!-- Editor's notes -->
        <div class="row" id="editorNotes" *ngIf="what == 'note'">
            <div class="col-xs-12 col-sm-10 col-sm-offset-1 col-md-8 col-md-offset-2">
                <app-editor-notes [object]="bds.object"></app-editor-notes>
            </div>
        </div>

        <!-- True Size -->
        <div class="row" id="trueSize" *ngIf="what == 'truesize'">
            <div class="col-xs-12 text-center img-enlarge-container">
                <p>{{ bds.object?.physical_description?.objsize?.['#text'] }}</p>
                <img class="img-enlarge" [attr.src]="imageSrc(bds.object?.dbi, dpi)" [ngStyle]="trueSize()">
            </div>
            <div class="col-xs-12 text-center">
                <p></p>
                <button (click)="clientPpiOpen()" class="btn btn-default">Adjust Monitor PPI</button>
            </div>
        </div>
    </div>

    <hr>

    <div class="row showme-nav" *ngIf="bds.copyObjects?.length > 1">
        <ul class="nav nav-justified">
            <li>
                <a (click)="changeObject(getPreviousObject())" *ngIf="getPreviousObject()" a11yPressable>Previous</a>
            </li>
            <li><a (click)="changeObject(getNextObject())" *ngIf="getNextObject()" a11yPressable>Next</a></li>
        </ul>
    </div>


</div>
`
})
export class ShowmeComponent implements OnInit, OnDestroy {
  state: ApplicationState;
  what = '';

  /**
   * The AngularJS template read "showme.work", which its controller never
   * set, so the work's title after the heading never showed.
   */
  work: any = undefined;

  /** The size last worked out for True Size, kept while it stays the same. */
  private trueSizeStyle: { [key: string]: string } | undefined;
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    public bds: BlakeDataService,
    private appState: ApplicationStateService,
    private clientPpiModal: ClientPpiModalService
  ) {
    this.state = this.appState.getCurrentState();
  }

  ngOnInit(): void {
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));

    // The address names the object at first; Previous and Next then change it
    // (and the address follows) without the window starting over.
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.what = params['what'];
        this.appState.setShowmePage(params['what']);
        this.bds.setSelectedCopy(params['copyId'], this.route.snapshot.queryParams['descId']);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** The resolution of the image: 300 dpi when chosen in the banner, otherwise 100. */
  get dpi(): string {
    return this.state.dpiValue == '300' ? '300' : '100';
  }

  /**
   * The address of an object's image, or null (no src) until the object is
   * there: AngularJS left ng-src unset while any part of it was undefined.
   */
  imageSrc(dbi: any, dpi: string): string | null {
    return dbi === undefined || dbi === null ? null : '/images/' + dbi + '.' + dpi + '.jpg';
  }

  /** The heading: the group of a letter, the title of a virtual group, or the work and copy ("The Book of Thel Copy B"). */
  getOvpTitle(): string | undefined {
    const bds = this.bds;
    if (bds.copy === undefined || bds.copy === null) {
      return undefined;
    }

    if (bds.work?.virtual == true) {
      if (bds.copy.bad_id == 'letters' || bds.copy.bad_id == 'shakespearewc') {
        return bds.object?.object_group;
      }
      return bds.work.title;
    }

    let copyPhrase = bds.copy.archive_copy_id == null ? '' : ' Copy ' + bds.copy.archive_copy_id;

    if (bds.copy.header) {
      let title: string = bds.copy.header.filedesc.titlestmt.title['@reg'];
      if (title.match(/.*, The/)) {
        title = 'The ' + title.match(/(.*), The/)![1];
      }
      copyPhrase = title + copyPhrase;
    }

    return copyPhrase;
  }

  /** The objects Previous and Next move through: the copy's, or those of the selected object's letter. */
  private navigationList(): any[] {
    const bds = this.bds;
    if (bds.work?.bad_id == 'letters' || bds.work?.bad_id == 'shakespearewc') {
      return (bds.copyObjects || []).filter(obj => obj.object_group == bds.object?.object_group);
    }
    return bds.copyObjects;
  }

  getPreviousObject(): any {
    return this.neighbour(-1);
  }

  getNextObject(): any {
    return this.neighbour(1);
  }

  /** The object before (-1) or after (1) the selected one; false at either end. */
  private neighbour(step: number): any {
    const list = this.navigationList();
    const object = this.bds.object;
    if (!object) {
      return undefined;
    }
    const descId = object.supplemental ? object.supplemental : object.desc_id;

    if (list) {
      for (let i = list.length; i--;) {
        if (list[i].desc_id == descId) {
          return list[i + step] ? list[i + step] : false;
        }
      }
    }
    return undefined;
  }

  changeObject(object: any): void {
    this.bds.changeObject(object);
  }

  /** The image's size on this screen, when the visitor has described it (the clientPpi cookie). */
  trueSize(): { [key: string]: string } | undefined {
    const clientPpi = getClientPpi();
    if (clientPpi === undefined || this.bds.copy === undefined) {
      this.trueSizeStyle = undefined;
      return undefined;
    }

    const size = trueSize(this.bds.object, clientPpi.ppi);
    if (!size) {
      this.trueSizeStyle = undefined;
      return undefined;
    }

    const height = size.height + 'px';
    const width = size.width + 'px';
    if (this.trueSizeStyle?.['height'] !== height || this.trueSizeStyle?.['width'] !== width) {
      this.trueSizeStyle = { height, width };
    }
    return this.trueSizeStyle;
  }

  clientPpiOpen(): void {
    this.clientPpiModal.open();
  }
}
