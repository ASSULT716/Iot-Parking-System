import React, { useEffect, useRef } from 'react';

// 우진해장국 및 주변 주차장 실제 위도/경도(GPS) 좌표
export const DESTINATION_GEO = {
  name: '우진해장국',
  lat: 33.51152,
  lng: 126.52012
};

export default function InteractiveMap({ parkingLots, selectedLot, onSelectLot }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const polylineRef = useRef(null);

  // Leaflet 라이브러리 동적 로드 및 지도 초기화
  useEffect(() => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const loadLeaflet = () => {
      if (window.L && !mapInstanceRef.current && mapContainerRef.current) {
        const L = window.L;

        const map = L.map(mapContainerRef.current, {
          center: [DESTINATION_GEO.lat, DESTINATION_GEO.lng],
          zoom: 17,
          zoomControl: true
        });

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          maxZoom: 19
        }).addTo(map);

        mapInstanceRef.current = map;

        map.whenReady(() => {
          map.invalidateSize();
          renderMarkersAndRoute();
        });
      }
    };

    if (window.L) {
      loadLeaflet();
    } else {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = loadLeaflet;
      document.body.appendChild(script);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 마커 및 연결 경로 렌더링 함수 (polyline 재사용 및 좌표 업데이트 방식 적용)
  const renderMarkersAndRoute = () => {
    const map = mapInstanceRef.current;
    const L = window.L;
    if (!map || !L) return;

    try {
      // 1. 기존 마커 안전하게 제거 후 재생성
      if (markersRef.current && Array.isArray(markersRef.current)) {
        markersRef.current.forEach((m) => {
          if (m && map.hasLayer(m)) {
            map.removeLayer(m);
          }
        });
      }
      markersRef.current = [];

      // 📍 목적지 마커 추가
      const destIcon = L.divIcon({
        className: 'custom-dest-marker',
        html: `
          <div style="transform: translate(-50%, -100%);" class="flex flex-col items-center">
            <div class="bg-red-600 text-white font-black text-[11px] px-2 py-1 rounded-full shadow-lg border border-white/60 flex items-center gap-1 whitespace-nowrap animate-bounce">
              📍 우진해장국
            </div>
            <div class="w-2.5 h-2.5 bg-red-600 rotate-45 -mt-1.5 border-r border-b border-white/60"></div>
          </div>
        `,
        iconSize: [0, 0]
      });

      const destMarker = L.marker([DESTINATION_GEO.lat, DESTINATION_GEO.lng], { icon: destIcon }).addTo(map);
      markersRef.current.push(destMarker);

      // 🅿️ 주차장 마커 리스트 추가
      parkingLots.forEach((lot) => {
        const isSelected = selectedLot?.id === lot.id;

        const badgeColor = isSelected
          ? 'bg-blue-600 text-white border-white ring-4 ring-blue-500/40 shadow-blue-500/50 scale-110'
          : lot.type === 'private'
          ? 'bg-purple-900/90 text-purple-200 border-purple-400'
          : 'bg-emerald-900/90 text-emerald-200 border-emerald-400';

        const lotIcon = L.divIcon({
          className: 'custom-lot-marker',
          html: `
            <div style="transform: translate(-50%, -100%); cursor: pointer;" class="flex flex-col items-center group">
              <div class="px-2.5 py-1 rounded-xl text-[11px] font-black shadow-2xl flex items-center gap-1 border whitespace-nowrap transition-all ${badgeColor}">
                <span>${lot.type === 'private' ? '🏠' : '🅿️'}</span>
                <span>${(lot.hourlyRate || 0).toLocaleString()}원</span>
                <span class="text-[9px] opacity-80">(${lot.availableSpots}대)</span>
              </div>
              <div class="w-2 h-2 rotate-45 -mt-1 ${isSelected ? 'bg-blue-600' : lot.type === 'private' ? 'bg-purple-900' : 'bg-emerald-900'}"></div>
            </div>
          `,
          iconSize: [0, 0]
        });

        const lotMarker = L.marker([lot.lat, lot.lng], { icon: lotIcon }).addTo(map);

        lotMarker.on('click', () => {
          onSelectLot(lot);
        });

        markersRef.current.push(lotMarker);
      });

      // 🛣️ 선택된 주차장 -> 우진해장국 도보 연결선 처리 (객체 재사용으로 깜빡임 및 누락 방지)
      if (selectedLot?.lat && selectedLot?.lng) {
        const lineCoordinates = [
          [selectedLot.lat, selectedLot.lng],
          [DESTINATION_GEO.lat, DESTINATION_GEO.lng]
        ];

        if (polylineRef.current) {
          polylineRef.current.setLatLngs(lineCoordinates);
          if (!map.hasLayer(polylineRef.current)) {
            polylineRef.current.addTo(map);
          }
        } else {
          polylineRef.current = L.polyline(lineCoordinates, {
            color: '#3b82f6',
            weight: 4,
            dashArray: '6, 8',
            opacity: 0.9
          }).addTo(map);
        }
      } else {
        if (polylineRef.current && map.hasLayer(polylineRef.current)) {
          map.removeLayer(polylineRef.current);
        }
      }
    } catch (err) {
      console.warn('지도 렌더링 중 예외 발생:', err);
    }
  };

  // 선택된 주차장이 변경될 때 마커, 경로 및 카메라 업데이트
  useEffect(() => {
    if (mapInstanceRef.current) {
      renderMarkersAndRoute();
      if (selectedLot?.lat && selectedLot?.lng) {
        try {
          mapInstanceRef.current.invalidateSize();
          mapInstanceRef.current.panTo([selectedLot.lat, selectedLot.lng], {
            animate: true,
            duration: 0.4
          });
        } catch (e) {
          // 애니메이션 충돌 에러 방지
        }
      }
    }
  }, [selectedLot, parkingLots]);

  return (
    <div className="relative h-80 w-full rounded-2xl overflow-hidden border border-gray-700/60 shadow-xl">
      <div ref={mapContainerRef} className="w-full h-full bg-slate-950 z-0" />

      <div className="absolute top-3 left-3 z-[400] bg-gray-950/80 backdrop-blur px-2.5 py-1 rounded-lg text-[10px] text-gray-300 border border-gray-800 flex items-center gap-1.5 shadow-md">
        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <span>마우스 드래그 & 스크롤로 지도 이동/확대 가능</span>
      </div>

      <div className="absolute bottom-3 left-3 right-3 z-[400] bg-gray-950/90 backdrop-blur px-3 py-2 rounded-xl text-[11px] text-gray-300 border border-gray-800 flex justify-between items-center shadow-lg">
        <div className="flex items-center gap-2 text-[10px]">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> 우진해장국</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-400" /> 주택가 사설</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 지자체 공영</span>
        </div>
        <div className="text-amber-400 font-extrabold text-xs">
          선택 주차장: {selectedLot?.walkTime}
        </div>
      </div>
    </div>
  );
}