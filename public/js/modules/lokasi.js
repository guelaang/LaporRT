/**
 * LaporRT - Lokasi (GPS + peta Leaflet/OpenStreetMap)
 * Leaflet (berkas lokal) dimuat lazy hanya saat dibutuhkan; gambar peta dari OpenStreetMap. Tanpa internet, form tetap jalan (isi lokasi teks).
 */
const Lokasi = (() => {
  const LEAFLET_JS  = '/js/vendor/leaflet/leaflet.js';
  const LEAFLET_CSS = '/js/vendor/leaflet/leaflet.css';
  const DEFAULT_CENTER = [-6.2088, 106.8456];   // ubah sesuai wilayah RT Anda
  let lat = null, lng = null, loading = null;

  const loadLeaflet = () => {
    if (window.L) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LEAFLET_CSS; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = LEAFLET_JS; s.onload = resolve; s.onerror = () => { loading = null; reject(new Error('offline')); };
      document.head.appendChild(s);
    });
    return loading;
  };

  const tiles = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' });
  const dot = (la, ln) => L.circleMarker([la, ln], { radius: 9, color: '#fff', weight: 3, fillColor: '#ef4444', fillOpacity: 1 });

  const mountPicker = (box) => {
    if (!box) return; lat = lng = null;
    box.innerHTML = `
      <div class="form-group">
        <label class="form-label">Titik Lokasi di Peta (Opsional)</label>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.5rem">
          <button type="button" class="btn btn-secondary btn-sm" id="lok-gps">📍 Gunakan lokasi saya</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lok-clear" style="display:none">✕ Hapus titik</button>
        </div>
        <div id="lok-map" class="lok-map" style="display:none"></div>
        <p class="form-hint" id="lok-info">Ketuk tombol di atas atau pilih titik langsung di peta.</p>
      </div>`;
    const info = box.querySelector('#lok-info'), clearBtn = box.querySelector('#lok-clear'), mapEl = box.querySelector('#lok-map');
    let map = null, marker = null;

    const setPoint = (la, ln) => {
      lat = +la.toFixed(6); lng = +ln.toFixed(6);
      info.textContent = `Koordinat: ${lat}, ${lng}`; clearBtn.style.display = '';
      if (map) { marker && marker.remove(); marker = dot(lat, lng).addTo(map); map.setView([lat, lng], 17); }
    };
    const ensureMap = async () => {
      mapEl.style.display = '';
      try { await loadLeaflet(); } catch { mapEl.style.display = 'none'; info.textContent = 'Peta tidak dapat dimuat (offline). Koordinat GPS tetap bisa disimpan.'; return false; }
      if (!map) {
        map = L.map(mapEl).setView(DEFAULT_CENTER, 15); tiles().addTo(map);
        map.on('click', (e) => setPoint(e.latlng.lat, e.latlng.lng));
        setTimeout(() => map.invalidateSize(), 200);
      }
      return true;
    };
    box.querySelector('#lok-gps').onclick = async () => {
      if (!navigator.geolocation) { Toast.warning('Perangkat tidak mendukung GPS'); return; }
      info.textContent = 'Mencari lokasi...';
      navigator.geolocation.getCurrentPosition(
        async (p) => { await ensureMap(); setPoint(p.coords.latitude, p.coords.longitude); },
        () => { info.textContent = 'Izin lokasi ditolak/gagal. Pilih titik manual di peta.'; ensureMap(); },
        { enableHighAccuracy: true, timeout: 10000 });
    };
    clearBtn.onclick = () => { lat = lng = null; marker && marker.remove(); marker = null; clearBtn.style.display = 'none'; info.textContent = 'Titik dihapus.'; };
    ensureMap();
  };

  const renderStatic = async (box, la, ln) => {
    if (!box || la == null) return;
    try { await loadLeaflet(); } catch { box.innerHTML = `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${la}&mlon=${ln}#map=18/${la}/${ln}">🗺️ Buka di peta</a>`; return; }
    const map = L.map(box, { scrollWheelZoom: false }).setView([la, ln], 17); tiles().addTo(map); dot(la, ln).addTo(map);
    setTimeout(() => map.invalidateSize(), 200);
  };

  return { mountPicker, renderStatic, getLat: () => lat, getLng: () => lng };
})();
