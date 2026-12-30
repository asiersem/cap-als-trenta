import { geoNaturalEarth1, geoPath, geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import { COUNTRIES, normalizeCountryId } from "../data/game-data.js";

const TARGETS = new Map(COUNTRIES.map((country) => [country.id, country]));

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function mountWorldMap(root, { foundCountries, onHit, onMiss, onComplete }) {
  const found = new Set(foundCountries.map(normalizeCountryId));
  const countries = feature(atlas, atlas.objects.countries).features;
  const width = 960;
  const height = 500;
  const projection = geoNaturalEarth1().fitExtent(
    [
      [12, 12],
      [width - 12, height - 12],
    ],
    { type: "Sphere" },
  );
  const path = geoPath(projection);

  root.innerHTML = `
    <div class="map-shell">
      <svg class="world-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Mapa mundial"></svg>
    </div>
  `;

  const svg = root.querySelector(".world-map");
  const viewport = document.createElementNS("http://www.w3.org/2000/svg", "g");
  viewport.setAttribute("class", "map-viewport");
  svg.appendChild(viewport);

  const ocean = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  ocean.setAttribute("width", String(width));
  ocean.setAttribute("height", String(height));
  ocean.setAttribute("class", "map-ocean");
  viewport.appendChild(ocean);

  const countryLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  viewport.appendChild(countryLayer);
  const hitLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  viewport.appendChild(hitLayer);

  const shapes = new Map();

  for (const country of countries) {
    const id = normalizeCountryId(country.id);
    const d = path(country);
    if (!d) continue;
    const node = document.createElementNS("http://www.w3.org/2000/svg", "path");
    node.setAttribute("d", d);
    node.setAttribute("class", "map-country");
    node.dataset.id = id;
    if (TARGETS.has(id)) node.classList.add("is-targetable");
    if (found.has(id)) node.classList.add("is-found");
    countryLayer.appendChild(node);
    shapes.set(id, node);

    const bounds = path.bounds(country);
    const bw = bounds[1][0] - bounds[0][0];
    const bh = bounds[1][1] - bounds[0][1];
    if (TARGETS.has(id) && (bw < 10 || bh < 10)) {
      const [cx, cy] = projection(geoCentroid(country));
      const hit = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      hit.setAttribute("cx", String(cx));
      hit.setAttribute("cy", String(cy));
      hit.setAttribute("r", "10");
      hit.setAttribute("class", "map-hit");
      hit.dataset.id = id;
      hitLayer.appendChild(hit);
    }
  }

  const transform = { x: 0, y: 0, k: 1 };
  const pointers = new Map();
  let dragging = false;
  let moved = false;
  let lastPinch = 0;

  function applyTransform() {
    viewport.setAttribute(
      "transform",
      `translate(${transform.x} ${transform.y}) scale(${transform.k})`,
    );
  }

  function zoomAt(factor, cx = width / 2, cy = height / 2) {
    const next = clamp(transform.k * factor, 1, 14);
    const scale = next / transform.k;
    transform.x = cx - (cx - transform.x) * scale;
    transform.y = cy - (cy - transform.y) * scale;
    transform.k = next;
    applyTransform();
  }

  function resetView() {
    transform.x = 0;
    transform.y = 0;
    transform.k = 1;
    applyTransform();
  }

  function clientToSvg(event) {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function pickCountry(event) {
    const stack = document.elementsFromPoint(event.clientX, event.clientY);
    const countryEl = stack.find((el) => el.classList?.contains("map-country"));
    if (countryEl?.dataset.id) return countryEl.dataset.id;

    const point = clientToSvg(event);
    const localX = (point.x - transform.x) / transform.k;
    const localY = (point.y - transform.y) / transform.k;
    const hits = [...hitLayer.querySelectorAll(".map-hit")];
    let nearest = null;
    let nearestDist = Infinity;
    for (const hit of hits) {
      const dx = localX - Number(hit.getAttribute("cx"));
      const dy = localY - Number(hit.getAttribute("cy"));
      const dist = Math.hypot(dx, dy);
      const radius = Number(hit.getAttribute("r")) / Math.max(transform.k * 0.45, 0.8);
      if (dist <= Math.max(radius, 8) && dist < nearestDist) {
        nearest = hit.dataset.id;
        nearestDist = dist;
      }
    }
    return nearest;
  }

  function markFound(id) {
    found.add(id);
    shapes.get(id)?.classList.add("is-found");
    if (found.size === COUNTRIES.length) onComplete?.([...found]);
  }

  function handleTap(event) {
    const id = pickCountry(event);
    if (!id) return;
    if (found.has(id)) return;
    if (TARGETS.has(id)) {
      markFound(id);
      onHit?.(TARGETS.get(id));
      return;
    }
    shapes.get(id)?.classList.add("is-miss");
    setTimeout(() => shapes.get(id)?.classList.remove("is-miss"), 280);
    onMiss?.(id);
  }

  svg.addEventListener("pointerdown", (event) => {
    svg.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    dragging = true;
    moved = false;
  });

  svg.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    const prev = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch) {
        const mid = clientToSvg({
          clientX: (a.x + b.x) / 2,
          clientY: (a.y + b.y) / 2,
        });
        zoomAt(dist / lastPinch, mid.x, mid.y);
      }
      lastPinch = dist;
      moved = true;
      return;
    }

    const dx = event.clientX - prev.x;
    const dy = event.clientY - prev.y;
    if (Math.hypot(dx, dy) > 3) moved = true;
    if (!moved) return;
    const rect = svg.getBoundingClientRect();
    transform.x += (dx / rect.width) * width;
    transform.y += (dy / rect.height) * height;
    applyTransform();
  });

  function endPointer(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (pointers.size === 0) {
      if (dragging && !moved) handleTap(event);
      dragging = false;
    }
  }

  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const point = clientToSvg(event);
      zoomAt(event.deltaY < 0 ? 1.12 : 0.9, point.x, point.y);
    },
    { passive: false },
  );

  applyTransform();

  return {
    zoomIn() {
      zoomAt(1.25);
    },
    zoomOut() {
      zoomAt(0.8);
    },
    resetView,
    destroy() {
      root.innerHTML = "";
    },
  };
}
