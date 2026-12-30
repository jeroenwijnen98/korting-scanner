// @ts-check
import { getBonus } from '../api.js';
import { createProductCard } from '../components/productCard.js';
import { createBonusAction } from '../components/bonusAction.js';
import { showToast } from '../components/toast.js';
import { renderGroupedSections } from '../components/groupedSections.js';
import { errorMessage } from '../utils/errorMessage.js';
import { escapeHtml } from '../utils/format.js';
import { savedList } from '../savedList.js';
import { openSavedProductDetail } from '../savedProductDetail.js';

const panel = document.getElementById('panel-on-sale');
/** @type {string | null} GROCER_URL from the last bonus check; without it no Toevoegen */
let grocerUrl = null;
// Whether the panel shows the bonus overview, not the loading state, an error
// or a saved product's detail: only then does a list change redraw it.
let showingOverview = false;
savedList.onChange(() => {
  if (showingOverview) render();
});

export async function initOnSale() {
  showingOverview = false;
  panel.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Bonus checken...</p></div>';

  // Animate refresh button
  const refreshBtn = document.getElementById('refresh-btn');
  refreshBtn.classList.add('refreshing');

  try {
    const [bonusData] = await Promise.all([getBonus(), savedList.load()]);
    refreshBtn.classList.remove('refreshing');

    grocerUrl = bonusData.grocerUrl;
    savedList.recordCheck(bonusData);

    render();
  } catch (err) {
    refreshBtn.classList.remove('refreshing');
    showToast('Kon bonus niet laden', 'error');
    panel.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">!</div>
        <h3>Fout bij laden</h3>
        <p>${escapeHtml(errorMessage(err))}</p>
      </div>
    `;
  }
}

/**
 * A banner for one of the last bonus check's notices; null without one.
 * @param {string} className
 * @param {string} label
 * @param {string | null} notice
 * @returns {HTMLElement | null}
 */
function noticeBanner(className, label, notice) {
  if (!notice) return null;
  const banner = document.createElement('div');
  banner.className = className;
  banner.innerHTML = `<strong>${escapeHtml(label)}</strong> ${escapeHtml(notice)}`;
  return banner;
}

/** Draws the saved-product list's bonus overview. */
function render() {
  showingOverview = true;
  panel.innerHTML = '';
  const { bonusProducts, notices } = savedList.bonusOverview();

  // The stores that were down: their saved products may be on bonus, or gone,
  // without the overview knowing
  const downBanner = noticeBanner('unreachable-banner', 'Niet bereikbaar:', notices.storesDown);
  if (downBanner) panel.appendChild(downBanner);
  const goneBanner = noticeBanner('unavailable-banner', 'Niet meer beschikbaar:', notices.gone);
  if (goneBanner) panel.appendChild(goneBanner);

  if (bonusProducts.length === 0) {
    // Appended, not set: the banners above stay
    panel.insertAdjacentHTML('beforeend', `
      <div class="empty-state">
        <div class="empty-state-icon">%</div>
        <h3>Geen bonus producten</h3>
        <p>Voeg producten toe via "Mijn Producten" om te zien wanneer ze in de bonus zijn</p>
      </div>
    `);
    return;
  }

  renderGroupedSections(panel, bonusProducts, product => {
    const card = createProductCard(product, {
      showBonus: true,
      bonusAction: createBonusAction(product, grocerUrl),
    });
    card.addEventListener('click', () => {
      showingOverview = false;
      openSavedProductDetail(product.savedId, { panel, onBack: render });
    });
    return card;
  });
}
