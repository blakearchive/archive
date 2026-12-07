import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, SecurityContext, ViewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { fabric } from 'fabric';
import { TooltipDirective } from '../directives/tooltip.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { LightboxService } from '../services/lightbox.service';
import { StaticModalService } from '../services/static-modal.service';
import { readLightboxFile } from '../services/lightbox-file';

/**
 * The lightbox (/lightbox, AngularJS LightboxController), which opens in a
 * window of its own from the counter in the banner. The images the visitor
 * collected with "Add To Lightbox" are laid out on one large canvas, where
 * they can be dragged, resized and rotated to compare them. The buttons in the
 * banner crop the selected image (in the cropper window), remove it, save the
 * arrangement to a file and load it again.
 *
 * The canvas is a fabric.js canvas. AngularJS reached it through the
 * angular-fabric library (js/angular-fabric: the `fabric` directive on the
 * <canvas> and the Fabric, FabricCanvas and FabricDirtyStatus services), most
 * of which is about editing text and shapes. What the lightbox used of it is
 * in createCanvas() below.
 *
 * The window is told about new images by the other windows through
 * localStorage (see LightboxService). Removing an image here only takes it off
 * the canvas; the collection itself is emptied with the X in the main window's
 * banner. Like the AngularJS page, the canvas takes the size the window has
 * when the page loads and keeps it.
 */
@Component({
  selector: 'app-lightbox',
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
					<span style="margin-left:15px" class="name">The William Blake Archive</span>
					<span class="sig" ></span></a>

			</div>

			<div class="collapse navbar-collapse" style="text-align: center">
					<!-- Center Title -->
					<div class="object-view-menu hidden-xs hidden-sm" style="padding-right:15px">
							<span class="worktitle" style="padding: 19px;">
									<span>
											<a style="color:white;">Lightbox</a>

									</span>
							</span>

					</div>
					<!--light box ui "buttons" -->
					<ul class="nav nav-pills navbar-right" style="position:absolute;right:1px;top:6px;padding-right:15px;">
						<li tooltip="Crop the selected image" tooltip-placement="bottom" class="black-tooltip-arrow"><a href="#" id="lb-crop-btn" #cropButton class="btn btn-lbox" (click)="cropButtonClicked()" role="button" a11yPressable aria-label="Crop the selected image"><span class="glyphicon glyphicon-pencil" aria-hidden="true"></span></a></li>
						<li tooltip="Remove the selected image" tooltip-placement="bottom" class="black-tooltip-arrow"><a href="#" id="lb-trash-btn" #trashButton class="btn btn-lbox" (click)="trashButtonClicked()" role="button" a11yPressable aria-label="Remove the selected image"><span class="glyphicon glyphicon-trash" aria-hidden="true"></span></a></li>
						<li tooltip="Save the lightbox session (best used with Safari or Firefox)" tooltip-placement="bottom" class="black-tooltip-arrow"><a href="#" id="lb-save-btn" class="btn btn-lbox" (click)="saveButtonClicked()" role="button" a11yPressable aria-label="Save the lightbox session"><span class="glyphicon glyphicon-save" aria-hidden="true"></span></a></li>
						<li tooltip="Restore a lightbox session" tooltip-placement="bottom" class="black-tooltip-arrow"><a href="#" id="lb-load-btn" class="btn btn-lbox" (click)="loadButtonClicked()" role="button" a11yPressable aria-label="Restore a lightbox session"><span class="glyphicon glyphicon-open" aria-hidden="true"></span></a></li>
						<li>
						<button id="lb-help" tooltip="Help" tooltip-placement="bottom" style="background-color:rgb(61, 61, 60); color:#e9bc47; margin-top: 2px; height: 35px; width: 46px;" 		class="btn btn-gr-selection black-tooltip-arrow" (click)="helpButtonClicked()" aria-label="Help" aria-haspopup="dialog">
            					<span class="gr-abbreviation">?</span>
        				</button>
        				</li>
					</ul>
			</div>
	</div>
</nav>
<div class='fabric-container' [attr.style]="'top:40;'">
	<canvas id="lightbox" #canvasElement fabric='fabric' role="img" aria-label="Lightbox: the collected images, to arrange with a mouse"></canvas>
</div>
<div id="loader" style="display:none">
	<input name="Load" id="loadfile" #loadFile type="file" (change)="loadFileSelected()"/>
</div>
<div id="caption" #caption style="text-align:center;position:fixed;bottom:0px;width:100%;background-color:black;color:white;">

</div>
<a style="display:none" id="saver" #saver></a>
`
})
export class LightboxComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvasElement') private canvasElement!: ElementRef<HTMLCanvasElement>;
  @ViewChild('cropButton') private cropButton!: ElementRef<HTMLElement>;
  @ViewChild('trashButton') private trashButton!: ElementRef<HTMLElement>;
  @ViewChild('loadFile') private loadFile!: ElementRef<HTMLInputElement>;
  @ViewChild('caption') private caption!: ElementRef<HTMLElement>;
  @ViewChild('saver') private saver!: ElementRef<HTMLAnchorElement>;

  /** The fabric.js canvas. */
  canvas: any;

  /** The height of the tallest image laid out so far; a row of images is this high. */
  maxHeight = 0;

  /** The image under the mouse, whose caption is showing. */
  focusedImage: any = null;

  /** The visitor has selected or changed something since the page loaded. */
  private dirty = false;

  constructor(
    private lightbox: LightboxService,
    private modal: StaticModalService,
    private sanitizer: DomSanitizer,
    private zone: NgZone
  ) {}

  ngAfterViewInit(): void {
    // fabric listens to every movement of the mouse over the canvas. Nothing
    // it does changes what Angular displays (the buttons and the caption are
    // updated directly, as AngularJS did), so it is kept out of Angular's zone.
    this.zone.runOutsideAngular(() => this.createCanvas());
    this.init();
  }

  ngOnDestroy(): void {
    window.removeEventListener('storage', this.onStorage, false);
    window.onbeforeunload = null;
    this.canvas?.dispose();
  }

  /**
   * Turns the <canvas> into a fabric canvas, set up as angular-fabric set it
   * up for the lightbox: a white canvas the size of the window, on which only
   * single objects can be selected.
   */
  private createCanvas(): void {
    // angular-fabric FabricCanvas.createCanvas(): the element gets a new id.
    const element = this.canvasElement.nativeElement;
    element.id = 'fabric-canvas-' + Math.floor(Math.random() * 10000);
    const canvas = this.canvas = new fabric.Canvas(element);

    // angular-fabric Fabric.init().
    canvas.setBackgroundColor('#ffffff');
    canvas.selection = false; // no selecting several objects by dragging a box around them

    // The handles on a selected object.
    fabric.Object.prototype.transparentCorners = false;
    fabric.Object.prototype.rotatingPointOffset = 25;
    fabric.Object.prototype.padding = 0;

    // The mouse's position is worked out from where the canvas is on the
    // page, which changes when the page is scrolled.
    canvas.on('after:render', () => canvas.calcOffset());

    // Once the visitor has selected or changed something, leaving the page
    // asks first (angular-fabric FabricDirtyStatus).
    canvas.on('object:selected', () => setTimeout(() => (this.dirty = true)));
    canvas.on('object:modified', () => setTimeout(() => (this.dirty = true)));
    window.onbeforeunload = () => {
      if (this.dirty) {
        return "Oops! You have unsaved changes.\n\nPlease save before leaving so you don't lose any work.";
      }
      return undefined;
    };

    // Initial canvas size is the window size.
    canvas.originalWidth = window.innerWidth;
    canvas.setWidth(window.innerWidth);
    canvas.originalHeight = window.innerHeight;
    canvas.setHeight(window.innerHeight);
    canvas.calcOffset();
    canvas.renderAll();

    canvas.on('object:selected', () => this.handleObjectSelected());
    canvas.on('mouse:up', () => this.handleCanvasClicked());
    canvas.on('mouse:over', (evt: any) => this.handleMouseOver(evt));
    canvas.on('mouse:out', (evt: any) => this.handleMouseOut(evt));
  }

  /** Starts listening to the other windows and puts the collected images on the canvas. */
  private init(): void {
    window.addEventListener('storage', this.onStorage, false);

    this.lightbox.listCartItems().subscribe(data => {
      let idx = 0;
      const cartLen = data.length;
      data.forEach(item => {
        this.addImageMyWay({
          imageIdx: idx++,
          imageURL: item.url,
          imageCaption: item.title + ': ' + item.caption,
          cartLen: cartLen
        });
      });
    });
  }

  /**
   * The other windows report what they have done by setting a value in
   * localStorage (the 'storage' event is only sent to the other windows of
   * the site, not to the one that set the value).
   */
  private onStorage = (e: StorageEvent): void => {
    if (e.key == 'cart-item-added') {
      if (e.newValue != null) {
        // An image was added in the main window: it is the last in the list.
        this.lightbox.listCartItems().subscribe(data => {
          const item = data[data.length - 1];
          if (item) {
            this.addImageOnTheFly({
              imageURL: item.url,
              imageCaption: item.title + ': ' + item.caption
            });
          }
        });
      }
    } else if (e.key == 'image-cropped-indicator') {
      if (e.newValue != e.oldValue) {
        // The cropper window has stored its result.
        this.lightbox.getCroppedImage().subscribe(cropped => {
          if (cropped) {
            this.addImageOnTheFly({
              imageURL: cropped.url,
              imageCaption: cropped.fullCaption
            });
          }
        });
      }
    }
  };

  // ===================================================================
  // Loading images onto the canvas
  // ===================================================================

  /** The width images are given when the page loads: up to four fill the window, with room for one more. */
  determineLoadingWidth(itemsCount: number, containerWidth: number): number {
    let divisor = 4;
    if (itemsCount <= 4) divisor = itemsCount;
    if (divisor < 1) divisor = 1;
    return containerWidth / (divisor + 1);
  }

  /**
   * Adds one of the collected images when the page loads, placing it by its
   * position in the list: rows of five, side by side. A row is as high as the
   * tallest image that has arrived so far (the images arrive in any order).
   */
  addImageMyWay(options: { imageIdx: number; imageURL: string; imageCaption: string; cartLen: number }): void {
    const sensibleWidth = Math.floor(this.determineLoadingWidth(options.cartLen, window.innerWidth));

    this.zone.runOutsideAngular(() => {
      fabric.Image.fromURL(options.imageURL, (image: any) => {
        const scale = sensibleWidth / image.width;
        const scaledHeight = image.height * scale;

        if (scaledHeight > this.maxHeight) {
          // the next row is governed as a multiple of the scaled max height
          this.maxHeight = scaledHeight;
        }
        const rowNum = Math.floor(options.imageIdx / 5);
        const colNum = options.imageIdx % 5;

        image.top = this.maxHeight * rowNum;
        image.left = sensibleWidth * colNum;
        image.scaleToWidth(sensibleWidth);
        image.lockUniScaling = true; // resizing keeps the image's proportions

        this.canvas.add(image.set({ alt: options.imageCaption }));
      });
    });
  }

  /** Adds an image that arrives while the lightbox is open (just added, or just cropped): top left, on top of the others. */
  addImageOnTheFly(options: { imageURL: string; imageCaption: string }): void {
    this.zone.runOutsideAngular(() => {
      fabric.Image.fromURL(options.imageURL, (image: any) => {
        const sensibleWidth = window.innerWidth / 3.5;
        const scale = sensibleWidth / image.width;
        const scaledHeight = image.height * scale;

        if (scaledHeight > this.maxHeight) {
          this.maxHeight = scaledHeight;
        }

        image.scaleToWidth(sensibleWidth);
        image.lockUniScaling = true;
        // As in AngularJS: an image that is not on a canvas yet cannot be
        // centred on it, so this leaves it at the top left.
        image.center();

        this.canvas.add(image.set({ alt: options.imageCaption }));
      });
    });
  }

  // ===================================================================
  // What happens on the canvas
  // ===================================================================

  /** An image was selected: the crop and remove buttons apply to it, and it comes to the front. */
  private handleObjectSelected(): void {
    const img = this.canvas.getActiveObject();
    if (img != null) {
      this.enableCropControls();
      img.bringToFront();
    }
  }

  /** A click that leaves nothing selected. */
  private handleCanvasClicked(): void {
    if (this.canvas.getActiveObject() == null) {
      this.disableCropControls();
    }
  }

  /** The caption of the image under the mouse is shown at the foot of the window. */
  private handleMouseOver(evt: any): void {
    const t = evt.target;
    if (t instanceof fabric.Image) {
      this.focusedImage = t;
      const caption = this.caption.nativeElement;
      // Captions come from the Archive's data and may contain markup (a
      // title in italics). They can also come from a file the visitor loads,
      // so anything that could run is removed.
      caption.innerHTML = this.sanitizer.sanitize(SecurityContext.HTML, (t as any).alt ?? '') || '';
      caption.style.display = 'block';
    }
  }

  private handleMouseOut(evt: any): void {
    if (evt.target instanceof fabric.Image) {
      this.focusedImage = null;
      this.caption.nativeElement.style.display = 'none';
    }
  }

  // Disabling the crop and remove buttons is a matter of Bootstrap's class.
  private disableCropControls(): void {
    this.cropButton.nativeElement.classList.add('disabled');
    this.trashButton.nativeElement.classList.add('disabled');
    this.cropButton.nativeElement.setAttribute('aria-disabled', 'true');
    this.trashButton.nativeElement.setAttribute('aria-disabled', 'true');
  }

  private enableCropControls(): void {
    this.cropButton.nativeElement.classList.remove('disabled');
    this.trashButton.nativeElement.classList.remove('disabled');
    this.cropButton.nativeElement.removeAttribute('aria-disabled');
    this.trashButton.nativeElement.removeAttribute('aria-disabled');
  }

  // ===================================================================
  // The buttons in the banner
  // ===================================================================

  /** Hands the selected image to the cropper, which opens in a window of its own. */
  cropButtonClicked(): void {
    const ao = this.canvas.getActiveObject();
    if (!ao) {
      return; // nothing is selected (the buttons only look disabled after the first click on the canvas)
    }

    this.lightbox.setImageToCrop({
      url: ao.getSrc(),
      fullCaption: ao.alt
    });

    // The cropper reads the image from the database; the last part of the address is not used.
    window.open('/cropper/crop', '_blank', 'toolbar=no,scrollbars=yes,resizable=yes,width=1200,height=800');
  }

  /** Takes the selected image off the canvas. It stays in the visitor's collection. */
  trashButtonClicked(): void {
    const ao = this.canvas.getActiveObject();
    if (!ao) {
      return;
    }
    ao.remove();
    this.disableCropControls();
  }

  helpButtonClicked(): void {
    this.modal.open('/static/html/help-lightbox.html');
  }

  /** Downloads the arrangement (the images, their places, sizes and captions) as lightbox.json. */
  saveButtonClicked(): void {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(this.canvas.toDatalessJSON(['alt'])));
    const dlAnchorElem = this.saver.nativeElement;
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', 'lightbox.json');
    dlAnchorElem.click();
  }

  /** Opens the browser's file dialog, through the hidden file input; loadFileSelected() follows. */
  loadButtonClicked(): void {
    this.loadFile.nativeElement.click();
  }

  /** Replaces what is on the canvas with the arrangement in the chosen file. */
  loadFileSelected(): void {
    const file = this.loadFile.nativeElement.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      // fabric would turn some strings of the file (clipTo, a pattern's
      // source) into script and run it, and the file may come from anyone:
      // fabric gets the images and canvas colour rebuilt from plain values
      // (see lightbox-file.ts). A file that is not a lightbox file is ignored.
      const arrangement = readLightboxFile(reader.result);
      if (!arrangement) {
        return;
      }
      const canvas = this.canvas;
      this.zone.runOutsideAngular(() => {
        canvas.loadFromJSON(arrangement, canvas.renderAll.bind(canvas), (o: any, object: any) => {
          // fabric calls this with no object for an image it could not load
          // (its address no longer answers, or it is not an image). Setting
          // the property on nothing raised an error that stopped fabric half
          // way: none of the file's images were shown. Now that image is left
          // out and the others are placed.
          if (object) {
            object.lockUniScaling = true;
          }
        });
      });
    }, false);
    reader.readAsText(file);
  }
}
