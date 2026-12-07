import { AnimateShowDirective } from '../directives/animate.directive';
import { CUSTOM_ELEMENTS_SCHEMA, Component, DoCheck, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { DropdownDirective, DropdownToggleDirective } from '../directives/dropdown.directive';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { LeftOnBroadcastDirective } from '../directives/left-on-broadcast.directive';
import { MagnifyImageDirective } from '../directives/magnify-image.directive';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { SafeHtmlPipe } from '../pipes/safe-html.pipe';
import { TextTranscriptionComponent } from './text-transcription.component';
import { IllustrationDescriptionComponent } from './illustration-description.component';
import { EditorNotesComponent } from './editor-notes.component';
import { CopyInformationComponent } from './copy-information.component';
import { ClientPpiModalService, getClientPpi } from './client-ppi.component';
import { objectLabel } from '../services/object-viewer.service';
import { PressableDirective } from '../a11y/pressable.directive';
import { DialogDirective } from '../a11y/dialog.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { ListFitDirective } from '../a11y/list-fit.directive';

/** What can be shown under the objects, or under one of them (AngularJS vm.apparatus / vm.apparatusArray). */
const APPARATUS = [
  'transcriptions',
  'illustrationdescriptions',
  'editorsnotes',
  'motif',
  'samematrix',
  'productionsequence',
  'textreference'
];

/** What the per-object buttons of a letter (or a Shakespeare watercolour) can show. */
const LETTER_APPARATUS = ['transcriptions', 'illustrationdescriptions', 'editorsnotes'];

/**
 * Reading Mode of a copy page (AngularJS <object-reading>, ObjectReadingController,
 * directives/object-reading/): every object of the copy in a horizontal strip,
 * each with its transcription, illustration description or editors' notes
 * beside it, or beside the same object in another copy ("Compare with Copy...").
 * Buttons above each object change what that one object shows, or show the
 * objects related to it (same matrix, production sequence, similar design,
 * textual references); the bar under the strip changes it for all of them and
 * switches Magnify and True Size.
 *
 * The letters and Shakespeare watercolours show the objects of the selected
 * object's group only. The copy "illum" (Viscomi's Illuminated Printing) shows
 * its essay beside the strip.
 *
 * The copy page keeps this component in the page while Gallery Mode is shown,
 * only hiding it, as the AngularJS page did: what was chosen here stays chosen
 * when the visitor comes back, and the strip can be scrolled to the object
 * selected meanwhile ('viewSubMenu::readingMode').
 *
 * State shared with the rest of the page (the AngularJS $rootScope values):
 * activeapparatus, truesize, zoom, showOverlayCompareCopyInfo, dpiValue.
 */
@Component({
  selector: 'app-reading-mode',
  standalone: true,
  imports: [
    CommonModule,
    TooltipDirective,
    DropdownDirective,
    DropdownToggleDirective,
    AutoHeightDirective,
    LeftOnBroadcastDirective,
    MagnifyImageDirective,
    ScrollToTopDirective,
    SafeHtmlPipe,
    TextTranscriptionComponent,
    IllustrationDescriptionComponent,
    EditorNotesComponent,
    CopyInformationComponent,
    AnimateShowDirective,
    PressableDirective,
    DialogDirective,
    ListFitDirective
  ],
  // For <ng-include>, the element AngularJS left around the essay of "illum".
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
<div id="OverlayCopyInfo" class="overlay" [animateShow]="state.showOverlayCompareCopyInfo == true" style="top:52px" [a11yDialog]="state.showOverlayCompareCopyInfo == true" a11yDialogLabelledby="a11y-overlay-copy-info-title" a11yDialogPointerFocus="stay" [a11yDialogInert]="overlayInert" (a11yDialogDismiss)="setShowOverlayCompareCopyInfo(false)">
    <a style="text-decoration: none" href="" class="closebtnleft" a11yPressable (click)="setShowOverlayCompareCopyInfo(false)" role="button" aria-label="Close copy information">&times;</a>
    <header class="page-header">
        <p class="subhead">COPY INFORMATION</p>
        <h1 style="color:rgba(233,188,71,1)" id="a11y-overlay-copy-info-title">{{ compareCopy?.title }} (Composed {{ compareCopy?.composition_date_string }})</h1>
    </header>
    <div id="archive-tabs">
        <div class="container-fluid overlaycopyinfo">
            <div class="container">
                <div class="tab-content">
                    <div class="fadeinout tab-pane active in">
                        <app-copy-information [copy]="compareCopy"></app-copy-information>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="OverlayCopyInfo2" class="overlay" [animateShow]="showOverlayRelatedCopyInfoFlag == true" style="top:52px" [a11yDialog]="showOverlayRelatedCopyInfoFlag == true" a11yDialogLabelledby="a11y-overlay-copy-info2-title" a11yDialogPointerFocus="stay" [a11yDialogInert]="overlayInert" (a11yDialogDismiss)="showOverlayRelatedCopyInfoFlag = false">
    <a style="text-decoration: none" href="" class="closebtnleft" a11yPressable (click)="showOverlayRelatedCopyInfoFlag = false" role="button" aria-label="Close copy information">&times;</a>
    <header class="page-header">
        <p class="subhead">COPY INFORMATION</p>
        <h1 style="color:rgba(233,188,71,1)" id="a11y-overlay-copy-info2-title">{{ HoveredObject?.copy_title }} (Composed {{ HoveredObject?.copy_composition_date_string }})</h1>
    </header>
    <div id="archive-tabs">
        <div class="container-fluid overlaycopyinfo">
            <div class="container">
                <div class="tab-content">
                    <div class="fadeinout tab-pane active in">
                        <app-copy-information [copy]="RelatedCopy"></app-copy-information>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
<!-- compare -->
<div [ngStyle]="apparatus=='comparewith' ? { 'margin-top':'0px' } : { 'margin-top':'0px' }" id="compare" class="scrollbar" *ngIf="bds.copy?.bad_id != 'illum'" left-on-broadcast="viewSubMenu::readingMode">
    <div class="featured-object">
        <div class="compare-inner" style="padding-bottom:6px;padding-top:10px;padding-left:0px;font-size:13px;" [ngStyle]="state.truesize ? { 'height':'83vh' } : { 'height':'inherit' }">
            <!-- for letters -->
            <ng-container *ngIf="bds.copy?.bad_id == 'letters' || bds.copy?.bad_id == 'shakespearewc'"><div class="item" *ngFor="let o of groupObjects(); index as $index; trackBy: trackByIndex">
                <div *ngIf="apparatus == 'transcriptions' || apparatus == 'illustrationdescriptions' || apparatus == 'editorsnotes' || apparatus == 'imagesonly' || apparatus == 'comparewith'" class="btn-group edit-object" role="group" [attr.aria-label]="label(o)" style="margin-bottom:0px;margin-left:28px">
                        <button type="button" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:2px 1px" [ngClass]="{'hover':apparatusArray[$index] == 'transcriptions'}" class="btn btn-default" (click)="showIndividualTranscriptions($index)" aria-label="Show diplomatic transcriptions" [attr.aria-pressed]="apparatusArray[$index] == 'transcriptions'">
                            <span class="gr-abbreviation" style="height:21px;font-size:13px;"></span>
                            <span class="gr-title">Show diplomatic transcriptions</span>
                        </button>
                        <button type="button" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -121px" [ngClass]="{'hover':apparatusArray[$index] == 'illustrationdescriptions'}" class="btn btn-default" (click)="showIndividualIllustrationDescriptions($index)" aria-label="Show illustration descriptions" [attr.aria-pressed]="apparatusArray[$index] == 'illustrationdescriptions'">
                            <span class="gr-abbreviation" style="height:21px;font-size:14px"></span>
                            <span class="gr-title">Show illustration descriptions</span>
                        </button>
                        <button type="button" class="btn btn-default" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -245px" [ngClass]="{'hover':apparatusArray[$index] == 'editorsnotes'}" (click)="showIndividualEditorsNotes($index)" aria-label="Show editors' notes" [attr.aria-pressed]="apparatusArray[$index] == 'editorsnotes'">
                            <span class="gr-abbreviation" style="height:21px;font-size:13px"></span>
                            <span class="gr-title">Show editors' notes</span>
                        </button>
                    </div>
                <div class="reading-wrapper" auto-height adjust="150" breakpoint="768" [id]="cssSafeId(o.desc_id)">
                    <img magnify-image src="/images/{{ o.dbi }}.{{dpi}}.jpg" [attr.alt]="label(o)" (click)="changeObject(o)" a11yPressable [attr.aria-label]="label(o) + ', open in Gallery Mode'">
                    <div class="reading-copy">
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!letterShows('transcriptions', $index)" [style.display]="letterShows('transcriptions', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span></h4>
                            <app-text-transcription [object]="o"></app-text-transcription>
                        </div>
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!letterShows('illustrationdescriptions', $index)" [style.display]="letterShows('illustrationdescriptions', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span></h4>
                            <app-illustration-description [object]="o"></app-illustration-description>
                        </div>
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!letterShows('editorsnotes', $index)" [style.display]="letterShows('editorsnotes', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span></h4>
                            <app-editor-notes [object]="o"></app-editor-notes>
                        </div>
                    </div>
                </div>
            </div></ng-container>
            <!-- for everything else -->
            <ng-container *ngIf="bds.copy?.bad_id != 'letters' && bds.copy?.bad_id != 'shakespearewc'"><div class="item" *ngFor="let o of mainObjects(); index as $index; trackBy: trackByIndex">
                <div *ngIf="apparatus == 'transcriptions' || apparatus == 'illustrationdescriptions' || apparatus == 'editorsnotes' || apparatus == 'imagesonly' || apparatus == 'comparewith'" class="btn-group edit-object" role="group" [attr.aria-label]="label(o)" style="margin-bottom:0px;margin-left:28px">
                        <button tooltip="Diplomatic Transcription" tooltip-placement="bottom" type="button" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:2px 1px" [ngClass]="{'hover':apparatusArray[$index] == 'transcriptions'}" class="btn btn-default black-tooltip-arrow" (click)="showIndividualTranscriptions($index)" aria-label="Show diplomatic transcriptions" [attr.aria-pressed]="apparatusArray[$index] == 'transcriptions'">
                            <span class="gr-abbreviation" style="height:21px;font-size:13px;"></span>
                            <span class="gr-title">Show diplomatic transcriptions</span>
                        </button>
                        <button tooltip="Illustration Description" tooltip-placement="bottom" type="button" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -121px" [ngClass]="{'hover':apparatusArray[$index] == 'illustrationdescriptions'}" class="btn btn-default black-tooltip-arrow" (click)="showIndividualIllustrationDescriptions($index)" aria-label="Show illustration descriptions" [attr.aria-pressed]="apparatusArray[$index] == 'illustrationdescriptions'">
                            <span class="gr-abbreviation" style="height:21px;font-size:14px"></span>
                            <span class="gr-title">Show illustration descriptions</span>
                        </button>
                        <button tooltip="Editors' Notes" tooltip-placement="bottom" type="button" class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -245px" [ngClass]="{'hover':apparatusArray[$index] == 'editorsnotes'}" (click)="showIndividualEditorsNotes($index)" aria-label="Show editors' notes" [attr.aria-pressed]="apparatusArray[$index] == 'editorsnotes'">
                            <span class="gr-abbreviation" style="height:21px;font-size:13px"></span>
                            <span class="gr-title">Show editors' notes</span>
                        </button>
                        <button tooltip="Add to Lightbox" tooltip-placement="bottom" type="button " class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6;background-image: url('/static/img/global/edit-icons.png');background-repeat: no-repeat;background-position:2px 3px;background-size:20px" [ngClass]="{ 'hover':apparatusArray[$index] == 'lightbox'}" (click)="addToLightBox(o)" aria-label="Add to lightbox">
                            <span class="gr-abbreviation " style="height:21px;font-size:13px "></span>
                            <span class="gr-title ">Add to lightbox</span>
                        </button>

                        <button *ngIf="apparatus != 'comparewith'" tooltip="Objects from the Same Matrix" tooltip-placement="bottom" type="button " class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':apparatusArray[$index] == 'samematrix'}" (click)="showObjectsSameMatrix($index,o)" aria-label="M: Show objects from the same matrix" [attr.aria-pressed]="apparatusArray[$index] == 'samematrix'">
                            <span class="gr-abbreviation " style="height:21px;font-size:13px ">M</span>
                            <span class="gr-title ">Show objects from the same matrix</span>
                        </button>
                        <button *ngIf="apparatus != 'comparewith'" tooltip="Objects from the Same Production Sequence" tooltip-placement="bottom" type="button " class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':apparatusArray[$index] == 'productionsequence'}" (click)="showObjectsProductionSequence($index,o)" aria-label="PS: Show objects from the same production sequence" [attr.aria-pressed]="apparatusArray[$index] == 'productionsequence'">
                            <span class="gr-abbreviation " style="height:21px;font-size:13px ">PS</span>
                            <span class="gr-title ">Show objects from the same production sequence</span>
                        </button>
                        <button *ngIf="apparatus != 'comparewith'" tooltip="Objects with a Similar Design" tooltip-placement="bottom" type="button " class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':apparatusArray[$index] == 'motif'}" (click)="showObjectsWithSimilarDesign($index,o)" aria-label="D: Show objects with a similar design" [attr.aria-pressed]="apparatusArray[$index] == 'motif'">
                            <span class="gr-abbreviation " style="height:21px;font-size:13px ">D</span>
                            <span class="gr-title ">Show objects with a similar design</span>
                        </button>
                        <button *ngIf="apparatus != 'comparewith'" tooltip="Related Texts or Images" tooltip-placement="bottom" type="button " class="btn btn-default black-tooltip-arrow" style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':apparatusArray[$index] == 'textreference'}" (click)="showObjectsTextReference($index,o)" aria-label="T: Show objects with textual references" [attr.aria-pressed]="apparatusArray[$index] == 'textreference'">
                            <span class="gr-abbreviation " style="height:21px;font-size:13px ">T</span>
                            <span class="gr-title ">Show objects with textual references</span>
                        </button>

                    </div>
                    <div *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] != null" style="float:right;color:white"><a scroll-to-top href="" (click)="setShowOverlayCompareCopyInfo(true)" style="color:yellow;">Copy {{compareCopyId}} (Printed {{compareCopyPrintDateString}})</a></div>

                    <div style="float:right;color:white;font-size:9px;margin-right:2%" *ngIf="apparatusArray[$index] == 'motif' || apparatusArray[$index] == 'samematrix' || apparatusArray[$index] == 'productionsequence' || apparatusArray[$index] == 'textreference'"><a scroll-to-top href="" (click)="showOverlayRelatedCopyInfo(HoveredObject?.copy_bad_id)" style="color:yellow;" [attr.tabindex]="relatedLinkEmpty ? -1 : null" [attr.aria-hidden]="relatedLinkEmpty ? 'true' : null">{{HoveredObject?.copy_title}} {{HoveredObject?.full_object_id}}</a></div>


                <div class="reading-wrapper" auto-height adjust="150" breakpoint="768" [id]="cssSafeId(o.desc_id)">
                    <img [id]="getStrippedDescId(o.desc_id)" magnify-image (mouseover)="hover = true;" (mouseleave)="hover = false;" src="/images/{{ o.dbi }}.{{dpi}}.jpg" [attr.alt]="label(o)" (click)="changeObject(o)" a11yPressable [attr.aria-label]="label(o) + ', open in Gallery Mode'">

                    <div class="reading-copy">
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('transcriptions', $index)" [style.display]="shows('transcriptions', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-text-transcription [object]="o"></app-text-transcription>
                        </div>
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!showsCompared('transcriptions', $index, o)" [style.display]="showsCompared('transcriptions', $index, o) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)">{{compareCopyObjects[o.desc_id]?.title}}<br><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)"><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-text-transcription [object]="compareCopyObjects[o.desc_id]"></app-text-transcription>
                        </div>

                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('illustrationdescriptions', $index)" [style.display]="shows('illustrationdescriptions', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-illustration-description [object]="o"></app-illustration-description>
                        </div>
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!showsCompared('illustrationdescriptions', $index, o)" [style.display]="showsCompared('illustrationdescriptions', $index, o) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)">{{compareCopyObjects[o.desc_id]?.title}}<br><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)"><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-illustration-description [object]="compareCopyObjects[o.desc_id]"></app-illustration-description>
                        </div>


                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('editorsnotes', $index)" [style.display]="shows('editorsnotes', $index) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeObject(o)"><span>{{ o.full_object_id }}</span><span *ngIf="state.truesize == true">, {{o.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-editor-notes [object]="o"></app-editor-notes>
                        </div>
                        <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!showsCompared('editorsnotes', $index, o)" [style.display]="showsCompared('editorsnotes', $index, o) ? null : 'none'">
                            <h4 *ngIf="o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)">{{compareCopyObjects[o.desc_id]?.title}}<br><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <h4 *ngIf="!o.title" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)"><span style="color:yellow">{{ compareCopyObjects[o.desc_id]?.full_object_id }}</span><span *ngIf="state.truesize == true">, {{compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span></h4>
                            <app-editor-notes [object]="compareCopyObjects[o.desc_id]"></app-editor-notes>
                        </div>


                        <div auto-height adjust="150 " breakpoint="768 " class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('samematrix', $index)" [style.display]="shows('samematrix', $index) ? null : 'none'">

                            <ng-container *ngIf="objectsSameMatrix != null && done1 == true"><div (mouseover)="HoveredObject = sm" (focusin)="HoveredObject = sm" style="height:100%" *ngFor="let sm of list(objectsSameMatrix)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', sm.dbi, '.', dpi, '.jpg')" [attr.alt]="relatedLabel(sm)" (click)="changeCopy(sm.copy_bad_id,sm.desc_id)" a11yPressable [attr.aria-label]="relatedLabel(sm) + ', open in its copy'">
                            </div></ng-container>

                            <div *ngIf="isBlank(objectsSameMatrix) && done1 == true">
                                [NOT APPLICABLE]
                            </div>

                        </div>

                        <div auto-height adjust="150 " breakpoint="768 " class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('motif', $index)" [style.display]="shows('motif', $index) ? null : 'none'">

                            <ng-container *ngIf="objectsWithSameMotif != null && done2 == true"><div (mouseover)="HoveredObject = owsm" (focusin)="HoveredObject = owsm" style="height:100%" *ngFor="let owsm of list(objectsWithSameMotif)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', owsm.dbi, '.', dpi, '.jpg')" [attr.alt]="relatedLabel(owsm)" (click)="changeCopy(owsm.copy_bad_id,undefined)" a11yPressable [attr.aria-label]="relatedLabel(owsm) + ', open in its copy'">
                            </div></ng-container>

                            <div *ngIf="isBlank(objectsWithSameMotif) && done2 == true">
                                [NOT APPLICABLE]
                            </div>

                        </div>

                         <div auto-height adjust="150 " breakpoint="768 " class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('productionsequence', $index)" [style.display]="shows('productionsequence', $index) ? null : 'none'">

                            <ng-container *ngIf="objectsProductionSequence != null && done3 == true"><div (mouseover)="HoveredObject = ps" (focusin)="HoveredObject = ps" style="height:100%" *ngFor="let ps of list(objectsProductionSequence)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', ps.dbi, '.', dpi, '.jpg')" [attr.alt]="relatedLabel(ps)" (click)="changeCopy(ps.copy_bad_id,undefined)" a11yPressable [attr.aria-label]="relatedLabel(ps) + ', open in its copy'">
                            </div></ng-container>

                            <div *ngIf="isBlank(objectsProductionSequence) && done3 == true">
                                [NOT APPLICABLE]
                            </div>

                        </div>

                         <div class="reading-copy-inner" style="width:90vh" [class.ng-hide]="!shows('textreference', $index)" [style.display]="shows('textreference', $index) ? null : 'none'">

                            <ng-container *ngIf="!isBlank(objectsTextReference?.objects) && done4 == true"><div (mouseover)="HoveredObject = tr" (focusin)="HoveredObject = tr" style="height:100%" *ngFor="let tr of list(objectsTextReference?.objects)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', tr.dbi, '.', dpi, '.jpg')" [attr.alt]="relatedLabel(tr)" (click)="changeCopy(tr.copy_bad_id,undefined)" a11yPressable [attr.aria-label]="relatedLabel(tr) + ', open in its copy'">
                            </div></ng-container>
                            <ng-container *ngIf="!isBlank(objectsTextReference?.copies) && done4 == true"><div (mouseover)="HoveredObject = tr" (focusin)="HoveredObject = tr" style="height:100%" *ngFor="let tr of list(objectsTextReference?.copies)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', tr.image, '.100.jpg')" [attr.alt]="relatedLabel(tr)" (click)="changeCopy(tr.copy_bad_id,undefined)" a11yPressable [attr.aria-label]="relatedLabel(tr) + ', open in its copy'">
                            </div></ng-container>
                            <ng-container *ngIf="!isBlank(objectsTextReference?.works) && done4 == true"><div (mouseover)="HoveredObject = tr" (focusin)="HoveredObject = tr" style="height:100%" *ngFor="let tr of list(objectsTextReference?.works)">
                            <img style="margin-bottom:10%" [attr.src]="src('/images/', tr.image, '.jpg')" [attr.alt]="relatedLabel(tr)" (click)="changeCopy(tr.copy_bad_id,undefined)" a11yPressable [attr.aria-label]="relatedLabel(tr) + ', open in its copy'">
                            </div></ng-container>

                            <div *ngIf="isBlank(objectsTextReference?.objects) && isBlank(objectsTextReference?.copies) && isBlank(objectsTextReference?.works) && done4 == true">
                                [NOT APPLICABLE]
                            </div>

                        </div>






                    </div>
                    <img [id]="getStrippedDescId(compareCopyObjects[o.desc_id]?.desc_id)" magnify-image style="padding-left:10px" *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] != null" (mouseover)="hover = true;" (mouseleave)="hover = false;" src="/images/{{ compareCopyObjects[o.desc_id]?.dbi }}.{{dpi}}.jpg" [attr.alt]="label(compareCopyObjects[o.desc_id])" (click)="changeCopy(compareCopyObjects[o.desc_id]?.copy_bad_id,compareCopyObjects[o.desc_id]?.desc_id)" a11yPressable [attr.aria-label]="label(compareCopyObjects[o.desc_id]) + ', copy ' + compareCopyId + ', open in its copy'">
                    <img style="padding-left:10px" alt="" *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] == null || apparatusArray[$index] == 'samematrix' || apparatusArray[$index] == 'motif' || apparatusArray[$index] == 'productionsequence' || apparatusArray[$index] == 'textreference'">

                    <div style="color:white; font-size:7px;" *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] != null || apparatusArray[$index] == 'samematrix' || apparatusArray[$index] == 'motif' || apparatusArray[$index] == 'productionsequence' || apparatusArray[$index] == 'textreference'"><span style="float:left">{{o.full_object_id}}</span><span *ngIf="state.truesize == true" style="float:left">, {{o.physical_description?.objsize?.['#text'] }}</span><span *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] != null && state.truesize == true" style="color:yellow;float:right;">{{compareCopyObjects[o.desc_id]?.full_object_id}}, {{ compareCopyObjects[o.desc_id]?.physical_description?.objsize?.['#text'] }}</span><span *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] != null && state.truesize == false" style="color:yellow;float:right;">{{compareCopyObjects[o.desc_id]?.full_object_id}}</span></div>

                    <div style="color:white; font-size:7px;" *ngIf="apparatus == 'comparewith' && compareCopyObjects[o.desc_id] == null"><span style="float:left">{{o.full_object_id}}</span><span *ngIf="state.truesize == true" style="float:left">, {{o.physical_description?.objsize?.['#text'] }}</span></div>

                </div>
            </div></ng-container>
        </div>
    </div>
</div>
<!--for exhibits-->
<div auto-height adjust="70" breakpoint="768" style="overflow-y:scroll; overflow-x:none; float:left; width:33%; background:white" id="compare" *ngIf="bds.copy?.bad_id == 'illum'" >



                    <ng-include src=" '/static/html/illuminatedprinting.exhibit.html' " [innerHTML]="illumHtml | safeHtml"></ng-include>



</div>
<div style="float:right; width:67% " id="compare " class="scrollbar " *ngIf="bds.copy?.bad_id=='illum' " left-on-broadcast="viewSubMenu::readingMode ">
    <div class="featured-object ">
        <div class="compare-inner ">
            <ng-container *ngIf="bds.copy?.bad_id !='letters' && bds.copy?.bad_id !='shakespearewc'"><div class="item " *ngFor="let o of mainObjects()">
                <div class="reading-wrapper " auto-height adjust="150 " breakpoint="768 " [id]="cssSafeId(o.desc_id) + ' '">
                    <img magnify-image src="/images/{{ o.dbi }}.{{dpi}}.jpg " [attr.alt]="label(o)" (click)="changeObject(o)" a11yPressable [attr.aria-label]="label(o) + ', open in Gallery Mode'">
                    <div class="reading-copy ">
                        <div class="reading-copy-inner ">
                            <h4 *ngIf="o.title " (click)="changeObject(o)">{{o.title}}<br><span>{{ o.full_object_id }}</span></h4>
                            <h4 *ngIf="!o.title " (click)="changeObject(o)"><span>{{ o.full_object_id }}</span></h4>
                            <app-text-transcription [object]="o"></app-text-transcription>
                        </div>
                    </div>
                </div>
            </div></ng-container>
        </div>
    </div>
</div>
<div id="object-tools " class="hidden-xs ">
    <div id="object-tools-inner " style="text-align:center ">
        <div class="btn-group edit-object " role="group" aria-label="Reading Mode tools">
        <button type="button " style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:2px 1px " [ngClass]="{ 'hover':state.activeapparatus=='transcriptions' }" class="btn btn-default " (click)="showTranscriptions()" [attr.aria-pressed]="state.activeapparatus=='transcriptions'">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">&nbsp;&nbsp;&nbsp;&nbsp;Diplomatic Transcriptions</span>
            <span class="gr-title ">Show diplomatic transcriptions</span>
        </button>
        <button type="button " style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -121px " [ngClass]="{ 'hover':state.activeapparatus=='illustrationdescriptions' }" class="btn btn-default " (click)="showIllustrationDescriptions()" [attr.aria-pressed]="state.activeapparatus=='illustrationdescriptions'">
            <span class="gr-abbreviation " style="height:21px;font-size:14px ">&nbsp;&nbsp;&nbsp;&nbsp;Illustration Descriptions</span>
            <span class="gr-title ">Show illustration descriptions</span>
        </button>
        <button type="button " class="btn btn-default " style="height:21px;line-height:0.6;background-image: url('/static/img/global/detail-tray-icons.png');background-repeat: no-repeat;background-position:3px -245px " [ngClass]="{ 'hover':state.activeapparatus=='editorsnotes' }" (click)="showEditorsNotes()" [attr.aria-pressed]="state.activeapparatus=='editorsnotes'">
            <span class="gr-abbreviation " style="height:21px;font-size:13px ">&nbsp;&nbsp;&nbsp;&nbsp;Editors' Notes</span>
            <span class="gr-title ">Show editors' notes</span>
        </button>
        <button type="button " class="btn btn-default " style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':state.activeapparatus=='imagesonly' }" (click)="showImagesOnly()" [attr.aria-pressed]="state.activeapparatus=='imagesonly'">
            <span class="gr-abbreviation " style="height:21px;font-size:13px ">Images Only</span>
            <span class="gr-title ">Show images only</span>
        </button>
        <button type="button " class="btn btn-default " style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':state.zoom==true, 'inactive':state.zoom==false}" (click)="zoom()" [attr.aria-pressed]="state.zoom==true" tooltip="Mouse over an image " tooltip-placement="top" tooltip-trigger="click">
            <span class="gr-abbreviation " style="height:21px;font-size:13px ">Magnify</span>
        </button>
        <button type="button " class="btn btn-default " style="height:21px;line-height:0.6 " [ngClass]="{ 'hover':state.truesize==true, 'inactive':state.truesize==false}" (click)="showTrueSize()" [attr.aria-pressed]="state.truesize==true" [attr.aria-haspopup]="needsPpi() ? 'dialog' : null">
            <span class="gr-abbreviation " style="height:21px;font-size:13px ">True Size</span>
            <span class="gr-title ">True Size</span>
        </button>

        <span *ngIf="bds.workCopies?.length> 1 && bds.copy?.virtual == false" dropdown class="dropdown">
    <button *ngIf="apparatus != 'comparewith'" dropdown-toggle type="button" class="btn btn-default" style="height:21px;line-height:0.6;margin-bottom:1px;margin-right:1px;border-radius:0px;border-left:0px" [ngClass]="{'hover':state.activeapparatus == 'comparewith'}">
        <span class="gr-abbreviation" style="height:21px;font-size:13px">Compare with Copy...</span>
        <span class="gr-title">Show compare with</span>
    </button>
    <button *ngIf="apparatus == 'comparewith'" dropdown-toggle type="button" class="btn btn-default" style="height:21px;line-height:0.6;margin-bottom:1px;margin-right:1px;border-radius:0px;border-left:0px" [ngClass]="{'hover':state.activeapparatus == 'comparewith'}">
        <span class="gr-abbreviation" style="height:21px;font-size:13px">Compare with <span style="color:yellow;background:#1d1d1d">Copy {{compareCopyId}} (Printed {{compareCopyPrintDateString}})</span></span>
        <span class="gr-title">Show compare with</span>
    </button>
    <ul class="dropdown-menu" style="border-radius:0px;top:inherit;bottom:100%;margin:2px 0 2px" [a11yListFit]="true">
        <ng-container *ngFor="let copy of bds.workCopies; trackBy: trackByIndex"><li *ngIf="copy.archive_copy_id != bds.copy?.archive_copy_id">
            <a (click)="showCompareWithFaster(copy.bad_id)" a11yPressable [attr.aria-label]="entryName(copy.archive_copy_id, copy.print_date_string)">{{copy.archive_copy_id}} (Printed {{copy.print_date_string}})</a>
        </li></ng-container>
    </ul>
    </span>
</div>
</div>
</div>
`
})
export class ReadingModeComponent implements OnInit, DoCheck, OnDestroy {
  state: ApplicationState;

  /** What every object shows: 'transcriptions', 'illustrationdescriptions', 'editorsnotes', 'imagesonly' or 'comparewith'. */
  apparatus = 'transcriptions';
  /** What one object shows instead, by its place in the strip ('' or undefined: as `apparatus` says). */
  apparatusArray: string[] = [];
  isApparatusArrayInit = false;

  /** "Compare with Copy...": the other copy, and its object for each object here (by desc_id). */
  compareCopy: any = null;
  compareCopyObjects: { [descId: string]: any } = {};
  compareCopyId = '';
  compareCopyPrintDateString = '';

  /** The related objects of the object whose M / PS / D / T button was pressed last ('' until loaded). */
  objectsSameMatrix: any = '';
  objectsWithSameMotif: any = '';
  objectsProductionSequence: any = '';
  objectsTextReference: any = '';
  done1 = false;
  done2 = false;
  done3 = false;
  done4 = false;

  /**
   * The related object the pointer was last over (or, for the keyboard, that last had focus: focusin beside
   * each mouseover), and the copy it belongs to (for the copy-information overlay). A mouse click focuses the
   * image the pointer is already over, so focusin sets the object mouseover set: nothing changes for a mouse.
   */
  HoveredObject: any;
  RelatedCopy: any;
  showOverlayRelatedCopyInfoFlag = false;

  /**
   * The yellow related-copy link names HoveredObject; before any related image was hovered or focused it has
   * no text and is drawn 0x0. It is then no Tab stop and hidden from screen readers (an empty link that the
   * mouse cannot reach either); it takes its place in the Tab order again once it has text.
   */
  get relatedLinkEmpty(): boolean {
    return !this.HoveredObject?.copy_title && !this.HoveredObject?.full_object_id;
  }

  /** Whether the pointer is over an image (kept as the AngularJS controller kept it; nothing reads it). */
  hover = false;

  /**
   * Made inert while a copy-information overlay is open (it says aria-modal="true"): what the overlay (fixed,
   * from 52 px down to the bottom of the window, z-index 100000) covers, so nothing a mouse can reach
   * becomes unclickable; the banner above it stays. The overlays sit in #main-content, which therefore
   * cannot be inert itself: the parts of Reading Mode after the two overlays (the strip and the bar under
   * it; the overlays come first in the template, and #OverlayCopyInfo2 is the only element with that id)
   * are listed. Opened with the mouse, the overlays leave focus on the yellow link
   * (a11yDialogPointerFocus="stay": its :focus underline shows through the overlay, as on the AngularJS
   * site) and nothing is inert until Tab is pressed.
   */
  readonly overlayInert = ['#OverlayCopyInfo2 ~ *', 'footer', '.back-top'];

  /** The essay shown beside the objects of the copy "illum". */
  illumHtml: string | null = null;
  private illumRequested = false;

  /** Counts the copies chosen in "Compare with": only the answer for the last one is announced. */
  private compareRequest = 0;

  /** The spoken name of an entry of the "Compare with" list: the words it shows (no "Printed null"). */
  readonly entryName = compareEntryName;

  private groupCache: { source: any; length: number; group: any; result: any[] } | null = null;
  private mainCache: { source: any; length: number; result: any[] } | null = null;
  private destroy$ = new Subject<void>();
  /** Set when Reading Mode is left: a late "Compare with" answer is then not announced. */
  private destroyed = false;

  constructor(
    public bds: BlakeDataService,
    private appState: ApplicationStateService,
    private wts: WorkTitleService,
    private lightbox: LightboxService,
    private clientPpiModal: ClientPpiModalService,
    private http: HttpClient,
    private focusRestore: FocusRestoreService,
    private announcer: AnnouncerService,
    private host: ElementRef<HTMLElement>
  ) {
    this.state = this.appState.getCurrentState();
  }

  /** True Size first asks for the screen's size in a dialog (aria-haspopup on the bar's button). */
  needsPpi(): boolean {
    return getClientPpi() === undefined;
  }

  /**
   * After leaving Reading Mode for Gallery Mode (an object or a related object
   * chosen here): this view is hidden, so keyboard focus goes to the image
   * link of the gallery (only when it was lost, and only after a key).
   */
  private focusGallery(): void {
    this.focusRestore.focusIfLost(() => document.querySelector<HTMLElement>('#object-view a.object-img-container'));
  }

  ngOnInit(): void {
    this.start();

    let doneSettingCopy = this.state.doneSettingCopy;
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.state = state;

        // A new copy needs no reset here: the copy page builds its content,
        // this view included, afresh for every copy the address leads to
        // (except one opened by changeCopy() from here or Compare, which keeps
        // the view), as AngularJS created a new reading view then.

        // The AngularJS copy page counted the copy as loaded before its first
        // object had been selected, so the announcement of that object
        // ('viewSubMenu::readingMode') scrolled the strip to it. Here the copy
        // counts as loaded only once the object is selected, after the
        // announcement: it is made again now.
        if (!doneSettingCopy && state.doneSettingCopy) {
          Promise.resolve().then(() => this.announceSelectedObject());
        }
        doneSettingCopy = state.doneSettingCopy;
      });

    this.appState.on('clientPpi::savedPpi')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.appState.getCurrentState().truesize == true) {
          this.setTrueSize();
        }
      });
  }

  ngDoCheck(): void {
    if (!this.illumRequested && this.bds.copy?.bad_id == 'illum') {
      this.illumRequested = true;
      this.http.get('/static/html/illuminatedprinting.exhibit.html', { responseType: 'text' })
        .subscribe({ next: html => (this.illumHtml = html), error: () => {} });
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.destroy$.next();
    this.destroy$.complete();
  }

  private announceSelectedObject(): void {
    const object = this.bds.object;
    if (object?.desc_id && !object.supplemental) {
      this.appState.emitEvent('viewSubMenu::readingMode', { target: '#' + object.desc_id.replace(/\./g, '-') });
    }
  }

  /** What ObjectReadingController did when it was created. */
  private start(): void {
    this.apparatus = 'transcriptions';
    this.apparatusArray = [];
    this.isApparatusArrayInit = false;
    this.compareCopy = null;
    this.compareCopyObjects = {};
    this.compareCopyId = '';
    this.compareCopyPrintDateString = '';
    this.objectsSameMatrix = '';
    this.objectsWithSameMotif = '';
    this.objectsProductionSequence = '';
    this.objectsTextReference = '';
    this.done1 = this.done2 = this.done3 = this.done4 = false;
    this.HoveredObject = undefined;
    this.RelatedCopy = undefined;
    this.showOverlayRelatedCopyInfoFlag = false;

    this.appState.updateState({
      onWorkPage: false,
      activeapparatus: 'transcriptions',
      hover: false,
      truesize: false,
      activeId: '',
      descIdFromReadingCompare: undefined
    });
  }

  /** The resolution of the images: 300 dpi when chosen in the banner, otherwise 100. */
  get dpi(): string {
    return this.state.dpiValue == '300' ? '300' : '100';
  }

  /**
   * The objects of a letter or Shakespeare watercolour: those of the selected
   * object's group (AngularJS filter:{object_group: ...}:true).
   */
  groupObjects(): any[] {
    const source = this.bds.copyObjects;
    const group = this.bds.object?.object_group;
    const cache = this.groupCache;
    if (!cache || cache.source !== source || cache.length !== (source?.length || 0) || cache.group !== group) {
      const result = (source || []).filter((o: any) => group === undefined || o.object_group === group);
      this.groupCache = { source, length: source?.length || 0, group, result };
    }
    return this.groupCache!.result;
  }

  /** The objects of the copy without its supplemental views (AngularJS filter:{supplemental:null}). */
  mainObjects(): any[] {
    const source = this.bds.copyObjects;
    const cache = this.mainCache;
    if (!cache || cache.source !== source || cache.length !== (source?.length || 0)) {
      const result = (source || []).filter((o: any) => o.supplemental === null);
      this.mainCache = { source, length: source?.length || 0, result };
    }
    return this.mainCache!.result;
  }

  /**
   * An image address put together from its parts, or null (no src) when one
   * of them is missing: AngularJS left ng-src unset while any part of it was
   * undefined.
   */
  src(...parts: any[]): string | null {
    return parts.some(part => part === undefined || part === null) ? null : parts.join('');
  }

  trackByIndex(index: number): number {
    return index;
  }

  /** An object's alt text: its title and number (objectLabel). */
  label(object: any): string {
    return objectLabel(object);
  }

  /**
   * The alt text of a related object (same matrix, production sequence,
   * similar design, textual reference): its copy and the object, as the
   * yellow line above the strip shows them on hover.
   */
  relatedLabel(object: any): string {
    const parts = [String(object?.copy_title ?? object?.title ?? '').trim(), String(object?.full_object_id ?? '').trim()];
    return parts.filter(part => part).join(', ') || 'Related object';
  }

  /** A list to repeat over; anything else repeats nothing. */
  list(value: any): any[] {
    return Array.isArray(value) ? value : [];
  }

  /**
   * The AngularJS templates' test "x == ''": true for '' and for an empty
   * list. The related-object lists start as '' and are replaced by what the
   * API returns.
   */
  isBlank(value: any): boolean {
    return value === '' || (Array.isArray(value) && value.join('') === '');
  }

  /**
   * Whether the object at this place shows this apparatus: the bar under the
   * strip chose it for every object, or the object's own button did, and the
   * object's own button has not chosen something else.
   */
  shows(kind: string, index: number): boolean {
    const own = this.apparatusArray[index];
    return (this.apparatus == kind || own == kind) && !(APPARATUS.includes(own) && own != kind);
  }

  /** The same, for the object of the copy compared with, when it has one. */
  showsCompared(kind: string, index: number, o: any): boolean {
    return this.shows(kind, index) && this.apparatus == 'comparewith' && this.compareCopyObjects[o.desc_id] != null;
  }

  /** The same, for the objects of a letter, which show nothing beside them when comparing. */
  letterShows(kind: string, index: number): boolean {
    const own = this.apparatusArray[index];
    return (this.apparatus == kind || own == kind) && !(LETTER_APPARATUS.includes(own) && own != kind) && this.apparatus != 'comparewith';
  }

  setShowOverlayCompareCopyInfo(value: boolean): void {
    this.appState.updateState({ showOverlayCompareCopyInfo: value });
  }

  addToLightBox(obj: any): void {
    const item: any = {};
    item.url = '/images/' + obj.dbi + '.300.jpg';
    item.title = this.wts.getFullTitle();
    item.caption = this.wts.getCaptionFromReading(obj);
    this.lightbox.addToCart(item);

    // Brings the banner's count up to date.
    this.lightbox.listCartItems().subscribe(data => {
      this.appState.setCartItems(data);
      this.announcer.announce('Added to Lightbox');
    });
  }

  showOverlayRelatedCopyInfo(copyId: string): void {
    if (copyId) {
      this.bds.getCopy(copyId).subscribe({
        next: resultingCopy => (this.RelatedCopy = resultingCopy),
        error: () => {}
      });
    }
    this.showOverlayRelatedCopyInfoFlag = true;
  }

  initApparatusArray(): void {
    this.apparatusArray = [];
    (this.bds.copyObjects || []).forEach(() => this.apparatusArray.push(''));
  }

  zoom(): void {
    this.appState.updateState({ zoom: !this.appState.getCurrentState().zoom });
  }

  getStrippedDescId(descId: any): string {
    return String(descId ?? '').replace(/\./g, '');
  }

  cssSafeId(value: any): string {
    return String(value ?? '').replace(/\./g, '-');
  }

  /**
   * True Size: the images at the size of the originals on this screen. The
   * first time, the dialog that asks for the screen's size is shown instead;
   * the images are sized when it has been saved ('clientPpi::savedPpi').
   */
  showTrueSize(): void {
    const truesize = !this.appState.getCurrentState().truesize;
    this.appState.updateState({ truesize });

    if (getClientPpi() === undefined) {
      this.clientPpiModal.open();
    } else if (truesize == true) {
      this.setTrueSize();
    } else {
      this.reverseTrueSize();
    }
  }

  /** Gives the images back the size the stylesheet gives them (the style written as AngularJS wrote it). */
  reverseTrueSize(): void {
    (this.bds.copyObjects || []).forEach(copyObject => {
      this.styleImage(copyObject.desc_id, 'height:' + '100%' + 'width:' + 'auto');
    });

    if (this.apparatus == 'comparewith') {
      (this.bds.copyObjects || []).forEach(copyObject => {
        if (this.compareCopyObjects[copyObject.desc_id] != null) {
          this.styleImage(this.compareCopyObjects[copyObject.desc_id].desc_id, 'height:' + '100%' + 'width:' + 'auto;' + 'margin-left:' + '15px');
        }
      });
    }
  }

  /** Sizes each image (and the one it is compared with) from the object's recorded size and the screen's pixels per inch. */
  setTrueSize(): void {
    const clientPpi = getClientPpi();
    if (clientPpi === undefined || this.bds.copy === undefined) {
      return;
    }

    (this.bds.copyObjects || []).forEach(copyObject => {
      const size = trueSize(copyObject, clientPpi.ppi);
      if (!size) {
        return;
      }

      this.styleImage(copyObject.desc_id, 'height:' + size.height + 'px;' + 'width:' + size.width + 'px;' + 'margin-right:' + '15px');

      if (this.apparatus == 'comparewith' && this.compareCopyObjects[copyObject.desc_id] != null) {
        this.styleImage(this.compareCopyObjects[copyObject.desc_id].desc_id, 'height:' + size.height + 'px;' + 'width:' + size.width + 'px');
      }
    });
  }

  private styleImage(descId: string, style: string): void {
    let image: Element | null = null;
    try {
      image = document.querySelector('#' + this.getStrippedDescId(descId));
    } catch (error) {
      // An id that does not make a valid selector matches nothing.
    }
    image?.setAttribute('style', style);
  }

  /**
   * "Compare with Copy...": shows beside each object the object of the other
   * copy that has the same Bentley number.
   */
  showCompareWithFaster(badId: string): void {
    // Chosen with the keyboard or a screen reader (D15): the list closes and its button is replaced by the
    // one that names the copy, so focus would be left on the page itself. It goes to that button, and the
    // copy is announced once it is known. Not after a mouse or finger press (D18: nothing changes there).
    const byKey = this.focusRestore.keyboardInitiated();
    const request = ++this.compareRequest;
    // The announcement says what the page shows, so it waits for both answers: the copy (its name) and its
    // objects (how many of this copy's objects now have one of them beside them; null: they did not arrive).
    // copy: 'known', or 'unnamed' when it did not arrive and the button names no copy ("Copy (Printed )").
    // When it did not arrive and the button still names a copy compared before, nothing is said: the page
    // names that copy, which is not the one shown (as on the AngularJS site; what is drawn is not changed).
    let copy: 'known' | 'unnamed' | 'stale' | null = null;
    let objects: { matched: number | null; total: number } | null = null;
    // An answer that comes late is not announced once the comparison is no longer what the page shows: another
    // copy was chosen since, another view was chosen in the bar, or Reading Mode was left: for another page (this
    // view destroyed) or for Gallery Mode on this page (G, or an object chosen here: this view is only hidden then,
    // persistentMode 'gallery'). Back in Reading Mode before the answer comes, the comparison is shown again and
    // the answer is announced.
    // What a late answer does to the page is not changed (it fills compareCopyObjects, as on the AngularJS site).
    // An answer given at once (before this method has set the view to 'comparewith') is announced at its end.
    let started = false;
    const announceWhenKnown = () => {
      if (started && byKey && request === this.compareRequest && !this.destroyed && this.apparatus == 'comparewith'
          && this.appState.getCurrentState().persistentMode == 'reading'
          && (copy === 'known' || copy === 'unnamed') && objects) {
        this.announcer.announce(compareAnnouncement(copy === 'known' ? this.compareCopyId : null,
          this.compareCopyPrintDateString, objects.matched, objects.total));
      }
    };

    this.compareCopyObjects = {};
    this.apparatusArray = [];

    this.bds.getCopy(badId).subscribe({
      next: resultingCopy => {
        this.compareCopy = resultingCopy;
        this.compareCopyId = this.compareCopy.archive_copy_id;
        this.compareCopyPrintDateString = this.compareCopy.print_date_string;
        copy = 'known';
        announceWhenKnown();
      },
      error: () => {
        copy = this.compareCopyId ? 'stale' : 'unnamed';
        announceWhenKnown();
      }
    });
    // Unlike getObjectsForCopy(), this passes a failed request on, so that it is not said to be a copy
    // none of whose objects matches. What is drawn is the same either way: nothing beside the objects.
    this.bds.getObjectsForCopyOrFail(badId).subscribe({
      next: resultingCopyObjects => {
        (this.bds.copyObjects || []).forEach(copyObject => {
          const match = (resultingCopyObjects || []).find((compareCopyObject: any) =>
            copyObject.bentley_id == compareCopyObject.bentley_id);
          if (match) {
            this.compareCopyObjects[copyObject.desc_id] = match;
          }
        });
        objects = this.comparedObjects(resultingCopyObjects || []);
        announceWhenKnown();
      },
      error: () => {
        objects = { matched: null, total: 0 };
        announceWhenKnown();
      }
    });

    this.apparatus = 'comparewith';
    this.appState.updateState({ activeapparatus: 'comparewith' });
    if (this.appState.getCurrentState().truesize == true) {
      this.appState.updateState({ truesize: false });
      this.reverseTrueSize();
    }

    if (byKey) {
      this.focusRestore.focusIfLost(() => this.compareButton());
    }
    started = true;
    announceWhenKnown();
  }

  /**
   * Of the objects drawn in Reading Mode, how many get an object of the compared copy beside them (one with
   * the same Bentley number). Letters and Shakespeare watercolours draw no compared images.
   */
  private comparedObjects(compareObjects: any[]): { matched: number; total: number } {
    const lettersView = this.bds.copy?.bad_id == 'letters' || this.bds.copy?.bad_id == 'shakespearewc';
    const shown = lettersView ? this.groupObjects() : this.mainObjects();
    const matched = lettersView ? 0 : shown.filter(o =>
      compareObjects.some((c: any) => o.bentley_id == c.bentley_id)).length;
    return { matched, total: shown.length };
  }

  /** The "Compare with" button under the strip (one of two, by whether a copy is compared). */
  private compareButton(): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>('.dropdown [dropdown-toggle]');
  }

  showIllustrationDescriptions(): void {
    this.apparatus = 'illustrationdescriptions';
    this.appState.updateState({ activeapparatus: 'illustrationdescriptions' });
    this.apparatusArray = [];
  }

  showTranscriptions(): void {
    this.apparatus = 'transcriptions';
    this.appState.updateState({ activeapparatus: 'transcriptions' });
    this.apparatusArray = [];
  }

  showEditorsNotes(): void {
    this.apparatus = 'editorsnotes';
    this.appState.updateState({ activeapparatus: 'editorsnotes' });
    this.apparatusArray = [];
  }

  showIndividualIllustrationDescriptions(index: number): void {
    this.showIndividual(index, 'illustrationdescriptions');
  }

  showIndividualTranscriptions(index: number): void {
    this.showIndividual(index, 'transcriptions');
  }

  showIndividualEditorsNotes(index: number): void {
    this.showIndividual(index, 'editorsnotes');
  }

  private showIndividual(index: number, kind: string): void {
    if (this.isApparatusArrayInit == false) {
      this.initApparatusArray();
      this.isApparatusArrayInit = true;
    }
    this.apparatusArray[index] = kind;
  }

  showImagesOnly(): void {
    this.initApparatusArray();
    this.apparatus = 'imagesonly';
    this.appState.updateState({ activeapparatus: 'imagesonly' });
  }

  showObjectsWithSimilarDesign(index: number, obj: any): void {
    this.initApparatusArray();
    this.done2 = false;
    this.apparatusArray[index] = 'motif';
    this.HoveredObject = '';

    this.bds.getObjectsWithSameMotif(obj.desc_id).subscribe({
      next: result => {
        this.objectsWithSameMotif = result;
        this.done2 = true;
      },
      error: () => {}
    });
  }

  showObjectsSameMatrix(index: number, obj: any): void {
    this.initApparatusArray();
    this.done1 = false;
    this.apparatusArray[index] = 'samematrix';
    this.HoveredObject = '';

    this.bds.getObjectsFromSameMatrix(obj.desc_id).subscribe({
      next: result => {
        this.objectsSameMatrix = result;
        this.done1 = true;
      },
      error: () => {}
    });
  }

  showObjectsProductionSequence(index: number, obj: any): void {
    this.initApparatusArray();
    this.done3 = false;
    this.apparatusArray[index] = 'productionsequence';
    this.HoveredObject = '';

    this.bds.getObjectsFromSameProductionSequence(obj.desc_id).subscribe({
      next: result => {
        this.objectsProductionSequence = result;
        this.done3 = true;
      },
      error: () => {}
    });
  }

  showObjectsTextReference(index: number, obj: any): void {
    this.initApparatusArray();
    this.done4 = false;
    this.apparatusArray[index] = 'textreference';
    this.HoveredObject = '';

    this.bds.getTextuallyReferencedMaterial(obj.desc_id).subscribe({
      next: result => {
        this.objectsTextReference = result;
        this.done4 = true;
      },
      error: () => {}
    });
  }

  /** Clicking an object (its image or its heading) opens it in Gallery Mode. */
  changeObject(object: any): void {
    this.bds.changeObject(object);
    this.appState.updateState({
      view: { mode: 'object', scope: 'image' },
      persistentMode: 'gallery',
      states: { ...(this.appState.getCurrentState().states || {}), activeItem: 'gallery' }
    });
    this.focusGallery();
  }

  /**
   * Clicking an object of another copy (the copy compared with, or a related
   * object) opens that copy in Gallery Mode at that object, and puts this
   * view back to the transcriptions.
   */
  changeCopy(copyId: string, descId: string | undefined): void {
    // An entry without a copy (a related work) leads nowhere; the AngularJS
    // page stopped here with an error.
    if (!copyId) {
      return;
    }
    this.bds.changeCopy(copyId, descId);
    this.apparatus = 'transcriptions';
    this.apparatusArray = [];
    this.appState.updateState({
      view: { mode: 'object', scope: 'image' },
      persistentMode: 'gallery',
      states: { ...(this.appState.getCurrentState().states || {}), activeItem: 'gallery' },
      activeapparatus: 'transcriptions',
      descIdFromReadingCompare: descId
    });
    this.focusGallery();
  }
}

/**
 * The name of an entry of the "Compare with" list: "Compare with copy " and the words the entry shows, in their
 * order (WCAG 2.5.3): "Compare with copy C (Printed 1789, 1794)", and for a copy with no print date "Compare with
 * copy 5 (Printed )", as the entry shows "5 (Printed )" (Angular draws null and undefined as nothing; they are
 * not read out as "null" or "undefined").
 */
export function compareEntryName(copyId: string | null | undefined, printDate: string | null | undefined): string {
  const id = String(copyId ?? '').replace(/\s+/g, ' ').trim();
  const date = String(printDate ?? '').replace(/\s+/g, ' ').trim();
  return 'Compare with copy ' + id + ' (Printed ' + date + ')';
}

/**
 * A copy as the "Compare with" announcement names it: "copy C (Printed 1789, 1794)", or "copy 5" when no
 * print date is recorded (no empty brackets; "Printed null" is not read out).
 */
export function copyName(copyId: string | null | undefined, printDate: string | null | undefined): string {
  const date = (printDate || '').trim();
  return 'copy ' + (copyId || '').trim() + (date ? ' (Printed ' + date + ')' : '');
}

/**
 * What a screen reader is told after a copy was chosen in "Compare with" from the keyboard: the copy (as
 * the button under the strip names it) and what changed on the page. matched: how many of the total objects
 * drawn now have an object of that copy beside them; null when its objects did not arrive. copyId null: the
 * copy itself did not arrive (the button then names no copy).
 */
export function compareAnnouncement(copyId: string | null, printDate: string, matched: number | null, total: number): string {
  if (copyId === null && matched === null) {
    return 'The chosen copy could not be loaded, so nothing is shown beside the objects of this copy';
  }
  const copy = copyId === null ? 'the chosen copy (its name could not be loaded)' : copyName(copyId, printDate);
  let shown: string;
  if (matched === null) {
    shown = 'its objects could not be loaded, so nothing is shown beside the objects of this copy';
  } else if (matched === 0) {
    shown = 'none of its objects matches an object of this copy, so nothing is shown beside them';
  } else if (matched < total) {
    shown = 'its objects are shown beside ' + matched + ' of the ' + total + ' objects of this copy';
  } else {
    shown = 'its objects are shown beside the objects of this copy';
  }
  return 'Comparing with ' + copy + ': ' + shown;
}

/**
 * The size in pixels of an object's image at the size of the original on a
 * screen of the given pixels per inch. The recorded size reads "15.4 x 11.0 cm."
 * (height x width), sometimes in mm. Undefined when the object has no size.
 */
export function trueSize(object: any, ppi: number): { width: number; height: number } | undefined {
  const text = object?.physical_description?.objsize?.['#text'];
  if (typeof text !== 'string') {
    return undefined;
  }

  const size = text.split(' ');
  const x: any = size[2];
  const y: any = size[0];
  const unit = size[3];
  let width = x / 2.54 * ppi;
  let height = y / 2.54 * ppi;
  if (unit == 'mm.') {
    width = width * 10;
    height = height * 10;
  }
  return { width, height };
}
