import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { EMPTY, Subject } from 'rxjs';
import { catchError, switchMap, takeUntil, tap } from 'rxjs/operators';

@Component({
  selector: 'app-preview',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="preview-container">
      <div *ngIf="previewId" class="preview-content">
        <h1>Preview: {{ previewId }}</h1>
        <div class="preview-body">
          <!-- Preview content would be loaded here -->
          <p>Loading preview content...</p>
          <!-- TODO: Implement preview display logic -->
        </div>
      </div>
      
      <div *ngIf="!previewId" class="no-preview">
        <h2>Preview Not Found</h2>
        <p>The requested preview could not be found.</p>
      </div>
    </div>
  `,
  styles: [`
    .preview-container {
      padding: 20px;
      max-width: 1200px;
      margin: 0 auto;
      min-height: 400px;
    }
    
    .preview-content h1 {
      color: #333;
      margin-bottom: 30px;
    }
    
    .preview-body {
      line-height: 1.6;
      color: #555;
    }
    
    .no-preview {
      text-align: center;
      margin-top: 100px;
    }
    
    .no-preview h2 {
      color: #e74c3c;
      margin-bottom: 20px;
    }
  `]
})
export class PreviewComponent implements OnInit, OnDestroy {
  previewId: string | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private appState: ApplicationStateService,
    private blakeDataService: BlakeDataService
  ) {}

  ngOnInit(): void {
    this.route.params
      .pipe(
        tap(params => {
          // Set on every arrival: Angular keeps this component when the
          // visitor goes from one work in preview to another.
          this.appState.updateState({
            showWorkTitle: 'work',
            help: 'preview',
            worksNavState: false,
            zoom: false
          });
          this.previewId = params['previewId'];
        }),
        // A work in preview is a work record: the banner shows its title and date.
        switchMap(params => this.blakeDataService.getWork(params['previewId']).pipe(
          catchError(error => {
            console.error('Error loading the work in preview:', error);
            return EMPTY;
          })
        )),
        takeUntil(this.destroy$)
      )
      .subscribe(work => {
        this.blakeDataService.blakeData.work = work;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}