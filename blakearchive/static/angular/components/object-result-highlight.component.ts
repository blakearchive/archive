import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoWidthDirective } from '../directives/auto-width.directive';
import { ToTopOnBroadcastDirective } from '../directives/to-top-on-broadcast.directive';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { SearchService } from '../services/search.service';
import { TextTranscriptionComponent } from './text-transcription.component';
import { IllustrationDescriptionComponent } from './illustration-description.component';
import { EditorNotesComponent } from './editor-notes.component';
import { CopyInformationComponent } from './copy-information.component';

/**
 * The right of a search preview box (AngularJS objectResultHighlight): the
 * part of the selected object, copy or work that matched, with the search
 * words highlighted (title, transcription, illustration description, image
 * tags, editors' notes, copy information or work information, as the row).
 *
 *   <app-object-result-highlight [type]="type" [tree]="tree" [results]="results">
 *
 * The AngularJS directive replaced its element with its template, hence
 * display: contents.
 */
@Component({
  selector: 'app-object-result-highlight',
  standalone: true,
  imports: [
    CommonModule,
    AutoWidthDirective,
    ToTopOnBroadcastDirective,
    HighlightPipe,
    TextTranscriptionComponent,
    IllustrationDescriptionComponent,
    EditorNotesComponent,
    CopyInformationComponent
  ],
  host: { style: 'display: contents' },
  template: `<div>
    <div class="object-result-highlight col-sm-12" auto-width adjust="100" breakpoint="992" divide="3" to-top-on-broadcast="searchCtrl::changeResult" *ngIf="tree != 'work'">
        <div *ngIf="type == 'title'" class="text-center">
            <h5 class="text-center">Title</h5>
            <span [innerHTML]="selectedObject()?.title | highlight:s.highlight"></span>

        </div>

        <div *ngIf="type == 'text'">
            <h5 class="text-center">Transcription</h5>
            <app-text-transcription [object]="selectedObject()" [highlight]="s.highlight"></app-text-transcription>
        </div>

        <div *ngIf="type == 'description'">
            <h5 class="text-center">Illustration Description</h5>
            <app-illustration-description [object]="selectedObject()" [highlight]="s.highlight" keywords="hidden"></app-illustration-description>
        </div>

        <div *ngIf="type == 'notes'">
            <h5 class="text-center">Editors' Notes</h5>
            <app-editor-notes [object]="selectedObject()" [highlight]="s.highlight"></app-editor-notes>
        </div>

        <div *ngIf="type == 'tag'">
            <h5 class="text-center">Image Tags</h5>
            <app-illustration-description [object]="selectedObject()" [highlight]="s.highlight" keywords="only"></app-illustration-description>
        </div>
        <!-- The AngularJS template gave each of these two blocks a second ng-if
             (on whether the copy has an imprint), which the browser dropped as a
             repeated attribute: both show, one indented. -->
        <div *ngIf="type == 'copy-info'" style="margin-left:61px">
             <h5 class="text-center">Copy/Set/Receipt/Work-in-Preview Information</h5>
            <app-copy-information [copy]="selectedCopy()" [highlight]="s.highlight"></app-copy-information>
        </div>
        <div *ngIf="type == 'copy-info'">
             <h5 class="text-center">Copy/Set/Receipt/Work-in-Preview Information</h5>
            <app-copy-information [copy]="selectedCopy()" [highlight]="s.highlight"></app-copy-information>
        </div>
        <div *ngIf="type == 'source'">
             <h5 class="text-center">Object-in-Virtual-Group Information</h5>
            <app-copy-information [copy]="selectedObject()" [highlight]="s.highlight"></app-copy-information>
        </div>
    </div>

    <div class="object-result-highlight" auto-width adjust="100" breakpoint="992" *ngIf="tree == 'work'" to-top-on-broadcast="searchCtrl::changeResult">
        <h5 class="text-center">Work Information</h5>
        <div [innerHTML]="selectedWork()?.info | highlight:s.highlight"></div>
    </div>
</div>`
})
export class ObjectResultHighlightComponent {
  @Input() results: any;
  @Input() tree = '';
  @Input() type = '';

  constructor(public s: SearchService) {}

  selectedObject(): any {
    return this.results?.[this.s.selectedWork]?.[2]?.[this.s.selectedCopy]?.[2]?.[this.s.selectedObject]?.[0];
  }

  selectedCopy(): any {
    return this.results?.[this.s.selectedWork]?.[2]?.[this.s.selectedCopy]?.[0];
  }

  selectedWork(): any {
    return this.results?.[this.s.selectedWork]?.[0];
  }
}
