import { Injectable } from '@angular/core';
import Dexie from 'dexie';
import { Observable, from } from 'rxjs';
import { CartItem, CartStorageService } from './cart-storage.service';

export type { CartItem } from './cart-storage.service';

/** The image handed from the lightbox to the cropper, and the cropped one handed back. */
export interface LightboxImage {
  id?: number;
  /** An address of an image, or the image itself as a data: URL (a cropped one). */
  url: string;
  /** "<title>: <caption>", shown at the foot of the lightbox when the mouse is over the image. */
  fullCaption?: string;
}

/**
 * The lightbox's storage (AngularJS lightbox_service). The images a visitor
 * collects with "Add To Lightbox" are kept in the browser, in the IndexedDB
 * database 'lightbox_db', so that the main window, the lightbox window and the
 * cropper window (three separate pages) all see them, and so that they are
 * still there on the next visit:
 *
 *   cartItems     the collected images: { id, url, title, caption }
 *   imageToCrop   one row (id 1): the image the lightbox sends to the cropper
 *   croppedImage  one row (id 1): what the cropper sends back
 *
 * The database name, the stores and their keys are those of the AngularJS
 * application (ngDexieProvider configuration in index.js): do not change them,
 * or visitors lose what they have saved.
 *
 * IndexedDB does not tell other windows about changes, so the windows signal
 * each other through localStorage, which does (the 'storage' event):
 * 'cart-item-added' when an image is added, 'image-cropped-indicator' when the
 * cropper has stored its result. The lightbox window listens for both.
 *
 * Every method starts its work when it is called, subscribed to or not, and
 * returns an Observable that emits once, when the work is done, and completes.
 * A read waits for the writes requested before it, so
 *   addToCart(item); listCartItems().subscribe(...)
 * lists the new item.
 */
@Injectable({
  providedIn: 'root'
})
export class LightboxService {
  private database: Dexie | null = null;

  /** Settles when the last requested write has finished, whether it worked or not. */
  private writes: Promise<any> = Promise.resolve();

  constructor(private cartStorage: CartStorageService) {}

  /**
   * Adds an image to the lightbox and tells the lightbox window, if one is
   * open, to show it. Emits the lightbox's contents, the new item included.
   */
  addToCart(cartItem: CartItem): Observable<CartItem[]> {
    const added = this.write<number>(() => this.table('cartItems').put({ ...cartItem }))
      .then(id => {
        // The value only has to differ from the last one for the other
        // windows to be told; the lightbox reads the item from the database.
        window.localStorage.setItem('cart-item-added', String(id));
        return this.readCartItems();
      });
    return this.started(added);
  }

  getCartItem(index: number): Observable<CartItem | undefined> {
    return this.started(this.read(() => this.table('cartItems').get(index)));
  }

  /** Empties the lightbox. Emits the (empty) list. */
  clearCart(): Observable<CartItem[]> {
    return this.started(this.write(() => this.table('cartItems').clear()).then(() => [] as CartItem[]));
  }

  /** The lightbox's contents, in the order they were added. */
  listCartItems(): Observable<CartItem[]> {
    return this.started(this.writes.then(() => this.readCartItems()));
  }

  setImageToCrop(imgToCrop: LightboxImage): Observable<void> {
    imgToCrop.id = 1;
    return this.started(this.write(() => this.table('imageToCrop').put({ ...imgToCrop })).then(() => undefined));
  }

  getImageToCrop(): Observable<LightboxImage | undefined> {
    return this.started(this.read(() => this.table('imageToCrop').get(1)));
  }

  /**
   * Stores the cropper's result. The cropper passes its own window, which is
   * closed once the image is safely in the database.
   */
  setCroppedImage(cropped: LightboxImage, windw?: Window): Observable<void> {
    cropped.id = 1;
    const stored = this.write(() => this.table('croppedImage').put({ ...cropped })).then(
      () => {
        if (windw) {
          windw.close();
        }
      },
      () => {
        alert('failed');
      }
    );
    return this.started(stored);
  }

  getCroppedImage(): Observable<LightboxImage | undefined> {
    return this.started(this.read<LightboxImage[]>(() => this.table('croppedImage').toArray()).then(data => data[0]));
  }

  /** The Dexie database itself. */
  getDb(): Dexie {
    if (!this.database) {
      const db = new Dexie('lightbox_db');
      db.version(1).stores({
        cartItems: '++id,url,title,caption',
        imageToCrop: 'id,url,fullCaption',
        croppedImage: 'id,url,fullCaption'
      });
      this.database = db;
    }
    return this.database;
  }

  /** One of the database's stores. */
  protected table(storeName: string): any {
    return this.getDb().table(storeName);
  }

  private readCartItems(): Promise<CartItem[]> {
    return this.read<CartItem[]>(() => this.table('cartItems').toArray()).then(items => {
      this.cartStorage.publish(items);
      return items;
    });
  }

  /**
   * Runs a database request and returns its result as an ordinary Promise.
   * Dexie has a Promise class of its own, which settles outside Angular's
   * zone; whoever waits on the ordinary one is called inside it, so the page
   * is updated afterwards.
   */
  private read<T>(request: () => any): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      try {
        request().then(resolve, reject);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * A request that changes the database. It is made at once (the database
   * keeps requests in the order they were made, also between windows); the
   * reads asked for after it wait until it has finished.
   */
  private write<T>(request: () => any): Promise<T> {
    const done = this.read<T>(request);
    const settled = done.catch(() => undefined);
    this.writes = this.writes.then(() => settled);
    return done;
  }

  /**
   * The Observable for work that is already under way. A failure nobody has
   * subscribed to is still reported in the console, as the AngularJS
   * application's catch-all database error handler did.
   */
  private started<T>(work: Promise<T>): Observable<T> {
    work.catch(error => console.log('db error err=' + error));
    return from(work);
  }
}
