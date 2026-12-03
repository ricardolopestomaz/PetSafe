import { Leitura } from "@/services/leituras";
import { CAT_SVG_STRING, DOG_SVG_STRING } from "@/components/PetIcons";

export interface GenerateLeafletHtmlParams {
  leituras: Leitura[];
  activeId: string;
  mostrarTrajeto?: boolean;
}

// Serializa um valor para ser colocado DENTRO de uma tag <script>.
// Escapa "<", ">" e "&" para que um texto como "</script>" vindo do banco
// não feche a tag e injete HTML, e U+2028/U+2029, que quebram JS antigo.
function paraScript(valor: unknown): string {
  return JSON.stringify(valor)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// Garante número válido (coordenadas entram direto no JS do mapa)
function coordenada(valor: unknown, padrao: number): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

export function generateLeafletHtml({
  leituras,
  activeId,
  mostrarTrajeto = true,
}: GenerateLeafletHtmlParams): string {
  const defaultCenter =
    leituras.length > 0
      ? [
          coordenada(leituras[0].latitude, -10.1843),
          coordenada(leituras[0].longitude, -48.3336),
        ]
      : [-10.1843, -48.3336];

  const jsonLeituras = paraScript(leituras);
  const jsonActiveId = paraScript(String(activeId ?? ""));

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>PetSafe Mapa Interativo</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.min.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    html, body, #map {
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      background-color: #F3F4F6;
      font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    /* Marcador Customizado com Pegada de Cachorro */
    .pin-container {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
    }
    .pin-circle {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #202055;
      border: 3px solid #FFFFFF;
      box-shadow: 0 4px 10px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s;
    }
    .pin-point {
      width: 0;
      height: 0;
      border-left: 6px solid transparent;
      border-right: 6px solid transparent;
      border-top: 8px solid #202055;
      margin-top: -1px;
    }

    /* Estilo do Marcador Mais Recente */
    .pin-container.is-latest .pin-circle {
      background: #FFB101;
      border-color: #202055;
      color: #202055;
      width: 42px;
      height: 42px;
    }
    .pin-container.is-latest .pin-point {
      border-top-color: #FFB101;
      border-top-width: 10px;
    }

    /* Radar de pulso no último escaneamento */
    .radar-pulse {
      position: absolute;
      top: -10px;
      left: -10px;
      width: 62px;
      height: 62px;
      border-radius: 50%;
      background: rgba(255, 177, 1, 0.45);
      animation: radar 1.8s infinite ease-out;
      pointer-events: none;
      z-index: -1;
    }
    @keyframes radar {
      0% { transform: scale(0.6); opacity: 1; }
      100% { transform: scale(1.6); opacity: 0; }
    }

    .badge-ordem {
      position: absolute;
      top: -12px;
      background: #202055;
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 10px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      white-space: nowrap;
      border: 1px solid #FFFFFF;
    }
    .pin-container.is-latest .badge-ordem {
      background: #FFB101;
      color: #202055;
      border-color: #202055;
      font-weight: 800;
    }

    .pin-container.is-active .pin-circle {
      transform: scale(1.25);
      border-color: #FFB101;
      box-shadow: 0 0 0 5px rgba(255, 177, 1, 0.4);
    }

    /* Estilo de Popup do Leaflet */
    .leaflet-popup-content-wrapper {
      border-radius: 14px;
      padding: 4px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.22);
    }
    .popup-box {
      font-size: 13px;
      line-height: 1.4;
      color: #1F2937;
      min-width: 190px;
    }
    .popup-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 6px;
      background: #F0F0F8;
      color: #202055;
    }
    .popup-badge.latest {
      background: #FEF3C7;
      color: #92400E;
    }
    .popup-pet {
      font-size: 15px;
      font-weight: 700;
      color: #202055;
      margin: 0 0 2px 0;
    }
    .popup-time {
      font-size: 11px;
      color: #6B7280;
      margin-bottom: 6px;
    }
    .popup-addr {
      font-size: 12px;
      color: #374151;
      margin-bottom: 6px;
    }
    .popup-device {
      font-size: 10px;
      color: #9CA3AF;
      border-top: 1px solid #F3F4F6;
      padding-top: 4px;
    }
    .popup-btn-rota {
      display: block;
      text-align: center;
      background: #202055;
      color: #FFFFFF !important;
      text-decoration: none;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 8px;
      margin-top: 8px;
      font-size: 11px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const leituras = ${jsonLeituras};
    let activeId = ${jsonActiveId};
    const mostrarTrajeto = ${mostrarTrajeto ? "true" : "false"};

    // Escapa texto antes de colocá-lo no HTML dos pins/popups (evita XSS)
    function esc(valor) {
      return String(valor == null ? '' : valor)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function num(valor) {
      const n = Number(valor);
      return Number.isFinite(n) ? n : null;
    }

    function notificarApp(data) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(data));
          return;
        }
      } catch (err) {}
      try {
        // Web: o iframe é sandbox (origem opaca), então não há origem nomeável
        // para usar como alvo. A mensagem só leva {type, id}, nada sensível,
        // e o app (PetMap.web) confere que ela veio deste iframe.
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(data, '*');
        }
      } catch (err) {}
    }

    // Camada vetorial OpenFreeMap Liberty (estilo moderno, gratuito e sem API key),
    // com fallback automático para Esri World Street Map caso WebGL não esteja disponível.
    function criarCamadaRuas() {
      if (typeof L.maplibreGL === 'function') {
        try {
          return L.maplibreGL({
            style: 'https://tiles.openfreemap.org/styles/liberty',
            attribution: '© OpenFreeMap © OpenStreetMap contributors'
          });
        } catch (_) {}
      }
      return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '© Esri'
      });
    }

    let streetLayer = criarCamadaRuas();

    const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      attribution: '© Esri'
    });

    const map = L.map('map', {
      center: [${defaultCenter[0]}, ${defaultCenter[1]}],
      zoom: 14,
      layers: [streetLayer],
      zoomControl: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const markersMap = {};
    const latlngs = [];

    // Ícones SVG para os marcadores do mapa
    const dogSvg = \`${DOG_SVG_STRING}\`;
    const catSvg = \`${CAT_SVG_STRING}\`;
    const pawSvg = \`<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C10.9 2 10 2.9 10 4C10 5.1 10.9 6 12 6C13.1 6 14 5.1 14 4C14 2.9 13.1 2 12 2M6 6C4.9 6 4 6.9 4 8C4 9.1 4.9 10 6 10C7.1 10 8 9.1 8 8C8 6.9 7.1 6 6 6M18 6C16.9 6 16 6.9 16 8C16 9.1 16.9 10 18 10C19.1 10 20 9.1 20 8C20 6.9 19.1 6 18 6M8.5 13C7.1 13 6 14.1 6 15.5C6 17.5 8 20 12 22C16 20 18 17.5 18 15.5C18 14.1 16.9 13 15.5 13C14.3 13 13.2 13.8 12.8 14.9C12.5 14.8 12.2 14.8 12 14.8C11.8 14.8 11.5 14.8 11.2 14.9C10.8 13.8 9.7 13 8.5 13Z" />
    </svg>\`;

    function getPetPinIcon(especie) {
      const e = (especie || '').toLowerCase();
      if (e.includes('cachorro') || e.includes('cão') || e.includes('cao') || e.includes('dog')) {
        return dogSvg;
      }
      if (e.includes('gato') || e.includes('cat') || e.includes('felin')) {
        return catSvg;
      }
      return pawSvg;
    }

    leituras.forEach((l, index) => {
      const isLatest = index === 0;
      const isActive = l.id === activeId;
      const numOrdem = leituras.length - index;
      const lat = num(l.latitude);
      const lng = num(l.longitude);
      if (lat === null || lng === null) return; // ignora leitura sem coordenada válida
      const coord = [lat, lng];
      latlngs.push(coord);

      const html = \`
        <div class="pin-container \${isLatest ? 'is-latest' : ''} \${isActive ? 'is-active' : ''}" id="pin-\${esc(l.id)}">
          \${isLatest ? '<div class="radar-pulse"></div>' : ''}
          <div class="badge-ordem">\${isLatest ? '★ #1 Mais Recente' : '#' + numOrdem}</div>
          <div class="pin-circle">
            \${getPetPinIcon(l.pet?.especie)}
          </div>
          <div class="pin-point"></div>
        </div>
      \`;

      const customIcon = L.divIcon({
        className: 'custom-leaflet-icon',
        html: html,
        iconSize: [44, 52],
        iconAnchor: [22, 52],
        popupAnchor: [0, -50]
      });

      const dateStr = esc(new Date(l.criado_em).toLocaleString('pt-BR'));
      const googleMapsUrl = esc(\`https://www.google.com/maps/dir/?api=1&destination=\${lat},\${lng}\`);
      const nomePet = esc(l.pet?.nome || 'Medalha PetSafe');
      const endereco = esc(l.endereco_aproximado || (l.bairro ? l.bairro + ', Palmas' : 'Coordenadas'));
      const dispositivo = esc(l.lido_por_dispositivo);

      const popupContent = \`
        <div class="popup-box">
          <div class="popup-badge \${isLatest ? 'latest' : ''}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="vertical-align: -1px; margin-right: 4px;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
            \${isLatest ? 'ÚLTIMO ESCANEAMENTO' : 'Escaneamento #' + numOrdem}
          </div>
          <h4 class="popup-pet">\${nomePet}</h4>
          <div class="popup-time">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 4px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            \${dateStr}
          </div>
          <div class="popup-addr">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            \${endereco}
          </div>
          \${dispositivo ? \`
            <div class="popup-device">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px;"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
              \${dispositivo}
            </div>\` : ''}
          <a class="popup-btn-rota" href="\${googleMapsUrl}" target="_blank" rel="noopener noreferrer">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 6px;"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
            Traçar Rota no Google Maps
          </a>
        </div>
      \`;

      const marker = L.marker(coord, { icon: customIcon }).addTo(map);
      marker.bindPopup(popupContent);

      marker.on('click', () => {
        highlightPin(l.id);
        notificarApp({ type: 'MARKER_CLICKED', id: l.id });
      });

      markersMap[l.id] = { marker, coord, isLatest, numOrdem };
    });

    // Traçado de rota conectando os escaneamentos em ordem cronológica
    let polyline = null;
    if (mostrarTrajeto && latlngs.length > 1) {
      polyline = L.polyline(latlngs, {
        color: '#202055',
        weight: 3.5,
        opacity: 0.75,
        dashArray: '8, 8',
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);
    }

    // Ajusta o zoom inicial para englobar todos os pontos com margem
    if (latlngs.length > 1) {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [60, 60] });
    } else if (latlngs.length === 1) {
      map.setView(latlngs[0], 16);
    }

    function highlightPin(id) {
      activeId = id;
      document.querySelectorAll('.pin-container').forEach(el => {
        el.classList.remove('is-active');
      });
      const current = document.getElementById('pin-' + id);
      if (current) current.classList.add('is-active');
    }

    function moverMapaPara(coord, zoom) {
      if (!Array.isArray(coord) || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) return;
      const size = map.getSize();
      if (!size || size.x === 0 || size.y === 0) {
        map.invalidateSize();
        map.setView(coord, zoom);
        return;
      }
      const center = map.getCenter();
      const mesmaPosicao =
        center &&
        Math.abs(center.lat - coord[0]) < 1e-6 &&
        Math.abs(center.lng - coord[1]) < 1e-6 &&
        map.getZoom() === zoom;
      if (mesmaPosicao) {
        map.setView(coord, zoom);
        return;
      }
      try {
        map.flyTo(coord, zoom, { duration: 0.8 });
      } catch (_) {
        map.setView(coord, zoom);
      }
    }

    function processarComando(data) {
      if (!data || !data.type) return;

      if (data.type === 'SELECT_SCAN') {
        const id = String(data.id);
        if (Object.prototype.hasOwnProperty.call(markersMap, id)) {
          highlightPin(id);
          moverMapaPara(markersMap[id].coord, 16);
          markersMap[id].marker.openPopup();
        }
      } else if (data.type === 'FIT_ALL') {
        if (latlngs.length > 0) {
          const size = map.getSize();
          if (!size || size.x === 0 || size.y === 0) map.invalidateSize();
          map.fitBounds(L.latLngBounds(latlngs), { padding: [60, 60] });
        }
      } else if (data.type === 'CENTER_LATEST') {
        const first = leituras[0];
        if (first && Object.prototype.hasOwnProperty.call(markersMap, String(first.id))) {
          moverMapaPara(markersMap[first.id].coord, 16);
          markersMap[first.id].marker.openPopup();
          highlightPin(first.id);
        }
      } else if (data.type === 'SET_LAYER') {
        if (data.layer === 'satelite') {
          if (map.hasLayer(streetLayer)) map.removeLayer(streetLayer);
          if (!map.hasLayer(satelliteLayer)) satelliteLayer.addTo(map);
        } else {
          if (map.hasLayer(satelliteLayer)) map.removeLayer(satelliteLayer);
          if (!map.hasLayer(streetLayer)) {
            streetLayer = criarCamadaRuas();
            streetLayer.addTo(map);
          }
        }
      } else if (data.type === 'USER_LOCATION') {
        const uLat = num(data.lat);
        const uLng = num(data.lng);
        if (uLat === null || uLng === null) return;
        const userCoord = [uLat, uLng];
        L.circleMarker(userCoord, {
          radius: 8,
          fillColor: '#2D2D72',
          color: '#FFFFFF',
          weight: 3,
          fillOpacity: 1
        }).addTo(map).bindPopup("Você está aqui").openPopup();
        moverMapaPara(userCoord, 15);
      }
    }

    window.processarComando = processarComando;

    // No app nativo os comandos chegam por injectJavaScript (processarComando).
    // Na web chegam por postMessage: só aceita os que vêm da janela que
    // contém o iframe (o PetMap.web), ignorando qualquer outra origem.
    window.addEventListener('message', function(e) {
      if (window.parent === window || e.source !== window.parent) return;
      var d = e.data;
      if (typeof d === 'string') {
        try { d = JSON.parse(d); } catch(_) { return; }
      }
      if (!d || typeof d !== 'object') return;
      processarComando(d);
    });

    // Notifica que o mapa está pronto
    notificarApp({ type: 'MAP_READY' });
  </script>
</body>
</html>`;
}
