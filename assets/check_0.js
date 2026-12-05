
    const DISTRICTS = [
      'გლდანი',
      'მუხიანი',
      'თემქა',
      'სარაჯიშვილი',
      'სანზონა',
      'დიდუბე',
      'დიღომი',
      'დიდ-დიღომი',
      'ნახალოვკა',
      'პლეხანოვი',
      'ვარკეთილი',
      'ისანი',
      'ავლაბარი',
      'სამგორი',
      'ვაკე',
      'საბურთალო',
      'მთაწმინდა',
      'სოლოლაკი',
      'აფრიკა',
      'გარდაბანი',
      'რუსთავი',
      'ქუთაისი',
      'ბათუმი'
    ];

    const CATEGORY_LABELS = {
      plumbing: 'სანტექნიკა და გათბობა',
      painter: 'მალიარი',
      electric: 'ელექტრიკა',
      renovation: 'რემონტი და ხელოსნები',
      cleaning: 'დასუფთავება',
      facade_cleaning: 'ვიტრაჟების წმენდა',
      cleaning_service: 'კლინინგ სერვისი',
      window_cleaning: 'ფანჯრების წმენდა',
      industrial_climbing: 'სამრეწველო ალპინიზმი',
      tow_truck: 'ევაკუატორი'
    };

    const CATEGORY_COLORS = {
      plumbing: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      painter: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
      electric: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      renovation: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      cleaning: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      facade_cleaning: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      cleaning_service: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      window_cleaning: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      industrial_climbing: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
      tow_truck: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
    };

    const DEFAULT_PRICING = {
      top7: 15,
      top30: 45,
      bankName: 'თიბისი ბანკი (TBC Bank)',
      iban: 'GE70TB7898045064300052',
      recipient: 'საიტის მფლობელი',
      bankNote: 'გადახდის შემდეგ თანხა აისახება მითითებულ IBAN ანგარიშზე'
    };

    const DEFAULT_RELAY_CHANNEL = 'serviso_ge_owner_inbox_v4';

    function getSyncEndpoint() {
      const raw = (localStorage.getItem('serviso_sync_endpoint_v3') || '').trim();
      if (!raw) {
        if (window.location.origin && window.location.origin.startsWith('http')) {
          return window.location.origin.replace(/\/+$/, '') + '/api/sync';
        }
        return '';
      }
      try {
        const u = new URL(raw);
        if (!u.pathname || u.pathname === '/') {
          u.pathname = '/api/sync';
          return u.toString();
        }
        return raw;
      } catch (_e) {
        return raw.endsWith('/api/sync') ? raw : (raw.replace(/\/+$/, '') + '/api/sync');
      }
    }

    function getRelayChannelName() {
      const custom = (localStorage.getItem('serviso_relay_channel_v3') || '').trim();
      if (custom) return custom;
      const originHost = (window.location.hostname || 'serviso.ge').replace(/[^a-zA-Z0-9_-]/g, '_');
      return DEFAULT_RELAY_CHANNEL + '_' + originHost;
    }

    const syncChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('serviso_ge_sync_v3') : null;

    let specialists = JSON.parse(localStorage.getItem('serviso_specialists_v3')) || [];
    let pendingSpecialists = JSON.parse(localStorage.getItem('serviso_pending_specialists_v3')) || [];
    let clientRequests = JSON.parse(localStorage.getItem('serviso_requests_v3')) || [];
    let supportTickets = JSON.parse(localStorage.getItem('serviso_support_v3')) || [];
    let transactions = JSON.parse(localStorage.getItem('serviso_transactions_v3')) || [];
    let pricing = Object.assign({}, DEFAULT_PRICING, JSON.parse(localStorage.getItem('serviso_pricing_v3') || '{}'));
    let adminPin = localStorage.getItem('serviso_admin_pin_v3') || '';

    let pendingPaymentContext = null;
    let currentAdminTab = 'overview';

    function escapeAttr(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');
    }

    function isOwnerModeEnabled() {
      return localStorage.getItem('serviso_owner_mode_v3') === '1';
    }

    function setOwnerModeEnabled(enabled) {
      if (enabled) {
        localStorage.setItem('serviso_owner_mode_v3', '1');
      } else {
        localStorage.removeItem('serviso_owner_mode_v3');
      }
      applyOwnerAdminVisibility();
    }

    function applyOwnerAdminVisibility() {
      const show = isOwnerModeEnabled();
      const hBtn = document.getElementById('header-admin-btn');
      const fBtn = document.getElementById('footer-admin-btn');
      if (hBtn) hBtn.classList.toggle('hidden', !show);
      if (fBtn) fBtn.classList.toggle('hidden', !show);
    }

    function enableOwnerAdmin() {
      setOwnerModeEnabled(true);
      openAdminGate();
    }
    window.enableOwnerAdmin = enableOwnerAdmin;

    function checkSecretAdminEntry() {
      const params = new URLSearchParams(window.location.search);
      const hash = (window.location.hash || '').toLowerCase();
      if (params.get('admin') === '1' || hash === '#admin' || hash === '#/admin') {
        setOwnerModeEnabled(true);
        openAdminGate();
      }
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        setOwnerModeEnabled(true);
        openAdminGate();
      }
    });

    function showAdminLiveNotification(icon, title, bodyText) {
      if (!isOwnerModeEnabled()) return;
      const box = document.getElementById('admin-live-notif');
      const iconEl = document.getElementById('admin-live-notif-icon');
      const titleEl = document.getElementById('admin-live-notif-title');
      const bodyEl = document.getElementById('admin-live-notif-body');
      if (!box || !titleEl || !bodyEl) return;
      if (iconEl) iconEl.textContent = icon || '🔔';
      titleEl.textContent = title;
      bodyEl.textContent = bodyText;
      box.classList.remove('hidden');
    }

    function ingestRemotePayload(data) {
      if (!data || typeof data !== 'object') return false;
      let changed = false;

      const remoteTickets = Array.isArray(data.supportTickets)
        ? data.supportTickets
        : (Array.isArray(data.tickets) ? data.tickets : []);
      const remoteLeads = Array.isArray(data.clientRequests)
        ? data.clientRequests
        : (Array.isArray(data.leads) ? data.leads : []);

      if (remoteTickets.length > 0) {
        const existingIds = new Set(supportTickets.map(t => t.id));
        remoteTickets.forEach(t => {
          if (t && t.id && !existingIds.has(t.id)) {
            supportTickets.unshift(t);
            existingIds.add(t.id);
            changed = true;
            showAdminLiveNotification('🎧', 'ახალი Support მოთხოვნა (' + t.id + ')', (t.name || '') + ': ' + (t.message || ''));
          }
        });
      }

      if (remoteLeads.length > 0) {
        const existingLeadIds = new Set(clientRequests.map(r => r.id));
        remoteLeads.forEach(r => {
          if (r && r.id && !existingLeadIds.has(r.id)) {
            clientRequests.unshift(r);
            existingLeadIds.add(r.id);
            changed = true;
            showAdminLiveNotification('📩', 'ახალი კლიენტის მოთხოვნა (' + r.id + ')', (r.category || '') + ' • ' + (r.clientPhone || ''));
          }
        });
      }

      if (changed) {
        saveAllState(false);
        if (!document.getElementById('admin-modal').classList.contains('hidden')) {
          renderAdminContent();
        }
      }
      return changed;
    }

    async function pushToPublicRelay(eventType, payload) {
      const ch = getRelayChannelName();
      try {
        const envelope = JSON.stringify({ eventType, payload, sentAt: new Date().toISOString() });
        await fetch('https://ntfy.sh/' + encodeURIComponent(ch), {
          method: 'POST',
          body: envelope
        });
        return true;
      } catch (_e) {
        return false;
      }
    }

    async function pullFromPublicRelay() {
      const ch = getRelayChannelName();
      const seenKey = 'serviso_seen_relay_ids_v4';
      let seenIds = [];
      try { seenIds = JSON.parse(localStorage.getItem(seenKey) || '[]'); } catch (_e) { seenIds = []; }
      const seenSet = new Set(seenIds);

      try {
        const res = await fetch('https://ntfy.sh/' + encodeURIComponent(ch) + '/json?poll=1&since=48h', {
          method: 'GET',
          cache: 'no-store'
        });
        if (!res.ok) return false;
        const text = await res.text();
        const lines = text.split(String.fromCharCode(10)).map(l => l.trim()).filter(Boolean);
        let anyNew = false;

        for (const line of lines) {
          let row;
          try { row = JSON.parse(line); } catch (_e) { continue; }
          if (!row || row.event !== 'message' || !row.message) continue;
          const msgId = row.id || (row.time + '_' + row.message.slice(0, 24));
          if (seenSet.has(msgId)) continue;
          seenSet.add(msgId);

          let parsed;
          try { parsed = JSON.parse(row.message); } catch (_e) { continue; }
          if (!parsed || !parsed.payload) continue;

          if (parsed.eventType === 'NEW_SUPPORT_TICKET') {
            const t = parsed.payload;
            if (t && t.id && !supportTickets.some(x => x.id === t.id)) {
              supportTickets.unshift(t);
              anyNew = true;
              showAdminLiveNotification('🎧', 'ახალი Support მოთხოვნა (' + t.id + ')', (t.name || '') + ': ' + (t.message || ''));
            }
          } else if (parsed.eventType === 'NEW_CLIENT_REQUEST') {
            const r = parsed.payload;
            if (r && r.id && !clientRequests.some(x => x.id === r.id)) {
              clientRequests.unshift(r);
              anyNew = true;
              showAdminLiveNotification('📩', 'ახალი კლიენტის მოთხოვნა (' + r.id + ')', (r.category || '') + ' • ' + (r.clientPhone || ''));
            }
          }
        }

        localStorage.setItem(seenKey, JSON.stringify(Array.from(seenSet).slice(-400)));
        if (anyNew) {
          saveAllState(false);
          if (!document.getElementById('admin-modal').classList.contains('hidden')) {
            renderAdminContent();
          }
        }
        return anyNew;
      } catch (_e) {
        return false;
      }
    }

    async function pushEventToRemoteSync(eventType, payload) {
      const endpoint = getSyncEndpoint();
      const apiKey = (localStorage.getItem('serviso_sync_apikey_v3') || '').trim();
      let workerOk = false;

      if (endpoint) {
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (apiKey) {
            headers['Authorization'] = 'Bearer ' + apiKey;
            headers['X-Sync-Key'] = apiKey;
          }
          const res = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ eventType, payload, sentAt: new Date().toISOString() })
          });
          workerOk = res.ok;
        } catch (_err) {
          workerOk = false;
        }
      }

      const relayOk = await pushToPublicRelay(eventType, payload);
      return workerOk || relayOk;
    }

    async function pullEventsFromRemoteSync(notifyUser = false) {
      const endpoint = getSyncEndpoint();
      const apiKey = (localStorage.getItem('serviso_sync_apikey_v3') || '').trim();
      let workerReached = false;
      let workerStatus = 0;

      if (endpoint) {
        try {
          const headers = {};
          if (apiKey) {
            headers['Authorization'] = 'Bearer ' + apiKey;
            headers['X-Sync-Key'] = apiKey;
          }
          const res = await fetch(endpoint + (endpoint.includes('?') ? '&' : '?') + 't=' + Date.now(), {
            method: 'GET',
            headers,
            cache: 'no-store'
          });
          workerStatus = res.status;
          if (res.ok) {
            workerReached = true;
            const data = await res.json();
            ingestRemotePayload(data);
          }
        } catch (_err) {
          workerReached = false;
        }
      }

      const relayReached = await pullFromPublicRelay();

      if (notifyUser) {
        if (workerReached) {
          showToast('Sync აქტიურია! ლიდები: ' + clientRequests.length + ', Support: ' + supportTickets.length);
        } else if (relayReached || workerStatus === 404 || workerStatus === 0) {
          showToast('Owner Inbox Relay აქტიურია! ლიდები: ' + clientRequests.length + ', Support: ' + supportTickets.length);
        } else {
          showToast('Sync პასუხი: HTTP ' + workerStatus);
        }
      }
      return workerReached || relayReached;
    }

    if (syncChannel) {
      syncChannel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || !msg.type) return;
        if (msg.type === 'NEW_SUPPORT_TICKET' && msg.ticket) {
          if (!supportTickets.some(t => t.id === msg.ticket.id)) {
            supportTickets.unshift(msg.ticket);
            localStorage.setItem('serviso_support_v3', JSON.stringify(supportTickets));
            updateSupportBadge();
            showAdminLiveNotification('🎧', 'ახალი Support მოთხოვნა (' + msg.ticket.id + ')', msg.ticket.name + ': ' + msg.ticket.message);
            if (!document.getElementById('admin-modal').classList.contains('hidden')) {
              renderAdminContent();
            }
          }
        } else if (msg.type === 'NEW_CLIENT_REQUEST' && msg.request) {
          if (!clientRequests.some(r => r.id === msg.request.id)) {
            clientRequests.unshift(msg.request);
            localStorage.setItem('serviso_requests_v3', JSON.stringify(clientRequests));
            showAdminLiveNotification('📩', 'ახალი მოთხოვნა (' + msg.request.id + ')', msg.request.category + ' • ' + msg.request.clientPhone);
            if (!document.getElementById('admin-modal').classList.contains('hidden')) {
              renderAdminContent();
            }
          }
        }
      };
    }

    function saveAllState(shouldPull = false) {
      localStorage.setItem('serviso_specialists_v3', JSON.stringify(specialists));
      localStorage.setItem('serviso_pending_specialists_v3', JSON.stringify(pendingSpecialists));
      localStorage.setItem('serviso_requests_v3', JSON.stringify(clientRequests));
      localStorage.setItem('serviso_support_v3', JSON.stringify(supportTickets));
      updateSupportBadge();
      localStorage.setItem('serviso_transactions_v3', JSON.stringify(transactions));
      localStorage.setItem('serviso_pricing_v3', JSON.stringify(pricing));
      updateHeaderRevenuePill();
      if (shouldPull) pullEventsFromRemoteSync();
    }

    function updateHeaderRevenuePill() {
      const total = transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const pill = document.getElementById('admin-revenue-pill');
      if (pill) pill.textContent = total + '₾';
    }

    function populateDistrictSelects() {
      const districtOptions = DISTRICTS.map(d => '<option value="' + d + '">' + d + '</option>').join('');
      const allOption = '<option value="all">ყველა ქალაქი / უბანი</option>';

      ['hero-district', 'filter-district'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = allOption + districtOptions;
      });

      ['req-district', 'sp-district'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = districtOptions;
      });
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      document.getElementById('toast-message').textContent = msg;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 3500);
    }

    function closeModal(id) {
      document.getElementById(id).classList.add('hidden');
    }

    function renderSpecialists() {
      const search = document.getElementById('filter-search').value.toLowerCase().trim();
      const category = document.getElementById('filter-category').value;
      const district = document.getElementById('filter-district').value;
      const onlyTop = document.getElementById('filter-top').checked;

      let filtered = specialists.filter(sp => {
        if (sp.isBlocked || !sp.paidActive) return false;
        const matchCat = category === 'all' || sp.category === category;
        const matchDist = district === 'all' || sp.district === district;
        const matchTop = !onlyTop || sp.isTop;
        const matchSearch = !search ||
          sp.name.toLowerCase().includes(search) ||
          sp.description.toLowerCase().includes(search) ||
          sp.district.toLowerCase().includes(search);
        return matchCat && matchDist && matchTop && matchSearch;
      });

      filtered.sort((a, b) => (b.isTop ? 1 : 0) - (a.isTop ? 1 : 0));

      document.getElementById('results-count').textContent = 'ნაპოვნია ' + filtered.length + ' აქტიური სპეციალისტი';

      const grid = document.getElementById('specialists-grid');
      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full glass-panel rounded-2xl p-10 text-center">
            <p class="text-white font-semibold mb-2">ამჟამად კატალოგში გადახდილი პროფილი არ მოიძებნა</p>
            <p class="text-xs text-slate-400 mb-4">სპეციალისტის პროფილი გამოჩნდება TOP პაკეტის შეძენის შემდეგ, ან შეგიძლიათ დატოვოთ მოთხოვნა</p>
            <div class="flex flex-wrap justify-center gap-3">
              <button type="button" onclick="openAddSpecialistModal()" class="bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold px-4 py-2.5 rounded-xl">+ პროფილის დამატება (TOP)</button>
              <button type="button" onclick="openRequestModal()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl">მოთხოვნის გაგზავნა</button>
            </div>
          </div>
        `;
        return;
      }

      grid.innerHTML = filtered.map(sp => `
        <div class="glass-card rounded-2xl ${sp.isTop ? 'border-amber-400/50 ring-1 ring-amber-400/25' : ''} p-5 flex flex-col justify-between transition">
          <div>
            <div class="flex items-start justify-between gap-2 mb-3">
              <span class="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${CATEGORY_COLORS[sp.category]}">
                ${CATEGORY_LABELS[sp.category]}
              </span>
              <div class="flex items-center gap-1.5">
                ${sp.isTop ? '<span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[11px] font-extrabold">★ TOP</span>' : ''}
                ${sp.verified ? '<span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold" title="გადამოწმებული">✓ სანდო</span>' : ''}
              </div>
            </div>

            <h3 class="font-bold text-white text-base mb-1.5">${sp.name}</h3>

            <div class="flex flex-wrap items-center gap-3 text-xs text-slate-400 mb-3">
              <span>📍 ${sp.district}</span>
              <span>⭐ ${sp.rating} (${sp.reviewsCount})</span>
              <span>💼 ${sp.experience}</span>
            </div>

            <p class="text-xs text-slate-300 leading-relaxed line-clamp-3 mb-4">${sp.description}</p>
          </div>

          <div class="pt-3.5 border-t border-slate-800 flex items-center justify-between gap-2">
            <div>
              <span class="block text-[11px] text-slate-500">საწყისი ფასი</span>
              <span class="font-extrabold text-white text-sm">${sp.price}</span>
            </div>
            <div class="flex items-center gap-2">
              ${!sp.isTop ? `<button type="button" onclick="openPaymentGateway('${sp.id}', '${escapeAttr(sp.name)}', 'TOP 7 დღე', ${pricing.top7})" class="px-2.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-bold transition">★ TOP</button>` : ''}
              <button type="button" onclick="openRequestModal('${escapeAttr(sp.name)}', '${escapeAttr(CATEGORY_LABELS[sp.category])}', '${escapeAttr(sp.district)}')" class="px-3 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition">
                მიწერა
              </button>
              <button type="button" onclick="openSpecialistProfile('${sp.id}')" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
                პროფილი
              </button>
            </div>
          </div>
        </div>
      `).join('');
    }

    function applyHeroSearch() {
      document.getElementById('filter-category').value = document.getElementById('hero-category').value;
      document.getElementById('filter-district').value = document.getElementById('hero-district').value;
      renderSpecialists();
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    }

    function selectCategory(cat) {
      document.getElementById('filter-category').value = cat;
      document.getElementById('hero-category').value = cat;
      renderSpecialists();
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    }

    function resetFilters() {
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-category').value = 'all';
      document.getElementById('filter-district').value = 'all';
      document.getElementById('filter-top').checked = false;
      renderSpecialists();
    }

    function openSpecialistProfile(id) {
      const sp = specialists.find(item => item.id === id);
      if (!sp) return;

      const servicesHtml = (sp.services || []).map(s => `
        <div class="flex items-center justify-between py-2.5 border-b border-slate-800 last:border-0 text-sm">
          <span class="text-slate-300">${s.name}</span>
          <span class="font-bold text-white">${s.cost}</span>
        </div>
      `).join('');

      const portfolioHtml = (sp.portfolio || []).map(p => `
        <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <div class="h-24 rounded-lg bg-slate-800 flex items-center justify-center text-2xl mb-2">📸</div>
          <p class="text-xs font-bold text-white">${p.title}</p>
          <span class="text-[11px] text-slate-400">📍 ${p.tag}</span>
        </div>
      `).join('');

      document.getElementById('profile-modal-content').innerHTML = `
        <div class="p-6 sm:p-7">
          <div class="flex items-start justify-between gap-4 mb-4">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-2">
                <span class="px-2.5 py-1 rounded-lg text-xs font-semibold border ${CATEGORY_COLORS[sp.category]}">${CATEGORY_LABELS[sp.category]}</span>
                ${sp.isTop ? '<span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-xs font-extrabold">★ TOP სპეციალისტი</span>' : ''}
                ${sp.verified ? '<span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-xs font-semibold">✓ გადამოწმებული</span>' : ''}
              </div>
              <h3 class="text-xl sm:text-2xl font-extrabold text-white">${sp.name}</h3>
              <p class="text-xs text-slate-400 mt-1">📍 ${sp.district} • ⭐ ${sp.rating} (${sp.reviewsCount} შეფასება) • გამოცდილება: ${sp.experience}</p>
            </div>
            <button type="button" onclick="closeModal('profile-modal')" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 shrink-0">✕</button>
          </div>

          <p class="text-sm text-slate-300 leading-relaxed mb-6">${sp.description}</p>

          <div class="mb-6">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">სერვისები და საორიენტაციო ფასები</h4>
            <div class="bg-slate-950 rounded-2xl px-4 py-1 border border-slate-800">${servicesHtml}</div>
          </div>

          <div class="mb-6">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">შესრულებული სამუშაოები</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${portfolioHtml}</div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-800">
            <button type="button" id="reveal-phone-btn" onclick="revealPhone('${escapeAttr(sp.phone)}')" class="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition">
              📞 ნომრის ნახვა (${sp.phone.slice(0, 6)}...)
            </button>
            <button type="button" onclick="closeModal('profile-modal'); openRequestModal('${escapeAttr(sp.name)}', '${escapeAttr(CATEGORY_LABELS[sp.category])}', '${escapeAttr(sp.district)}')" class="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition">
              მოთხოვნის გაგზავნა
            </button>
          </div>
        </div>
      `;

      document.getElementById('profile-modal').classList.remove('hidden');
    }

    function revealPhone(phone) {
      const btn = document.getElementById('reveal-phone-btn');
      btn.textContent = '📞 ' + phone;
      btn.classList.replace('bg-emerald-600', 'bg-slate-800');
    }

    function openRequestModal(targetName = '', categoryLabel = '', districtName = '') {
      document.getElementById('req-target-specialist').value = targetName;
      const banner = document.getElementById('req-target-banner');
      if (targetName) {
        banner.textContent = 'ადრესატი (მხოლოდ საიტის მფლობელს მიუვა): ' + targetName;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
      if (categoryLabel) document.getElementById('req-category').value = categoryLabel;
      if (districtName) document.getElementById('req-district').value = districtName;
      document.getElementById('request-modal').classList.remove('hidden');
    }

    function submitClientRequest(e) {
      e.preventDefault();
      const newReq = {
        id: 'LEAD-' + Math.floor(1000 + Math.random() * 9000),
        target: document.getElementById('req-target-specialist').value || 'მხოლოდ საიტის მფლობელი',
        recipientRole: 'OWNER_ONLY',
        category: document.getElementById('req-category').value,
        district: document.getElementById('req-district').value,
        urgency: document.getElementById('req-urgency').value,
        description: document.getElementById('req-desc').value,
        clientName: document.getElementById('req-name').value,
        clientPhone: document.getElementById('req-phone').value,
        status: 'ახალი',
        createdAt: new Date().toLocaleString('ka-GE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })
      };

      clientRequests.unshift(newReq);
      saveAllState(false);
      if (syncChannel) {
        syncChannel.postMessage({ type: 'NEW_CLIENT_REQUEST', request: newReq });
      }
      pushEventToRemoteSync('NEW_CLIENT_REQUEST', newReq);
      e.target.reset();
      closeModal('request-modal');
      showToast('მოთხოვნა გაიგზავნა მხოლოდ ადმინისტრაციასთან!');
    }

    function openAddSpecialistModal() {
      const container = document.getElementById('add-sp-plan-options');
      container.innerHTML = `
        <label class="cursor-pointer border border-amber-500/40 bg-amber-500/10 rounded-xl p-3.5 flex flex-col justify-between has-[:checked]:border-amber-400 has-[:checked]:bg-amber-500/20 transition">
          <div class="flex items-center justify-between mb-1">
            <span class="text-xs font-bold text-amber-300">★ TOP 7 დღე</span>
            <input type="radio" name="sp-plan" value="top7" checked onchange="updateAddSpButtonText()" class="text-amber-500" />
          </div>
          <span class="text-base font-extrabold text-white">${pricing.top7}₾</span>
          <span class="text-[11px] text-slate-300 mt-0.5">გამოჩნდება გადახდის შემდეგ</span>
        </label>

        <label class="cursor-pointer border border-amber-500/50 bg-amber-500/15 rounded-xl p-3.5 flex flex-col justify-between has-[:checked]:border-amber-400 has-[:checked]:bg-amber-500/25 transition">
          <div class="flex items-center justify-between mb-1">
            <span class="text-xs font-bold text-amber-300">★ TOP 30 დღე</span>
            <input type="radio" name="sp-plan" value="top30" onchange="updateAddSpButtonText()" class="text-amber-500" />
          </div>
          <span class="text-base font-extrabold text-white">${pricing.top30}₾</span>
          <span class="text-[11px] text-slate-300 mt-0.5">პოპულარული • 1 თვე</span>
        </label>
      `;
      updateAddSpButtonText();
      document.getElementById('add-specialist-modal').classList.remove('hidden');
    }

    function updateAddSpButtonText() {
      const selected = document.querySelector('input[name="sp-plan"]:checked')?.value || 'top7';
      const amount = selected === 'top30' ? pricing.top30 : pricing.top7;
      const btn = document.getElementById('add-sp-submit-btn');
      btn.textContent = 'გადახდა და კატალოგში გამოქვეყნება (' + amount + '₾)';
    }

    function submitNewSpecialist(e) {
      e.preventDefault();
      const plan = document.querySelector('input[name="sp-plan"]:checked')?.value || 'top7';
      const draftSp = {
        id: 'sp-' + Date.now(),
        name: document.getElementById('sp-name').value,
        phone: document.getElementById('sp-phone').value,
        category: document.getElementById('sp-category').value,
        district: document.getElementById('sp-district').value,
        price: document.getElementById('sp-price').value,
        experience: document.getElementById('sp-exp').value,
        description: document.getElementById('sp-desc').value,
        rating: '5.0',
        reviewsCount: 1,
        isTop: false,
        paidActive: false,
        verified: false,
        services: [{ name: 'სტანდარტული მომსახურება', cost: document.getElementById('sp-price').value }],
        portfolio: [{ title: 'შესრულებული სამუშაო', tag: document.getElementById('sp-district').value }]
      };

      pendingSpecialists.unshift(draftSp);
      saveAllState(false);
      e.target.reset();
      closeModal('add-specialist-modal');

      const amount = plan === 'top30' ? pricing.top30 : pricing.top7;
      const planLabel = plan === 'top30' ? 'TOP 30 დღე' : 'TOP 7 დღე';
      openPaymentGateway(draftSp.id, draftSp.name, planLabel, amount);
    }

    function openPaymentGateway(spId, spName, planLabel, amount) {
      pendingPaymentContext = { spId, spName, planLabel, amount, methodType: 'card' };
      document.getElementById('payment-modal-body').innerHTML = `
        <div class="bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-sm">S</span>
            <span class="font-bold text-sm">serviso.ge <span class="text-blue-400">Pay</span></span>
          </div>
          <button type="button" onclick="closeModal('payment-modal')" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        <div class="p-5 sm:p-6">
          <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 mb-4 flex items-center justify-between">
            <div>
              <span class="block text-[11px] text-slate-400">TOP პაკეტი: ${planLabel}</span>
              <span class="text-xs font-bold text-white line-clamp-1">${spName}</span>
            </div>
            <div class="text-right shrink-0">
              <span class="text-xl font-extrabold text-blue-400">${amount}.00 ₾</span>
            </div>
          </div>

          <span class="block text-xs font-bold text-slate-300 mb-2">აირჩიეთ გადახდის მეთოდი</span>
          <div class="grid grid-cols-3 gap-2 mb-4" id="pay-method-tabs">
            <button type="button" id="pay-tab-card" onclick="switchPaymentMethod('card')" class="py-2.5 px-2 rounded-xl border border-blue-500 bg-blue-500/15 text-blue-300 text-xs font-bold transition">
              💳 ბარათი
            </button>
            <button type="button" id="pay-tab-wallet" onclick="switchPaymentMethod('wallet')" class="py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 text-xs font-semibold transition">
               / G Pay
            </button>
            <button type="button" id="pay-tab-bank" onclick="switchPaymentMethod('bank')" class="py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 text-xs font-semibold transition">
              🏦 IBAN
            </button>
          </div>

          <div id="pay-method-panel"></div>
        </div>
      `;
      switchPaymentMethod('card');
      document.getElementById('payment-modal').classList.remove('hidden');
    }

    function switchPaymentMethod(type) {
      if (!pendingPaymentContext) return;
      pendingPaymentContext.methodType = type;
      const { amount, spName, planLabel } = pendingPaymentContext;

      const tabs = {
        card: document.getElementById('pay-tab-card'),
        wallet: document.getElementById('pay-tab-wallet'),
        bank: document.getElementById('pay-tab-bank')
      };

      Object.entries(tabs).forEach(([key, el]) => {
        if (!el) return;
        if (key === type) {
          el.className = 'py-2.5 px-2 rounded-xl border border-blue-500 bg-blue-500/15 text-blue-300 text-xs font-bold transition';
        } else {
          el.className = 'py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 text-xs font-semibold transition';
        }
      });

      const panel = document.getElementById('pay-method-panel');
      if (type === 'card') {
        panel.innerHTML = `
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold text-slate-300">Visa / Mastercard მონაცემები</span>
            <button type="button" onclick="fillTestCard()" class="text-[11px] font-semibold text-blue-400 hover:underline">
              ⚡ ტესტ ბარათის შევსება
            </button>
          </div>
          <form onsubmit="processSimulatedPayment(event, 'card')" class="space-y-3">
            <div>
              <input id="pay-card-num" oninput="formatCardNumberInput(this)" required type="text" maxlength="19" placeholder="0000 0000 0000 0000" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-mono outline-none focus:border-blue-500" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <input id="pay-card-exp" oninput="formatCardExpInput(this)" required type="text" maxlength="5" placeholder="MM/YY" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-mono outline-none focus:border-blue-500" />
              <input id="pay-card-cvv" required type="password" maxlength="4" placeholder="CVV" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-mono outline-none focus:border-blue-500" />
            </div>
            <p class="text-[11px] text-slate-400">თანხის მიმღები IBAN: <span class="font-mono text-blue-300">${escapeAttr(pricing.iban)}</span></p>
            <button type="submit" id="pay-submit-btn" class="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition shadow mt-1">
              გადახდა და კატალოგში გამოქვეყნება (${amount}.00 ₾)
            </button>
          </form>
        `;
      } else if (type === 'wallet') {
        panel.innerHTML = `
          <div class="space-y-3">
            <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
              <p class="font-bold text-white">მყისიერი სწრაფი გადახდა</p>
              <p class="text-slate-400">პროფილი (${spName}) TOP სტატუსით გააქტიურდება დადასტურებისთანავე.</p>
            </div>
            <button type="button" onclick="processSimulatedPayment(null, 'Apple Pay')" class="w-full h-12 bg-white hover:bg-slate-100 text-slate-950 font-extrabold rounded-xl text-sm transition shadow flex items-center justify-center gap-2">
              <span> Pay</span>
              <span class="text-xs font-bold opacity-80">• ${amount}.00 ₾</span>
            </button>
            <button type="button" onclick="processSimulatedPayment(null, 'Google Pay')" class="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition shadow flex items-center justify-center gap-2">
              <span>G Pay</span>
              <span class="text-xs opacity-90">• ${amount}.00 ₾</span>
            </button>
          </div>
        `;
      } else if (type === 'bank') {
        panel.innerHTML = `
          <div class="space-y-3">
            <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs space-y-2">
              <div class="flex justify-between gap-2">
                <span class="text-slate-400">ბანკი:</span>
                <span class="font-semibold text-white text-right">${escapeAttr(pricing.bankName)}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-400">მიმღები (თქვენი ანგარიში):</span>
                <span class="font-semibold text-white text-right">${escapeAttr(pricing.recipient)}</span>
              </div>
              <div class="pt-1 border-t border-slate-800 flex items-center justify-between gap-2">
                <span class="font-mono font-bold text-blue-300 break-all">${escapeAttr(pricing.iban)}</span>
                <button type="button" onclick="copyIbanToClipboard('${escapeAttr(pricing.iban)}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-white shrink-0">
                  კოპირება
                </button>
              </div>
              <p class="text-[11px] text-amber-300/90 pt-1">დანიშნულება: ${escapeAttr(spName)} — ${escapeAttr(planLabel)}</p>
            </div>
            <button type="button" onclick="processSimulatedPayment(null, 'საბანკო გადარიცხვა → IBAN (${escapeAttr(pricing.iban)}')" class="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition shadow">
              გადახდა და კატალოგში გამოქვეყნება (${amount}.00 ₾)
            </button>
          </div>
        `;
      }
    }

    function formatCardNumberInput(input) {
      const digits = input.value.replace(/\D/g, '').slice(0, 16);
      input.value = digits.replace(/(.{4})/g, '$1 ').trim();
    }

    function formatCardExpInput(input) {
      const digits = input.value.replace(/\D/g, '').slice(0, 4);
      input.value = digits.length > 2 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits;
    }

    function copyIbanToClipboard(iban) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(iban).then(() => showToast('IBAN დაკოპირდა!')).catch(() => showToast('IBAN: ' + iban));
      } else {
        showToast('IBAN: ' + iban);
      }
    }

    function fillTestCard() {
      const numEl = document.getElementById('pay-card-num');
      const expEl = document.getElementById('pay-card-exp');
      const cvvEl = document.getElementById('pay-card-cvv');
      if (numEl) numEl.value = '4532 7500 8912 4412';
      if (expEl) expEl.value = '09/28';
      if (cvvEl) cvvEl.value = '742';
    }

    function processSimulatedPayment(e, methodOrQuick = null) {
      if (e) e.preventDefault();
      if (!pendingPaymentContext) return;

      const cardVal = document.getElementById('pay-card-num')?.value || '4412';
      const digitsOnly = cardVal.replace(/\D/g, '');
      if (methodOrQuick === 'card' && digitsOnly.length < 12) {
        showToast('შეიყვანეთ სწორი ბარათის ნომერი');
        return;
      }

      const last4 = digitsOnly.slice(-4) || '4412';
      const methodLabel = (methodOrQuick && methodOrQuick !== 'card')
        ? methodOrQuick
        : ('საბანკო ბარათი (**** ' + last4 + ')');

      document.getElementById('payment-modal-body').innerHTML = `
        <div class="p-10 text-center">
          <div class="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p class="font-bold text-white text-sm">მიმდინარეობს ტრანზაქციის დამუშავება...</p>
          <p class="text-xs text-slate-400 mt-1">გთხოვთ არ დახუროთ ფანჯარა</p>
        </div>
      `;

      setTimeout(() => {
        const { spId, spName, planLabel, amount } = pendingPaymentContext;
        const draftIdx = pendingSpecialists.findIndex(item => item.id === spId);
        if (draftIdx !== -1) {
          const paidSp = pendingSpecialists.splice(draftIdx, 1)[0];
          paidSp.paidActive = true;
          paidSp.isTop = true;
          paidSp.verified = true;
          paidSp.topExpires = planLabel.replace('TOP ', '');
          specialists.unshift(paidSp);
        } else {
          const sp = specialists.find(item => item.id === spId);
          if (sp) {
            sp.paidActive = true;
            sp.isTop = true;
            sp.verified = true;
            sp.topExpires = planLabel.replace('TOP ', '');
          }
        }

        const trxId = 'TRX-' + Math.floor(10000 + Math.random() * 90000);
        const nowStr = new Date().toLocaleString('ka-GE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

        transactions.unshift({
          id: trxId,
          specialistId: spId,
          specialistName: spName,
          plan: planLabel,
          amount: Number(amount),
          method: methodLabel,
          targetIban: pricing.iban,
          date: nowStr,
          status: 'წარმატებული'
        });

        saveAllState(false);
        renderSpecialists();

        document.getElementById('payment-modal-body').innerHTML = `
          <div class="p-6 text-center">
            <div class="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-2xl font-bold mx-auto mb-3">✓</div>
            <h3 class="text-lg font-extrabold text-white mb-1">გადახდა წარმატებულია!</h3>
            <p class="text-xs text-slate-400 mb-4">პროფილი გამოჩნდა კატალოგში TOP სტატუსით</p>

            <div class="bg-slate-950 rounded-2xl p-4 text-left text-xs space-y-2 border border-slate-800 mb-5">
              <div class="flex justify-between"><span class="text-slate-400">ქვითრის ID:</span><span class="font-mono font-bold text-white">${trxId}</span></div>
              <div class="flex justify-between"><span class="text-slate-400">პაკეტი:</span><span class="font-bold text-amber-300">${planLabel}</span></div>
              <div class="flex justify-between"><span class="text-slate-400">გადახდილი თანხა:</span><span class="font-extrabold text-emerald-400">${amount}.00 ₾</span></div>
              <div class="flex justify-between"><span class="text-slate-400">მიმღები IBAN:</span><span class="font-mono text-blue-300">${escapeAttr(pricing.iban)}</span></div>
              <div class="flex justify-between"><span class="text-slate-400">მეთოდი:</span><span class="text-slate-300">${escapeAttr(methodLabel)}</span></div>
            </div>

            <button type="button" onclick="closeModal('payment-modal')" class="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition">
              დასრულება
            </button>
          </div>
        `;
      }, 900);
    }

    function openAdminGate() {
      setOwnerModeEnabled(true);
      if (adminPin) {
        document.getElementById('admin-pin-input').value = '';
        document.getElementById('admin-pin-error').classList.add('hidden');
        document.getElementById('admin-pin-modal').classList.remove('hidden');
      } else {
        openAdminPanel();
      }
    }

    function verifyAdminPin() {
      const entered = document.getElementById('admin-pin-input').value;
      if (entered === adminPin) {
        setOwnerModeEnabled(true);
        closeModal('admin-pin-modal');
        openAdminPanel();
      } else {
        document.getElementById('admin-pin-error').classList.remove('hidden');
      }
    }

    function openAdminPanel() {
      setOwnerModeEnabled(true);
      document.getElementById('admin-modal').classList.remove('hidden');
      pullEventsFromRemoteSync();
      switchAdminTab(currentAdminTab);
    }

    function switchAdminTab(tab) {
      currentAdminTab = tab;
      document.querySelectorAll('.admin-tab-btn').forEach(btn => {
        btn.classList.remove('border-blue-500', 'text-blue-400', 'font-bold');
        btn.classList.add('border-transparent', 'text-slate-400', 'font-semibold');
      });
      const activeBtn = document.getElementById('admin-tab-' + tab);
      if (activeBtn) {
        activeBtn.classList.add('border-blue-500', 'text-blue-400', 'font-bold');
        activeBtn.classList.remove('border-transparent', 'text-slate-400', 'font-semibold');
      }
      renderAdminContent();
    }

    function renderAdminContent() {
      const container = document.getElementById('admin-content');
      const totalRevenue = transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const topCount = specialists.filter(s => s.isTop && !s.isBlocked && s.paidActive).length;
      const activeCount = specialists.filter(s => !s.isBlocked && s.paidActive).length;
      const newLeadsCount = clientRequests.filter(r => r.status === 'ახალი').length;

      if (currentAdminTab === 'overview') {
        container.innerHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <span class="text-xs font-semibold text-slate-400">მთლიანი შემოსავალი</span>
              <div class="text-2xl font-extrabold text-emerald-400 mt-1">${totalRevenue}.00 ₾</div>
              <span class="text-[11px] text-slate-500">${transactions.length} ტრანზაქცია</span>
            </div>
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <span class="text-xs font-semibold text-slate-400">აქტიური TOP პროფილები</span>
              <div class="text-2xl font-extrabold text-amber-400 mt-1">${topCount}</div>
              <span class="text-[11px] text-slate-500">გადახდილი განთავსება</span>
            </div>
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <span class="text-xs font-semibold text-slate-400">გადაუხდელი განაცხადი</span>
              <div class="text-2xl font-extrabold text-white mt-1">${pendingSpecialists.length}</div>
              <span class="text-[11px] text-slate-500">ელოდება გადახდას</span>
            </div>
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <span class="text-xs font-semibold text-slate-400">კლიენტების მოთხოვნები</span>
              <div class="text-2xl font-extrabold text-blue-400 mt-1">${clientRequests.length}</div>
              <span class="text-[11px] text-slate-500">${newLeadsCount} დასამუშავებელი</span>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <div class="flex items-center justify-between mb-3">
                <h4 class="font-bold text-sm text-white">ბოლო გადახდები</h4>
                <button type="button" onclick="switchAdminTab('payments')" class="text-xs font-semibold text-blue-400">ყველა →</button>
              </div>
              ${transactions.length === 0 ? '<p class="text-xs text-slate-400 py-6 text-center">ჯერ გადახდები არ შესრულებულა (0₾)</p>' : `
                <div class="space-y-2.5">
                  ${transactions.slice(0, 4).map(t => `
                    <div class="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      <div>
                        <p class="font-bold text-white">${t.specialistName}</p>
                        <span class="text-slate-400">${t.plan} • ${t.date}</span>
                      </div>
                      <span class="font-extrabold text-emerald-400">+${t.amount}₾</span>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>

            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <div class="flex items-center justify-between mb-3">
                <h4 class="font-bold text-sm text-white">ბოლო შემოსული ლიდები (მხოლოდ თქვენთან)</h4>
                <button type="button" onclick="switchAdminTab('leads')" class="text-xs font-semibold text-blue-400">მართვა →</button>
              </div>
              ${clientRequests.length === 0 ? '<p class="text-xs text-slate-400 py-6 text-center">ჯერჯერობით ახალი განაცხადები არ არის</p>' : `
                <div class="space-y-2.5">
                  ${clientRequests.slice(0, 4).map(r => `
                    <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      <div class="flex justify-between font-bold text-white mb-0.5">
                        <span>${r.category} (${r.district})</span>
                        <span class="text-blue-400">${r.clientPhone}</span>
                      </div>
                      <p class="text-slate-400 line-clamp-1">${r.description}</p>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          </div>
        `;
      } else if (currentAdminTab === 'specialists') {
        container.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h4 class="font-bold text-white">აქტიური სპეციალისტები (${activeCount}) • გადაუხდელი (${pendingSpecialists.length})</h4>
            <button type="button" onclick="closeModal('admin-modal'); openAddSpecialistModal()" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">+ ახალი სპეციალისტი</button>
          </div>

          <div class="bg-slate-900 rounded-2xl border border-slate-800 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-950 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th class="p-3.5">სპეციალისტი</th>
                  <th class="p-3.5">კატეგორია / უბანი</th>
                  <th class="p-3.5">ტელეფონი</th>
                  <th class="p-3.5">სტატუსი</th>
                  <th class="p-3.5 text-right">მართვა</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800">
                ${specialists.map(sp => `
                  <tr class="${sp.isBlocked ? 'bg-rose-950/30 opacity-75' : ''}">
                    <td class="p-3.5 font-bold text-white">${sp.name}</td>
                    <td class="p-3.5 text-slate-300">${CATEGORY_LABELS[sp.category]} • ${sp.district}</td>
                    <td class="p-3.5 font-mono text-slate-300">${sp.phone}</td>
                    <td class="p-3.5">
                      <div class="flex flex-wrap gap-1">
                        <span class="px-2 py-0.5 rounded font-bold ${sp.isTop ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-400'}">${sp.isTop ? '★ TOP' : 'არა-TOP'}</span>
                        ${sp.verified ? '<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">✓ სანდო</span>' : ''}
                        ${sp.isBlocked ? '<span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">დაბლოკილი</span>' : ''}
                      </div>
                    </td>
                    <td class="p-3.5 text-right">
                      <div class="inline-flex items-center gap-1.5">
                        <button type="button" onclick="adminToggleTop('${sp.id}')" class="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold">
                          ${sp.isTop ? 'TOP მოხსნა' : '★ TOP ჩართვა'}
                        </button>
                        <button type="button" onclick="adminToggleVerify('${sp.id}')" class="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-bold">
                          ✓
                        </button>
                        <button type="button" onclick="adminToggleBlock('${sp.id}')" class="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold">
                          ${sp.isBlocked ? 'განბლოკვა' : 'დაბლოკვა'}
                        </button>
                        <button type="button" onclick="adminDeleteSpecialist('${sp.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">
                          წაშლა
                        </button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      } else if (currentAdminTab === 'leads') {
        container.innerHTML = `
          <div class="flex items-center justify-between mb-4">
            <div>
              <h4 class="font-bold text-white">კლიენტების მოთხოვნები — მხოლოდ თქვენთან (${clientRequests.length})</h4>
              <p class="text-[11px] text-slate-400">სტუმრების მიერ გამოგზავნილი განაცხადები მოდის პირდაპირ თქვენს ადმინ პანელში</p>
            </div>
            <button type="button" onclick="pullEventsFromRemoteSync(true)" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-blue-300">↻ განახლება</button>
          </div>
          ${clientRequests.length === 0 ? `
            <div class="bg-slate-900 rounded-2xl border border-slate-800 p-10 text-center text-xs text-slate-400">
              ჯერჯერობით მოთხოვნები არ შემოსულა.
            </div>
          ` : `
            <div class="space-y-3">
              ${clientRequests.map((req, idx) => `
                <div class="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <span class="font-mono text-[11px] font-bold text-slate-400">${req.id}</span>
                      <span class="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-xs font-bold">${req.category}</span>
                      <span class="text-xs font-semibold text-slate-300">📍 ${req.district}</span>
                      <span class="text-xs text-amber-300 font-semibold">⏰ ${req.urgency}</span>
                      <span class="text-[11px] text-slate-500">${req.createdAt || ''}</span>
                    </div>
                    <p class="text-sm text-white font-medium mb-1">${req.description}</p>
                    <p class="text-xs text-slate-400">კლიენტი: <strong class="text-slate-200">${req.clientName}</strong> • 📞 <strong class="text-white">${req.clientPhone}</strong> • მიმღები: მხოლოდ ადმინი (${req.target})</p>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <select onchange="adminUpdateLeadStatus(${idx}, this.value)" class="h-9 px-2.5 rounded-xl border border-slate-700 text-xs font-bold bg-slate-950 text-white">
                      <option value="ახალი" ${req.status === 'ახალი' ? 'selected' : ''}>🟡 ახალი</option>
                      <option value="გადაცემულია" ${req.status === 'გადაცემულია' ? 'selected' : ''}>🔵 გადაცემულია</option>
                      <option value="დასრულებული" ${req.status === 'დასრულებული' ? 'selected' : ''}>🟢 დასრულებული</option>
                    </select>
                    <button type="button" onclick="adminDeleteLead(${idx})" class="h-9 px-3 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs font-bold">წაშლა</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        `;
      } else if (currentAdminTab === 'support') {
        container.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h4 class="font-bold text-white">დახმარების ცენტრის მიმართვები — მხოლოდ თქვენთან (${supportTickets.length})</h4>
              <p class="text-[11px] text-emerald-400">✓ აქტიურია Owner Inbox Sync: სხვა მოწყობილობიდან/ბრაუზერიდან გამოგზავნილი Support შეტყობინებები მოდის მხოლოდ თქვენთან</p>
            </div>
            <button type="button" onclick="pullEventsFromRemoteSync(true)" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-blue-300">↻ განახლება</button>
          </div>
          ${supportTickets.length === 0 ? `
            <div class="bg-slate-900 rounded-2xl border border-slate-800 p-10 text-center text-xs text-slate-400">
              ჯერჯერობით დახმარების ცენტრში შეტყობინებები არ შემოსულა.
            </div>
          ` : `
            <div class="space-y-3">
              ${supportTickets.map((t, idx) => `
                <div class="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <span class="font-mono text-[11px] font-bold text-slate-400">${t.id}</span>
                      <span class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-xs font-bold">${t.topic}</span>
                      <span class="text-xs text-slate-400">${t.createdAt}</span>
                    </div>
                    <p class="text-sm text-white font-medium mb-1">${t.message}</p>
                    <p class="text-xs text-slate-400">გამომგზავნი: <strong class="text-slate-200">${t.name}</strong> • კონტაქტი: <strong class="text-blue-400">${t.contact}</strong></p>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <select onchange="adminUpdateSupportStatus(${idx}, this.value)" class="h-9 px-2.5 rounded-xl border border-slate-700 text-xs font-bold bg-slate-950 text-white">
                      <option value="ღია" ${t.status === 'ღია' ? 'selected' : ''}>🟡 ღია</option>
                      <option value="პასუხგაცემული" ${t.status === 'პასუხგაცემული' ? 'selected' : ''}>🔵 პასუხგაცემული</option>
                      <option value="დახურული" ${t.status === 'დახურული' ? 'selected' : ''}>🟢 დახურული</option>
                    </select>
                    <button type="button" onclick="adminDeleteSupportTicket(${idx})" class="h-9 px-3 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs font-bold">წაშლა</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        `;
      } else if (currentAdminTab === 'payments') {
        container.innerHTML = `
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            <div class="bg-slate-900 p-5 rounded-2xl border border-slate-800">
              <h4 class="font-bold text-sm text-white mb-3">TOP პაკეტების ტარიფების მართვა</h4>
              <form onsubmit="adminSavePricing(event)" class="space-y-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-400 mb-1">TOP 7 დღის ფასი (₾)</label>
                  <input id="admin-price-top7" type="number" min="1" required value="${pricing.top7}" class="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-400 mb-1">TOP 30 დღის ფასი (₾)</label>
                  <input id="admin-price-top30" type="number" min="1" required value="${pricing.top30}" class="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white" />
                </div>
                <div class="pt-2 border-t border-slate-800">
                  <label class="block text-xs font-semibold text-slate-400 mb-1">ბანკის IBAN (გადარიცხვისთვის)</label>
                  <input id="admin-pay-iban" type="text" required value="${escapeAttr(pricing.iban)}" class="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-400 mb-1">მიმღების სახელი</label>
                  <input id="admin-pay-recipient" type="text" required value="${escapeAttr(pricing.recipient)}" class="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
                </div>
                <button type="submit" class="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl">ფასების და IBAN-ის შენახვა</button>
              </form>
            </div>

            <div class="lg:col-span-2 bg-slate-900 p-5 rounded-2xl border border-slate-800 overflow-x-auto">
              <div class="flex items-center justify-between mb-3">
                <h4 class="font-bold text-sm text-white">ტრანზაქციების ისტორია (${transactions.length})</h4>
                <span class="text-xs font-extrabold text-emerald-400">სულ: ${totalRevenue}.00 ₾</span>
              </div>
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-950 text-slate-400 font-bold">
                  <tr>
                    <th class="p-2.5">ID</th>
                    <th class="p-2.5">სპეციალისტი</th>
                    <th class="p-2.5">პაკეტი</th>
                    <th class="p-2.5">თანხა</th>
                    <th class="p-2.5">თარიღი</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800">
                  ${transactions.map(t => `
                    <tr>
                      <td class="p-2.5 font-mono font-bold text-slate-400">${t.id}</td>
                      <td class="p-2.5 font-semibold text-white">${t.specialistName}</td>
                      <td class="p-2.5"><span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">${t.plan}</span></td>
                      <td class="p-2.5 font-extrabold text-emerald-400">+${t.amount}₾</td>
                      <td class="p-2.5 text-slate-400">${t.date}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (currentAdminTab === 'security') {
        const savedSyncUrl = localStorage.getItem('serviso_sync_endpoint_v3') || '';
        const savedSyncKey = localStorage.getItem('serviso_sync_apikey_v3') || '';
        const savedRelayCh = localStorage.getItem('serviso_relay_channel_v3') || '';
        container.innerHTML = `
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div class="bg-slate-900 p-6 rounded-2xl border border-slate-800">
              <h4 class="font-bold text-base text-white mb-1">ადმინ პანელის PIN-კოდით დაცვა</h4>
              <p class="text-xs text-slate-400 mb-4">დააყენეთ პაროლი/PIN, რომ ადმინ პანელში შესვლა მხოლოდ თქვენ შეძლოთ.</p>

              <form onsubmit="adminSavePin(event)" class="space-y-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">ახალი PIN კოდი (4-8 სიმბოლო)</label>
                  <input id="new-admin-pin" type="text" maxlength="8" value="${adminPin}" placeholder="მაგ: 1234" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white" />
                </div>
                <div class="flex gap-2">
                  <button type="submit" class="flex-1 h-11 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl">PIN-ის შენახვა</button>
                  ${adminPin ? '<button type="button" onclick="adminRemovePin()" class="px-4 h-11 bg-rose-500/20 text-rose-300 text-xs font-bold rounded-xl">PIN-ის მოხსნა</button>' : ''}
                </div>
              </form>
            </div>

            <div class="bg-slate-900 p-6 rounded-2xl border border-slate-800">
              <h4 class="font-bold text-base text-white mb-1">სხვა მოწყობილობებთან სინქრონიზაცია (Owner Inbox)</h4>
              <p class="text-xs text-slate-400 mb-4">სტუმრების მოთხოვნები და Support შეტყობინებები მოდის მხოლოდ თქვენთან (მფლობელის ადმინ პანელში).</p>

              <form onsubmit="adminSaveSyncConfig(event)" class="space-y-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">Inbox Channel ID (პირადი არხი მხოლოდ თქვენთვის)</label>
                  <input id="admin-relay-ch" type="text" value="${escapeAttr(savedRelayCh)}" placeholder="${escapeAttr(getRelayChannelName())}" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">Sync Endpoint URL (არასავალდებულო)</label>
                  <input id="admin-sync-url" type="url" value="${escapeAttr(savedSyncUrl)}" placeholder="https://your-worker.workers.dev/api/sync" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">API Key / Token (არასავალდებულო)</label>
                  <input id="admin-sync-key" type="password" value="${escapeAttr(savedSyncKey)}" placeholder="••••••••" class="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white" />
                </div>
                <div class="flex gap-2">
                  <button type="submit" class="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl">პარამეტრების შენახვა</button>
                  <button type="button" onclick="pullEventsFromRemoteSync(true)" class="px-4 h-11 bg-slate-800 hover:bg-slate-700 text-blue-300 text-xs font-bold rounded-xl">ტესტი</button>
                </div>
              </form>
            </div>
          </div>
        `;
      }
    }

    function adminSaveSyncConfig(e) {
      e.preventDefault();
      const relayVal = (document.getElementById('admin-relay-ch')?.value || '').trim();
      const urlVal = (document.getElementById('admin-sync-url')?.value || '').trim();
      const keyVal = (document.getElementById('admin-sync-key')?.value || '').trim();
      if (relayVal) {
        localStorage.setItem('serviso_relay_channel_v3', relayVal);
      } else {
        localStorage.removeItem('serviso_relay_channel_v3');
      }
      localStorage.setItem('serviso_sync_endpoint_v3', urlVal);
      localStorage.setItem('serviso_sync_apikey_v3', keyVal);
      showToast('Owner Inbox სინქრონიზაცია შეინახა');
      pullEventsFromRemoteSync(true);
    }

    function adminToggleTop(id) {
      const sp = specialists.find(s => s.id === id);
      if (sp) {
        sp.isTop = !sp.isTop;
        saveAllState(false);
        renderSpecialists();
        renderAdminContent();
        showToast(sp.isTop ? 'TOP სტატუსი ჩაირთო' : 'TOP სტატუსი მოიხსნა');
      }
    }

    function adminToggleVerify(id) {
      const sp = specialists.find(s => s.id === id);
      if (sp) {
        sp.verified = !sp.verified;
        saveAllState(false);
        renderSpecialists();
        renderAdminContent();
      }
    }

    function adminToggleBlock(id) {
      const sp = specialists.find(s => s.id === id);
      if (sp) {
        sp.isBlocked = !sp.isBlocked;
        saveAllState(false);
        renderSpecialists();
        renderAdminContent();
        showToast(sp.isBlocked ? 'პროფილი დაიბლოკა' : 'პროფილი განიბლოკა');
      }
    }

    function adminDeleteSpecialist(id) {
      specialists = specialists.filter(s => s.id !== id);
      saveAllState(false);
      renderSpecialists();
      renderAdminContent();
      showToast('სპეციალისტი წაიშალა');
    }

    function adminUpdateLeadStatus(idx, status) {
      clientRequests[idx].status = status;
      saveAllState(false);
      showToast('ლიდის სტატუსი განახლდა');
    }

    function adminDeleteLead(idx) {
      clientRequests.splice(idx, 1);
      saveAllState(false);
      renderAdminContent();
      showToast('მოთხოვნა წაიშალა');
    }

    function adminSavePricing(e) {
      e.preventDefault();
      pricing.top7 = Number(document.getElementById('admin-price-top7').value) || 15;
      pricing.top30 = Number(document.getElementById('admin-price-top30').value) || 45;
      pricing.iban = (document.getElementById('admin-pay-iban')?.value || pricing.iban).trim();
      pricing.recipient = (document.getElementById('admin-pay-recipient')?.value || pricing.recipient).trim();
      saveAllState(false);
      renderSpecialists();
      showToast('TOP პაკეტის ფასები და IBAN განახლდა!');
    }

    function adminSavePin(e) {
      e.preventDefault();
      const val = document.getElementById('new-admin-pin').value.trim();
      adminPin = val;
      localStorage.setItem('serviso_admin_pin_v3', adminPin);
      renderAdminContent();
      showToast(val ? 'ადმინ PIN კოდი დაყენდა!' : 'PIN კოდი გაუქმდა');
    }

    function adminRemovePin() {
      adminPin = '';
      localStorage.removeItem('serviso_admin_pin_v3');
      renderAdminContent();
      showToast('PIN კოდი მოიხსნა');
    }

    function updateSupportBadge() {
      const openCount = (supportTickets || []).filter(t => t.status !== 'დახურული').length;
      const badge = document.getElementById('admin-support-badge');
      if (badge) badge.textContent = String(openCount);
    }

    function openSupportModal() {
      const modal = document.getElementById('support-modal');
      if (modal) {
        modal.classList.remove('hidden');
      }
    }

    function submitSupportTicket(e) {
      e.preventDefault();
      const ticket = {
        id: 'SUP-' + Math.floor(1000 + Math.random() * 9000),
        recipientRole: 'OWNER_ONLY',
        name: document.getElementById('sup-name').value.trim(),
        contact: document.getElementById('sup-contact').value.trim(),
        topic: document.getElementById('sup-topic').value,
        message: document.getElementById('sup-message').value.trim(),
        status: 'ღია',
        createdAt: new Date().toLocaleString('ka-GE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })
      };
      supportTickets.unshift(ticket);
      saveAllState(false);
      if (syncChannel) {
        syncChannel.postMessage({ type: 'NEW_SUPPORT_TICKET', ticket });
      }
      pushEventToRemoteSync('NEW_SUPPORT_TICKET', ticket);
      e.target.reset();
      closeModal('support-modal');
      showToast('შეტყობინება გაიგზავნა მხოლოდ ადმინისტრაციასთან!');
    }

    function adminUpdateSupportStatus(idx, status) {
      if (supportTickets[idx]) {
        supportTickets[idx].status = status;
        saveAllState(false);
        renderAdminContent();
        showToast('Support შეტყობინების სტატუსი განახლდა');
      }
    }

    function adminDeleteSupportTicket(idx) {
      supportTickets.splice(idx, 1);
      saveAllState(false);
      renderAdminContent();
      showToast('Support შეტყობინება წაიშალა');
    }

    populateDistrictSelects();
    applyOwnerAdminVisibility();
    updateSupportBadge();
    updateHeaderRevenuePill();
    renderSpecialists();
    checkSecretAdminEntry();
    pullEventsFromRemoteSync(false);
    setInterval(() => pullEventsFromRemoteSync(false), 5000);
  