import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlakeDataService } from '../services/blake-data.service';
import { HandprintBlockComponent } from './handprint-block.component';

/**
 * The thumbnails of a work's copies on the work page and in the banner's
 * work-information overlay (AngularJS <work-copies>). A virtual work, a group
 * such as the letters or the water colours for the Bible, has no copies: it
 * lists its objects instead.
 */
@Component({
  selector: 'app-work-copies',
  standalone: true,
  imports: [CommonModule, HandprintBlockComponent],
  template: `
    <div class="row">

      <ng-container *ngIf="work.virtual == false">
        <!-- For Non virtual groups -->
        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="printDate(copy) && copy.archive_copy_id && copy.archive_copy_id != 'mpi'">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="Copy {{ copy.archive_copy_id }}, {{ printDate(copy) }}, {{ copy.institution }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>

        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="printDate(copy) && copy.archive_copy_id == 'mpi'">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="Copy {{ copy.archive_copy_id }}, {{ printDate(copy) }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>

        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="printDate(copy) && !copy.archive_copy_id">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="{{ printDate(copy) }}, {{ copy.institution }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>

        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="!printDate(copy) && copy.archive_copy_id && work.bad_id != 'bb134'">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="Copy {{ copy.archive_copy_id }}, {{ compDate(copy) }}, {{ copy.institution }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>

        <!-- The receipts (bb134) are numbered, not lettered -->
        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="!printDate(copy) && copy.archive_copy_id && work.bad_id == 'bb134'">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="Receipt {{ copy.archive_copy_id }}, {{ compDate(copy) }}, {{ copy.institution }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>

        <ng-container *ngFor="let copy of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="!printDate(copy) && !copy.archive_copy_id">
            <handprint-block
                link="/copy/{{ copy.bad_id }}"
                image="{{ copy.image }}.100.jpg"
                footer="{{ compDate(copy) }}, {{ copy.institution }}<br>{{ copy.number_of_objects }} object(s)">
            </handprint-block>
          </div>
        </ng-container>
      </ng-container>

      <!-- For Virtual Groups, except letters and shakespearewc. AngularJS
           filter:{supplemental:null} keeps only the entries whose supplemental
           is null, not those without one (such as the group's copy, listed
           for a moment before its objects arrive). -->
      <ng-container *ngIf="work.virtual == true && work.bad_id != 'letters' && work.bad_id != 'shakespearewc'">
        <ng-container *ngFor="let obj of workCopies">
          <div class="col-sm-6 col-md-3" *ngIf="obj.supplemental === null">
            <handprint-block
                link="/copy/{{ work.bad_id }}?descId={{ obj.desc_id }}"
                (action)="bds.changeObject(obj)"
                image="{{ obj.dbi }}.100.jpg"
                footer="{{ obj.title }}<br>{{ obj.full_object_id }}, {{ compDate(obj) }}, {{ provenance(obj) }}">
            </handprint-block>
          </div>
        </ng-container>
      </ng-container>

      <!-- For Letters. The group's copy record, listed for a moment before
           its objects arrive, has no image: none is asked for. -->
      <ng-container *ngIf="work.bad_id == 'letters'">
        <div class="col-sm-6 col-md-3" *ngFor="let obj of workCopies">
          <handprint-block
              link="/copy/{{ work.bad_id }}?descId={{ obj.desc_id }}"
              (action)="bds.changeObject(obj)"
              [image]="thumbnail(obj)"
              footer="{{ obj.object_group }}">
          </handprint-block>
        </div>
      </ng-container>

      <!-- For shakespearewc (as for the letters, no image for the copy record) -->
      <ng-container *ngIf="work.bad_id == 'shakespearewc'">
        <div class="col-sm-6 col-md-3" *ngFor="let obj of workCopies">
          <handprint-block
              link="/copy/{{ work.bad_id }}?descId={{ obj.desc_id }}"
              (action)="bds.changeObject(obj)"
              [image]="thumbnail(obj)"
              footer="{{ obj.object_group }}<br>(Butlin {{ obj.butnumber }}), {{ compDate(obj) }}, {{ provenance(obj) }}">
          </handprint-block>
        </div>
      </ng-container>

    </div>
  `
})
export class WorkCopiesComponent {
  constructor(public bds: BlakeDataService) {}

  get work(): any { return this.bds.work || {}; }
  get workCopies(): any[] { return this.bds.workCopies || []; }

  /** The thumbnail of an object of a virtual group; nothing for an entry without an image. */
  thumbnail(obj: any): string {
    return obj?.dbi ? obj.dbi + '.100.jpg' : '';
  }

  printDate(copy: any): string {
    return copy?.source?.objinfo?.printdate?.['#text'] || '';
  }

  compDate(item: any): string {
    return item?.source?.objdescid?.compdate?.['#text'] || '';
  }

  provenance(obj: any): string {
    return obj?.source?.provenance?.name?.['#text'] || '';
  }
}
