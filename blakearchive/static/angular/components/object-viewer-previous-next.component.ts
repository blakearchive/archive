import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';

/**
 * The links at the sides of the object viewer to the previous and the next
 * object of the copy, each with a thumbnail and the object's title and number
 * (AngularJS <object-viewer-previous-next>). The first object has no Previous
 * and the last no Next; in the letters and the Shakespeare water colours they
 * stay within the selected object's group.
 *
 * Keyboard and screen readers: each is a button (a11yPressable: Tab stop,
 * Enter, Space) named "Previous object: <title>, <object>". Its preview
 * shows on keyboard focus as on hover (css/a11y.css). When the arrow that
 * was used disappears (the first or last object is reached), focus goes to
 * the other arrow, or else to the image.
 */
@Component({
  selector: 'app-object-viewer-previous-next',
  standalone: true,
  imports: [CommonModule, ScrollToTopDirective, PressableDirective],
  preserveWhitespaces: true,
  template: `<div class="featured-object-controls hidden-sm" *ngIf="bds.object?.objectsInGroup?.length > 1 || bds.copyObjects?.length > 1">
    <a scrollToTop *ngIf="ovs.getPreviousObject() as previous" class="left carousel-control" role="button" (click)="change(previous)" a11yPressable [attr.aria-label]="label('Previous object', previous)">
        <span class="object-thumb" [style.background-image]="'url(/images/' + previous.dbi + '.100.jpg)'"></span>

        <!-- virtual -->
        <span class="object-text" *ngIf="bds.work?.virtual">{{ previous.title }}<br>{{ previous.full_object_id }}</span>
        <!-- everything else -->
        <span class="object-text" *ngIf="!bds.work?.virtual && !previous.title">{{ previous.full_object_id }}</span>
        <span class="object-text" *ngIf="!bds.work?.virtual && previous.title">{{previous.title}}<br>{{ previous.full_object_id }}</span>


        <span class="sr-only">Previous</span>
    </a>
    <a scrollToTop *ngIf="ovs.getNextObject() as next" class="right carousel-control" (click)="change(next)" role="button" a11yPressable [attr.aria-label]="label('Next object', next)">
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
    public ovs: ObjectViewerService,
    private focusRestore: FocusRestoreService
  ) {}

  /** The spoken name: what the arrow does, then the words its preview shows. */
  label(what: string, object: any): string {
    // Some titles end with a comma of their own ("THEL's Motto,").
    const title = (object?.title || '').replace(/[\s,]+$/, '');
    return what + ': ' + (title ? title + ', ' : '') + (object?.full_object_id ?? '');
  }

  change(object: any): void {
    this.ovs.changeObject(object);
    // Only acts when focus was lost (the arrow used is gone) and the change
    // came from the keyboard.
    this.focusRestore.focusIfLost(() =>
      document.querySelector<HTMLElement>('.featured-object-controls a.carousel-control') ||
      document.querySelector<HTMLElement>('#object-view a.object-img-container'));
  }
}
