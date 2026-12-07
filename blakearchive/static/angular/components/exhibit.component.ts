import { AnimateIfDirective } from '../directives/animate.directive';
import { Component, ElementRef, HostListener, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Subject, of } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { apiId } from '../services/api-id';
import { SafeHtmlPipe } from '../pipes/safe-html.pipe';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { LeftOnBroadcastDirective } from '../directives/left-on-broadcast.directive';
import { MagnifyImageDirective } from '../directives/magnify-image.directive';
import { TooltipDirective } from '../directives/tooltip.directive';
import { animateScrollTop } from '../directives/scroll-to-top.directive';
import { SlideBoxComponent } from './slide-box.component';
import { OutOfTabOrderDirective } from '../a11y/out-of-tab-order.directive';
import { DialogDirective } from '../a11y/dialog.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { isKeyboardLikeClick } from '../a11y/input-modality';
import {
  articleMenuItems,
  articleMenuTarget,
  bindFootnoteHoverHandlers,
  closeArticleDropdowns,
  initArticleClickLinks,
  initArticleDropdowns,
  inlineJQuery,
  provideInlineJQuery,
  restrictArticleCode,
  runNgClick,
  toggleArticleDropdown
} from './exhibit-article';

/**
 * An Archive Exhibition, /exhibit/:exhibitId (AngularJS ExhibitController and
 * controllers/exhibit/exhibit.html). An article (/api/exhibit-html/<id>) beside
 * a gallery that scrolls sideways: each image of the exhibition with its title
 * and captions, and under it a strip of thumbnails; a thumbnail brings its
 * image into view. "Galleries Only" hides the article, "Magnify" switches on
 * the magnifying glass.
 *
 * The template has one block per layout, chosen by the exhibition's id as the
 * AngularJS one did: "fakeblakes" and "absorbedbythepoets" show the article as
 * an overlay above a full-width gallery ("Exhibition Info"), "illuminatingvala"
 * has a white article, every other exhibition the dark one.
 *
 * The article is HTML written for the AngularJS page: see exhibit-article.ts
 * for how its ng-click links, drop-down menu, jQuery handlers and footnotes
 * are made to work.
 */
@Component({
  selector: 'app-exhibit',
  standalone: true,
  imports: [
    CommonModule,
    SafeHtmlPipe,
    AutoHeightDirective,
    LeftOnBroadcastDirective,
    MagnifyImageDirective,
    TooltipDirective,
    SlideBoxComponent,
    AnimateIfDirective,
    DialogDirective,
    PressableDirective,
    OutOfTabOrderDirective
  ],
  template: `<div *ngIf="exId != 'illuminatingvala' && exId != 'fakeblakes' && exId != 'absorbedbythepoets'" id="archive" class="container-fluid archive-top">
  <div id="object-container" class="row" >

    <div id="object-view" class="reading-view">
      <div *ngIf="state.showArticle == true" auto-height adjust="60" breakpoint="768" style="overflow-y:scroll; overflow-x:none; float:left; width:33%; min-width:300px;background:#171515" id="exhibit_article_content" >

        <div (click)="onArticleClick($event)" (keydown)="onArticleKeydown($event)" (focusout)="onArticleFocusout($event)" [innerHTML]="exhibit_article_content | safeHtml">

        </div>
      </div>
      <div id="gallery" auto-height adjust="60" breakpoint="768"  class="container-fluid" [ngStyle]="{'margin-left':state.galleriesMarginLeft}">
      <div style="height:80%; overflow-y:hidden; margin-bottom:0px; "
        id="compare" class="scrollbar"  left-on-broadcast="viewSubMenu::readingMode">

        <div class="featured-object" style="height:100%;">

          <div class="compare-inner" style="height:100%; padding-bottom:6px;padding-top:10px;padding-left:0px;font-size:13px; width:max-content;width:-moz-max-content" >


            <div [ngStyle]="{'left': state.buttonsleft}" style="position:sticky; bottom:1%" class="btn-group edit-object " role="group" aria-label="Gallery controls">
        <button [ngClass]="{ 'hover':state.activeapparatus=='galleriesonly' }" [attr.aria-pressed]="state.activeapparatus=='galleriesonly'" type="button" style="height:21px;line-height:0.6;" class="btn btn-default " (click)="toggleArticle()">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Galleries Only</span>
            <span class="gr-title "></span>
        </button>
        <button type="button" style="height:21px;line-height:0.6;" class="btn btn-default " [ngClass]="{ 'hover':state.zoom==true, 'inactive':state.zoom==false}" [attr.aria-pressed]="state.zoom==true" (click)="zoom()" tooltip="Mouse over an image" tooltip-placement="top" tooltip-trigger="click">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Magnify</span>
            <span class="gr-title "></span>
        </button>
      </div>

            <div style="height:100%;" class="item" *ngFor="let i of images; let index = index" id="item-{{index}}">

              <div class="reading-wrapper" style="height:100%;" breakpoint="768" id="">

                <img *ngIf="i.dbi != ''" magnify-image src="/images/exhibits/{{exId}}/{{ i.dbi }}.jpg" id="{{ index+1 }}" [attr.alt]="imageName(i, index)">
                <div class="reading-copy " style="width:min-content;width:-moz-min-content">
                  <div id="reading-copy-item-{{index}}" style="width:10%" class="reading-copy-inner " [a11yOutOfTabOrder]="galleryCovered">
                    <h2 *ngIf="i.title" style="margin-top:-10px; line-height:0px; color:rgba(233,188,71,1)"><span [innerHTML]="i.title | safeHtml"></span></h2>

                    <ng-container *ngTemplateOutlet="captionsOf; context: { $implicit: index }"></ng-container>




                  </div>

                </div>

              </div>
            </div>

          </div>


        </div>



      </div>
      <div id="thumbs" style="height:20%;display:relative;">

              <app-slide-box class="exhibit-thumb-slide" style="" role="group" aria-label="Image thumbnails" [outOfTabOrder]="galleryCovered">
                <ng-container *ngTemplateOutlet="thumbnails"></ng-container>
              </app-slide-box>

            </div>


      </div>
    </div>
  </div>
</div>


<div *ngIf="exId != 'illuminatingvala' && exId == 'absorbedbythepoets'" id="archive" class="container-fluid archive-top">
  <ng-container *ngTemplateOutlet="overlayLayout"></ng-container>
</div>


<div *ngIf="exId != 'illuminatingvala' && exId == 'fakeblakes'" id="archive" class="container-fluid archive-top">
  <ng-container *ngTemplateOutlet="overlayLayout"></ng-container>
</div>


<div *ngIf="exId == 'illuminatingvala'" id="archive" class="container-fluid archive-top">
  <div id="object-container" class="row" >

    <div id="object-view" class="reading-view">
      <div *ngIf="state.showArticle == true" auto-height adjust="60" breakpoint="768" style="overflow-y:scroll; overflow-x:none; float:left; width:33%; background:white" id="exhibit_article_content" >

        <div (click)="onArticleClick($event)" (keydown)="onArticleKeydown($event)" (focusout)="onArticleFocusout($event)" [innerHTML]="exhibit_article_content | safeHtml">

        </div>
      </div>
      <div auto-height adjust="60" breakpoint="768"  class="container-fluid" [ngStyle]="{'margin-left':state.galleriesMarginLeft}">
      <div style="height:80%; overflow-y:hidden; margin-bottom:0px; "
        id="compare" class="scrollbar"  left-on-broadcast="viewSubMenu::readingMode">

        <div class="featured-object" style="height:100%;">

          <div class="compare-inner" style="height:100%; padding-bottom:6px;padding-top:10px;padding-left:0px;font-size:13px; width:max-content;width:-moz-max-content" >


            <div [ngStyle]="{'left': state.buttonsleft}" style="position:sticky; bottom:1%" class="btn-group edit-object " role="group" aria-label="Gallery controls">
        <button [ngClass]="{ 'hover':state.activeapparatus=='galleriesonly' }" [attr.aria-pressed]="state.activeapparatus=='galleriesonly'" type="button" style="height:21px;line-height:0.6;" class="btn btn-default " (click)="toggleArticle()">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Galleries Only</span>
            <span class="gr-title "></span>
        </button>
        <button type="button" style="height:21px;line-height:0.6;" class="btn btn-default " [ngClass]="{ 'hover':state.zoom==true, 'inactive':state.zoom==false}" [attr.aria-pressed]="state.zoom==true" (click)="zoom()" tooltip="Mouse over an image" tooltip-placement="top" tooltip-trigger="click">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Magnify</span>
            <span class="gr-title "></span>
        </button>
      </div>

            <div style="height:100%;" class="item" *ngFor="let i of images; let index = index" id="item-{{index}}">

              <div class="reading-wrapper" style="height:100%;" breakpoint="768" id="">

                <img *ngIf="i.dbi != ''" magnify-image src="/images/exhibits/{{exId}}/{{ i.dbi }}.jpg" id="{{ index+1 }}" [attr.alt]="imageName(i, index)">
                <div class="reading-copy " style="width:max-content;width:-moz-max-content">
                  <div style="width:10%; min-width:max-content" class="reading-copy-inner ">
                    <h2 *ngIf="i.title" style="margin-top:-10px; line-height:0px; color:rgba(233,188,71,1)"><span [innerHTML]="i.title | safeHtml"></span></h2>

                    <ng-container *ngTemplateOutlet="captionsOf; context: { $implicit: index }"></ng-container>




                  </div>

                </div>

              </div>
            </div>

          </div>


        </div>



      </div>
      <div id="thumbs" style="height:20%;display:relative;">

              <app-slide-box class="exhibit-thumb-slide" style="" role="group" aria-label="Image thumbnails" [outOfTabOrder]="galleryCovered">
                <ng-container *ngTemplateOutlet="thumbnails"></ng-container>
              </app-slide-box>

            </div>


      </div>
    </div>
  </div>
</div>

<!-- The overlay layout of "fakeblakes" and "absorbedbythepoets": the article over a full-width gallery. -->
<ng-template #overlayLayout>
  <div id="object-container" class="row" >

    <div id="object-view" class="reading-view">

      <div id="Overlay" class="overlay" *animateIf="state.showArticle == true" style="position:absolute"
           a11yDialog a11yDialogLabel="Exhibition Info" [a11yDialogModal]="overlayModal" [a11yDialogInert]="overlayInert"
           a11yDialogReturnFocus="#exhibition-info-button" (a11yDialogDismiss)="closeOverlay($event)">

        <a style="text-decoration: none;z-index:999" href="" class="closebtnleft" a11yPressable aria-label="Close Exhibition Info" (click)="closeOverlay($event)">&times;</a>
        <div (click)="onArticleClick($event)" (keydown)="onArticleKeydown($event)" (focusout)="onArticleFocusout($event)" [innerHTML]="exhibit_article_content | safeHtml"></div>
      </div>

      <div id="gallery" auto-height adjust="60" breakpoint="768"  class="container-fluid" [ngStyle]="{'margin-left':0}">
      <div style="text-align:center">
        <div style="margin-bottom:0" class="btn-group edit-object " role="group" aria-label="Gallery controls">
        <button id="exhibition-info-button" [ngClass]="{ 'hover':state.activeapparatus=='galleriesonly' }" [attr.aria-expanded]="state.showArticle == true" [attr.aria-controls]="state.showArticle == true ? 'Overlay' : null" [a11yOutOfTabOrder]="galleryCovered" type="button" style="height:21px;line-height:0.6;border-top: none;border-top-left-radius: 0px;" class="btn btn-default " (click)="toggleArticle()">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Exhibition Info</span>
            <span class="gr-title "></span>
        </button>
        <button type="button" style="height:21px;line-height:0.6;border-top: none;border-top-right-radius: 0px;" class="btn btn-default " [ngClass]="{ 'hover':state.zoom==true, 'inactive':state.zoom==false}" [attr.aria-pressed]="state.zoom==true" [a11yOutOfTabOrder]="galleryCovered" (click)="zoom()" tooltip="Mouse over an image" tooltip-placement="top" tooltip-trigger="click">
            <span class="gr-abbreviation " style="height:21px;font-size:13px; ">Magnify</span>
            <span class="gr-title "></span>
        </button>
      </div>
    </div>



      <div style="height:80%; overflow-y:hidden; margin-bottom:0px; "
        id="compare" class="scrollbar"  left-on-broadcast="viewSubMenu::readingMode" [a11yOutOfTabOrder]="galleryCovered">

        <div class="featured-object" style="height:100%;">

          <div class="compare-inner" style="height:100%; padding-bottom:6px;padding-top:10px;padding-left:0px;font-size:13px; width:max-content;width:-moz-max-content" >




            <div style="height:100%;" class="item" *ngFor="let i of images; let index = index" id="item-{{index}}">


              <div class="reading-wrapper" style="height:100%;float:right" breakpoint="768" id="">

              <h2 id="{{ index+1 }}galleryheader" *ngIf="i.title" style="margin-top:-10px; margin-right: 10px;float: left;width: min-content;width: -moz-min-content; color:rgba(233,188,71,1)">

                      <span style="font-size: 12px;margin-top: 10px;" [innerHTML]="i.title | safeHtml"></span>
                    </h2>


                <img *ngIf="i.dbi != ''" magnify-image src="/images/exhibits/{{exId}}/{{ i.dbi }}.jpg" id="{{ index+1 }}" [attr.alt]="imageName(i, index)">
                <div class="reading-copy " style="width:min-content;width:-moz-min-content">
                  <div id="reading-copy-item-{{index}}" style="width:10%" class="reading-copy-inner " [a11yOutOfTabOrder]="galleryCovered">


                    <ng-container *ngTemplateOutlet="captionsOf; context: { $implicit: index }"></ng-container>




                  </div>

                </div>

              </div>
            </div>

          </div>


        </div>



      </div>
      <div id="thumbs" style="height:18%;display:relative;">

              <app-slide-box class="exhibit-thumb-slide" style="" role="group" aria-label="Image thumbnails" [outOfTabOrder]="galleryCovered">
                <ng-container *ngTemplateOutlet="thumbnails"></ng-container>
              </app-slide-box>

            </div>


      </div>
    </div>
  </div>
</ng-template>

<!-- The captions of the image at an index. An image with one caption shows it;
     an image with several shows each under a heading with a checkbox that
     shows and hides it. -->
<ng-template #captionsOf let-index>
                    <span *ngFor="let c of captionGroups(index)">

                      <ng-container *ngIf="c.length > 1"><span *ngFor="let ct of c">
                        <h2 style="margin-top:0px; color:rgba(233,188,71,1)">
                          <label style="cursor:pointer"><input style="cursor:pointer" type=checkbox [checked]="isShown(ct)" (change)="setShown(ct, $any($event.target).checked)" [ngClass]="{open:isShown(ct)}">
                          {{ct.title}}</label>
                        </h2>
                        <p [class.ng-hide]="!isShown(ct)" [style.display]="isShown(ct) ? null : 'none'" [innerHTML]="ct.caption | safeHtml"></p><br/>
                      </span></ng-container>

                      <ng-container *ngIf="c.length == 1"><span *ngFor="let ct of c">
                        <p [innerHTML]="ct.caption | safeHtml"></p><br/>
                      </span></ng-container>

                    </span>
</ng-template>

<!-- The thumbnails strip: a thumbnail brings its image into view. -->
<ng-template #thumbnails>
                <span *ngFor="let i of images; let index = index">
                <a href="" (click)="scrollTo(index+1)" [attr.aria-label]="'Show ' + imageName(i, index, true)" [a11yOutOfTabOrder]="galleryCovered"><img src="/images/exhibits/{{exId}}/{{ i.dbi }}.jpg"/></a>
                </span>
</ng-template>
`
})
export class ExhibitComponent implements OnInit, OnDestroy {
  exId = '';
  images: any[] = [];
  /** The captions answer for each image, in the order of the images (undefined where it failed). */
  captions: any[] = [];
  exhibit_article_content = '';
  state: ApplicationState;

  /**
   * The article overlay of "fakeblakes" and "absorbedbythepoets" as a dialog (D11): open at page load it is
   * the page's content and stays non-modal; opened with "Exhibition Info" from the keyboard it is modal (focus
   * in, Tab kept inside, Escape closes, focus back to the button).
   */
  overlayModal = false;
  /**
   * Made inert while the overlay is modal: only what it covers (it is absolute, under the banner, and the
   * footer and the last pixels of the thumbnails can show below it), so nothing a mouse can reach changes.
   */
  readonly overlayInert = ['app-exhibit #gallery > :not(#thumbs)'];

  /**
   * The article overlay is open over the gallery ("fakeblakes", "absorbedbythepoets"). The gallery's controls
   * under it (Exhibition Info, Magnify, the gallery and caption boxes Chrome makes focusable as scrollers, the
   * thumbnails) are then taken out of the Tab order (a11yOutOfTabOrder), so Tab does not walk through stops
   * drawn under the 90% black overlay (WCAG 2.4.3, 2.4.7). Not inert: a mouse can still reach some of them
   * (Magnify at 600 px, the thumbnails' last pixels), and a11yOutOfTabOrder changes nothing for a mouse.
   */
  get galleryCovered(): boolean {
    return (this.exId == 'fakeblakes' || this.exId == 'absorbedbythepoets') && this.state?.showArticle == true;
  }

  /** Captions whose checkbox is ticked (AngularJS ng-model="show" in each caption's scope). */
  private shownCaptions = new Set<any>();
  private currentIndex = 0;
  private timers: any[] = [];
  private destroy$ = new Subject<void>();
  /** Ends the requests of the exhibition shown before, when another one is opened. */
  private load$ = new Subject<void>();
  private inlineJQuery = inlineJQuery((element, to, duration) => animateScrollTop([element], to, duration));

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private appState: ApplicationStateService,
    private bds: BlakeDataService,
    private host: ElementRef<HTMLElement>,
    private zone: NgZone,
    private focusRestore: FocusRestoreService
  ) {
    this.state = this.appState.getCurrentState();
  }

  ngOnInit(): void {
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => this.state = state);

    // Angular keeps this component when the visitor goes from one exhibition
    // to another; AngularJS made a new controller, so everything starts again.
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => this.load(params['exhibitId']));
  }

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.load$.next();
    this.load$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private load(exhibitId: string): void {
    this.load$.next();
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers = [];

    this.exId = exhibitId;
    this.images = [];
    this.captions = [];
    this.shownCaptions.clear();
    this.currentIndex = 0;
    this.exhibit_article_content = '';
    this.overlayModal = false;

    this.appState.updateState({
      showWorkTitle: 'exhibit',
      help: 'exhibit',
      worksNavState: false,
      showArticle: true,
      activeapparatus: 'none',
      borderleftwidth: '13px',
      thumbsliderwidth: '66%',
      thumbslidermarginleft: '13px',
      buttonsleft: '74%',
      galleriesMarginLeft: '33%',
      zoom: false
    });

    this.bds.getImagesForExhibit(exhibitId)
      .pipe(
        // The AngularJS page was left without images when this failed.
        catchError(() => of([])),
        takeUntil(this.load$)
      )
      .subscribe(result => {
        this.images = result || [];
        this.setNextCaption(exhibitId);
      });

    this.appState.updateState({ doneSettingExhibit: false });
    this.bds.setSelectedExhibit(exhibitId)
      .pipe(
        // The AngularJS service answered undefined for an exhibition it could
        // not load, and the banner then shows no title.
        catchError(() => {
          this.bds.exhibit = undefined;
          return of(void 0);
        }),
        takeUntil(this.load$)
      )
      .subscribe(() => {
        this.appState.updateState({ doneSettingExhibit: true });
        if (exhibitId == 'fakeblakes' || exhibitId == 'absorbedbythepoets') {
          this.scrollTo('1galleryheader');
        } else {
          this.scrollTo(1);
        }
      });

    // The id comes from the address: one path segment (see api-id.ts).
    this.http.get('/api/exhibit-html/' + apiId(exhibitId), { responseType: 'text' })
      .pipe(
        catchError(() => of(null)),
        takeUntil(this.load$)
      )
      .subscribe(html => {
        if (html === null) {
          return;
        }
        this.exhibit_article_content = restrictArticleCode(html);

        // The article is in the page after this change has been rendered.
        this.later(() => {
          this.compileArticle();
          // Add handler to any newly added footnotes which will properly align the
          // footnote's span if it falls outside of it's parent container.
          const footnotes = document.querySelectorAll("div[id='exhibit_article_content'] a[class='footnote']");
          bindFootnoteHoverHandlers(footnotes, '#exhibit_article_content');
        }, 10);
      });
  }

  /** Loads the captions of the images one after another, in their order. */
  private setNextCaption(exhibitId: string): void {
    if (this.currentIndex >= this.images.length) {
      // Add handler to any newly added footnotes which will properly align the
      // footnote's span if it falls outside of it's parent container.
      this.later(() => {
        const footnotes = document.querySelectorAll('.reading-wrapper .footnote');
        bindFootnoteHoverHandlers(footnotes, '.reading-copy-inner');
      }, 10);
      return;
    }

    this.bds.getCaptionsForImage(exhibitId, this.images[this.currentIndex++].image_id)
      .pipe(
        // A caption that cannot be loaded leaves its image without one.
        catchError(() => of(undefined)),
        takeUntil(this.load$)
      )
      .subscribe(r2 => {
        this.captions.push(r2);
        this.setNextCaption(exhibitId);
      });
  }

  /**
   * The lists of captions of an image. The AngularJS template went through the
   * values of the answer ({ results: [...] }) with ng-repeat.
   */
  captionGroups(index: number): any[] {
    const answer = this.captions[index];
    return answer && typeof answer === 'object' ? Object.values(answer) : [];
  }

  /**
   * What an image is called for a screen reader (WCAG 1.1.1, 2.4.4): its title as plain text (the titles are HTML),
   * else "Image N". With `numbered`, "image N: title" (the thumbnails' "Show image N: ..." links).
   */
  imageName(image: any, index: number, numbered = false): string {
    const title = this.plainText(image?.title);
    if (numbered) {
      return 'image ' + (index + 1) + (title ? ': ' + title : '');
    }
    return title || 'Image ' + (index + 1);
  }

  private plainTexts = new Map<string, string>();

  private plainText(html: any): string {
    if (typeof html !== 'string' || !html) {
      return '';
    }
    let text = this.plainTexts.get(html);
    if (text === undefined) {
      // A line break in a title ("Engraving<br>Tools of engraving") is read as a pause, not run together.
      const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, ', '), 'text/html');
      text = (doc.body.textContent || '').replace(/\s+/g, ' ').replace(/(\s*,\s*)+/g, ', ').replace(/^[,\s]+|[,\s]+$/g, '');
      this.plainTexts.set(html, text);
    }
    return text;
  }

  isShown(caption: any): boolean {
    return this.shownCaptions.has(caption);
  }

  setShown(caption: any, shown: boolean): void {
    if (shown) {
      this.shownCaptions.add(caption);
    } else {
      this.shownCaptions.delete(caption);
    }
  }

  zoom(): void {
    this.appState.updateState({ zoom: !this.appState.getCurrentState().zoom });
  }

  setShowArticle(value: boolean): void {
    this.appState.updateState({ showArticle: value });
  }

  /**
   * The overlay's &times; or Escape. Closed from the keyboard while non-modal (no trap to give focus back),
   * focus goes to "Exhibition Info" rather than being lost with the overlay.
   */
  closeOverlay(event?: Event): void {
    // Escape in the article's open table of contents closes that menu, not the overlay.
    if (event instanceof KeyboardEvent && this.closeFocusedDropdown()) {
      return;
    }
    const byKeyboard = !event || !(event instanceof MouseEvent) || isKeyboardLikeClick(event);
    const overlay = this.host.nativeElement.querySelector('#Overlay');
    const focusInside = !!overlay && overlay.contains(document.activeElement);
    this.setShowArticle(false);
    // The overlay fades out for 0.75 s before it goes, keeping focus on its hidden &times; until then: move it now.
    if (byKeyboard && focusInside) {
      this.focusRestore.focus(this.host.nativeElement.querySelector<HTMLElement>('#exhibition-info-button'));
    }
  }

  /** "Galleries Only" / "Exhibition Info": hides or shows the article. */
  toggleArticle(): void {
    if (this.appState.getCurrentState().showArticle == true) {
      this.appState.updateState({
        showArticle: false,
        activeapparatus: 'galleriesonly',
        borderleftwidth: '0px',
        thumbsliderwidth: '100%',
        thumbslidermarginleft: '0px',
        buttonsleft: '82.75%',
        galleriesMarginLeft: '0%'
      });
    } else {
      // Opened by its button from the keyboard: the overlay (where there is one) is a modal dialog. Opened with
      // the mouse it stays non-modal, so focus stays on the clicked button as before (its focus ring shows
      // through the 90% black overlay).
      this.overlayModal = this.focusRestore.keyboardInitiated();
      this.appState.updateState({
        showArticle: true,
        activeapparatus: 'none',
        borderleftwidth: '13px',
        thumbsliderwidth: '66%',
        thumbslidermarginleft: '13px',
        buttonsleft: '74%',
        galleriesMarginLeft: '33%'
      });

      // The article is back in the page: make its links and footnotes work again.
      this.later(() => {
        this.compileArticle();
        const footnotes = document.querySelectorAll("div[id='exhibit_article_content'] a[class='footnote']");
        bindFootnoteHoverHandlers(footnotes, '#exhibit_article_content');
      }, 10);
    }
  }

  /**
   * Brings the gallery item with this id ('1' the first image, '1galleryheader'
   * its heading) into view: the gallery's left-on-broadcast scrolls to it.
   */
  scrollTo(id: string | number): void {
    this.appState.updateState({ doneSettingCopy: true });
    const target = '#' + id;
    this.appState.emitEvent('viewSubMenu::readingMode', { target });
  }

  /** The ng-click links of the article (AngularJS compiled the article's HTML). */
  onArticleClick(event: MouseEvent): void {
    const container = event.currentTarget as Element;
    let element = event.target as Element | null;

    const toggle = element?.closest?.('[dropdown-toggle]');
    if (toggle && container.contains(toggle)) {
      event.preventDefault();
      toggleArticleDropdown(toggle, container);
    }

    // Every element with an ng-click between the one clicked and the article
    // answers, the innermost first, as the click bubbles.
    let scrolledTo: string | number | null = null;
    while (element && element !== container) {
      const expression = element.getAttribute('ng-click');
      if (expression) {
        runNgClick(expression, {
          scrollTo: id => {
            scrolledTo = id;
            this.scrollTo(id);
          },
          setRoot: (name, value) => this.appState.updateState({ [name]: value })
        });
      }
      element = element.parentElement;
    }

    // A gallery link of the overlay followed from the keyboard (Enter: a click with detail 0) closes the
    // overlay, and the focused link with it: focus goes to the gallery item the link brought into view
    // (WCAG 2.4.3), without scrolling again. A mouse click moves nothing.
    const target = scrolledTo;
    if (target !== null && isKeyboardLikeClick(event) && this.appState.getCurrentState().showArticle != true) {
      this.later(() => {
        const item = document.getElementById(String(target));
        if (item && this.host.nativeElement.contains(item)) {
          this.focusRestore.focus(item, { preventScroll: true });
        }
      }, 50);
    }

    // A table-of-contents entry chosen from the keyboard: its menu closes (document click) and the focused entry
    // with it, so focus goes to the chapter the entry scrolled to (WCAG 2.4.3), without scrolling again; the
    // entry's javascript: address runs after this click. A mouse click moves nothing.
    const item = (event.target as Element | null)?.closest?.('.dropdown-menu a[href]');
    if (item && container.contains(item) && isKeyboardLikeClick(event)) {
      const toggle = item.closest('[dropdown]')?.querySelector<HTMLElement>('[dropdown-toggle]') || null;
      this.later(() => {
        const chapter = articleMenuTarget(item);
        if (!(chapter && this.focusRestore.focus(chapter, { preventScroll: true })) && toggle) {
          this.focusRestore.focus(toggle, { preventScroll: true });
        }
      }, 50);
    }
  }

  /**
   * The article's table of contents from the keyboard: Enter or Space on the toggle opens and closes it; the down
   * arrow on the toggle opens it and goes to the first entry; up and down arrows (Home, End) move between entries.
   */
  onArticleKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const container = event.currentTarget as Element;
    const target = event.target as HTMLElement;
    const dropdown = target.closest?.('[dropdown]');
    if (!dropdown || !container.contains(dropdown)) {
      return;
    }
    const toggle = dropdown.querySelector<HTMLElement>('[dropdown-toggle]');
    const items = articleMenuItems(dropdown);
    const isOpen = dropdown.classList.contains('open');
    if (target === toggle) {
      const native = toggle.tagName === 'BUTTON' || toggle.hasAttribute('href');
      if ((event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') && !native && !event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) {
          toggle.click();
        }
      } else if (event.key === 'ArrowDown' && items.length) {
        event.preventDefault();
        if (!isOpen) {
          toggle.click();
        }
        items[0].focus();
      }
      return;
    }
    const index = items.indexOf(target);
    if (index < 0 || !isOpen) {
      return;
    }
    const next: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
    if (event.key in next) {
      event.preventDefault();
      items[(next[event.key] + items.length) % items.length].focus();
    }
  }

  /** Tab out of an open table of contents closes it (D10); a mouse press elsewhere closes it on click, as before. */
  onArticleFocusout(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    const dropdown = (event.target as Element | null)?.closest?.('[dropdown].open');
    if (!dropdown || !to || dropdown.contains(to) || !this.focusRestore.keyboardInitiated()) {
      return;
    }
    dropdown.classList.remove('open');
    dropdown.querySelector('[dropdown-toggle]')?.setAttribute('aria-expanded', 'false');
  }

  /** An open table of contents that holds focus: closed, and focus put on its toggle. True when there was one. */
  private closeFocusedDropdown(): boolean {
    const active = document.activeElement;
    const dropdown = active?.closest?.('[dropdown].open');
    if (!dropdown || !this.articleContainers().some(container => container.contains(dropdown))) {
      return false;
    }
    dropdown.classList.remove('open');
    const toggle = dropdown.querySelector<HTMLElement>('[dropdown-toggle]');
    toggle?.setAttribute('aria-expanded', 'false');
    if (toggle && active !== toggle) {
      this.focusRestore.focus(toggle);
    }
    return true;
  }

  /** A click outside an open drop-down of the article closes it. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    this.articleContainers().forEach(container => {
      const toggle = target?.closest?.('[dropdown-toggle]');
      if (!toggle || !container.contains(toggle)) {
        closeArticleDropdowns(container);
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    // Focus inside the menu that closes goes back to its toggle (it would be lost with the hidden entry).
    this.closeFocusedDropdown();
    this.articleContainers().forEach(container => closeArticleDropdowns(container));
  }

  /** The elements the article is in (one, or none when it is hidden). */
  private articleContainers(): Element[] {
    return Array.from(this.host.nativeElement.querySelectorAll('#exhibit_article_content > div, #Overlay > div'));
  }

  /** What compiling the article did for its drop-down and its jQuery handlers. */
  private compileArticle(): void {
    this.articleContainers().forEach(container => {
      initArticleDropdowns(container);
      initArticleClickLinks(container);
      provideInlineJQuery(container, this.inlineJQuery);
    });
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(() => this.zone.run(fn), ms));
  }
}
