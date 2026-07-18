"use client";

import maplibregl, { type Map as MapLibreMap, type Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LocateIcon } from "@/components/ui/icons";
import type { LocationDto } from "@/types/api-contract";
import { getMapStyle } from "@/features/map/map-style";

const DEFAULT: LocationDto = { longitude: 121.4737, latitude: 31.2304 };

export function LocationPicker({ value, onChange }: { value: LocationDto; onChange: (value: LocationDto) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const initialValueRef = useRef(value);
  const [locationError, setLocationError] = useState("");

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initialValue = initialValueRef.current;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getMapStyle(),
      center: [initialValue.longitude || DEFAULT.longitude, initialValue.latitude || DEFAULT.latitude],
      zoom: 14,
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }));
    const element = document.createElement("div");
    element.className = "h-7 w-7 rounded-full border-[5px] border-white bg-[var(--primary)] shadow-[0_6px_18px_rgba(233,86,11,.4)]";
    markerRef.current = new maplibregl.Marker({ element }).setLngLat([initialValue.longitude, initialValue.latitude]).addTo(map);
    map.on("click", ({ lngLat }) => onChangeRef.current({ longitude: Number(lngLat.lng.toFixed(6)), latitude: Number(lngLat.lat.toFixed(6)) }));
    mapRef.current = map;
    return () => { markerRef.current?.remove(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    markerRef.current?.setLngLat([value.longitude, value.latitude]);
  }, [value]);

  const locate = () => {
    setLocationError("");
    if (!navigator.geolocation) { setLocationError("当前浏览器不支持定位"); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const next = { longitude: Number(coords.longitude.toFixed(6)), latitude: Number(coords.latitude.toFixed(6)) };
      onChange(next); mapRef.current?.flyTo({ center: [next.longitude, next.latitude], zoom: 16, essential: true });
    }, () => setLocationError("无法读取位置，请在地图上点选"), { enableHighAccuracy: true, timeout: 10_000 });
  };

  return <div><div className="relative h-64 overflow-hidden rounded-3xl border border-[var(--border)]"><div ref={containerRef} className="map-fallback absolute inset-0"/><Button type="button" variant="secondary" onClick={locate} className="absolute bottom-3 left-3 z-10 min-h-11 bg-white shadow-md"><LocateIcon size={18}/> 使用当前位置</Button></div>{locationError ? <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{locationError}</p> : null}<p className="mt-2 text-sm text-[var(--muted-foreground)]">点击地图选择位置：{value.longitude.toFixed(5)}, {value.latitude.toFixed(5)}</p></div>;
}
