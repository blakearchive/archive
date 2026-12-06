import { ApplicationRef, Component, EnvironmentInjector, Injectable, Input, OnInit, createComponent } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ApplicationStateService } from '../services/application-state.service';
import { StaticModalService } from '../services/static-modal.service';
import { AccordionElementDirective, CollapseDirective } from './info-tray.component';
import { PressableDirective } from '../a11y/pressable.directive';

/** What the visitor told the site about their screen; kept in the clientPpi cookie. */
export interface ClientPpi {
  /** Resolution, in pixels across and down. */
  x: any;
  y: any;
  /** Diagonal, in inches. */
  d: any;
  /** Pixels per inch worked out from those. */
  ppi: number;
}

const COOKIE_NAME = 'clientPpi';

/**
 * The screen the visitor described, from the clientPpi cookie, or undefined
 * when they have not yet done so (AngularJS $cookies.getObject('clientPpi')).
 * True Size needs its `ppi` to show an object at its real dimensions.
 */
export function getClientPpi(): ClientPpi | undefined {
  const cookies = document.cookie ? document.cookie.split('; ') : [];

  for (const cookie of cookies) {
    const index = cookie.indexOf('=');
    if (index <= 0) {
      continue;
    }
    try {
      if (decodeURIComponent(cookie.substring(0, index)) === COOKIE_NAME) {
        return JSON.parse(decodeURIComponent(cookie.substring(index + 1)));
      }
    } catch (error) {
      // A cookie that cannot be read counts as not set.
    }
  }

  return undefined;
}

/**
 * Stores the screen in the clientPpi cookie, in the form the AngularJS site
 * wrote it ($cookies.putObject): the JSON text, for the whole site, until the
 * browser is closed.
 */
export function putClientPpi(config: ClientPpi): void {
  document.cookie = encodeURIComponent(COOKIE_NAME) + '=' + encodeURIComponent(JSON.stringify(config)) + ';path=/';
}

/**
 * The dialog that asks for the resolution and size of the visitor's screen
 * (AngularJS <client-ppi>). True Size opens it when the clientPpi cookie is
 * not set; "Save Values on this Device" stores the cookie and announces
 * 'clientPpi::savedPpi', on which the page that asked opens the true-size view.
 *
 * It is shown in a modal: inject ClientPpiModalService and call open().
 */
@Component({
  selector: 'app-client-ppi',
  standalone: true,
  imports: [CommonModule, FormsModule, CollapseDirective, AccordionElementDirective, PressableDirective],
  preserveWhitespaces: true,
  template: `
<div class="modal-header">
    <button type="button" class="close" (click)="close()" aria-label="Close"><span aria-hidden="true">&times;</span></button>
    <h4 class="modal-title">Client PPI</h4>
</div>
<div class="modal-body">

    <div class="row">
        <div class="col-xs-12">
            <p>To accurately display the true size of the object, the site must know the resolution and size of your monitor.</p>
        </div>

        <div class="col-xs-12 col-sm-6">
            <div class="row">
                <div class="col-xs-12">
                    <strong>Resolution:</strong>
                </div>
                <div class="col-xs-12 col-sm-5">
                    <input type="text" class="form-control" aria-label="Screen resolution, width in pixels" [ngModel]="config.x" (ngModelChange)="config.x = $event; updateConfig()">
                </div>
                <div class="col-xs-12 col-sm-1">X</div>
                <div class="col-xs-12 col-sm-5">
                    <input type="text" class="form-control" aria-label="Screen resolution, height in pixels" [ngModel]="config.y" (ngModelChange)="config.y = $event; updateConfig()">
                </div>
            </div>
            <p>
                <small>
                    Common:
                    <span *ngFor="let res of common.resolutions">
                        <a (click)="updateConfig(res.x, res.y, 0)" a11yPressable>
                            {{res.x}}x{{res.y}}
                        </a>
                    </span>
                </small>
            </p>
        </div>

        <div class="col-xs-12 col-sm-6">
            <div class="row">
                <div class="col-xs-12">
                    <strong>Diagonal:</strong>
                </div>
                <div class="col-xs-12 col-sm-5">
                    <input type="text" class="form-control" aria-label="Screen diagonal in inches" [(ngModel)]="config.d">
                </div>
            </div>
            <p>
                <small>
                    Common:
                    <span *ngFor="let diag of common.diagonals">
                        <a (click)="updateConfig(0,0,diag)" a11yPressable>
                            {{diag}}"
                        </a>
                    </span>
                </small>
            </p>
        </div>

        <div class="col-xs-12">
            <div class="text-center well">
                <p>Once you've set the values, the red line below should measure 1" across.</p>

                <div class="test-line" [ngStyle]="testLine"></div>

                <button class="btn btn-default" (click)="close(); savePpi()" style="margin-top: 20px;">Save Values on this Device</button>
            </div>
        </div>

        <div class="col-xs-12">
            <accordion close-others="true" id="client-dpi-accordion"><div class="panel-group">
                <div class="panel panel-default" id="known-devices">
  <div class="panel-heading">
    <h4 class="panel-title">
      <a href="" class="accordion-toggle" (click)="toggleKnownDevices($event)" role="button" [attr.aria-expanded]="knownDevicesOpen" aria-controls="a11y-known-devices-panel">
                            Known Devices
                    </a>
    </h4>
  </div>
  <div class="panel-collapse" id="a11y-known-devices-panel" [collapse]="!knownDevicesOpen">
	  <div class="panel-body">
                    <accordion-heading></accordion-heading>
                    <input class="form-control" placeholder="search for device..." aria-label="Search for a device" [(ngModel)]="screenQuery">
                    <table class="table">
                        <thead><tr><th>Device</th><th>Resolution</th><th>Diagonal Length</th></tr></thead>
                        <tbody>
                            <tr *ngFor="let device of matchingScreens()">
                                <td><a (click)="updateConfig(device.w,device.h,device.d)" a11yPressable>{{device.name}}</a></td>
                                <td>{{device.w}}x{{device.h}}</td>
                                <td>{{device.d}}"</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
  </div>
</div>
            </div></accordion>
        </div>
    </div>

</div>
`
})
export class ClientPpiComponent implements OnInit {
  /** Closes the modal the dialog is shown in. */
  @Input() close: () => void = () => {};

  common = {
    'resolutions': [
      { 'x': 1920, 'y': 1080 },
      { 'x': 1680, 'y': 1050 },
      { 'x': 1440, 'y': 900 },
      { 'x': 1366, 'y': 768 },
      { 'x': 1280, 'y': 800 },
      { 'x': 1386, 'y': 768 },
      { 'x': 1024, 'y': 768 },
      { 'x': 800, 'y': 600 }
    ],
    'diagonals': [7, 11.6, 13.3, 14, 15.6, 17.3, 21, 27]
  };

  /** The list of known devices (directives/client-ppi/screens.json). */
  screens: any[] = [];
  screenQuery = '';
  knownDevicesOpen = false;

  config: ClientPpi;

  /** The line that should measure one inch on the visitor's screen. */
  testLine: { [property: string]: string };

  constructor(
    private http: HttpClient,
    private appState: ApplicationStateService
  ) {
    const saved = getClientPpi();
    if (saved !== undefined) {
      this.config = saved;
    } else {
      this.config = {
        'x': 1680,
        'y': 1050,
        'd': 13.3,
        'ppi': 0
      };
    }

    this.testLine = {
      'background-color': 'red',
      'height': '5px',
      'width': this.calculatePpi() + 'px'
    };
  }

  ngOnInit(): void {
    this.http.get<any[]>('/static/directives/client-ppi/screens.json').subscribe({
      next: data => (this.screens = data),
      error: error => console.error('Could not load the list of known devices', error)
    });
  }

  calculatePpi(): number {
    const x = this.config.x,
      y = this.config.y,
      d = this.config.d;
    // Calculate PPI/DPI
    const dpi = Math.sqrt(x * x + y * y) / d;
    return dpi > 0 ? Math.round(dpi) : 0;
  }

  /** Takes over the values that are given (greater than 0) and redraws the test line. */
  updateConfig(x?: number, y?: number, d?: number): void {
    this.config.x = x > 0 ? x : this.config.x;
    this.config.y = y > 0 ? y : this.config.y;
    this.config.d = d > 0 ? d : this.config.d;
    this.testLine = { ...this.testLine, width: this.calculatePpi() + 'px' };
  }

  savePpi(): void {
    this.config.ppi = this.calculatePpi();
    putClientPpi(this.config);
    this.appState.emitEvent('clientPpi::savedPpi');
  }

  toggleKnownDevices(event: Event): void {
    event.preventDefault();
    this.knownDevicesOpen = !this.knownDevicesOpen;
  }

  /**
   * The known devices that match what has been typed in the search field: any
   * of a device's values containing it, whatever the case (AngularJS filter).
   */
  matchingScreens(): any[] {
    const query = String(this.screenQuery ?? '').toLowerCase();
    if (query === '') {
      return this.screens;
    }
    return this.screens.filter(device =>
      Object.keys(device).some(key => String(device[key]).toLowerCase().indexOf(query) !== -1)
    );
  }
}

/**
 * Opens the screen-size dialog in a large modal (AngularJS
 * $modal.open({ template: '<client-ppi></client-ppi>', size: 'lg' })):
 *
 *   constructor(private clientPpiModal: ClientPpiModalService) {}
 *   ...
 *   if (getClientPpi() === undefined) { this.clientPpiModal.open(); }
 */
@Injectable({
  providedIn: 'root'
})
export class ClientPpiModalService {
  constructor(
    private modal: StaticModalService,
    private appRef: ApplicationRef,
    private injector: EnvironmentInjector
  ) {}

  open(): void {
    const close = this.modal.openHtml('<app-client-ppi></app-client-ppi>', 'lg');
    const hosts = document.querySelectorAll('.modal .modal-content > app-client-ppi');
    const host = hosts[hosts.length - 1];

    if (!host) {
      return;
    }

    // The modal service shows plain HTML; the dialog is an Angular component,
    // started here on the element the modal holds for it.
    const dialog = createComponent(ClientPpiComponent, {
      environmentInjector: this.injector,
      hostElement: host
    });
    dialog.instance.close = close;
    this.appRef.attachView(dialog.hostView);
    dialog.changeDetectorRef.detectChanges();

    // However the modal is closed (its buttons, Escape, a click beside it),
    // the component goes with it.
    const observer = new MutationObserver(() => {
      if (!host.isConnected) {
        observer.disconnect();
        dialog.destroy();
      }
    });
    observer.observe(document.body, { childList: true });
  }
}
