import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';

/**
 * The links at the sides of the object viewer to the previous and the next
 * object of the copy, each with a thumbnail and the object's title and number
 * (AngularJS <object-viewer-previous-next>). The first object has no Previous
 * and the last no Next; in the letters and the Shakespeare water colours they
 * stay within the selected object's group.
 */
@Component({
  selector: 'app-object-viewer-previous-next',
  standalone: true,
  imports: [CommonModule, ScrollToTopDirective],
  preserveWhitespaces: true,
  template: `<div class="featured-object-controls hidden-sm" *ngIf="bds.object?.objectsInGroup?.length > 1 || bds.copyObjects?.length > 1">
    <a scrollToTop *ngIf="ovs.getPreviousObject() as previous" class="left carousel-control" role="button" (click)="ovs.changeObject(previous)">
        <span class="object-thumb" [style.background-image]="'url(/images/' + previous.dbi + '.100.jpg)'"></span>

        <!-- virtual -->
        <span class="object-text" *ngIf="bds.work?.virtual">{{ previous.title }}<br>{{ previous.full_object_id }}</span>
        <!-- everything else -->
        <span class="object-text" *ngIf="!bds.work?.virtual && !previous.title">{{ previous.full_object_id }}</span>
        <span class="object-text" *ngIf="!bds.work?.virtual && previous.title">{{previous.title}}<br>{{ previous.full_object_id }}</span>


        <span class="sr-only">Previous</span>
    </a>
    <a scrollToTop *ngIf="ovs.getNextObject() as next" class="right carousel-control" (click)="ovs.changeObject(next)" role="button">
        <span class="object-thumb" [style.background-image]="'url(/images/' + next.dbi + '.100.jpg)'"></span>

        <!-- virtual -->
        <span class="object-text" *ngIf="bds.work?.virtual">{{ next.title }}<br>{{ next.full_object_id }}</span>
        <!-- everything else -->
        <span class="object-text" *ngIf="!bds.work?.virtual && !next.title">{{ next.full_object_id }}</span>
        <span class="object-text" *ngIf="!bds.work?.virtual && next.title">{{next.title}}<br>{{ next.full_object_id }}</span>

        <span class="sr-only">Next</span>
    </a>
</div>
`
})
export class ObjectViewerPreviousNextComponent {
  constructor(
    public bds: BlakeDataService,
    public ovs: ObjectViewerService
  ) {}
}
