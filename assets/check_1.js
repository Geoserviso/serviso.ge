
function toggleMobileNav(force) {
  const nav = document.getElementById('mobile-nav');
  const btn = document.getElementById('menu-toggle');
  const opening = (typeof force === 'boolean') ? force : nav.hasAttribute('hidden');
  if (opening) nav.removeAttribute('hidden'); else nav.setAttribute('hidden', '');
  btn.setAttribute('aria-expanded', String(opening));
}
function updateCatalogTabs() {
  const sel = document.getElementById('filter-category');
  if (!sel) return;
  document.querySelectorAll('[data-filter-tab]').forEach(btn => {
    const active = btn.dataset.filterTab === sel.value;
    btn.classList.toggle('selected', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}
const originalRenderSpecialists = renderSpecialists;
renderSpecialists = function (...args) { const result = originalRenderSpecialists(...args); updateCatalogTabs(); return result; };
updateCatalogTabs();
