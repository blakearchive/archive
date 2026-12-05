import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';
import { HandprintBlockComponent } from './handprint-block.component';

/**
 * A list of the letters whose text matches the selected object's (AngularJS
 * <text-match-tab>).
 *
 * No page uses it: the copy page shows matching text with
 * <app-objects-from-same type="textmatch">, and nothing fills in
 * object.text_match, which this reads, so it renders an empty panel. It is
 * kept as it was in the AngularJS application, where it was just as unused.
 */
@Component({
  selector: 'app-text-match-tab',
  standalone: true,
  imports: [CommonModule, HandprintBlockComponent],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <div role="tabpanel" class="fadeinout tab-pane active in" id="text-match">
        <!-- OBJECTS -->
        <div class="row" *ngIf="textMatch.objects?.length > 0">
            <h3>Objects</h3>
            <div *ngFor="let obj of textMatch.objects" class="col-sm-6 col-md-3">
                <handprint-block *ngIf="obj.object_group !== null"
                                 link="/copy/letters?descId={{ obj.desc_id }}"
                                 image="{{ obj.dbi }}.100.jpg"
                                 footer="{{ obj.object_group }}">
                </handprint-block>
            </div>
        </div>
    </div>
  `
})
export class TextMatchTabComponent {
  constructor(private bds: BlakeDataService) {}

  get textMatch(): any { return this.bds.object?.text_match || {}; }
}
