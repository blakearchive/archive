import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { WorkCopiesComponent } from './work-copies.component';
import { AllKnownCopiesComponent } from './all-known-copies.component';
import { AllKnownRelatedItemsComponent } from './all-known-related-items.component';

/**
 * A work's page (/work/:workId): its description, the copies of it in the
 * Archive, and the lists of all known copies and related items.
 */
@Component({
  selector: 'app-work',
  standalone: true,
  imports: [CommonModule, WorkCopiesComponent, AllKnownCopiesComponent, AllKnownRelatedItemsComponent],
  template: `
    <ng-container *ngIf="loaded">
    <div id="categories-section" class="container-fluid main">
        <header class="page-header">
            <p class="subhead">{{ work.medium_pretty }}</p>
            <h1>{{ work.title }} (Composed {{ work.composition_date_string }})</h1>
        </header>

        <article class="categories">

            <div class="container">
                <div class="section-group-workinfo" [innerHTML]="work.info"></div>
                <hr>
                <p class="text-center"><em>Dates are the probable dates of {{ work.probable }}.</em>
                    <span *ngIf="work.bad_id == 'vda'"><em>The abbreviation 'mpi' stands for Miscellaneous Plates and Impressions.</em></span></p>

                <app-work-copies></app-work-copies>
            </div>
        </article>
    </div>
    <div class="container-bottom">
        <div class="container">
            <app-all-known-copies [work]="work" *ngIf="work.medium == 'illbk'"></app-all-known-copies>
            <app-all-known-related-items [work]="work" [class.hidden]="!(work.related_works?.length > 0)"></app-all-known-related-items>
        </div>
    </div>
    </ng-container>
  `
})
export class WorkComponent implements OnInit, OnDestroy {
  workId: string | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private bds: BlakeDataService,
    private appState: ApplicationStateService
  ) {}

  get work(): any { return this.bds.work || {}; }

  /** The selected work is the one this page is for (not the one the visitor just left). */
  get loaded(): boolean {
    return !!this.workId && this.work.bad_id === this.workId;
  }

  ngOnInit(): void {
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        // Angular keeps this component when the visitor goes from one work to
        // another, so the banner state is set on every arrival (the AngularJS
        // controller ran again each time and closed the works menu).
        this.appState.updateState({
          showOverlay: false,
          help: 'work',
          worksNavState: false,
          showWorkTitle: 'work'
        });

        this.workId = params['workId'];
        if (this.workId) {
          this.bds.setSelectedWork(this.workId).subscribe({
            error: error => console.error('Error loading work:', error)
          });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
