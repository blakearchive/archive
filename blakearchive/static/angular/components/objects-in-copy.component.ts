import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { HandprintBlockComponent } from './handprint-block.component';
import { FocusRestoreService } from '../a11y/focus-restore.service';

/**
 * The first tab of a copy page, "Objects in Copy" (or "in Group", "in
 * Letter", ...): a thumbnail of every object of the copy; clicking one shows
 * it at the top of the page (AngularJS <objects-in-copy-tab>).
 *
 * The letters and the Shakespeare water colours are single "copies" holding
 * many separate items, so there the tab lists only the objects of the item
 * the selected object belongs to (the pages of one letter).
 */
@Component({
  selector: 'app-objects-in-copy-tab',
  standalone: true,
  imports: [CommonModule, HandprintBlockComponent, ScrollToTopDirective],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <!-- OBJECTS IN COPY -->
    <div role="tabpanel" class="fadeinout tab-pane active in" id="objects-in-copy" aria-labelledby="a11y-tab-objects-in-copy">
        <header class="page-header">
        </header>
        <p *ngIf="work.virtual && copy.bad_id != 'letters' && copy.bad_id != 'shakespearewc'" class="text-center"><em>Dates are the probable dates of {{ work.probable }}.</em></p>
        <br>
        <div class="row">
            <!-- for letters and other multi object groups -->
            <ng-container *ngIf="copy.bad_id == 'letters' || copy.bad_id == 'shakespearewc'">
              <div *ngFor="let obj of objectsInGroup(); trackBy: trackByIndex" class="col-sm-6 col-md-3">
                <handprint-block scrollToTop
                                 (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                 image="{{ obj.dbi }}.100.jpg"
                                 footer="{{ obj.title }}<br>{{ obj.full_object_id }}">
                </handprint-block>
              </div>
            </ng-container>

            <!-- for everything else -->
            <ng-container *ngIf="copy.bad_id != 'letters' && copy.bad_id != 'shakespearewc'">
              <div *ngFor="let obj of objectsNotSupplemental(); trackBy: trackByIndex" class="col-sm-6 col-md-3">
                    <span *ngIf="work.probable == 'printing'">
                        <handprint-block scrollToTop *ngIf="!obj.title"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.full_object_id }}">
                        </handprint-block>
                        <handprint-block scrollToTop *ngIf="obj.title && !work.virtual"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.title }}<br>{{ obj.full_object_id }}">
                        </handprint-block>
                        <handprint-block scrollToTop *ngIf="obj.title && work.virtual"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.title }}<br>{{ obj.full_object_id }}">
                        </handprint-block>
                    </span>
                    <span *ngIf="work.probable != 'printing'">
                        <handprint-block scrollToTop *ngIf="!obj.title"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.full_object_id }}">
                        </handprint-block>
                        <handprint-block scrollToTop *ngIf="obj.title && !work.virtual"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.title }}<br>{{ obj.full_object_id }}">
                        </handprint-block>
                        <!-- An object of a virtual group: with its date and collection -->
                        <handprint-block scrollToTop *ngIf="obj.title && work.virtual"
                                         (action)="changeObject(obj)" [current]="isCurrent(obj)" [keyId]="'object-' + obj.desc_id"
                                         image="{{ obj.dbi }}.100.jpg"
                                         footer="{{ obj.title }}<br>{{ obj.full_object_id }}, {{ obj.source?.objdescid?.compdate?.['#text'] }}, {{ obj.source?.repository?.institution?.['#text'] }}">
                        </handprint-block>
                    </span>
              </div>
            </ng-container>
        </div>
    </div>
  `
})
export class ObjectsInCopyTabComponent {
  constructor(
    private bds: BlakeDataService,
    private cof: CompareObjectsService,
    private appState: ApplicationStateService,
    private focusRestore: FocusRestoreService
  ) {}

  /** The thumbnail of the object shown in the viewer (aria-current). */
  isCurrent(obj: any): boolean {
    return !!obj && !!this.bds.object && obj.desc_id === this.bds.object.desc_id;
  }

  get work(): any { return this.bds.work || {}; }
  get copy(): any { return this.bds.copy || {}; }
  get object(): any { return this.bds.object || {}; }

  /** Letters, Shakespeare water colours: the objects of the selected object's item. */
  objectsInGroup(): any[] {
    const group = this.object.object_group;
    const objects = this.bds.copyObjects || [];
    // With no group to go by, every object is listed.
    if (group === undefined) {
      return objects;
    }
    return objects.filter((obj: any) => obj.object_group === group);
  }

  /** The copy's objects without the supplemental views of an object (its verso, a detail). */
  objectsNotSupplemental(): any[] {
    return (this.bds.copyObjects || []).filter((obj: any) => obj.supplemental == null);
  }

  /**
   * Shows the clicked object; if the page was comparing objects, the comparison ends.
   *
   * Chosen with the keyboard, focus goes to the image link at the top (S8):
   * the page scrolls up to the viewer (scrollToTop), and focus left on the
   * thumbnail would be out of sight. Not after a mouse click.
   */
  changeObject(object: any): void {
    if (this.appState.getCurrentState().view.mode == 'compare') {
      this.cof.resetComparisonObjects();
      this.appState.updateState({ view: { mode: 'object', scope: 'image' } });
    }

    this.bds.changeObject(object);

    if (this.focusRestore.keyboardInitiated()) {
      this.focusRestore.afterRender(() =>
        this.focusRestore.focus(document.querySelector<HTMLElement>('#object-view a.object-img-container'), { preventScroll: true }));
    }
  }

  getCopyOrGroup(): string | undefined {
    if (this.bds.copy !== undefined) {
      if (this.work.medium == 'exhibit') {
        return 'Exhibit';
      }
      if (this.work.virtual) {
        if (this.work.bad_id == 'letters') {
          return 'Letter';
        } else {
          return 'Group';
        }
      } else {
        return 'Copy';
      }
    }
    return undefined;
  }

  trackByIndex(index: number): number {
    return index;
  }
}
