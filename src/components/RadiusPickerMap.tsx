"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";

interface RadiusPickerMapProps {
  lat: number;
  lon: number;
  radiusMeters: number;
  onChangePoint: (lat: number, lon: number) => void;
}

function pinIcon() {
  return L.divIcon({
    className: "radius-picker-pin",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.22),0 4px 12px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;cursor:grab;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
    </div>`,
  });
}

function fitToCircle(map: L.Map, circle: L.Circle, animate = true) {
  try {
    const bounds = circle.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [42, 42],
        maxZoom: 17,
        animate,
      });
    }
  } catch {}
}

export default function RadiusPickerMap({
  lat,
  lon,
  radiusMeters,
  onChangePoint,
}: RadiusPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const cbRef = useRef(onChangePoint);
  cbRef.current = onChangePoint;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [lat, lon],
      zoom: 14,
      zoomControl: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const circle = L.circle([lat, lon], {
      radius: radiusMeters,
      color: "#2563eb",
      weight: 2.5,
      dashArray: "6 5",
      fillColor: "#3b82f6",
      fillOpacity: 0.16,
    }).addTo(map);

    const marker = L.marker([lat, lon], {
      icon: pinIcon(),
      draggable: true,
    }).addTo(map);

    marker.on("drag", () => {
      circle.setLatLng(marker.getLatLng());
    });

    marker.on("dragend", () => {
      const p = marker.getLatLng();
      circle.setLatLng(p);
      cbRef.current(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
      fitToCircle(map, circle, true);
    });

    map.on("click", (ev: L.LeafletMouseEvent) => {
      const p = ev.latlng;
      marker.setLatLng(p);
      circle.setLatLng(p);
      cbRef.current(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
      fitToCircle(map, circle, true);
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const t = setTimeout(() => {
      map.invalidateSize();
      fitToCircle(map, circle, false);
    }, 90);

    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle) return;

    const cur = marker.getLatLng();
    const moved = Math.abs(cur.lat - lat) > 1e-5 || Math.abs(cur.lng - lon) > 1e-5;
    if (moved) {
      marker.setLatLng([lat, lon]);
      circle.setLatLng([lat, lon]);
    }
    circle.setRadius(radiusMeters);
    fitToCircle(map, circle, true);
  }, [lat, lon, radiusMeters]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[380px] rounded-xl overflow-hidden border border-slate-200/90 shadow-inner z-0"
    />
  );
}
