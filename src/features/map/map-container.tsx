"use client";

import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { getMapStyle } from "@/features/map/map-style";
import { eventsToFeatureCollection } from "@/features/map/map-geojson";
import { CATEGORY_ICON_EXPRESSION, CATEGORY_ICON_NAMES, createCategoryIconImage } from "@/features/map/marker-icons";
import type { MapBounds } from "@/features/events/api";
import type { EventMarkerDto } from "@/types/api-contract";

const DEFAULT_CENTER: [number, number] = [121.4737, 31.2304];
const EVENTS_SOURCE_ID = "nearby-events";
const CLUSTER_LAYER_ID = "event-clusters";
const CLUSTER_COUNT_LAYER_ID = "event-cluster-count";
const EVENT_LAYER_ID = "event-points";
const EVENT_ICON_LAYER_ID = "event-point-icons";

type Props = {
  events: EventMarkerDto[];
  locateRequest: number;
  onOpenEvent: (eventId: string) => void;
  onBoundsChange: (bounds: MapBounds) => void;
  onLocation: (point: { latitude: number; longitude: number } | null, denied?: boolean) => void;
};

export function MapContainer({ events, locateRequest, onOpenEvent, onBoundsChange, onLocation }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const userMarkerRef = useRef<Marker | null>(null);
  const latestCallbacks = useRef({ onBoundsChange, onLocation, onOpenEvent });

  useEffect(() => {
    latestCallbacks.current = { onBoundsChange, onLocation, onOpenEvent };
  }, [onBoundsChange, onLocation, onOpenEvent]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const container = containerRef.current;
    const map = new maplibregl.Map({
      container,
      style: getMapStyle(),
      center: DEFAULT_CENTER,
      zoom: 13,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
    mapRef.current = map;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let resizeFrame: number | null = null;
    const resizeMap = () => {
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = null;
        map.resize();
      });
    };
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resizeMap);
    resizeObserver?.observe(container);
    window.addEventListener("resize", resizeMap);
    const publishBounds = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const bounds = map.getBounds();
        latestCallbacks.current.onBoundsChange({
          minLng: bounds.getWest(),
          minLat: bounds.getSouth(),
          maxLng: bounds.getEast(),
          maxLat: bounds.getNorth(),
        });
      }, 350);
    };

    const onClusterClick = async (event: maplibregl.MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: [CLUSTER_LAYER_ID] })[0];
      const clusterId = Number(feature?.properties?.cluster_id);
      if (!feature || !Number.isFinite(clusterId) || feature.geometry.type !== "Point") return;
      const source = map.getSource(EVENTS_SOURCE_ID) as GeoJSONSource;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom });
    };
    const onEventClick = (event: maplibregl.MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: [EVENT_LAYER_ID] })[0];
      const eventId = feature?.properties?.id;
      if (typeof eventId === "string") latestCallbacks.current.onOpenEvent(eventId);
    };
    const showPointer = () => { map.getCanvas().style.cursor = "pointer"; };
    const resetPointer = () => { map.getCanvas().style.cursor = ""; };

    map.on("load", () => {
      for (const [category, name] of Object.entries(CATEGORY_ICON_NAMES)) {
        if (!map.hasImage(name)) map.addImage(name, createCategoryIconImage(category as keyof typeof CATEGORY_ICON_NAMES), { pixelRatio: 2 });
      }
      map.addSource(EVENTS_SOURCE_ID, {
        type: "geojson",
        data: eventsToFeatureCollection([]),
        cluster: true,
        clusterMaxZoom: 16,
        clusterRadius: 54,
      });
      map.addLayer({
        id: CLUSTER_LAYER_ID,
        type: "circle",
        source: EVENTS_SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": ["step", ["get", "point_count"], "#2563eb", 20, "#e9560b", 80, "#172033"],
          "circle-radius": ["step", ["get", "point_count"], 22, 20, 28, 80, 34],
          "circle-stroke-width": 4,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.addLayer({
        id: CLUSTER_COUNT_LAYER_ID,
        type: "symbol",
        source: EVENTS_SOURCE_ID,
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 },
        paint: { "text-color": "#ffffff" },
      });
      map.addLayer({
        id: EVENT_LAYER_ID,
        type: "circle",
        source: EVENTS_SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": [
            "match", ["get", "category"],
            "music", "#7c3aed",
            "food", "#e9560b",
            "exhibition", "#0891b2",
            "traffic", "#2563eb",
            "event", "#db2777",
            "#475569",
          ],
          "circle-radius": 18,
          "circle-stroke-width": 4,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.addLayer({
        id: EVENT_ICON_LAYER_ID,
        type: "symbol",
        source: EVENTS_SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": CATEGORY_ICON_EXPRESSION,
          "icon-size": 1,
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
      map.on("click", CLUSTER_LAYER_ID, onClusterClick);
      map.on("click", EVENT_LAYER_ID, onEventClick);
      map.on("mouseenter", CLUSTER_LAYER_ID, showPointer);
      map.on("mouseleave", CLUSTER_LAYER_ID, resetPointer);
      map.on("mouseenter", EVENT_LAYER_ID, showPointer);
      map.on("mouseleave", EVENT_LAYER_ID, resetPointer);
      resizeMap();
      window.requestAnimationFrame(resizeMap);
      publishBounds();
    });
    map.on("moveend", publishBounds);

    return () => {
      if (timer) clearTimeout(timer);
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resizeMap);
      userMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const updateSource = () => {
      const source = map.getSource(EVENTS_SOURCE_ID) as GeoJSONSource | undefined;
      source?.setData(eventsToFeatureCollection(events));
    };
    if (map.isStyleLoaded()) updateSource();
    else map.once("load", updateSource);
  }, [events]);

  useEffect(() => {
    if (!locateRequest || !navigator.geolocation) {
      if (locateRequest) onLocation(null, true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { longitude: coords.longitude, latitude: coords.latitude };
        onLocation(point);
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({ center: [point.longitude, point.latitude], zoom: 15, essential: true });
        if (!userMarkerRef.current) {
          const dot = document.createElement("div");
          dot.setAttribute("aria-label", "你的位置");
          dot.className = "h-5 w-5 rounded-full border-[4px] border-white bg-[var(--accent)] shadow-[0_4px_14px_rgba(37,99,235,.45)]";
          userMarkerRef.current = new maplibregl.Marker({ element: dot }).setLngLat([point.longitude, point.latitude]).addTo(map);
        } else userMarkerRef.current.setLngLat([point.longitude, point.latitude]);
      },
      () => onLocation(null, true),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [locateRequest, onLocation]);

  return <div ref={containerRef} className="map-fallback absolute inset-0 h-full min-h-[520px] w-full" style={{ width: "100%", height: "100%" }} aria-label="附近事件地图"/>;
}
