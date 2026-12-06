import { Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { TooltipDirective } from '../directives/tooltip.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { LightboxService } from '../services/lightbox.service';

/**
 * The cropper (/cropper/crop, AngularJS CropperController): a window the
 * lightbox opens for the image selected there. The visitor moves and zooms the
 * image under a crop box, and the button in the banner hands the part inside
 * the box back to the lightbox and closes the window.
 *
 * The image and its caption do not come from the address (its last part is
 * not used) but from the database, where the lightbox left them, and the
 * result goes back the same way (see LightboxService).
 *
 * The cropping itself is done by Cropper.js, which is not part of the
 * application's bundle: html/lightbox.html, the page this window is served
 * with, loads it and its stylesheet.
 */
@Component({
  selector: 'app-cropper',
  standalone: true,
  imports: [TooltipDirective, PressableDirective],
  // The template is the AngularJS one, white space included.
  preserveWhitespaces: true,
  template: `<nav class="navbar navbar-default navbar-fixed-top">
	<div class="container-fluid site-header-container">
			<!-- Brand and toggle get grouped for better mobile display -->
			<div class="navbar-header">
					<button type="button" class="navbar-toggle collapsed" data-toggle="collapse" data-target="#bs-example-navbar-collapse-1" aria-expanded="false">
							<span class="sr-only">Toggle navigation</span>
							<span class="icon-bar"></span>
							<span class="icon-bar"></span>
							<span class="icon-bar"></span>
					</button>
					<a class="navbar-brand" href="https://www.blakearchive.org" target="_blank">
						<span style="margin-left:15px" class="name">The William Blake Archive</span><span class="sig"></span></a>

			</div>

			<div class="collapse navbar-collapse" style="text-align: center">
					<!-- Center Title -->
					<div class="object-view-menu hidden-xs hidden-sm" style="padding-right:15px">
							<span class="worktitle" style="padding: 19px;">
									<span>
											<a style="color:white;">Lightbox: Crop</a>
									</span>
							</span>
					</div>
					<!--light box ui "buttons" -->
					<ul class="nav nav-pills navbar-right" style="position:absolute;right:1px;top:6px;padding-right:15px;">
						<li tooltip="Execute the crop" tooltip-placement="left"><a href="#"  id="lb-crop-btn" class="btn btn-lbox black-tooltip-arrow" (click)="cropButtonClicked()" role="button" a11yPressable aria-label="Execute the crop">
              <span class="glyphicon glyphicon-pencil" aria-hidden="true"></span>
            </a></li>

					</ul>

			</div>
	</div>
</nav>

<div id="cropper" class="cropper-container" style="height:800px;">
  <img id="image" #image [attr.src]="imageToCrop" [attr.alt]="imageToCrop ? 'Image to crop' : null" (load)="init()">
</div>
`
})
export class CropperComponent implements OnInit, OnDestroy {
  @ViewChild('image') private imageElement!: ElementRef<HTMLImageElement>;

  /** The Cropper.js object, once the image has loaded. */
  cropper: any;

  /** The address of the image to crop (a data: URL when it is itself the result of a crop). */
  imageToCrop: string | null = null;
  imageToCropCaption: string | undefined;

  constructor(
    private lightbox: LightboxService,
    private zone: NgZone
  ) {}

  ngOnInit(): void {
    this.lightbox.getImageToCrop().subscribe(imageToCrop => {
      if (!imageToCrop) {
        return; // the window was not opened from the lightbox
      }
      this.imageToCrop = imageToCrop.url;
      this.imageToCropCaption = imageToCrop.fullCaption;
    });
  }

  ngOnDestroy(): void {
    this.cropper?.destroy();
  }

  /**
   * Starts Cropper.js on the image, which can only be done once the image
   * has loaded.
   */
  init(): void {
    const Cropper = (window as any).Cropper;
    if (this.cropper) {
      return;
    }
    if (!Cropper) {
      console.error('Cropper.js is not loaded (see html/lightbox.html): the image cannot be cropped.');
      return;
    }

    // Cropper.js follows the mouse; nothing it does changes what Angular displays.
    this.zone.runOutsideAngular(() => {
      this.cropper = new Cropper(this.imageElement.nativeElement, {
        viewMode: 0,
        autoCropArea: .4,
        ratio: 1.0,
        checkOrientation: false,
        dragMode: 'move', /* crop/move/none - double click to switch on the fly */
        zoom: (e: any) => {
          // prevent zooming past 1.0 ratio... i.e.: image's natural size
          if (e.detail.ratio > 1.0) {
            this.cropper.zoomTo(1.0);
            e.preventDefault();
          }
        }
      });
    });
  }

  /** Hands the part of the image inside the crop box to the lightbox. */
  cropButtonClicked(): void {
    if (!this.cropper) {
      return; // the image has not loaded yet
    }

    const croppedImage = {
      id: 1,
      fullCaption: this.imageToCropCaption,
      url: this.cropper.getCroppedCanvas().toDataURL()
    };

    // Stored in the database, after which this window closes ...
    this.lightbox.setCroppedImage(croppedImage, window);
    // ... and the lightbox window is told to fetch it from there.
    window.localStorage.setItem('image-cropped-indicator', String(Date.now()));
  }
}
