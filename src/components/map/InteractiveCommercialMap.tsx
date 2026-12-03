"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import maplibregl from "maplibre-gl";
import {
  Cube,
  Train,
  MapPin,
  X,
  ArrowRight,
  SealCheck,
  Crosshair,
} from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { COMMERCIAL_CORRIDORS, DHAKA_MRT_LINE_6 } from "@/modules/catalog/finance";
import { formatArea, formatPriceWithUnit } from "@/modules/i18n/format";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";
import { cn } from "@/lib/utils";

const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const LIGHT_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

interface MapProps {
  spaces?: SpaceCardItem[];
  hoveredSpaceId?: string | null;
  onSelectSpace?: (space: SpaceCardItem | null) => void;
  initialCenter?: [number, number];
  initialZoom?: number;
  className?: string;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number };
  onPickCoordinates?: (lat: number, lng: number) => void;
  showCorridorControls?: boolean;
  allowScrollZoom?: boolean;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function InteractiveCommercialMap({
  spaces = [],
  hoveredSpaceId = null,
  onSelectSpace,
  initialCenter = [90.407, 23.792],
  initialZoom = 11.6,
  className,
  pickerMode = false,
  pickedCoords,
  onPickCoordinates,
  showCorridorControls = true,
  allowScrollZoom = true,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement }>>(
    new Map()
  );
  const pickerMarkerRef = useRef<maplibregl.Marker | null>(null);

  const { theme, currency, locale, areaUnit, platformSettings } = useApp();
  const usdRate = platformSettings.usd_exchange_rate;
  const [is3D, setIs3D] = useState(!pickerMode);
  const [showMrt, setShowMrt] = useState(true);
  const [selectedSpace, setSelectedSpace] = useState<SpaceCardItem | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize MapLibre instance
  useEffect(() => {
    if (!containerRef.current) return;
    setMapReady(false);

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: theme === "dark" ? DARK_STYLE : LIGHT_STYLE,
      center: pickedCoords ? [pickedCoords.lng, pickedCoords.lat] : initialCenter,
      zoom: pickerMode ? 14 : initialZoom,
      pitch: is3D ? 48 : 0,
      bearing: is3D ? -14 : 0,
      scrollZoom: allowScrollZoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");

    map.on("load", () => {
      setMapReady(true);

      const mrtLineGeo: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "Dhaka Metro MRT Line-6" },
            geometry: {
              type: "LineString",
              coordinates: DHAKA_MRT_LINE_6.map((s) => [s.lng, s.lat]),
            },
          },
        ],
      };

      const mrtStationsGeo: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: DHAKA_MRT_LINE_6.map((s) => ({
          type: "Feature",
          properties: { name: s.name },
          geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        })),
      };

      if (!map.getSource("mrt-line-6")) {
        map.addSource("mrt-line-6", { type: "geojson", data: mrtLineGeo });
        map.addLayer({
          id: "mrt-line-6-glow",
          type: "line",
          source: "mrt-line-6",
          paint: {
            "line-color": "#13795b",
            "line-width": 7,
            "line-opacity": 0.25,
          },
        });
        map.addLayer({
          id: "mrt-line-6-stroke",
          type: "line",
          source: "mrt-line-6",
          paint: {
            "line-color": "#13795b",
            "line-width": 2.5,
            "line-dasharray": [2, 1],
          },
        });
      }

      if (!map.getSource("mrt-stations")) {
        map.addSource("mrt-stations", { type: "geojson", data: mrtStationsGeo });
        map.addLayer({
          id: "mrt-station-dots",
          type: "circle",
          source: "mrt-stations",
          paint: {
            "circle-radius": 5,
            "circle-color": "#13795b",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 1.8,
          },
        });
      }

      const layers = map.getStyle().layers || [];
      const buildingLayer = layers.find(
        (l) => l.id.includes("building") && "source-layer" in l
      ) as (maplibregl.LayerSpecification & { source?: string; "source-layer"?: string }) | undefined;

      if (buildingLayer?.source && buildingLayer["source-layer"] && !map.getLayer("sys-3d-buildings")) {
        try {
          map.addLayer({
            id: "sys-3d-buildings",
            source: buildingLayer.source,
            "source-layer": buildingLayer["source-layer"],
            type: "fill-extrusion",
            minzoom: 13.5,
            paint: {
              "fill-extrusion-color": theme === "dark" ? "#1d2220" : "#d9d7ce",
              "fill-extrusion-height": ["coalesce", ["get", "render_height"], 18],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.72,
            },
          });
        } catch {
          // Safe fallback if vector source schema differs
        }
      }
    });

    if (pickerMode) {
      map.on("click", (e) => {
        onPickCoordinates?.(
          Number(e.lngLat.lat.toFixed(5)),
          Number(e.lngLat.lng.toFixed(5))
        );
      });
    }

    mapRef.current = map;

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current.clear();
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, pickerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? 50 : 0,
      bearing: is3D ? -14 : 0,
      duration: prefersReducedMotion() ? 0 : 500,
    });
  }, [is3D]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const vis = showMrt ? "visible" : "none";
    ["mrt-line-6-glow", "mrt-line-6-stroke", "mrt-station-dots"].forEach((layerId) => {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", vis);
      }
    });
  }, [showMrt, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !pickerMode || !pickedCoords) return;

    if (!pickerMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "sys-map-pin is-active";
      el.textContent = "Property Pin";
      const marker = new maplibregl.Marker({ element: el, draggable: true })
        .setLngLat([pickedCoords.lng, pickedCoords.lat])
        .addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        onPickCoordinates?.(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
      });
      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLngLat([pickedCoords.lng, pickedCoords.lat]);
    }
    map.easeTo({
      center: [pickedCoords.lng, pickedCoords.lat],
      duration: prefersReducedMotion() ? 0 : 400,
    });
  }, [mapReady, pickerMode, pickedCoords, onPickCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || pickerMode) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    spaces.forEach((sp) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = cn(
        "sys-map-pin",
        sp.boostTier === "SIGNATURE" && "is-signature",
        (hoveredSpaceId === sp.id || selectedSpace?.id === sp.id) && "is-active"
      );
      el.textContent = formatPriceWithUnit(sp.priceAmountBdt, sp.priceUnit, currency, locale, usdRate);
      el.title = `${sp.title} (${sp.zone})`;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setSelectedSpace(sp);
        onSelectSpace?.(sp);
        map.flyTo({
          center: [sp.lng, sp.lat],
          zoom: Math.max(map.getZoom(), 14),
          pitch: is3D ? 52 : 0,
          duration: prefersReducedMotion() ? 0 : 600,
        });
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([sp.lng, sp.lat])
        .addTo(map);

      markersRef.current.set(sp.id, { marker, el });
    });

    const syncMarkerVisibility = () => {
      const container = map.getContainer();
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      markersRef.current.forEach(({ marker, el }) => {
        const pt = map.project(marker.getLngLat());
        const padX = Math.min(64, Math.max(40, Math.ceil(el.offsetWidth / 2) + 4));
        const inView =
          pt.x >= padX && pt.x <= w - padX && pt.y >= 12 && pt.y <= h - 12;
        el.style.visibility = inView ? "visible" : "hidden";
      });
    };

    const rafId = window.requestAnimationFrame(syncMarkerVisibility);
    syncMarkerVisibility();
    map.on("move", syncMarkerVisibility);
    map.on("resize", syncMarkerVisibility);
    map.on("idle", syncMarkerVisibility);
    return () => {
      window.cancelAnimationFrame(rafId);
      map.off("move", syncMarkerVisibility);
      map.off("resize", syncMarkerVisibility);
      map.off("idle", syncMarkerVisibility);
    };
  }, [mapReady, spaces, currency, locale, usdRate, pickerMode, is3D, onSelectSpace, hoveredSpaceId, selectedSpace]);

  useEffect(() => {
    markersRef.current.forEach(({ el }, id) => {
      const active = id === hoveredSpaceId || id === selectedSpace?.id;
      el.classList.toggle("is-active", active);
    });
  }, [hoveredSpaceId, selectedSpace]);

  function flyToCorridor(lat: number, lng: number, zoom: number, pitch: number) {
    mapRef.current?.flyTo({
      center: [lng, lat],
      zoom,
      pitch: is3D ? pitch : 0,
      duration: prefersReducedMotion() ? 0 : 800,
    });
  }

  return (
    <div
      className={cn(
        "relative h-full w-full overflow-hidden bg-[#efeee8] dark:bg-[#141614]",
        className
      )}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Floating Gallery Map Pills */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {showCorridorControls && !pickerMode ? (
          <div className="pointer-events-auto flex w-full min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto sm:flex-1">
            {COMMERCIAL_CORRIDORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => flyToCorridor(c.lat, c.lng, c.zoom, c.pitch)}
                className="pressable cosmos-glass shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--border-strong)] sm:px-3.5"
              >
                {locale === "bn" ? c.nameBn.split(" ")[0] : c.name.split(" ")[0]}
              </button>
            ))}
          </div>
        ) : pickerMode ? (
          <div className="pointer-events-auto cosmos-glass inline-flex items-center gap-2 self-start rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--fg)]">
            <Crosshair size={14} className="text-[var(--emerald)]" />
            <span>Click map or drag pin to lock coordinates</span>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
          {!pickerMode && (
            <button
              type="button"
              aria-pressed={showMrt}
              onClick={() => setShowMrt((v) => !v)}
              className={cn(
                "pressable cosmos-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium",
                showMrt
                  ? "border-[var(--emerald)] text-[var(--emerald)]"
                  : "text-[var(--fg-muted)]"
              )}
            >
              <Train size={14} weight="bold" />
              <span>MRT-6</span>
            </button>
          )}
          <button
            type="button"
            aria-pressed={is3D}
            onClick={() => setIs3D((v) => !v)}
            className={cn(
              "pressable cosmos-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium",
              is3D ? "border-[var(--fg)] text-[var(--fg)]" : "text-[var(--fg-muted)]"
            )}
          >
            <Cube size={14} weight="bold" />
            <span>{is3D ? "3D View" : "2D Flat"}</span>
          </button>
        </div>
      </div>

      {/* Selected Space Floating Gallery Map Card */}
      {selectedSpace && !pickerMode && (
        <div className="cosmos-glass absolute bottom-4 left-4 right-4 z-20 max-w-md rounded-3xl p-3.5 shadow-[var(--shadow-float)] sm:right-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedSpace(null);
              onSelectSpace?.(null);
            }}
            aria-label="Close map preview"
            className="pressable absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg)] hover:bg-[var(--border-strong)]"
          >
            <X size={14} />
          </button>

          <div className="flex gap-3.5">
            <img
              src={selectedSpace.heroImage}
              alt={selectedSpace.title}
              className="h-24 w-28 shrink-0 rounded-2xl object-cover"
            />
            <div className="min-w-0 flex-1 pr-8">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)]">
                <MapPin size={12} className="text-[var(--emerald)]" />
                <span className="truncate">
                  {selectedSpace.zone}, {selectedSpace.city}
                </span>
                {selectedSpace.verificationStatus === "VERIFIED" && (
                  <SealCheck size={13} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                )}
              </div>
              <div className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[var(--fg)]">
                {selectedSpace.title.replace(/\s*—\s*/g, ", ")}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="tabular text-sm font-semibold text-[var(--fg)]">
                  {formatPriceWithUnit(
                    selectedSpace.priceAmountBdt,
                    selectedSpace.priceUnit,
                    currency,
                    locale,
                    usdRate
                  )}
                </span>
                <span className="tabular text-xs text-[var(--fg-muted)]">
                  {formatArea(selectedSpace.availableAreaSqft, areaUnit, locale)}
                </span>
              </div>
              <Link
                href={`/spaces/${selectedSpace.slug}`}
                className="btn-pill-primary mt-2.5 px-3.5 py-1.5 text-xs"
              >
                <span>Open Space</span>
                <ArrowRight size={12} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
