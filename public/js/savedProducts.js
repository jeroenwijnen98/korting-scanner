// @ts-check
import { goneNotice, storesDownNotice } from './utils/checkSummary.js';

/**
 * @typedef {import('../../src/types.ts').SavedProduct} SavedProduct
 * @typedef {import('../../src/types.ts').Product} Product
 * @typedef {import('../../src/types.ts').StoreName} StoreName
 * @typedef {import('../../src/types.ts').CheckSummary} CheckSummary
 * @typedef {import('../../src/types.ts').BonusOverview} BonusOverview
 * @typedef {import('../../src/types.ts').OverviewProduct} OverviewProduct
 */

/**
 * The last bonus check as On sale shows it.
 * @typedef {object} ListBonusOverview
 * @property {OverviewProduct[]} bonusProducts
 * @property {{ storesDown: string | null, gone: string | null }} notices the
 *   check's stores-down notice and gone notice (see checkSummary.js); null
 *   when no store was down, or nothing gone
 */

/**
 * What `POST /api/products` takes: a saved product before the server gives it
 * its id and addedAt. imageUrl may be null, as in a product from search.
 * @typedef {Pick<SavedProduct, 'store' | 'storeProductId' | 'title'>
 *   & Partial<Pick<SavedProduct,
 *     'brand' | 'salesUnitSize' | 'mainCategory' | 'subCategory'>>
 *   & { imageUrl?: string | null }} NewSavedProduct
 */

/**
 * The `api.js` functions the list needs; passed in so tests can hand it fakes.
 * @typedef {object} SavedProductApi
 * @property {() => Promise<SavedProduct[]>} getProducts
 * @property {(product: NewSavedProduct) => Promise<SavedProduct>} addProduct
 * @property {(id: string, data: { productGroup?: string | null, paused?: boolean }) => Promise<SavedProduct>} updateProduct
 * @property {(id: string) => Promise<unknown>} removeProduct
 */

/**
 * What a group pause did. The members that saved are in the list; the ones
 * that failed kept their old state.
 * @typedef {object} GroupPauseResult
 * @property {boolean} paused the state the group was set to
 * @property {SavedProduct[]} updated the server answers for the members that
 *   saved
 * @property {{ id: string, error: unknown }[]} failed the members that did not
 */

/**
 * @typedef {object} SavedProductList
 * @property {() => Promise<void>} load fetch the saved products from the server
 * @property {() => SavedProduct[]} products the current list
 * @property {(id: string) => SavedProduct | null} get
 * @property {(store: StoreName, storeProductId: string) => boolean} has
 *   whether that store product is saved
 * @property {(product: Product) => Promise<SavedProduct>} add saves a store
 *   product from search; the server's answer goes at the end
 * @property {() => string[]} productGroups the product groups in use, each
 *   once, in list order
 * @property {(id: string, paused: boolean) => Promise<SavedProduct>} setPaused
 * @property {(id: string, productGroup: string | null) => Promise<SavedProduct>} setProductGroup
 *   an empty name means no product group
 * @property {(productGroup: string) => boolean} isGroupPaused whether every
 *   member is paused, so the group button resumes
 * @property {(productGroup: string) => Promise<GroupPauseResult>} toggleGroupPause
 *   pauses every member while any is unpaused, else resumes them all; does
 *   not throw, failures are in the result
 * @property {(id: string) => Promise<void>} remove
 * @property {(check: BonusOverview) => void} recordCheck records the last
 *   bonus check's answer (its bonus products and summary), replacing the check
 *   before it
 * @property {() => ListBonusOverview} bonusOverview the last bonus check's
 *   bonus products as the list has them now: each with its live product group,
 *   the paused and removed saved products left out; and its notices. Empty, and
 *   both notices null, before a check
 * @property {() => CheckSummary} checkSummary as recorded by the last bonus
 *   check; nothing down or gone before one
 * @property {(id: string) => 'gone' | 'storeDown' | null} checkStatus what the
 *   last bonus check said about that saved product; null when it was observed,
 *   or not checked
 * @property {(products: SavedProduct[]) => void} merge puts server answers the
 *   list did not fetch itself (images) in place by id, new ids at the end
 * @property {(listener: () => void) => () => void} onChange returns a function
 *   that stops the listener
 */

/**
 * The saved products the browser knows about. Each edit is persisted through
 * the API first; only the server's answer goes into the list, so a failed
 * call leaves it as it was and the error is thrown to the caller.
 * @param {SavedProductApi} api
 * @returns {SavedProductList}
 */
export function createSavedProductList(api) {
  /** @type {SavedProduct[]} */
  let list = [];
  /** @type {BonusOverview} */
  let lastCheck = { bonusProducts: [], summary: { storesDown: [], unchecked: [], gone: [] } };
  /** @type {Set<() => void>} */
  const listeners = new Set();

  const notify = () => listeners.forEach(listener => listener());

  /** @param {SavedProduct[]} products */
  const putInPlace = (products) => {
    const byId = new Map(products.map(p => [p.id, p]));
    list = list.map(s => byId.get(s.id) || s);
    const known = new Set(list.map(s => s.id));
    list = [...list, ...products.filter(p => !known.has(p.id))];
  };

  /**
   * @param {string} id
   * @param {{ productGroup?: string | null, paused?: boolean }} data
   */
  const update = async (id, data) => {
    const updated = await api.updateProduct(id, data);
    putInPlace([updated]);
    notify();
    return updated;
  };

  /**
   * Members are taken from all saved products, whatever the store filter
   * shows; a product group spans stores. Nothing is stored on the group.
   * @param {string} productGroup
   */
  const members = (productGroup) => list.filter(p => p.productGroup === productGroup);

  return {
    async load() {
      list = await api.getProducts();
      notify();
    },
    products: () => list,
    get: (id) => list.find(s => s.id === id) || null,
    has: (store, storeProductId) => list.some(s => s.store === store && s.storeProductId === storeProductId),
    async add(product) {
      const entry = await api.addProduct({
        store: product.store,
        storeProductId: product.productId,
        title: product.title,
        brand: product.brand,
        salesUnitSize: product.salesUnitSize,
        mainCategory: product.mainCategory,
        subCategory: product.subCategory,
        imageUrl: product.imageUrl,
      });
      putInPlace([entry]);
      notify();
      return entry;
    },
    productGroups: () => [...new Set(list.flatMap(s => (s.productGroup ? [s.productGroup] : [])))],
    setPaused: (id, paused) => update(id, { paused }),
    setProductGroup: (id, productGroup) => update(id, { productGroup: productGroup || null }),
    isGroupPaused: (productGroup) => !members(productGroup).some(p => !p.paused),
    async toggleGroupPause(productGroup) {
      const group = members(productGroup);
      const paused = group.some(p => !p.paused);
      const ids = group.filter(p => Boolean(p.paused) !== paused).map(p => p.id);
      const results = await Promise.allSettled(ids.map(id => api.updateProduct(id, { paused })));
      /** @type {GroupPauseResult} */
      const result = { paused, updated: [], failed: [] };
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') result.updated.push(r.value);
        else result.failed.push({ id: ids[i], error: r.reason });
      });
      if (result.updated.length > 0) {
        putInPlace(result.updated);
        notify();
      }
      return result;
    },
    async remove(id) {
      await api.removeProduct(id);
      list = list.filter(s => s.id !== id);
      notify();
    },
    recordCheck(check) {
      lastCheck = check;
      notify();
    },
    bonusOverview() {
      const byId = new Map(list.map(s => [s.id, s]));
      const bonusProducts = lastCheck.bonusProducts.flatMap(product => {
        const saved = byId.get(product.savedId);
        return saved && !saved.paused ? [{ ...product, productGroup: saved.productGroup || null }] : [];
      });
      const notices = {
        storesDown: storesDownNotice(lastCheck.summary),
        gone: goneNotice(lastCheck.summary, list),
      };
      return { bonusProducts, notices };
    },
    checkSummary: () => lastCheck.summary,
    checkStatus(id) {
      if (lastCheck.summary.gone.includes(id)) return 'gone';
      if (lastCheck.summary.unchecked.includes(id)) return 'storeDown';
      return null;
    },
    merge(products) {
      putInPlace(products);
      notify();
    },
    onChange(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
