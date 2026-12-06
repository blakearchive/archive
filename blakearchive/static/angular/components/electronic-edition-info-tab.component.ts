import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';

/**
 * The last tab of a copy page, "Electronic Edition Information": the header of
 * the copy's XML file (who edited it, when it was published and revised) and
 * links to the XML itself (AngularJS <electronic-edition-info-tab>).
 *
 * A virtual group is put together from objects edited separately, so it
 * links to the XML of each object, or of each letter / each Shakespeare water
 * colour, instead.
 */
@Component({
  selector: 'app-electronic-edition-info-tab',
  standalone: true,
  imports: [CommonModule],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <!-- Electronic Edition Info-->
    <div role="tabpanel" class="fadeinout tab-pane active in" id="ee-info" [attr.aria-labelledby]="work.medium != 'exhibit' ? 'a11y-tab-ee-info' : null">
        <header class="page-header">
        </header>
        <div class="row">
            <div class="col-xs-12">
                <div [innerHTML]="copy.header_html"></div>
            </div>
        </div>

        <!-- regular copies -->
        <div class="row" *ngIf="!work.virtual">
            <div class="col-xs-12 text-center">
                <p><a href="/bad/{{ copy.bad_id }}.xml" target="_blank">View XML</a> <small>(may not work in all browsers)</small></p>
            </div>
        </div>

        <!-- virtual works -->
        <div class="row" *ngIf="work.virtual && work.bad_id != 'letters' && work.bad_id != 'shakespearewc'">
            <div class="col-xs-12">
                <h4>Included Objects</h4>
                <ng-container *ngFor="let obj of copyObjects">
                <div class="well" *ngIf="obj.supplemental == null">
                    <h4>{{ obj.full_object_id }}</h4>
                    <p><strong>Title:</strong> {{ obj.title }}</p>
                    <p><a href="/bad/{{ obj.copy_bad_id }}.xml" target="_blank">View XML</a> <small>(may not work in all browsers)</small></p>
                </div>
                </ng-container>
            </div>
        </div>

        <!-- letters -->
        <div class="row" *ngIf="work.virtual && work.bad_id == 'letters' || work.virtual && work.bad_id == 'shakespearewc'">
            <div class="col-xs-12">
                <h4>Included Objects</h4>
                <div class="well" *ngFor="let obj of workCopies">
                    <h4>{{ obj.object_group }}</h4>
                    <p><a href="/bad/{{ obj.copy_bad_id }}.xml" target="_blank">View XML</a> <small>(may not work in all browsers)</small></p>
                </div>
            </div>
        </div>
    </div>
  `
})
export class ElectronicEditionInfoTabComponent {
  constructor(private bds: BlakeDataService) {}

  get work(): any { return this.bds.work || {}; }
  get copy(): any { return this.bds.copy || {}; }
  get copyObjects(): any[] { return this.bds.copyObjects || []; }
  /** For the letters and the Shakespeare water colours: one entry for each item. */
  get workCopies(): any[] { return this.bds.workCopies || []; }
}
