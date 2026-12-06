import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';
import { HandprintBlockComponent } from './handprint-block.component';

/**
 * The "Related Texts or Images" tab of a copy page: the objects, copies and
 * works that the text of the selected object refers to, a letter mentioning a
 * painting for instance (AngularJS <textual-reference-tab>).
 *
 * They are in bds.object.text_ref ({ objects, copies, works }), which
 * BlakeDataService fills in when the object is selected.
 */
@Component({
  selector: 'app-textual-reference-tab',
  standalone: true,
  imports: [CommonModule, HandprintBlockComponent],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <!-- TEXTUAL REFERENCES -->
    <div role="tabpanel" class="fadeinout tab-pane active in" id="text-reference" [attr.aria-labelledby]="hasRefs ? 'a11y-tab-text-reference' : null">
        <!-- OBJECTS -->
        <div class="row" *ngIf="textRef.objects?.length > 0">
            <h3>Objects</h3>
            <div *ngFor="let obj of textRef.objects" class="col-sm-6 col-md-3">
                <handprint-block *ngIf="obj.object_group !== null"
                                 link="/copy/{{ obj.virtualwork_id }}?descId={{ obj.desc_id }}"
                                 image="{{ obj.dbi }}.100.jpg"
                                 footer="<b>{{ obj.virtualwork_title }}</b><br>{{ obj.title }}</b>, Composed {{ obj.copy_composition_date_string }}<br>{{ obj.full_object_id }}">
                </handprint-block>

                <handprint-block *ngIf="obj.object_group === null && obj.is_object_for_work_in_preview !== true"
                                 link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                                 image="{{ obj.dbi }}.100.jpg"
                                 footer="<b>{{ obj.copy_title }}</b>, Composed {{ obj.copy_composition_date_string }}<br>{{ obj.full_object_id }}">
                </handprint-block>
                <!-- An object standing for a work that is only previewed so far -->
                <handprint-block *ngIf="obj.object_group === null && obj.is_object_for_work_in_preview === true"
                                 link="/preview/{{ obj.work_bad_id }}"
                                 image="{{ obj.dbi }}.100.jpg"
                                 footer="<b>{{ obj.copy_title }}</b>, Composed {{ obj.copy_composition_date_string }}<br>{{ obj.full_object_id }}">
                </handprint-block>
            </div>
        </div>

        <!-- COPIES -->
        <div class="row" *ngIf="textRef.copies?.length > 0">
            <h3>Copies</h3>
            <div *ngFor="let cp of textRef.copies" class="col-sm-6 col-md-3">
                <handprint-block link="/copy/{{ cp.bad_id }}"
                                 image="{{ cp.image }}.100.jpg"
                                 footer="Copy {{ cp.archive_copy_id }}, {{ cp.source?.objinfo?.printdate?.['#text'] }}, {{ cp.institution }}">
                </handprint-block>
            </div>
        </div>

        <!-- WORKS -->
        <div class="row" *ngIf="textRef.works?.length > 0">
            <h3>Works</h3>
            <div *ngFor="let wk of textRef.works" class="col-sm-6 col-md-3">
                <handprint-block link="/work/{{ wk.bad_id }}"
                                 image="{{ wk.image }}"
                                 footer="{{ wk.title }}">
                </handprint-block>
            </div>
        </div>
    </div>
  `
})
export class TextualReferenceTabComponent {
  constructor(private bds: BlakeDataService) {}

  get textRef(): any { return this.bds.object?.text_ref || {}; }

  /**
   * Whether the copy page shows this panel's tab (the same test as the tab
   * list in CopyTabsComponent). Without the tab the panel names no label:
   * aria-labelledby must not point at an id that is not on the page.
   */
  get hasRefs(): boolean {
    const r = this.textRef;
    return r.objects?.length > 0 || r.copies?.length > 0 || r.works?.length > 0;
  }
}
