// @ts-check
import { getBonus } from '../api.js';
import { createProductCard } from '../components/productCard.js';
import { createBonusAction } from '../components/bonusAction.js';
import { showToast } from '../components/toast.js';
import { renderGroupedSections } from '../components/groupedSections.js';
import { errorMessage } from '../utils/errorMessage.js';
import { escapeHtml } from '../utils/format.js';
import { storesDownNotice } from '../utils/checkSummary.js';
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
 * A banner naming the stores the last bonus check could not reach: their
 * saved products may be on bonus, or gone, without the overview knowing.
 * @returns {HTMLElement | null}
 */
function storesDownBanner() {
  const notice = storesDownNotice(savedList.checkSummary());
  if (!notice) return null;
  const banner = document.createElement('div');
  banner.className = 'unreachable-banner';
  banner.innerHTML = `<strong>Niet bereikbaar:</strong> ${escapeHtml(notice)}`;
  return banner;
}

/** Draws the saved-product list's bonus overview. */
function render() {
  showingOverview = true;
  panel.innerHTML = '';
  const { bonusProducts } = savedList.bonusOverview();

  const downBanner = storesDownBanner();
  if (downBanner) panel.appendChild(downBanner);

  // Warning banner for unavailable products
  const notFound = savedList.checkSummary().gone;
  if (notFound.length > 0) {
    const unavailableNames = notFound
      .map(id => savedList.get(id)?.title || id)
      .join(', ');
    const banner = document.createElement('div');
    banner.className = 'unavailable-banner';
    banner.innerHTML = `<strong>Niet meer beschikbaar:</strong> ${escapeHtml(unavailableNames)}`;
    panel.appendChild(banner);
  }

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
