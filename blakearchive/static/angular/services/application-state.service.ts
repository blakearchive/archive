import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, asapScheduler, fromEvent } from 'rxjs';
import { distinctUntilChanged, map, observeOn } from 'rxjs/operators';

export interface ViewState {
  // 'read' is what the banner's R button sets (viewSubMenu.changeView('read','both')).
  mode: 'object' | 'compare' | 'gallery' | 'read';
  scope: 'image' | 'text' | 'both';
}

export interface ApplicationState {
  // Navigation state
  worksNavState: boolean;
  // Which title the banner shows: 'home' | 'work' | 'copy' | 'static' | 'exhibit',
  // or '' for none (the search page; AngularJS used false).
  showWorkTitle: string;
  showOverlay: boolean;
  showOverlayCopyInfo: boolean;
  staticPageTitle: string;
  showArticle: boolean;

  // "Show me" pop-up windows (/new-window/...): the banner hides its controls
  // and names the kind of window instead of the mode.
  showmePage: boolean;
  showmeType: string;
  
  // View state
  view: ViewState;
  persistentMode: 'gallery' | 'reading';
  
  // Image manipulation state
  zoom: boolean;
  supplemental: boolean;
  dpiValue: string;
  
  // Loading states
  doneSettingCopy: boolean;
  doneSettingExhibit: boolean;
  
  // Help state
  help: string;
  
  // Cart state
  cartItems: any[];

  // The rest of what the AngularJS app kept on $rootScope, under the names it
  // used there. Pages read these from the state and set them with updateState().
  showOverlayCompareCopyInfo?: boolean;      // copy information of the compared copy (reading view)
  showOverlayCopyInfoForPreview?: boolean;   // copy information on a work-in-preview page
  activeapparatus?: string;                  // reading view: which apparatus is open
  truesize?: boolean;                        // reading view: images at true size
  descIDFromCompare?: string;                // object taken over from Compare into reading view
  descIdFromReadingCompare?: string;         // object taken over from reading view's "compare with"
  activeId?: any;
  selectedTab?: string;                      // copy page: the open tab, e.g. '#objects-in-copy'
  thumbsliderwidth?: any;                    // exhibition / preview layout values
  thumbslidermarginleft?: any;
  galleriesMarginLeft?: any;
  buttonsleft?: any;
  borderleftwidth?: any;
  states?: { activeItem?: any };
  onWorkPage?: boolean;
  doneSettingPreview?: boolean;
  mycontrast?: any;
  mycontrastForMenu?: any;
  hover?: boolean;
  croppedImage?: any;                        // lightbox
  alerts?: any[];
  items?: any[];
  selectedExhibit?: any;
  // Static pages: the page and sub-page shown, for the window title (a11y/page-title.ts).
  staticPageShown?: { page: string; p: string | null; title: string; subTitle: string } | null;

  // Anything else a page needs to share.
  [key: string]: any;
}

const initialState: ApplicationState = {
  worksNavState: false,
  showWorkTitle: '',
  showOverlay: false,
  showOverlayCopyInfo: false,
  staticPageTitle: '',
  showArticle: false,
  showmePage: false,
  showmeType: '',
  view: {
    mode: 'object',
    scope: 'image'
  },
  persistentMode: 'gallery',
  zoom: false,
  supplemental: false,
  dpiValue: '100',
  doneSettingCopy: false,
  doneSettingExhibit: false,
  // No page has said yet which help it has (AngularJS: undefined until a page
  // set it), so on a page that never sets it the "?" button opens nothing.
  help: '',
  cartItems: []
};

// The AngularJS app kept this state on $rootScope, and parts of the port still
// read it from window.$rootScope. These are the names it used there.
const GLOBAL_NAMES: { [K in keyof ApplicationState]?: string } = {
  persistentMode: 'persistentmode',
  dpiValue: 'dpivalue'
};

@Injectable({
  providedIn: 'root'
})
export class ApplicationStateService {
  private stateSubject = new BehaviorSubject<ApplicationState>(initialState);
  private eventSubject = new Subject<{type: string, payload?: any}>();

  // Observable for reactive updates
  state$ = this.stateSubject.asObservable();
  events$ = this.eventSubject.asObservable();

  /**
   * The same state, delivered just after the current change-detection pass.
   *
   * Pages set the banner's state while they initialise (as the AngularJS
   * controllers did), which is after Angular has already checked the banner in
   * that pass. Components that sit above the router outlet (banner, footer)
   * read this stream so the update lands in a pass of its own instead of being
   * dropped with an ExpressionChangedAfterItHasBeenChecked error.
   */
  uiState$: Observable<ApplicationState> = this.state$.pipe(observeOn(asapScheduler));

  constructor() {
    // Initialize state from any existing global state for transition
    this.initializeFromGlobalState();
  }

  /**
   * Get current state snapshot
   */
  getCurrentState(): ApplicationState {
    return this.stateSubject.value;
  }

  /**
   * Update partial state
   */
  updateState(updates: Partial<ApplicationState>): void {
    const currentState = this.stateSubject.value;
    const newState = { ...currentState, ...updates };
    this.mirrorToGlobal(updates);
    this.stateSubject.next(newState);
  }

  /**
   * Copy the values just set onto window.$rootScope for the code that still
   * reads state from there. Only the keys in this update are written, so values
   * that other code keeps on that object are left alone.
   */
  private mirrorToGlobal(updates: Partial<ApplicationState>): void {
    const globalState = ((window as any).$rootScope = (window as any).$rootScope || {});
    (Object.keys(updates) as Array<keyof ApplicationState>).forEach(key => {
      const value = updates[key];
      globalState[GLOBAL_NAMES[key] || key] =
        key === 'view' && value ? { ...(value as ViewState) } : value;
    });
  }

  /**
   * Emit application events
   */
  emitEvent(type: string, payload?: any): void {
    this.eventSubject.next({ type, payload });
    
    // Also dispatch as custom events for legacy compatibility during transition
    const event = new CustomEvent(type, { detail: payload });
    window.dispatchEvent(event);
  }

  /**
   * The payloads of one kind of event, wherever it was sent from: emitEvent()
   * here, or a CustomEvent dispatched on window. This is the AngularJS
   * $rootScope.$broadcast(name, payload) / $scope.$on(name, ...) pair:
   *
   *   this.appState.on('change::selectedObject').pipe(takeUntil(this.destroy$)).subscribe(...)
   */
  on<T = any>(type: string): Observable<T> {
    return fromEvent<CustomEvent>(window, type).pipe(map(event => event.detail as T));
  }

  // Specific state selectors and updaters

  /**
   * Works Navigation State
   */
  get worksNavState$(): Observable<boolean> {
    return this.state$.pipe(
      map(state => state.worksNavState),
      distinctUntilChanged()
    );
  }

  setWorksNavState(value: boolean): void {
    this.updateState({ worksNavState: value });
  }

  /**
   * View State Management
   */
  get viewState$(): Observable<ViewState> {
    return this.state$.pipe(
      map(state => state.view),
      distinctUntilChanged()
    );
  }

  setViewMode(mode: ViewState['mode']): void {
    const currentView = this.getCurrentState().view;
    this.updateState({ 
      view: { ...currentView, mode }
    });
    this.emitEvent('view:modeChanged', mode);
  }

  setViewScope(scope: 'image' | 'text' | 'both'): void {
    const currentView = this.getCurrentState().view;
    this.updateState({ 
      view: { ...currentView, scope }
    });
    this.emitEvent('view:scopeChanged', scope);
  }

  /**
   * Persistent Mode Management
   */
  get persistentMode$(): Observable<'gallery' | 'reading'> {
    return this.state$.pipe(
      map(state => state.persistentMode),
      distinctUntilChanged()
    );
  }

  setPersistentMode(mode: 'gallery' | 'reading'): void {
    this.updateState({ persistentMode: mode });
    this.emitEvent('persistentMode:changed', mode);
  }

  /**
   * Image Manipulation State
   */
  get zoom$(): Observable<boolean> {
    return this.state$.pipe(
      map(state => state.zoom),
      distinctUntilChanged()
    );
  }

  toggleZoom(): void {
    const currentZoom = this.getCurrentState().zoom;
    this.updateState({ zoom: !currentZoom });
    this.emitEvent('zoom:toggled', !currentZoom);
  }

  setZoom(value: boolean): void {
    this.updateState({ zoom: value });
    this.emitEvent('zoom:changed', value);
  }

  get supplemental$(): Observable<boolean> {
    return this.state$.pipe(
      map(state => state.supplemental),
      distinctUntilChanged()
    );
  }

  toggleSupplemental(): void {
    const currentSupplemental = this.getCurrentState().supplemental;
    this.updateState({ supplemental: !currentSupplemental });
    this.emitEvent('supplemental:toggled', !currentSupplemental);
  }

  setSupplemental(value: boolean): void {
    this.updateState({ supplemental: value });
    this.emitEvent('supplemental:changed', value);
  }

  /**
   * DPI Management
   */
  get dpiValue$(): Observable<string> {
    return this.state$.pipe(
      map(state => state.dpiValue),
      distinctUntilChanged()
    );
  }

  setDpiValue(value: string): void {
    this.updateState({ dpiValue: value });
    this.emitEvent('dpi:changed', value);
  }

  /**
   * Loading State Management
   */
  get doneSettingCopy$(): Observable<boolean> {
    return this.state$.pipe(
      map(state => state.doneSettingCopy),
      distinctUntilChanged()
    );
  }

  setDoneSettingCopy(value: boolean): void {
    this.updateState({ doneSettingCopy: value });
    this.emitEvent('copy:settingComplete', value);
  }

  /**
   * Cart State Management
   */
  get cartItems$(): Observable<any[]> {
    return this.state$.pipe(
      map(state => state.cartItems),
      distinctUntilChanged()
    );
  }

  setCartItems(items: any[]): void {
    this.updateState({ cartItems: items });
    this.emitEvent('cart:updated', items);
  }

  /**
   * Show Overlay Management
   */
  get showOverlay$(): Observable<boolean> {
    return this.state$.pipe(
      map(state => state.showOverlay),
      distinctUntilChanged()
    );
  }

  setShowOverlay(value: boolean): void {
    this.updateState({ showOverlay: value });
    this.emitEvent('overlay:changed', value);
  }

  setShowOverlayCopyInfo(value: boolean): void {
    this.updateState({ showOverlayCopyInfo: value });
  }

  setStaticPageTitle(value: string): void {
    this.updateState({ staticPageTitle: value });
  }

  setShowArticle(value: boolean): void {
    this.updateState({ showArticle: value });
  }

  /**
   * Mark this window as a "show me" pop-up of the given kind
   * ('text' | 'desc' | 'note' | 'enlargement' | 'truesize').
   */
  setShowmePage(type: string): void {
    this.updateState({ showmePage: true, showmeType: type });
  }

  setDoneSettingExhibit(value: boolean): void {
    this.updateState({ doneSettingExhibit: value });
  }

  /**
   * Show Work Title Management
   */
  get showWorkTitle$(): Observable<string> {
    return this.state$.pipe(
      map(state => state.showWorkTitle),
      distinctUntilChanged()
    );
  }

  setShowWorkTitle(value: string): void {
    this.updateState({ showWorkTitle: value });
    this.emitEvent('workTitle:changed', value);
  }

  /**
   * Help State Management
   */
  get help$(): Observable<string> {
    return this.state$.pipe(
      map(state => state.help),
      distinctUntilChanged()
    );
  }

  setHelp(value: string): void {
    this.updateState({ help: value });
    this.emitEvent('help:changed', value);
  }

  /**
   * Reset to initial state
   */
  reset(): void {
    this.mirrorToGlobal(initialState);
    this.stateSubject.next({ ...initialState });
    this.emitEvent('state:reset');
  }

  /**
   * Initialize from existing global state for transition period
   * This helps maintain compatibility while migrating
   */
  private initializeFromGlobalState(): void {
    const globalState = (window as any).$rootScope;
    if (globalState) {
      const updates: Partial<ApplicationState> = {};
      
      if (typeof globalState.worksNavState === 'boolean') {
        updates.worksNavState = globalState.worksNavState;
      }
      
      if (typeof globalState.showWorkTitle === 'string') {
        updates.showWorkTitle = globalState.showWorkTitle;
      } else if (globalState.showWorkTitle === false) {
        updates.showWorkTitle = '';
      }
      
      if (typeof globalState.showOverlay === 'boolean') {
        updates.showOverlay = globalState.showOverlay;
      }
      
      if (globalState.view && typeof globalState.view === 'object') {
        updates.view = {
          mode: globalState.view.mode || 'object',
          scope: globalState.view.scope || 'image'
        };
      }
      
      if (typeof globalState.persistentmode === 'string') {
        updates.persistentMode = globalState.persistentmode;
      }
      
      if (typeof globalState.zoom === 'boolean') {
        updates.zoom = globalState.zoom;
      }
      
      if (typeof globalState.supplemental === 'boolean') {
        updates.supplemental = globalState.supplemental;
      }
      
      if (typeof globalState.dpivalue === 'string') {
        updates.dpiValue = globalState.dpivalue;
      }
      
      if (typeof globalState.doneSettingCopy === 'boolean') {
        updates.doneSettingCopy = globalState.doneSettingCopy;
      }
      
      if (typeof globalState.help === 'string') {
        updates.help = globalState.help;
      }
      
      if (Array.isArray(globalState.cartItems)) {
        updates.cartItems = globalState.cartItems;
      }
      
      if (Object.keys(updates).length > 0) {
        this.updateState(updates);
      }
    }
  }
}