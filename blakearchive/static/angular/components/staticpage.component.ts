import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ApplicationStateService } from '../services/application-state.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-staticpage',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="staticpage-container">
      <div *ngIf="initialPage" class="page-content">
        <h1>{{ pageTitle }}</h1>
        <div class="page-body">
          <!-- Static page content would be loaded here -->
          <p>Loading page: {{ initialPage }}</p>
          <!-- TODO: Implement dynamic page content loading -->
        </div>
      </div>
      
      <div *ngIf="!initialPage" class="no-page">
        <h2>Page Not Found</h2>
        <p>The requested page could not be found.</p>
      </div>
    </div>
  `,
  styles: [`
    .staticpage-container {
      padding: 20px;
      max-width: 1200px;
      margin: 0 auto;
      min-height: 400px;
    }
    
    .page-content h1 {
      color: #333;
      margin-bottom: 30px;
      border-bottom: 2px solid #007bff;
      padding-bottom: 10px;
    }
    
    .page-body {
      line-height: 1.6;
      color: #555;
    }
    
    .no-page {
      text-align: center;
      margin-top: 100px;
    }
    
    .no-page h2 {
      color: #e74c3c;
      margin-bottom: 20px;
    }
  `]
})
export class StaticpageComponent implements OnInit, OnDestroy {
  initialPage: string | null = null;
  pageTitle: string = '';

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    // Get initial page from route parameters
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.initialPage = params['initialPage'];
        this.pageTitle = this.formatPageTitle(this.initialPage);
        this.setBannerState(this.initialPage);
      });
  }

  /**
   * Banner state for a static page: menu closed, the page's title in the banner.
   * The titles are in the list the AngularJS controller read them from.
   */
  private setBannerState(page: string | null): void {
    this.appState.updateState({ worksNavState: false, showWorkTitle: 'static', help: 'static' });

    this.http.get<any>('/static/controllers/staticpage/meta.json')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: meta => this.appState.setStaticPageTitle((page && meta?.[page]?.title) || ''),
        error: error => console.error('Could not load the static page titles', error)
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Format page title from route parameter
   */
  private formatPageTitle(page: string | null): string {
    if (!page) return 'Page Not Found';
    
    return page
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
}