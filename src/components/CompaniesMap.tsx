"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { LeadRow } from "@/lib/api";

export interface GeoCompany {
  idx: number;
  lat: number;
  lon: number;
  row: LeadRow;
}

interface CompaniesMapProps {
  companies: GeoCompany[];
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
}

function createPinIcon(hasWebsite: boolean, selected: boolean) {
  const fill = selected ? "#059669" : hasWebsite ? "#2563eb" : "#d97706";
  const size = selected ? 30 : 22;
  const ring = selected ? "0 0 0 5px rgba(5,150,105,0.28)" : "0 2px 6px rgba(15,23,42,0.28)";
  return L.divIcon({
    className: "custom-map-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:2.5px solid #ffffff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;transition:transform .15s;">
      <div style="width:${selected ? 8 : 6}px;height:${selected ? 8 : 6}px;border-radius:9999px;background:#ffffff;"></div>
    </div>`,
  });
}

function buildPopupNode(c: GeoCompany): HTMLElement {
  const r = c.row;
  const root = document.createElement("div");
  root.style.minWidth = "220px";
  root.style.maxWidth = "280px";
  root.style.fontFamily = "Inter, system-ui, sans-serif";

  const title = document.createElement("div");
  title.textContent = r.title || "Empresa sem nome";
  title.style.fontWeight = "700";
  title.style.fontSize = "13.5px";
  title.style.color = "#0f172a";
  root.appendChild(title);

  if (r.category) {
    const cat = document.createElement("div");
    cat.textContent = r.category;
    cat.style.fontSize = "11.5px";
    cat.style.color = "#64748b";
    cat.style.marginTop = "2px";
    root.appendChild(cat);
  }

  if (r.review_rating) {
    const rt = document.createElement("div");
    rt.textContent = `★ ${r.review_rating}${r.review_count ? ` (${r.review_count} avaliações)` : ""}`;
    rt.style.fontSize = "11.5px";
    rt.style.fontWeight = "600";
    rt.style.color = "#d97706";
    rt.style.marginTop = "4px";
    root.appendChild(rt);
  }

  if (r.address) {
    const addr = document.createElement("div");
    addr.textContent = r.address;
    addr.style.fontSize = "11.5px";
    addr.style.color = "#334155";
    addr.style.marginTop = "6px";
    root.appendChild(addr);
  }

  if (r.phone) {
    const ph = document.createElement("div");
    ph.textContent = `Tel: ${r.phone}`;
    ph.style.fontSize = "11.5px";
    ph.style.fontFamily = "ui-monospace, monospace";
    ph.style.color = "#0f172a";
    ph.style.marginTop = "5px";
    root.appendChild(ph);
  }

  if (r.emails) {
    const em = document.createElement("div");
    em.textContent = r.emails.split(",")[0].trim();
    em.style.fontSize = "11.5px";
    em.style.color = "#059669";
    em.style.marginTop = "3px";
    em.style.wordBreak = "break-all";
    root.appendChild(em);
  }

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.flexWrap = "wrap";
  actions.style.gap = "6px";
  actions.style.marginTop = "10px";

  const mapsUrl =
    r.link && /^https?:\/\//i.test(r.link)
      ? r.link
      : `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}`;
  const aMaps = document.createElement("a");
  aMaps.href = mapsUrl;
  aMaps.target = "_blank";
  aMaps.rel = "noopener noreferrer";
  aMaps.textContent = "Abrir no Google Maps";
  aMaps.style.display = "inline-block";
  aMaps.style.padding = "5px 10px";
  aMaps.style.borderRadius = "7px";
  aMaps.style.background = "#2563eb";
  aMaps.style.color = "#ffffff";
  aMaps.style.fontSize = "11.5px";
  aMaps.style.fontWeight = "600";
  aMaps.style.textDecoration = "none";
  actions.appendChild(aMaps);

  if (r.website && /^https?:\/\//i.test(r.website)) {
    const aSite = document.createElement("a");
    aSite.href = r.website;
    aSite.target = "_blank";
    aSite.rel = "noopener noreferrer";
    aSite.textContent = "Site";
    aSite.style.display = "inline-block";
    aSite.style.padding = "5px 10px";
    aSite.style.borderRadius = "7px";
    aSite.style.background = "#f1f5f9";
    aSite.style.color = "#334155";
    aSite.style.fontSize = "11.5px";
    aSite.style.fontWeight = "600";
    aSite.style.textDecoration = "none";
    actions.appendChild(aSite);
  }

  root.appendChild(actions);
  return root;
}

export default function CompaniesMap({
  companies,
  selectedIdx,
  onSelect,
}: CompaniesMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [-14.235, -51.925],
      zoom: 4,
      zoomControl: true,
    });
    // OpenStreetMap padrão (100% gratuito, sem API key, sem marca d'água)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();

    if (companies.length === 0) return;

    const bounds = L.latLngBounds([]);
    for (const c of companies) {
      const hasSite = Boolean((c.row.website || "").trim());
      const marker = L.marker([c.lat, c.lon], {
        icon: createPinIcon(hasSite, c.idx === selectedIdx),
        zIndexOffset: c.idx === selectedIdx ? 1000 : 0,
      });
      marker.bindPopup(() => buildPopupNode(c));
      marker.on("click", () => onSelect(c.idx));
      marker.addTo(layer);
      markersRef.current.set(c.idx, marker);
      bounds.extend([c.lat, c.lon]);
    }

    if (selectedIdx === null && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [companies]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const c of companies) {
      const m = markersRef.current.get(c.idx);
      if (!m) continue;
      const hasSite = Boolean((c.row.website || "").trim());
      const isSel = c.idx === selectedIdx;
      m.setIcon(createPinIcon(hasSite, isSel));
      m.setZIndexOffset(isSel ? 1000 : 0);
      if (isSel) {
        map.flyTo([c.lat, c.lon], Math.max(map.getZoom(), 15), { duration: 0.55 });
        m.openPopup();
      }
    }
  }, [selectedIdx, companies]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[560px] lg:h-[640px] rounded-2xl overflow-hidden border border-slate-200 z-0"
    />
  );
}
