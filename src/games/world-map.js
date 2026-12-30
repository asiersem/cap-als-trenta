import { geoNaturalEarth1, geoPath, geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import { COPY, COUNTRIES, normalizeCountryId } from "../data/game-data.js";

const TARGETS = new Map(COUNTRIES.map((country) => [country.id, country]));

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function mountWorldMap(root, { foundCountries, onHit, onMiss, onComplete, onLoupeChange }) {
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
      <div class="map-loupe" hidden>
        <svg class="map-loupe-svg" viewBox="0 0 148 148" role="img" aria-label="Lupa del mapa"></svg>
      </div>
      <button type="button" class="map-loupe-btn" aria-pressed="false" aria-label="${COPY.mapLoupe}">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.4"/>
          <path d="M14.5 14.5 L20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/>
        </svg>
      </button>
    </div>
  `;

  const svg = root.querySelector(".world-map");
  const loupe = root.querySelector(".map-loupe");
  const loupeSvg = root.querySelector(".map-loupe-svg");
  const loupeBtn = root.querySelector(".map-loupe-btn");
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
  const loupeShapes = new Map();
  const loupeLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  loupeSvg.appendChild(loupeLayer);
  const loupeFocus = { x: width / 2, y: height / 2 };
  const LOUPE_ZOOM = 14;
  const LOUPE_SIZE = 148;
  const smallTargets = [];
  let loupeOpen = false;

  const loupeOcean = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  loupeOcean.setAttribute("x", "0");
  loupeOcean.setAttribute("y", "0");
  loupeOcean.setAttribute("width", String(width));
  loupeOcean.setAttribute("height", String(height));
  loupeOcean.setAttribute("class", "map-ocean");
  loupeLayer.appendChild(loupeOcean);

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

    const loupeNode = document.createElementNS("http://www.w3.org/2000/svg", "path");
    loupeNode.setAttribute("d", d);
    loupeNode.setAttribute("class", "map-country");
    loupeNode.setAttribute("vector-effect", "non-scaling-stroke");
    loupeNode.dataset.id = id;
    if (found.has(id)) loupeNode.classList.add("is-found");
    loupeLayer.appendChild(loupeNode);
    loupeShapes.set(id, loupeNode);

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
      smallTargets.push({ id, x: cx, y: cy });
    }
  }

  const loupeMarker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  loupeMarker.setAttribute("class", "map-loupe-marker");
  loupeMarker.setAttribute("r", "10");
  loupeMarker.setAttribute("visibility", "hidden");
  viewport.appendChild(loupeMarker);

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
    loupeMarker.setAttribute("r", String(10 / transform.k));
    loupeMarker.setAttribute("stroke-width", String(2 / transform.k));
    updateLoupe();
  }

  function updateLoupe() {
    loupeLayer.setAttribute(
      "transform",
      `translate(${LOUPE_SIZE / 2} ${LOUPE_SIZE / 2}) scale(${LOUPE_ZOOM}) translate(${-loupeFocus.x} ${-loupeFocus.y})`,
    );
    loupeMarker.setAttribute("cx", String(loupeFocus.x));
    loupeMarker.setAttribute("cy", String(loupeFocus.y));
  }

  function setLoupeOpen(open) {
    loupeOpen = open;
    loupe.hidden = !open;
    loupeBtn.classList.toggle("is-active", open);
    loupeBtn.setAttribute("aria-pressed", String(open));
    loupeBtn.setAttribute("aria-label", open ? COPY.mapLoupeOn : COPY.mapLoupe);
    loupeMarker.setAttribute("visibility", open ? "visible" : "hidden");
    if (open) {
      loupeFocus.x = (width / 2 - transform.x) / transform.k;
      loupeFocus.y = (height / 2 - transform.y) / transform.k;
      updateLoupe();
    }
    onLoupeChange?.(open);
  }

  function syncCountryClass(id, className, enabled) {
    shapes.get(id)?.classList.toggle(className, enabled);
    loupeShapes.get(id)?.classList.toggle(className, enabled);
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
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: width / 2, y: height / 2 };
    const local = point.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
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
    syncCountryClass(id, "is-found", true);
    if (found.size === COUNTRIES.length) onComplete?.([...found]);
  }

  function selectCountry(id) {
    if (!id) return;
    if (found.has(id)) return;
    if (TARGETS.has(id)) {
      markFound(id);
      onHit?.(TARGETS.get(id));
      return;
    }
    syncCountryClass(id, "is-miss", true);
    setTimeout(() => syncCountryClass(id, "is-miss", false), 280);
    onMiss?.(id);
  }

  function handleTap(event) {
    if (loupeOpen) {
      const point = clientToSvg(event);
      loupeFocus.x = (point.x - transform.x) / transform.k;
      loupeFocus.y = (point.y - transform.y) / transform.k;
      updateLoupe();
      return;
    }
    selectCountry(pickCountry(event));
  }

  function loupeClientToMap(event) {
    const rect = loupeSvg.getBoundingClientRect();
    const lx = ((event.clientX - rect.left) / rect.width) * LOUPE_SIZE;
    const ly = ((event.clientY - rect.top) / rect.height) * LOUPE_SIZE;
    return {
      x: loupeFocus.x + (lx - LOUPE_SIZE / 2) / LOUPE_ZOOM,
      y: loupeFocus.y + (ly - LOUPE_SIZE / 2) / LOUPE_ZOOM,
    };
  }

  function pickLoupeCountry(event) {
    const stack = document.elementsFromPoint(event.clientX, event.clientY);
    const countryEl = stack.find(
      (el) => el.classList?.contains("map-country") && loupeSvg.contains(el),
    );
    if (countryEl?.dataset.id) return countryEl.dataset.id;

    const point = loupeClientToMap(event);
    const maxDist = 16 / LOUPE_ZOOM;
    let nearest = null;
    let nearestDist = Infinity;
    for (const target of smallTargets) {
      const dist = Math.hypot(point.x - target.x, point.y - target.y);
      if (dist <= maxDist && dist < nearestDist) {
        nearest = target.id;
        nearestDist = dist;
      }
    }
    return nearest;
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
    const prevPoint = clientToSvg({ clientX: prev.x, clientY: prev.y });
    const nextPoint = clientToSvg(event);
    transform.x += nextPoint.x - prevPoint.x;
    transform.y += nextPoint.y - prevPoint.y;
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

  loupeBtn.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  loupeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    setLoupeOpen(!loupeOpen);
  });

  let loupeMoved = false;
  let loupeStart = null;
  loupeSvg.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    loupeSvg.setPointerCapture(event.pointerId);
    loupeStart = { x: event.clientX, y: event.clientY };
    loupeMoved = false;
  });
  loupeSvg.addEventListener("pointermove", (event) => {
    if (!loupeStart) return;
    const dx = event.clientX - loupeStart.x;
    const dy = event.clientY - loupeStart.y;
    if (Math.hypot(dx, dy) > 3) loupeMoved = true;
    if (!loupeMoved) return;
    const rect = loupeSvg.getBoundingClientRect();
    loupeFocus.x -= (dx / rect.width) * (LOUPE_SIZE / LOUPE_ZOOM);
    loupeFocus.y -= (dy / rect.height) * (LOUPE_SIZE / LOUPE_ZOOM);
    loupeStart = { x: event.clientX, y: event.clientY };
    updateLoupe();
  });
  loupeSvg.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    if (loupeStart && !loupeMoved) selectCountry(pickLoupeCountry(event));
    loupeStart = null;
  });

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
