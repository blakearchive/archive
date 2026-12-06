import { Component, DoCheck, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { TooltipDirective } from '../directives/tooltip.directive';
import { HandprintBlockComponent } from './handprint-block.component';
import { PressableDirective } from '../a11y/pressable.directive';
import { AnnouncerService } from '../a11y/announcer.service';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { objectLabel } from '../services/object-viewer.service';

/**
 * The objects related to the selected object in one way, with the controls to
 * pick some of them and compare them with it (AngularJS <objects-from-same>).
 * The copy page has one for each kind of relation, each in a tab of its own:
 *
 *   <app-objects-from-same type="matrix"></app-objects-from-same>      printed from the same matrix
 *   <app-objects-from-same type="sequence"></app-objects-from-same>    from the same production sequence
 *   <app-objects-from-same type="motif"></app-objects-from-same>       with a similar design
 *   <app-objects-from-same type="textmatch"></app-objects-from-same>   with matching text
 *
 * type names the list on the selected object (bds.object[type]), which
 * BlakeDataService fills in when the object is selected.
 *
 * A thumbnail is a link to that object in its own copy. Its top right corner
 * ticks it for comparison; "Compare Selected Objects" switches the page to the
 * Compare view (view.mode 'compare'), which reads the selection from
 * CompareObjectsService.
 */
@Component({
  selector: 'app-objects-from-same',
  standalone: true,
  imports: [CommonModule, HandprintBlockComponent, ScrollToTopDirective, TooltipDirective, PressableDirective],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <div class="row">
        <div class="col-sm-12 action-items">
            <div class="action-items-wrapper matrix">
                <ul class="list-unstyled list-inline">
                    <li><a class="select-all-objects" (click)="selectAll()" a11yPressable [attr.aria-pressed]="selectedAll">{{ compareText }}</a></li>
                    <li><a href="" (click)="activateCompare()" class="compare-selected-objects" scrollToTop>Compare Selected Objects</a></li>
                </ul>


            </div>
        </div>
    </div>

    <div class="row">
        <div *ngFor="let obj of objects; trackBy: trackByIndex" class="col-sm-6 col-md-3 text-center">
            <div class="select-for-compare-wrapper" [ngClass]="{'selected': cof.isComparisonObject(obj, type)}" tooltip="Click in corner to select or deselect for comparison" tooltip-trigger="mouseenter" tooltip-placement="top-right">
                <span class="selected" (click)="selectOne(obj)" a11yPressable a11yPressableRole="checkbox" [attr.aria-checked]="cof.isComparisonObject(obj, type)" [attr.aria-label]="selectLabel(obj)"><span class="icon" *ngIf="cof.isComparisonObject(obj)"></span></span>
                <handprint-block *ngIf="obj.virtualwork_title && !obj.copy_print_date_string"
                        link="/copy/{{ obj.virtualwork_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.virtualwork_title }}</b><br>{{ obj.title }}, Composed {{ obj.copy_composition_date_string }}<br>Object {{ obj.object_number }}">
                </handprint-block>
                <handprint-block *ngIf="obj.virtualwork_title && obj.copy_print_date_string"
                        link="/copy/{{ obj.virtualwork_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.virtualwork_title }}</b><br>{{ obj.title }}, Printed {{ obj.copy_print_date_string }}<br>Object {{ obj.object_number }}">
                </handprint-block>
                <handprint-block *ngIf="obj.title && !obj.virtualwork_title && obj.copy_print_date_string"
                        link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.copy_title }}, Printed {{ obj.copy_print_date_string }}</b><br>{{ obj.title }}<br>{{ obj.full_object_id }}">
                </handprint-block>
                <handprint-block *ngIf="obj.title && !obj.virtualwork_title && !obj.copy_print_date_string && !obj.source?.repository?.institution?.['#text']"
                        link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.copy_title }}, Composed {{ obj.copy_composition_date_string }}</b><br>{{ obj.title }}<br>{{ obj.full_object_id }}">
                </handprint-block>
                <handprint-block *ngIf="obj.title && !obj.virtualwork_title && !obj.copy_print_date_string && obj.source?.repository?.institution?.['#text']"
                        link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.copy_title }}, Composed {{ obj.copy_composition_date_string }}</b><br>{{ obj.title }}<br>{{ obj.full_object_id }}">
                </handprint-block>
                <handprint-block *ngIf="!obj.title && obj.copy_print_date_string"
                        link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.copy_title }}, Printed {{ obj.copy_print_date_string }}</b><br>{{ obj.full_object_id }}"
                        textmatchstrings="{{ obj.text_match_strings }}">
                </handprint-block>
                <handprint-block *ngIf="!obj.title && !obj.copy_print_date_string"
                        link="/copy/{{ obj.copy_bad_id }}?descId={{ obj.desc_id }}"
                        image="{{ obj.dbi }}.100.jpg"
                        footer="<b>{{ obj.copy_title }}, Composed {{ obj.copy_composition_date_string }}</b><br>{{ obj.full_object_id }}">
                </handprint-block>
            </div>
        </div>
    </div>
  `
})
export class ObjectsFromSameComponent implements DoCheck {
  /** 'matrix' | 'sequence' | 'motif' | 'textmatch' */
  @Input() type = '';

  compareText = 'Select All Objects';
  selectedAll = false;
  fragment = '';

  /** cof.comparisonType as it was at the last check: see ngDoCheck. */
  private lastComparisonType: string;

  constructor(
    public bds: BlakeDataService,
    public cof: CompareObjectsService,
    private appState: ApplicationStateService,
    private announcer: AnnouncerService,
    private focusRestore: FocusRestoreService
  ) {
    this.lastComparisonType = this.cof.comparisonType;
  }

  /** The spoken name of an object's corner (a checkbox): "Select <copy>, <object> for comparison". */
  selectLabel(obj: any): string {
    const what = [String(obj?.virtualwork_title || obj?.copy_title || '').trim(), objectLabel(obj)].filter(part => part).join(', ');
    return 'Select ' + (what || 'object') + ' for comparison';
  }

  /** Says how many objects of this tab are now ticked (screen readers only). */
  private announceCount(): void {
    const n = this.objects.filter(obj => this.cof.isComparisonObject(obj, this.type)).length;
    this.announcer.announce(n + (n == 1 ? ' object' : ' objects') + ' selected for comparison');
  }

  /** The related objects of this kind; none until they have been loaded. */
  get objects(): any[] {
    const objects = this.bds.object?.[this.type];
    return Array.isArray(objects) ? objects : [];
  }

  /**
   * When a selection made in this tab is replaced by one made in another tab,
   * or dropped altogether, "Clear All Objects" turns back into "Select All
   * Objects" (the AngularJS directive watched cof.comparisonType for this).
   */
  ngDoCheck(): void {
    const newVal = this.cof.comparisonType;
    const oldVal = this.lastComparisonType;
    if (newVal !== oldVal) {
      this.lastComparisonType = newVal;
      if (oldVal && newVal != this.type) {
        this.compareText = 'Select All Objects';
        this.selectedAll = false;
      }
    }
  }

  selectAll(): void {
    this.cof.checkCompareType(this.type);
    if (!this.selectedAll) {
      this.compareText = 'Clear All Objects';
      this.selectedAll = true;
      this.cof.selectAll(this.objects);
    } else {
      this.compareText = 'Select All Objects';
      this.selectedAll = false;
      this.cof.clearComparisonObjects();
    }
    this.announceCount();
  }

  // Add/remove single object for comparison
  selectOne(obj: any): void {
    this.cof.checkCompareType(this.type);
    if (this.cof.isComparisonObject(obj)) {
      this.cof.removeComparisonObject(obj);

      if (this.type == 'textmatch') {
        this.matchingPassage(obj, fragment => {
          const pairs = this.bds.fragment_pairs;
          for (let i = 0; i < pairs.length; i++) {
            if (pairs[i] == fragment) {
              // Leaves a gap rather than closing the list up, as it always has.
              delete pairs[i];
            }
          }
        });
      }
    } else {
      this.cof.addComparisonObject(obj);

      if (this.type == 'textmatch') {
        this.matchingPassage(obj, fragment => {
          this.bds.fragment_pairs.push(fragment);
        });
      }
    }
    this.announceCount();
  }

  /**
   * Fetches the passage the selected object and this one have in common (the
   * Compare view highlights the passages in bds.fragment_pairs). The pair is
   * stored under either order of the two objects: when the first answer has no
   * line break in it, the pair in the other order is the one to use.
   */
  private matchingPassage(obj: any, use: (fragment: string) => void): void {
    const selected = this.bds.object.desc_id;

    this.bds.getFragmentPair(selected, obj.desc_id).subscribe({
      next: pair => {
        if (pair?.fragment?.includes('<br>')) {
          use(pair.fragment);
        } else {
          this.bds.getFragmentPair(obj.desc_id, selected).subscribe({
            next: pair2 => use(pair2?.fragment),
            error: () => {}
          });
        }
      },
      error: () => {}
    });
  }

  /**
   * Switches the copy page to the Compare view. From the keyboard, focus goes
   * to the comparison (D15): the link stays far down the page while the page
   * scrolls to the top. Not after a mouse click (nothing changes there).
   */
  activateCompare(): void {
    this.appState.updateState({
      worksNavState: false,
      view: {
        mode: 'compare',
        scope: this.type == 'textmatch' ? 'both' : 'image'
      }
    });
    if (this.focusRestore.keyboardInitiated()) {
      this.focusRestore.afterRender(() =>
        // The scroll to the top (scrollToTop) is already under way: focus must not scroll.
        this.focusRestore.focus(document.querySelector<HTMLElement>('app-object-comparison #compare'), { preventScroll: true }));
    }
  }

  trackByIndex(index: number): number {
    return index;
  }
}
