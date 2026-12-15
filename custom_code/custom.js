/**
 * WebGIS & Profil Wilayah Kecamatan Sokaraja
 * Fokus: Batas Administrasi Tingkat Kecamatan & Desa
 */

(function () {
    'use strict';

    // =========================================================================
    // 1. KONFIGURASI STATISTIK KECAMATAN (Mudah diedit sesuai data terbaru)
    // =========================================================================
    const KECAMATAN_STATS = {
        luas: '30,28',       // dalam km²
        jumlahDesa: '5',     // jumlah desa yang ditampilkan
        penduduk: '89.450'   // placeholder jumlah penduduk
    };

    // Palet warna harmonis untuk masing-masing desa
    const VILLAGE_COLORS = {
        'Banjaranyar': '#10b981',       // Emerald 500
        'Banjarsari Kidul': '#0ea5e9',  // Sky 500
        'Karangduren': '#f59e0b',       // Amber 500
        'Klahang': '#8b5cf6',           // Violet 500
        'Lemberang': '#ec4899'          // Pink 500
    };
    const DEFAULT_VILLAGE_COLOR = '#14b8a6';

    // =========================================================================
    // 2. INISIALISASI PETA & BASEMAP
    // =========================================================================
    const map = L.map('map', {
        zoomControl: true,
        attributionControl: true
    }).setView([-7.455, 109.295], 13);

    const basemaps = {
        osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors'
        }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            attribution: '&copy; Esri, Maxar, Earthstar Geographics'
        }),
        clean: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap &copy; CARTO'
        })
    };

    let currentBasemap = basemaps.osm.addTo(map);

    // =========================================================================
    // 3. LAYER BATAS KECAMATAN & DESA
    // =========================================================================
    let selectedLayer = null;
    let selectedVillageName = null;
    const villageLayersMap = new Map(); // namaDesa -> Leaflet layer

    // Layer Batas Kecamatan Sokaraja (kec_sokaraja_1.js)
    const kecamatanLayer = L.geoJson(
        typeof json_kec_sokaraja_1 !== 'undefined' ? json_kec_sokaraja_1 : { type: 'FeatureCollection', features: [] },
        {
            style: {
                color: '#0a192f',
                weight: 3,
                dashArray: '8, 6',
                fillColor: '#0a192f',
                fillOpacity: 0.04
            },
            interactive: false
        }
    ).addTo(map);

    function getVillageColor(name) {
        return VILLAGE_COLORS[name] || DEFAULT_VILLAGE_COLOR;
    }

    function getDefaultVillageStyle(feature) {
        const name = feature.properties.NAMOBJ || feature.properties.WADMKD || 'Desa';
        const color = getVillageColor(name);
        return {
            color: '#ffffff',
            weight: 2,
            opacity: 0.95,
            fillColor: color,
            fillOpacity: 0.45
        };
    }

    function highlightFeatureStyle(layer) {
        layer.setStyle({
            weight: 3,
            color: '#0a192f',
            fillOpacity: 0.72
        });
        if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
            layer.bringToFront();
        }
    }

    function resetFeatureStyle(layer) {
        if (selectedLayer === layer) return;
        desaLayerGroup.resetStyle(layer);
    }

    // Layer Batas Semua Desa (batas_semua_desa_2.js)
    const desaLayerGroup = L.geoJson(
        typeof json_batas_semua_desa_2 !== 'undefined' ? json_batas_semua_desa_2 : { type: 'FeatureCollection', features: [] },
        {
            style: getDefaultVillageStyle,
            onEachFeature: function (feature, layer) {
                const props = feature.properties || {};
                const namaDesa = props.NAMOBJ || props.WADMKD || 'Desa';

                villageLayersMap.set(namaDesa, layer);

                // Label permanen tipis di tengah poligon
                layer.bindTooltip(namaDesa, {
                    permanent: true,
                    direction: 'center',
                    className: 'village-label'
                });

                layer.on({
                    mouseover: function () {
                        if (selectedLayer !== layer) {
                            highlightFeatureStyle(layer);
                        }
                    },
                    mouseout: function () {
                        resetFeatureStyle(layer);
                    },
                    click: function () {
                        selectVillage(namaDesa, layer);
                    }
                });
            }
        }
    ).addTo(map);

    // Fit bounds awal ke wilayah Kecamatan Sokaraja
    if (kecamatanLayer.getBounds().isValid()) {
        map.fitBounds(kecamatanLayer.getBounds(), { padding: [30, 30] });
    } else if (desaLayerGroup.getBounds().isValid()) {
        map.fitBounds(desaLayerGroup.getBounds(), { padding: [30, 30] });
    }

    // =========================================================================
    // 3B. LAYER DETAIL: POLYGON, JALAN (LINE), & POINT (POI)
    // =========================================================================
    function getPolygonStyle(feature) {
        const props = feature.properties || {};
        const key = (props.CARI || props.DESA || props.NAMA_PL || '').toUpperCase();
        const jenis = (props.NAMA_PL || '').toUpperCase();

        if (key === 'RUMAH SAYA') {
            return { color: '#b45309', weight: 2.5, fillColor: '#f59e0b', fillOpacity: 0.85 };
        }
        if (key.includes('SPBU') || jenis.includes('SPBU')) {
            return { color: '#b91c1c', weight: 1.8, fillColor: '#ef4444', fillOpacity: 0.65 };
        }
        if (key.includes('PEMAKAMAN') || jenis.includes('PEMAKAMAN')) {
            return { color: '#334155', weight: 1.5, fillColor: '#64748b', fillOpacity: 0.6 };
        }
        if (key.includes('PENDIDIKAN') || key.includes('SDN') || jenis.includes('PENDIDIKAN')) {
            return { color: '#1d4ed8', weight: 1.5, fillColor: '#3b82f6', fillOpacity: 0.65 };
        }
        if (key.includes('PEMERINTAH') || jenis.includes('PEMERINTAH')) {
            return { color: '#312e81', weight: 1.5, fillColor: '#4f46e5', fillOpacity: 0.65 };
        }
        if (key.includes('BULOG') || key.includes('PT ')) {
            return { color: '#5b21b6', weight: 1.5, fillColor: '#8b5cf6', fillOpacity: 0.6 };
        }
        // Default: Pemukiman (RW 1 - RW 10)
        return { color: '#d97706', weight: 1.2, fillColor: '#fcd34d', fillOpacity: 0.38 };
    }

    const polygonLayer = L.geoJson(
        typeof json_polygon_9 !== 'undefined' ? json_polygon_9 : { type: 'FeatureCollection', features: [] },
        {
            style: getPolygonStyle,
            onEachFeature: function (feature, layer) {
                const props = feature.properties || {};
                const label = props.DESA || props.NAMA_PL || 'Area';
                layer.bindPopup(`<div class="text-xs"><strong>${label}</strong><br><span class="text-slate-500">${props.NAMA_PL || ''}</span></div>`);
            }
        }
    ).addTo(map);

    const jalanLayer = L.geoJson(
        typeof json_JALANDESAKLAHANG_10 !== 'undefined' ? json_JALANDESAKLAHANG_10 : { type: 'FeatureCollection', features: [] },
        {
            style: {
                color: '#e11d48',
                weight: 2.2,
                opacity: 0.85
            },
            onEachFeature: function (feature, layer) {
                const props = feature.properties || {};
                const nama = props.nama_jalan || 'Jalan Desa';
                const kat = props.kategori ? `<br><span class="text-slate-500">${props.kategori}${props.lebar_m ? ' (' + props.lebar_m + ' m)' : ''}</span>` : '';
                layer.bindPopup(`<div class="text-xs"><strong>${nama}</strong>${kat}</div>`);
            }
        }
    ).addTo(map);

    function getPointIcon(name) {
        const n = (name || '').toUpperCase();
        let icon = 'fa-map-marker-alt';
        let bg = '#0ea5e9';

        if (n.includes('MASJID')) {
            return L.divIcon({
                className: 'custom-poi-divicon',
                html: `<div class="poi-marker" style="background:#059669"><svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 2c-.6 1.2-1.8 2.2-3 3.2C6.5 7.2 5 9.2 5 12v8h4v-5a3 3 0 0 1 6 0v5h4v-8c0-2.8-1.5-4.8-4-6.8-1.2-1-2.4-2-3-3.2z"/></svg></div>`,
                iconSize: [26, 26],
                iconAnchor: [13, 13],
                popupAnchor: [0, -14]
            });
        } else if (n.includes('POM') || n.includes('SPBU')) {
            icon = 'fa-gas-pump';
            bg = '#dc2626';
        } else if (n.includes('SDN') || n.includes('SEKOLAH') || n.includes('PENDIDIKAN')) {
            icon = 'fa-school';
            bg = '#2563eb';
        } else if (n.includes('PEMERINTAH')) {
            return L.divIcon({
                className: 'custom-poi-divicon',
                html: `<div class="poi-marker" style="background:#1e3a8a"><svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 2L2 7v2h20V7L12 2zm-7 9v7H3v2h18v-2h-2v-7h-2v7h-4v-7h-2v7H7v-7H5z"/></svg></div>`,
                iconSize: [26, 26],
                iconAnchor: [13, 13],
                popupAnchor: [0, -14]
            });
        } else if (n.includes('COFFE')) {
            icon = 'fa-coffee';
            bg = '#78350f';
        } else if (n.includes('WARUNG MAKAN')) {
            icon = 'fa-utensils';
            bg = '#ea580c';
        } else if (n.includes('ALFAMART') || n.includes('TOKO') || n.includes('KELONTONG') || n.includes('KELONOTNG')) {
            icon = 'fa-store';
            bg = '#d97706';
        } else if (n.includes('BENGKEL') || n.includes('SPAREPART')) {
            icon = 'fa-wrench';
            bg = '#475569';
        } else if (n.includes('PEMAKAMAN')) {
            icon = 'fa-tree';
            bg = '#64748b';
        } else if (n.includes('GUDANG') || n.includes('PT ')) {
            icon = 'fa-industry';
            bg = '#4f46e5';
        } else if (n.includes('HP')) {
            icon = 'fa-mobile-alt';
            bg = '#0891b2';
        } else if (n.includes('JAHIT')) {
            icon = 'fa-cut';
            bg = '#db2777';
        } else if (n.includes('BURUNG')) {
            icon = 'fa-dove';
            bg = '#0d9488';
        }

        return L.divIcon({
            className: 'custom-poi-divicon',
            html: `<div class="poi-marker" style="background:${bg}"><i class="fas ${icon}"></i></div>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
            popupAnchor: [0, -14]
        });
    }

    const pointLayer = L.geoJson(
        typeof json_POINT_8 !== 'undefined' ? json_POINT_8 : { type: 'FeatureCollection', features: [] },
        {
            pointToLayer: function (feature, latlng) {
                const props = feature.properties || {};
                const nama = props.nm_point || props.CARI || '';
                return L.marker(latlng, { icon: getPointIcon(nama) });
            },
            onEachFeature: function (feature, layer) {
                const props = feature.properties || {};
                const nama = props.nm_point || props.CARI || 'Titik Lokasi';
                layer.bindPopup(`<div class="text-xs"><strong>${nama}</strong></div>`);
            }
        }
    ).addTo(map);

    // =========================================================================
    // 4. PENCARIAN DESA, RUMAH & FASILITAS (leaflet-search)
    // =========================================================================
    // Kumpulkan semua layer fitur (bukan nested group) agar leaflet-search bisa membaca properti CARI
    const searchGroup = L.layerGroup();
    [desaLayerGroup, polygonLayer, jalanLayer, pointLayer].forEach(function (grp) {
        grp.eachLayer(function (lyr) {
            if (lyr.feature && lyr.feature.properties && lyr.feature.properties.CARI) {
                searchGroup.addLayer(lyr);
            }
        });
    });

    if (typeof L.Control.Search !== 'undefined') {
        const searchControl = new L.Control.Search({
            layer: searchGroup,
            propertyName: 'CARI',
            marker: false,
            initial: false,
            collapsed: false,
            textPlaceholder: 'Cari desa, rumah, jalan, POI...',
            moveToLocation: function (latlng, title, mapInstance) {
                const targetDesa = villageLayersMap.get(title);
                if (targetDesa) {
                    selectVillage(title, targetDesa);
                    return;
                }
                // Cari di polygon, jalan, atau point
                let found = false;
                [polygonLayer, jalanLayer, pointLayer].forEach(function (grp) {
                    if (found) return;
                    grp.eachLayer(function (lyr) {
                        const p = lyr.feature && lyr.feature.properties;
                        if (p && p.CARI === title) {
                            found = true;
                            if (lyr.getBounds) {
                                mapInstance.flyToBounds(lyr.getBounds(), { padding: [50, 50], maxZoom: 18, duration: 0.8 });
                            } else {
                                mapInstance.flyTo(latlng, 18, { duration: 0.8 });
                            }
                            if (lyr.openPopup) lyr.openPopup();
                        }
                    });
                });
                if (!found) {
                    mapInstance.flyTo(latlng, 17, { duration: 0.8 });
                }
            }
        });
        map.addControl(searchControl);
    }

    // =========================================================================
    // 5. FUNGSI PILIH DESA, PANEL DETAIL & NAVIGASI SIDEBAR
    // =========================================================================
    const detailPanel = document.getElementById('detail-panel');
    const detailTitle = document.getElementById('detail-title');
    const detailLuas = document.getElementById('detail-luas');
    const detailKode = document.getElementById('detail-kode');
    const detailKecamatan = document.getElementById('detail-kecamatan');
    const detailKabupaten = document.getElementById('detail-kabupaten');
    const detailProvinsi = document.getElementById('detail-provinsi');
    const detailUupp = document.getElementById('detail-uupp');

    function selectVillage(namaDesa, layer) {
        // Reset style layer sebelumnya
        if (selectedLayer && selectedLayer !== layer) {
            const prev = selectedLayer;
            selectedLayer = null;
            desaLayerGroup.resetStyle(prev);
        }

        selectedLayer = layer;
        selectedVillageName = namaDesa;
        highlightFeatureStyle(layer);

        // FlyTo ke batas desa
        if (layer.getBounds && layer.getBounds().isValid()) {
            map.flyToBounds(layer.getBounds(), {
                padding: [60, 60],
                duration: 0.8
            });
        }

        // Update Panel Detail Kanan
        const props = (layer.feature && layer.feature.properties) || {};
        detailTitle.textContent = 'Desa ' + namaDesa;
        detailLuas.textContent = props.luas ? Number(props.luas).toFixed(2) + ' km²' : '- km²';
        detailKode.textContent = props.KDEPUM || '-';
        detailKecamatan.textContent = props.WADMKC || 'Sokaraja';
        detailKabupaten.textContent = props.WADMKK || 'Banyumas';
        detailProvinsi.textContent = props.WADMPR || 'Jawa Tengah';
        detailUupp.textContent = props.UUPP || 'Batas Administrasi Resmi';

        detailPanel.classList.add('open');

        // Update active state di daftar sidebar
        document.querySelectorAll('.village-item').forEach(function (el) {
            if (el.dataset.village === namaDesa) {
                el.classList.add('active');
            } else {
                el.classList.remove('active');
            }
        });
    }

    // Populate Daftar Desa di Sidebar & Legenda
    function populateVillageListAndLegend() {
        const listContainer = document.getElementById('village-list');
        const legendContainer = document.getElementById('legend-villages');
        const names = Array.from(villageLayersMap.keys()).sort();

        listContainer.innerHTML = '';
        legendContainer.innerHTML = '';

        names.forEach(function (name) {
            const layer = villageLayersMap.get(name);
            const props = (layer.feature && layer.feature.properties) || {};
            const color = getVillageColor(name);
            const luasText = props.luas ? Number(props.luas).toFixed(2) + ' km²' : '';

            // Sidebar item
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.village = name;
            btn.className = 'village-item w-full text-left px-3 py-2 rounded-xl bg-white/75 border border-slate-200/70 hover:bg-white hover:border-emerald-400 flex items-center justify-between gap-2';
            btn.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-3 h-3 rounded-full shrink-0 shadow-sm" style="background:${color}"></span>
                    <span class="text-xs font-semibold text-navy-900 truncate">${name}</span>
                </div>
                <span class="text-[10px] font-medium text-slate-500 shrink-0">${luasText}</span>
            `;
            btn.addEventListener('click', function () {
                selectVillage(name, layer);
            });
            listContainer.appendChild(btn);

            // Legend item
            const leg = document.createElement('div');
            leg.className = 'flex items-center gap-2';
            leg.innerHTML = `
                <span class="w-3 h-3 rounded-sm shrink-0" style="background:${color}; opacity:0.75"></span>
                <span class="text-slate-700 font-medium truncate">${name}</span>
            `;
            legendContainer.appendChild(leg);
        });
    }

    // Set Statistik Kecamatan
    document.getElementById('stat-luas').textContent = KECAMATAN_STATS.luas;
    document.getElementById('stat-desa').textContent = KECAMATAN_STATS.jumlahDesa;
    document.getElementById('stat-penduduk').textContent = KECAMATAN_STATS.penduduk;

    populateVillageListAndLegend();

    // =========================================================================
    // 6. EVENT LISTENERS UI & KONTROL
    // =========================================================================
    // Toggle Legend (Geser ke kanan untuk sembunyikan)
    const mapLegend = document.getElementById('map-legend');
    const btnToggleLegend = document.getElementById('btn-toggle-legend');
    if (window.innerWidth <= 768) {
        mapLegend.classList.add('collapsed');
    }
    btnToggleLegend.addEventListener('click', function () {
        mapLegend.classList.toggle('collapsed');
    });

    // Toggle Sidebar
    const sidebar = document.getElementById('left-sidebar');
    if (window.innerWidth <= 768) {
        sidebar.classList.add('collapsed');
        document.body.classList.add('sidebar-collapsed');
    }
    document.getElementById('btn-toggle-sidebar').addEventListener('click', function () {
        sidebar.classList.toggle('collapsed');
        document.body.classList.toggle('sidebar-collapsed');
    });

    // Close Detail Panel
    document.getElementById('btn-close-detail').addEventListener('click', function () {
        detailPanel.classList.remove('open');
        if (selectedLayer) {
            const prev = selectedLayer;
            selectedLayer = null;
            selectedVillageName = null;
            desaLayerGroup.resetStyle(prev);
        }
        document.querySelectorAll('.village-item').forEach(function (el) {
            el.classList.remove('active');
        });
    });

    // Zoom ke Desa Ini
    document.getElementById('btn-zoom-detail').addEventListener('click', function () {
        if (selectedLayer && selectedLayer.getBounds().isValid()) {
            map.flyToBounds(selectedLayer.getBounds(), { padding: [40, 40], duration: 0.7 });
        }
    });

    // Reset Peta
    document.getElementById('btn-reset-view').addEventListener('click', function () {
        if (kecamatanLayer.getBounds().isValid()) {
            map.flyToBounds(kecamatanLayer.getBounds(), { padding: [30, 30], duration: 0.8 });
        }
        document.getElementById('btn-close-detail').click();
    });

    // Toggle Layer Kecamatan & Desa
    document.getElementById('toggle-kecamatan').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(kecamatanLayer);
        } else {
            map.removeLayer(kecamatanLayer);
        }
    });

    document.getElementById('toggle-desa').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(desaLayerGroup);
        } else {
            map.removeLayer(desaLayerGroup);
        }
    });

    document.getElementById('toggle-polygon').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(polygonLayer);
        } else {
            map.removeLayer(polygonLayer);
        }
    });

    document.getElementById('toggle-jalan').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(jalanLayer);
        } else {
            map.removeLayer(jalanLayer);
        }
    });

    document.getElementById('toggle-point').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(pointLayer);
        } else {
            map.removeLayer(pointLayer);
        }
    });

    // Basemap Switcher
    document.querySelectorAll('.basemap-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const key = btn.dataset.basemap;
            if (!basemaps[key]) return;

            map.removeLayer(currentBasemap);
            currentBasemap = basemaps[key].addTo(map);
            currentBasemap.bringToBack();

            document.querySelectorAll('.basemap-btn').forEach(function (b) {
                b.classList.remove('active');
            });
            btn.classList.add('active');
        });
    });

    // Fullscreen Presentation Mode
    const btnFullscreen = document.getElementById('btn-fullscreen');
    btnFullscreen.addEventListener('click', function () {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(function () {});
            btnFullscreen.innerHTML = '<i class="fas fa-compress text-xs"></i><span class="hidden sm:inline">Keluar</span>';
        } else {
            document.exitFullscreen();
            btnFullscreen.innerHTML = '<i class="fas fa-expand text-xs"></i><span class="hidden sm:inline">Presentasi</span>';
        }
    });

    // Modal Profil Kecamatan
    const modalProfil = document.getElementById('modal-profil');
    document.getElementById('btn-profil-kecamatan').addEventListener('click', function () {
        modalProfil.classList.remove('hidden');
        modalProfil.classList.add('flex');
    });
    document.getElementById('btn-close-modal').addEventListener('click', function () {
        modalProfil.classList.add('hidden');
        modalProfil.classList.remove('flex');
    });
    modalProfil.addEventListener('click', function (e) {
        if (e.target === modalProfil) {
            modalProfil.classList.add('hidden');
            modalProfil.classList.remove('flex');
        }
    });
})();
