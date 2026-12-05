import { firstValueFrom } from 'rxjs';
import { CartStorageService } from './cart-storage.service';
import { LightboxService } from './lightbox.service';

/**
 * An in-memory stand-in for one store of the database, with the few Dexie
 * table methods the service uses. Every request settles a little later, like
 * a real one; `delay` makes writes slow, to check that reads wait for them.
 */
class FakeTable {
  rows = new Map<number, any>();
  nextId = 1;
  fail = false;

  constructor(private autoIncrement: boolean, private delay = 0) {}

  private later<T>(work: () => T): Promise<T> {
    return new Promise((resolve, reject) => setTimeout(() => {
      if (this.fail) {
        reject(new Error('no database'));
      } else {
        resolve(work());
      }
    }, this.delay));
  }

  put(value: any): Promise<number> {
    return this.later(() => {
      if (value.id === undefined && this.autoIncrement) {
        value.id = this.nextId++;
      }
      this.rows.set(value.id, value);
      return value.id;
    });
  }

  get(key: number): Promise<any> {
    return Promise.resolve(this.rows.get(key));
  }

  toArray(): Promise<any[]> {
    return Promise.resolve([...this.rows.values()]);
  }

  clear(): Promise<void> {
    return this.later(() => this.rows.clear());
  }
}

class TestLightboxService extends LightboxService {
  tables: { [name: string]: FakeTable } = {
    cartItems: new FakeTable(true, 20),
    imageToCrop: new FakeTable(false),
    croppedImage: new FakeTable(false)
  };

  protected override table(storeName: string): any {
    return this.tables[storeName];
  }
}

describe('LightboxService', () => {
  let cartStorage: CartStorageService;
  let service: TestLightboxService;
  let published: any[][];

  const thel = { url: '/images/thel.b.p2.300.jpg', title: 'The Book of Thel', caption: 'Copy B, Object 2' };
  const urizen = { url: '/images/urizen.a.p1.300.jpg', title: 'The First Book of Urizen', caption: 'Copy A, Object 1' };

  beforeEach(() => {
    (window.localStorage.setItem as jest.Mock).mockClear();
    cartStorage = new CartStorageService();
    service = new TestLightboxService(cartStorage);
    published = [];
    cartStorage.cartItems$.subscribe(items => published.push(items));
  });

  it('adds an item, signals the other windows and emits the new contents', async () => {
    const items = await firstValueFrom(service.addToCart(thel));

    expect(items).toEqual([{ ...thel, id: 1 }]);
    expect(window.localStorage.setItem).toHaveBeenCalledWith('cart-item-added', '1');
    // the caller's object is left alone: the database gets a copy
    expect('id' in thel).toBe(false);
  });

  it('adds without being subscribed to, and a list asked for straight afterwards includes the item', async () => {
    service.addToCart(thel);
    service.addToCart(urizen);
    const items = await firstValueFrom(service.listCartItems());

    expect(items.map(item => item.caption)).toEqual(['Copy B, Object 2', 'Copy A, Object 1']);
  });

  it('publishes what it reads for the counter in the banner', async () => {
    expect(published).toEqual([[]]);

    service.addToCart(thel);
    await firstValueFrom(service.listCartItems());
    expect(published[published.length - 1].length).toBe(1);

    service.clearCart();
    const items = await firstValueFrom(service.listCartItems());
    expect(items).toEqual([]);
    expect(published[published.length - 1]).toEqual([]);
  });

  it('empties the lightbox', async () => {
    await firstValueFrom(service.addToCart(thel));
    expect(await firstValueFrom(service.clearCart())).toEqual([]);
    expect(service.tables['cartItems'].rows.size).toBe(0);
  });

  it('finds one item by its id', async () => {
    await firstValueFrom(service.addToCart(thel));
    await firstValueFrom(service.addToCart(urizen));

    expect((await firstValueFrom(service.getCartItem(2)))?.title).toBe('The First Book of Urizen');
    expect(await firstValueFrom(service.getCartItem(7))).toBeUndefined();
  });

  it('keeps one image to crop, under id 1', async () => {
    await firstValueFrom(service.setImageToCrop({ url: '/images/a.jpg', fullCaption: 'A: one' }));
    await firstValueFrom(service.setImageToCrop({ url: '/images/b.jpg', fullCaption: 'B: two' }));

    expect(await firstValueFrom(service.getImageToCrop())).toEqual({ id: 1, url: '/images/b.jpg', fullCaption: 'B: two' });
    expect(service.tables['imageToCrop'].rows.size).toBe(1);
  });

  it('stores the cropped image and then closes the cropper window', async () => {
    const cropperWindow = { close: jest.fn() } as any;

    const stored = service.setCroppedImage({ url: 'data:image/png;base64,AAAA', fullCaption: 'A: one' }, cropperWindow);
    expect(cropperWindow.close).not.toHaveBeenCalled();
    await firstValueFrom(stored, { defaultValue: undefined });

    expect(cropperWindow.close).toHaveBeenCalledTimes(1);
    expect(await firstValueFrom(service.getCroppedImage())).toEqual({ id: 1, url: 'data:image/png;base64,AAAA', fullCaption: 'A: one' });
  });

  it('says so when the cropped image cannot be stored, and leaves the cropper window open', async () => {
    const cropperWindow = { close: jest.fn() } as any;
    const alert = jest.spyOn(window, 'alert').mockImplementation(() => undefined);
    service.tables['croppedImage'].fail = true;

    await firstValueFrom(service.setCroppedImage({ url: 'data:image/png;base64,AAAA' }, cropperWindow), { defaultValue: undefined });

    expect(alert).toHaveBeenCalledWith('failed');
    expect(cropperWindow.close).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it('has nothing cropped to begin with', async () => {
    expect(await firstValueFrom(service.getCroppedImage())).toBeUndefined();
    expect(await firstValueFrom(service.getImageToCrop())).toBeUndefined();
  });

  it('reports a failed request to whoever subscribed, and carries on afterwards', async () => {
    service.tables['cartItems'].fail = true;
    const failure = await firstValueFrom(service.addToCart(thel)).then(() => null, error => error);
    expect(failure?.message).toBe('no database');

    service.tables['cartItems'].fail = false;
    expect((await firstValueFrom(service.addToCart(thel))).length).toBe(1);
  });
});
