// Pure Angular 17 Bootstrap
// zone.js must load before Angular: bootstrapApplication() throws NG0908 without it.
import 'zone.js';
import { bootstrapApplication } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy, DefaultUrlSerializer, provideRouter, RouteReuseStrategy, Routes, UrlSerializer, UrlTree } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { enableProdMode } from '@angular/core';

// Import the main App component
import { AppComponent } from './angular/app.component';

// Import services
import { WindowSizeService } from './angular/services/window-size.service';
import { FormatService } from './angular/services/format.service';
import { AlertService } from './angular/services/alert.service';
import { ImageManipulationService } from './angular/services/image-manipulation.service';
import { WorkTitleService } from './angular/services/worktitle.service';
import { CartStorageService } from './angular/services/cart-storage.service';
import { CompareObjectsService } from './angular/services/compare-objects.service';
import { SearchService } from './angular/services/search.service';
import { GenericService } from './angular/services/generic.service';
import { LightboxService } from './angular/services/lightbox.service';
import { ObjectViewerService } from './angular/services/object-viewer.service';
import { BlakeDataService } from './angular/services/blake-data.service';
import { FabricCropService } from './angular/services/fabric-crop.service';
import { BlakeWorkService } from './angular/services/blake-work.service';
import { BlakeCopyService } from './angular/services/blake-copy.service';
import { BlakeObjectService } from './angular/services/blake-object.service';
import { BlakePreviewService } from './angular/services/blake-preview.service';
import { BlakeExhibitService } from './angular/services/blake-exhibit.service';
import { BlakeFragmentPairService } from './angular/services/blake-fragment-pair.service';
import { BlakeFeaturedWorkService } from './angular/services/blake-featured-work.service';
import { BlakeExhibitImageService } from './angular/services/blake-exhibit-image.service';
import { BlakeExhibitCaptionService } from './angular/services/blake-exhibit-caption.service';
import { BlakePreviewImageService } from './angular/services/blake-preview-image.service';
import { ApplicationStateService } from './angular/services/application-state.service';
import { loadingBarInterceptor } from './angular/services/loading-bar.service';

// Import components for routing
import { HomeComponent } from './angular/components/home.component';
import { SearchComponent } from './angular/components/search.component';
import { WorkComponent } from './angular/components/work.component';
import { CopyComponent } from './angular/components/copy.component';
import { LightboxComponent } from './angular/components/lightbox.component';
import { StaticpageComponent } from './angular/components/staticpage.component';
import { ExhibitComponent } from './angular/components/exhibit.component';
import { PreviewComponent } from './angular/components/preview.component';
import { ShowmeComponent } from './angular/components/showme.component';
import { CropperComponent } from './angular/components/cropper.component';

// The pages of the application: the route table of the AngularJS site
// (index.js), with the same addresses and parameters. Angular keeps a page's
// component when only the query changes, which is what that table's
// reloadOnSearch: false asked for; the home and work pages, which AngularJS
// built again for a new query, are built again (BlakeRouteReuseStrategy), and
// the search page starts afresh itself.
const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'search', component: SearchComponent },
  { path: 'work/:workId', component: WorkComponent },
  { path: 'copy/:copyId', component: CopyComponent },
  { path: 'lightbox', component: LightboxComponent },
  { path: 'staticpage/:initialPage', component: StaticpageComponent },
  { path: 'exhibit/:exhibitId', component: ExhibitComponent },
  { path: 'preview/:previewId', component: PreviewComponent },
  { path: 'new-window/:what/:copyId', component: ShowmeComponent },
  { path: 'cropper/:imgUrl', component: CropperComponent },
  // The AngularJS table also had '/object/:descId', whose template and
  // controller did not exist (the page stayed empty with an error); nothing
  // links to it, and here it leads to the home page like any unknown address.
  // An address the site does not know leads to the home page, without its query
  // (ngRoute's otherwise({redirectTo: '/'})).
  { path: '**', redirectTo: '/' }
];

/**
 * Addresses with and without a slash at the end, as ngRoute treated them: each
 * route answered to both, and the address bar was then set to the route's own
 * form. Every route is written without one ('/work/thel/' became
 * '/work/thel'), except the search page, whose route was '/search/' (so the
 * address reads '/search/?search=tyger').
 */
export class BlakeUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    const end = url.search(/[?#]|$/);
    const path = url.slice(0, end).replace(/(.)\/+$/, '$1');
    return super.parse(path + url.slice(end));
  }

  override serialize(tree: UrlTree): string {
    return super.serialize(tree).replace(/^\/search(?=[?#]|$)/, '/search/');
  }
}

/** The routes without reloadOnSearch: false whose page does not rebuild itself for a new query. */
const REBUILT_FOR_A_NEW_QUERY = ['', 'work/:workId'];

/**
 * ngRoute built the page again when the query of the address changed, except
 * on the routes with reloadOnSearch: false. Angular would keep it: here the
 * home and work pages are made afresh for a new query, as there.
 */
export class BlakeRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    if (future.routeConfig !== curr.routeConfig) {
      return false;
    }
    if (future.routeConfig && REBUILT_FOR_A_NEW_QUERY.includes(future.routeConfig.path || '')) {
      const a = future.queryParams, b = curr.queryParams;
      const keys = Object.keys(a);
      return keys.length === Object.keys(b).length && keys.every(key => String(a[key]) === String(b[key]));
    }
    return true;
  }
}

// The bundle is built in webpack's development mode; without this Angular
// would write "Angular is running in development mode." to the console on
// every page, which the AngularJS site did not, and run its extra
// development-only checks.
enableProdMode();

// Bootstrap the application
bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes),
    { provide: UrlSerializer, useClass: BlakeUrlSerializer },
    { provide: RouteReuseStrategy, useClass: BlakeRouteReuseStrategy },
    // Every request shows in the loading bar under the banner.
    provideHttpClient(withInterceptors([loadingBarInterceptor])),
    // Service providers
    WindowSizeService,
    FormatService,
    AlertService,
    ImageManipulationService,
    WorkTitleService,
    CartStorageService,
    CompareObjectsService,
    SearchService,
    GenericService,
    LightboxService,
    ObjectViewerService,
    BlakeDataService,
    FabricCropService,
    BlakeWorkService,
    BlakeCopyService,
    BlakeObjectService,
    BlakePreviewService,
    BlakeExhibitService,
    BlakeFragmentPairService,
    BlakeFeaturedWorkService,
    BlakeExhibitImageService,
    BlakeExhibitCaptionService,
    BlakePreviewImageService,
    ApplicationStateService
  ]
}).catch(err => console.error(err));