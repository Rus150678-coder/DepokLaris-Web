import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, MapPin, AlertTriangle } from 'lucide-react';
import {
  DEPOK_DEFAULT_CENTER,
  DEPOK_DEFAULT_ZOOM,
  formatCoords,
  isWithinDepokBounds,
  type GeoCoords,
} from '../lib/geo';

const pinIcon = L.divIcon({
  className: 'depoklaris-map-pin',
  html: `
    <div style="position:relative;width:32px;height:40px;display:flex;align-items:flex-start;justify-content:center;">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 6px rgba(6,95,70,0.45));">
        <path d="M16 0C7.163 0 0 7.163 0 16c0 10.667 16 24 16 24s16-13.333 16-24C32 7.163 24.837 0 16 0z" fill="#0B8A4B"/>
        <circle cx="16" cy="15" r="6" fill="#FFFFFF"/>
        <circle cx="16" cy="15" r="3" fill="#F59E0B"/>
      </svg>
    </div>
  `,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
});

interface LocationPinPickerProps {
  value: GeoCoords | null;
  onChange: (coords: GeoCoords) => void;
  label?: string;
  required?: boolean;
  error?: string | null;
  heightClass?: string;
}

export function LocationPinPicker({
  value,
  onChange,
  label = 'Titik Lokasi di Peta',
  required = true,
  error,
  heightClass = 'h-64',
}: LocationPinPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  const draggingRef = useRef(false);

  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  onChangeRef.current = onChange;

  const updateMarkerAndCircle = (
    coords: GeoCoords,
    opts?: { accuracyMeters?: number | null; pan?: boolean; zoom?: number }
  ) => {
    const map = mapRef.current;
    if (!map) return;

    const latlng = L.latLng(coords.lat, coords.lng);

    if (!markerRef.current) {
      const marker = L.marker(latlng, { icon: pinIcon, draggable: true }).addTo(map);
      marker.on('dragstart', () => {
        draggingRef.current = true;
      });
      marker.on('dragend', () => {
        draggingRef.current = false;
        const pos = marker.getLatLng();
        setAccuracy(null);
        onChangeRef.current({ lat: pos.lat, lng: pos.lng });
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(latlng);
    }

    if (typeof opts?.accuracyMeters === 'number' && Number.isFinite(opts.accuracyMeters)) {
      if (!circleRef.current) {
        circleRef.current = L.circle(latlng, {
          radius: opts.accuracyMeters,
          color: '#0B8A4B',
          fillColor: '#0B8A4B',
          fillOpacity: 0.12,
          weight: 1.5,
        }).addTo(map);
      } else {
        circleRef.current.setLatLng(latlng);
        circleRef.current.setRadius(opts.accuracyMeters);
      }
    } else if (circleRef.current && opts?.accuracyMeters === null) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }

    if (opts?.pan) {
      map.setView(latlng, opts.zoom ?? Math.max(map.getZoom(), 16), { animate: true });
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter = value
      ? L.latLng(value.lat, value.lng)
      : L.latLng(DEPOK_DEFAULT_CENTER.lat, DEPOK_DEFAULT_CENTER.lng);

    const map = L.map(el, {
      center: initialCenter,
      zoom: DEPOK_DEFAULT_ZOOM,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextCoords = { lat: e.latlng.lat, lng: e.latlng.lng };
      setAccuracy(null);
      setGeoNotice(null);
      updateMarkerAndCircle(nextCoords, { accuracyMeters: null });
      onChangeRef.current(nextCoords);
    });

    mapRef.current = map;

    if (value) {
      updateMarkerAndCircle(value, { pan: false });
    }

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  // Sync external value changes (e.g. profile prefill)
  useEffect(() => {
    if (!mapRef.current || !value || draggingRef.current) return;
    const current = markerRef.current?.getLatLng();
    if (
      current &&
      Math.abs(current.lat - value.lat) < 0.00001 &&
      Math.abs(current.lng - value.lng) < 0.00001
    ) {
      return;
    }
    updateMarkerAndCircle(value, { pan: true, zoom: DEPOK_DEFAULT_ZOOM });
  }, [value?.lat, value?.lng]);

  const handleUseMyLocation = () => {
    setGeoNotice(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoNotice('Perangkat tidak mendukung GPS, geser pin manual ke lokasi Anda.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const acc = Math.round(position.coords.accuracy || 0);
        setAccuracy(acc);
        updateMarkerAndCircle(coords, { accuracyMeters: acc, pan: true, zoom: 17 });
        onChangeRef.current(coords);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoNotice('Izin lokasi ditolak, geser pin manual ke lokasi rumah');
        } else if (err.code === err.TIMEOUT) {
          setGeoNotice('Waktu pencarian GPS habis, geser pin manual ke lokasi rumah');
        } else {
          setGeoNotice('Tidak dapat membaca GPS, geser pin manual ke lokasi rumah');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const outOfBounds = Boolean(value && !isWithinDepokBounds(value.lat, value.lng));
  const activeError = outOfBounds ? 'Lokasi di luar wilayah Depok' : error || null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-[#1E293B]">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#0B8A4B]/30 bg-[#ECFDF5] px-3 text-xs font-bold text-[#065F46] transition-colors hover:bg-[#0B8A4B] hover:text-white disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{locating ? 'Mencari GPS...' : 'Gunakan Lokasi Saya'}</span>
        </button>
      </div>

      <div
        className={`relative z-0 overflow-hidden rounded-2xl border ${
          activeError ? 'border-red-400' : 'border-slate-200'
        } bg-[#ECFDF5]`}
      >
        <div ref={containerRef} className={`${heightClass} w-full`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
          {value ? (
            <span className="font-mono tabular-nums text-[#1E293B]">
              {formatCoords(value.lat, value.lng)}
            </span>
          ) : (
            <span>Ketuk peta atau geser pin untuk menandai lokasi</span>
          )}
        </span>
        {accuracy !== null && (
          <span className="font-medium text-[#065F46] tabular-nums">
            Akurasi GPS ±{accuracy} meter
          </span>
        )}
      </div>

      {accuracy !== null && accuracy > 100 && (
        <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>Geser pin ke titik rumah Anda</span>
        </p>
      )}

      {geoNotice && (
        <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{geoNotice}</span>
        </p>
      )}

      {activeError && (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {activeError}
        </p>
      )}
    </div>
  );
}
