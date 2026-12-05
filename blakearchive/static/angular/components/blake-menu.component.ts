import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { CartStorageService } from '../services/cart-storage.service';
import { LightboxService } from '../services/lightbox.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { DpiComponent } from './dpi.component';
import { NavMenuComponent } from './nav-menu.component';
import { SearchBoxComponent } from './search-box.component';
import { ViewSubMenuComponent } from './view-sub-menu.component';
import { WorkTitleComponent } from './work-title.component';

/**
 * The banner fixed to the top of every page (AngularJS <blake-menu>): the
 * Archive's name, the current mode, the page's title, the lightbox counter and
 * the button that opens the works menu; under it the G/R/? buttons, the search
 * field and the works menu itself.
 *
 * The markup and class names are those of the AngularJS template, because the
 * site stylesheet (styles.css, override.css) is written against them.
 */
@Component({
  selector: 'app-blake-menu',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    TooltipDirective,
    DpiComponent,
    NavMenuComponent,
    SearchBoxComponent,
    ViewSubMenuComponent,
    WorkTitleComponent
  ],
  template: `
    <nav class="navbar navbar-default navbar-fixed-top"
      [class.menu-open]="state.worksNavState" [class.menu-closed]="!state.worksNavState">
      <div class="site-header-container">
        <div class="container-fluid site-header">
          <a class="navbar-brand" [routerLink]="state.showmePage ? null : '/'"><span class="name">The William Blake Archive</span><span class="sig"></span></a>
          <span *ngIf="state.persistentMode == 'gallery' && !state.showmePage" class="gr-display">GALLERY MODE</span>
          <span *ngIf="state.persistentMode == 'reading' && !state.showmePage" class="gr-display">READING MODE</span>
          <span *ngIf="state.showmePage && state.showmeType == 'text'" class="gr-display">DIPLOMATIC TRANSCRIPTION</span>
          <span *ngIf="state.showmePage && state.showmeType == 'desc'" class="gr-display">ILLUSTRATION DESCRIPTION</span>
          <span *ngIf="state.showmePage && state.showmeType == 'note'" class="gr-display">EDITORS' NOTES</span>
          <span *ngIf="state.showmePage && state.showmeType == 'enlargement'" class="gr-display">ENLARGEMENT</span>
          <span *ngIf="state.showmePage && state.showmeType == 'truesize'" class="gr-display">TRUE SIZE</span>
          <button tooltip="Open/Close Table of Contents" tooltip-placement="bottom" (click)="toggleWorksNav()" type="button" class="collapse-archive" [class.hidden]="state.showmePage" [class.menu-open]="state.worksNavState" [class.menu-closed]="!state.worksNavState">

            <span class="sr-only">Toggle navigation</span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
          </button>


          <div class="lightbox hidden-xs" [class.hidden]="state.showmePage">
            <a tooltip="Open Lightbox" tooltip-placement="bottom" class="lb-amount black-tooltip-arrow" target="_lightbox" href="/lightbox">
              <span>{{ cartCount }}</span></a>
            <a tooltip="Clear Lightbox" tooltip-placement="bottom" class="black-tooltip-arrow" id="clear-cart-link" (click)="clearCart()">X</a>
          </div>

          <app-work-title *ngIf="state.showWorkTitle"></app-work-title>
        </div>
      </div>
      <nav class="navbar navbar-default" role="navigation" [class.hidden]="state.showmePage">
        <div class="container-fluid">
          <app-view-sub-menu [class.hidden]="state.showmePage"></app-view-sub-menu>
          <app-search-box></app-search-box>
          <app-nav-menu></app-nav-menu>
        </div>
      </nav>

      <app-dpi *ngIf="showDpi"></app-dpi>
    </nav>
  `
})
export class BlakeMenuComponent implements OnInit, OnDestroy {
  state: ApplicationState;
  cartCount = 0;

  private destroy$ = new Subject<void>();

  constructor(
    private appState: ApplicationStateService,
    private cartStorage: CartStorageService,
    private lightbox: LightboxService
  ) {
    this.state = this.appState.getCurrentState();
  }

  /** The 100/300 DPI switch belongs to pages that show an object at full size. */
  get showDpi(): boolean {
    const { help, showmeType } = this.state;
    return !['exhibit', 'preview', 'home', 'work', 'static', 'search'].includes(help)
      && !['text', 'desc', 'note', 'enlargement'].includes(showmeType);
  }

  ngOnInit(): void {
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));

    this.cartStorage.cartItems$
      .pipe(takeUntil(this.destroy$))
      .subscribe(items => (this.cartCount = items.length));

    // Read the lightbox's contents from storage; the count arrives through cartItems$.
    this.lightbox.listCartItems().subscribe();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleWorksNav(): void {
    this.appState.setWorksNavState(!this.appState.getCurrentState().worksNavState);
  }

  clearCart(): void {
    this.lightbox.clearCart().subscribe(() => this.lightbox.listCartItems().subscribe());
  }
}
