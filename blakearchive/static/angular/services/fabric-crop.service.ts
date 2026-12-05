import { Injectable } from '@angular/core';
import { fabric } from 'fabric';

/**
 * AngularJS FabricCrop (services/fabricCrop.js): an early attempt at cropping
 * an image inside the lightbox's own canvas, by drawing a box over it. It was
 * abandoned for the separate cropper window (CropperComponent); its own header
 * said "not being used", its module was never loaded by the application, and
 * nothing uses it here either. It is carried over as it was, unfinished parts
 * included, so that the idea is not lost:
 *
 *   const crop = fabricCropService.create({ fabric: { canvas } });
 *
 * puts four icons on the canvas (crop, remove, accept, cancel) and, in crop
 * mode, lets the visitor draw the crop box with the mouse. Only the crop icon
 * does anything.
 */
@Injectable({
  providedIn: 'root'
})
export class FabricCropService {
  create(options: any = {}): any {
    const spacing = 28;

    const self: any = {
      fabric: {},               // the object holding the canvas ({ canvas }): pass it in
      isCropMode: false,        // are we in crop mode?
      cropObject: null,         // the object currently being cropped
      cropBoxIsDrawn: false,    // the crop box has been drawn?
      cropBoxIsDrawing: false,  // the crop box is being drawn?
      cropBox: null,            // fabric.Rect representing the cropping box
      mouseDown: null,          // tracks the mouse during crop box sizing
      removeIcon: null,         // icon for removing an image
      cropIcon: null,           // icon to toggle crop mode
      acceptIcon: null,         // icon to start the crop procedure
      cancelIcon: null,         // icon to cancel the crop procedure
      boundingBox: null,        // bounding box of the canvas: a DOMRect
      ...options
    };

    /** Adds one of the control "buttons" to the canvas. */
    const addIcon = (url: string, left: number, size: number | null, onMouseDown: () => void) => {
      fabric.Image.fromURL(url, (oImg: any) => {
        oImg.visible = true;
        oImg.selectable = false;
        if (size) {
          oImg.width = size;
          oImg.height = size;
        }
        oImg.left = left;
        oImg.on('mousedown', onMouseDown);
        self.fabric.canvas.add(oImg);
      });
    };

    self.init = () => {
      if (self.boundingBox == null) {
        self.boundingBox = { top: 0, left: 0 };
      }

      // The crop box, hidden until the visitor starts to draw it.
      self.cropBox = new fabric.Rect({
        fill: 'transparent',
        stroke: '#29f',
        strokeWidth: 3,
        selectable: true,
        visible: false
      });
      self.fabric.canvas.add(self.cropBox);

      addIcon('/icon/crop-symbol.png', spacing * 2, null, () => {
        if (!self.isCropMode) {
          self.enterCropMode();
        } else {
          self.exitCropMode();
        }
      });
      addIcon('/icon/dustbin.png', spacing * 3, null, () => console.log('yay! remove was clicked!'));
      addIcon('/icon/273-checkmark.png', 0, 22, () => console.log('yay! accept was clicked!'));
      addIcon('/icon/272-cross.png', spacing, 22, () => console.log('yay! cancel was clicked!'));

      self.fabric.canvas.on('mouse:down', self.handleMouseDown);
      self.fabric.canvas.on('mouse:move', self.handleMouseMove);
      self.fabric.canvas.on('mouse:up', self.handleMouseUp);
    };

    self.enterCropMode = () => {
      self.isCropMode = true;
      // The object to crop is the selected one ...
      self.cropObject = self.fabric.canvas.getActiveObject();
      // ... and while the box is drawn no image can be selected or moved.
      self.fabric.canvas.forEachObject((o: any) => {
        if (o instanceof fabric.Image && !self.isAnIcon(o)) {
          o.selectable = false;
        }
      });
      self.fabric.canvas.deactivateAllWithDispatch();
    };

    self.exitCropMode = () => {
      // As in AngularJS this sets `cropMode`, not `isCropMode`: once entered,
      // crop mode was never left.
      self.cropMode = false;
      self.fabric.canvas.forEachObject((o: any) => {
        if (o instanceof fabric.Image && !self.isAnIcon(o)) {
          o.selectable = true;
        }
      });
      self.fabric.canvas.setActiveObject(self.cropObject);
      self.cropObject = null;
    };

    // The control icons are images too; they are told apart from the
    // visitor's images by the "icon" in their description.
    self.isAnIcon = (o: any) => o.toString().match(/icon/g);

    self.handleMouseDown = (evt: any) => {
      self.mouseDown = evt;
      if (self.isCropMode && !self.cropBoxIsDrawn) {
        self.cropBoxIsDrawing = evt.e;

        self.cropBox.left = evt.e.pageX - self.boundingBox.left;
        self.cropBox.top = evt.e.pageY - self.boundingBox.top;
        self.cropBox.visible = true;
        self.cropBox.selectable = true;
        self.cropBox.lockRotation = true;
        self.fabric.canvas.bringToFront(self.cropBox);
        self.fabric.canvas.setActiveObject(self.cropBox);
        self.cropBoxIsDrawn = true;
      }
    };

    // While the mouse is down in crop mode the box follows it. Only dragging
    // from the top left to the bottom right is supported.
    self.handleMouseMove = (evt: any) => {
      if (self.isCropMode && self.cropBoxIsDrawing) {
        self.cropBox.width = evt.e.pageX - self.mouseDown.pageX;
        self.cropBox.height = evt.e.pageY - self.mouseDown.pageY;
        self.fabric.canvas.bringToFront(self.cropBox);
      }
    };

    self.handleMouseUp = () => {
      self.cropBoxIsDrawing = false;
    };

    self.init();
    return self;
  }
}
