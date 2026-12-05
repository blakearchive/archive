import { Component, OnInit, OnDestroy, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { LoadingIndicatorComponent } from './loading-indicator.component';

@Component({
  selector: 'app-work',
  standalone: true,
  imports: [CommonModule, RouterModule, LoadingIndicatorComponent],
  template: `
    <div class="work-container">
      <!-- Loading indicator -->
      <app-loading-indicator 
        *ngIf="isLoading"
        operation="load-work"
        loadingText="Loading work data..."
        size="medium"
        type="block">
      </app-loading-indicator>
      
      <div *ngIf="workId && !isLoading" class="work-display">
        <h2>{{ workData?.title || workId }}</h2>
        
        <div *ngIf="workData" class="work-content">
          <div class="work-info">
            <p><strong>Work ID:</strong> {{ workId }}</p>
            <p *ngIf="workData.medium"><strong>Medium:</strong> {{ workData.medium }}</p>
            <p *ngIf="workData.composition_date"><strong>Composition Date:</strong> {{ workData.composition_date }}</p>
          </div>
          
          <!-- Work copies list -->
          <div *ngIf="workData.related_works && workData.related_works.length > 0" class="related-works">
            <h3>Copies</h3>
            <ul class="copies-list">
              <li *ngFor="let copy of workData.related_works">
                <a [routerLink]="['/copy', copy.bad_id]" [queryParams]="{descId: copy.desc_id}">
                  {{ copy.title }}
                </a>
              </li>
            </ul>
          </div>
        </div>
        
        <div *ngIf="!workData" class="work-loading-error">
          <p>Failed to load work data</p>
        </div>
      </div>
      
      <div *ngIf="!workId && !isLoading" class="no-work">
        <p>No work selected</p>
      </div>
    </div>
  `,
  styles: [`
    .work-container {
      padding: 20px;
      min-height: 400px;
    }
    
    .work-display h2 {
      color: #333;
      margin-bottom: 20px;
    }
    
    .no-work {
      text-align: center;
      color: #666;
      margin-top: 100px;
    }
  `]
})
export class WorkComponent implements OnInit, OnDestroy {
  workId: string | null = null;
  workData: any = null;
  isLoading: boolean = false;
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private blakeDataService: BlakeDataService,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    // Get work ID from route parameters
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        // Angular keeps this component when the visitor goes from one work to
        // another, so the banner state is set on every arrival (the AngularJS
        // controller ran again each time and closed the works menu).
        this.setGlobalState();

        this.workId = params['workId'];
        if (this.workId) {
          this.loadWork(this.workId);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Set global application state
   */
  private setGlobalState(): void {
    this.appState.updateState({
      showOverlay: false,
      help: 'work',
      worksNavState: false,
      showWorkTitle: 'work'
    });
  }

  /**
   * Load work data using Blake Work Service
   */
  private loadWork(workId: string): void {
    this.isLoading = true;
    
    this.blakeDataService.getWork(workId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (workData) => {
          // A slower answer for a work the visitor has already left is dropped.
          if (workId !== this.workId) {
            return;
          }

          this.workData = workData;
          this.isLoading = false;

          // The banner shows the selected work's title.
          this.blakeDataService.blakeData.work = workData;

          // Set global state for compatibility
          const $rootScope = ((window as any).$rootScope = (window as any).$rootScope || {});
          $rootScope.selectedWork = workData;
        },
        error: (error) => {
          console.error('Error loading work:', error);
          if (workId === this.workId) {
            this.isLoading = false;
          }
        }
      });
  }
}