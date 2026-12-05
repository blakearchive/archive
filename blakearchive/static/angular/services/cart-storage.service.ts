import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';

/**
 * One image a visitor has put in the lightbox ("Add To Lightbox"): the URL of
 * the image and the two halves of its caption. `id` is given by the database
 * (see LightboxService).
 */
export interface CartItem {
  id?: number;
  url?: string;
  title?: string;
  caption?: string;
  [key: string]: any;
}

/**
 * AngularJS CartStorageService (services/cartStorage.js): the first home of
 * the lightbox's contents, a list kept in the browser's localStorage under
 * 'cart-items-angularjs'. The lightbox moved to IndexedDB (LightboxService)
 * and nothing in the application calls the methods below any more, in the
 * AngularJS application either; they are kept as they were, with Observables
 * where AngularJS returned promises.
 *
 * What is still in use here is `cartItems$`: the banner's lightbox counter
 * shows the length of this list, and LightboxService publishes the contents of
 * the database on it every time it reads them.
 */
@Injectable({
  providedIn: 'root'
})
export class CartStorageService {
  private readonly STORAGE_ID = 'cart-items-angularjs';

  private cartItemsSubject = new BehaviorSubject<CartItem[]>([]);

  /** The lightbox's contents as LightboxService last read them from the database. */
  cartItems$: Observable<CartItem[]> = this.cartItemsSubject.asObservable();

  /** Called by LightboxService with what it has just read from the database. */
  publish(items: CartItem[]): void {
    this.cartItemsSubject.next(items || []);
  }

  // The localStorage list (AngularJS 'localStorage' factory), not used any more.

  cartItems: CartItem[] = this._getFromLocalStorage();

  _getFromLocalStorage(): CartItem[] {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_ID) || '[]');
    } catch (error) {
      // No localStorage (private browsing in old browsers) or not JSON.
      return [];
    }
  }

  _saveToLocalStorage(cartItems: CartItem[]): void {
    localStorage.setItem(this.STORAGE_ID, JSON.stringify(cartItems));
  }

  clearCart(): Observable<CartItem[]> {
    this.cartItems = [];
    this._saveToLocalStorage(this.cartItems);
    return of(this.cartItems);
  }

  delete(cartItem: CartItem): Observable<CartItem[]> {
    this.cartItems.splice(this.cartItems.indexOf(cartItem), 1);
    this._saveToLocalStorage(this.cartItems);
    return of(this.cartItems);
  }

  get(): Observable<CartItem[]> {
    this.reload();
    return of(this.cartItems);
  }

  insert(cartItem: CartItem): Observable<CartItem[]> {
    this.cartItems.push(cartItem);
    this._saveToLocalStorage(this.cartItems);
    return of(this.cartItems);
  }

  put(cartItem: CartItem, index: number): Observable<CartItem[]> {
    this.cartItems[index] = cartItem;
    this._saveToLocalStorage(this.cartItems);
    return of(this.cartItems);
  }

  /** The number of items in the list. */
  count(): Observable<number> {
    this.reload();
    return of(this.cartItems.length);
  }

  /** Reads the stored list into the same array (angular.copy(source, destination)). */
  private reload(): void {
    this.cartItems.splice(0, this.cartItems.length, ...this._getFromLocalStorage());
  }
}
