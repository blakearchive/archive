import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { TooltipDirective } from '../directives/tooltip.directive';

/** The 100 DPI / 300 DPI switch under the banner (AngularJS <dpi>). */
@Component({
  selector: 'app-dpi',
  standalone: true,
  imports: [TooltipDirective],
  template: `
    <div class="btn-group" style="position:absolute;right:0">
      <button tooltip="For viewing on computer." tooltip-placement="bottom" style="margin-left:-1px;line-height:0.5;border-radius:0px;height:21px" [class.active]="dpivalue == '100'" class="btn btn-gr-selection" (click)="reloadWith100or300('100')" [attr.aria-pressed]="dpivalue == '100'">
        <span class="gr-abbreviation" style="height:21px;font-size:14px">100 DPI</span>
        <span class="gr-title">View 100dpi images instead of 300dpi</span>
      </button>
      <button tooltip="For projection purposes. Performance might be slightly reduced." tooltip-placement="left" style="margin-left:-1px;line-height:0.5;border-radius:0px;height:21px" [class.active]="dpivalue == '300'" class="btn btn-gr-selection" (click)="reloadWith100or300('300')" [attr.aria-pressed]="dpivalue == '300'">
        <span class="gr-abbreviation" style="height:21px;font-size:14px">300 DPI</span>
        <span class="gr-title">View 300dpi images instead of 100dpi</span>
      </button>
    </div>
  `
})
export class DpiComponent implements OnInit, OnDestroy {
  dpivalue = '100';

  private destroy$ = new Subject<void>();

  constructor(private appState: ApplicationStateService) {
    this.dpivalue = this.appState.getCurrentState().dpiValue;
  }

  ngOnInit(): void {
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.dpivalue = state.dpiValue));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  reloadWith100or300(dpiValue: '100' | '300'): void {
    this.appState.setDpiValue(dpiValue);
  }
}
