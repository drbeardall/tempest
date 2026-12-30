"use client";

import { useEffect, useRef, useState } from "react";
import { compassPoint, fmtCoord, fmtDistance, haversineKm, initialBearing, positionSummary } from "../core.ts";
import type { PositionFix } from "../core.ts";
import { Button, Callout, Chips, KeyValue, Row, Section } from "../kit.tsx";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import { coordinateDestination, navigationHandoff, osmEmbedUrl, osmPageUrl, searchNavigationPlaces } from "./places.ts";
import type { NavigationPlace, TravelMode } from "./places.ts";
import "./navigation.css";

const MODES: { value: TravelMode; label: string; icon: string }[] = [
  { value: "walking", label: "Walk", icon: "walk" },
  { value: "driving", label: "Drive", icon: "navigate" },
  { value: "bicycling", label: "Cycle", icon: "bike" },
];

export default function MapNavigator() {
  const { host, place, fix, locate, locating, locateError, saved } = useStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NavigationPlace[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "done">("idle");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [destination, setDestination] = useState<NavigationPlace | null>(null);
  const [mode, setMode] = useState<TravelMode>("walking");
  const [coords, setCoords] = useState({ lat: "", lon: "", name: "" });
  const [coordinateError, setCoordinateError] = useState<string | null>(null);
  const [mapAllowed, setMapAllowed] = useState(false);
  const [center, setCenter] = useState<"place" | "position" | "destination" | "mark">("place");
  const [mark, setMark] = useState<PositionFix | null>(null);
  const [markError, setMarkError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [clock, setClock] = useState(() => Date.now());
  const request = useRef<{ id: number; controller: AbortController | null }>({ id: 0, controller: null });

  useEffect(() => {
    const activeRequest = request.current;
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    const tick = window.setInterval(() => setClock(Date.now()), 10_000);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.clearInterval(tick);
      activeRequest.id++;
      activeRequest.controller?.abort();
    };
  }, []);

  const from = fix ? { lat: fix.lat, lon: fix.lon, label: "Your last position fix" } : { lat: place.lat, lon: place.lon, label: `${place.name} — selected forecast place` };
  const mapPoint = center === "destination" && destination ? destination : center === "position" && fix ? { ...fix, label: "Your last position fix" } : center === "mark" && mark ? { ...mark, label: "Your marked position" } : { lat: place.lat, lon: place.lon, label: place.name };
  const embed = osmEmbedUrl(mapPoint);
  const pageUrl = osmPageUrl(mapPoint);
  const distance = destination ? haversineKm(from.lat, from.lon, destination.lat, destination.lon) : null;
  const bearing = destination && distance != null && distance >= 0.01 ? initialBearing(from.lat, from.lon, destination.lat, destination.lon) : null;
  const apple = destination ? navigationHandoff("apple", destination, mode) : null;
  const google = destination ? navigationHandoff("google", destination, mode) : null;

  const search = async () => {
    if (!host.fetch) {
      setSearchError("Online city/postcode search is unavailable here. You can enter coordinates below.");
      return;
    }
    request.current.controller?.abort();
    const controller = new AbortController();
    const id = ++request.current.id;
    request.current.controller = controller;
    setSearchError(null);
    setSearchState("loading");
    setResults([]);
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const found = await searchNavigationPlaces(query, host.fetch, controller.signal);
      if (request.current.id !== id) return;
      setResults(found);
      setSearchState("done");
    } catch (error) {
      if (request.current.id !== id) return;
      setSearchState("done");
      setSearchError(controller.signal.aborted ? "Place search timed out. Try again when connected or enter coordinates." : error instanceof Error ? error.message : "Place search is unavailable.");
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const choose = (selected: NavigationPlace) => {
    setDestination(selected);
    setCenter("destination");
    setResults([]);
    setSearchState("idle");
  };

  const markPosition = async () => {
    setMarkError(null);
    const fresh = await locate();
    if (!fresh) return;
    setClock(Date.now());
    if (!positionSummary(fresh, Date.now()).reliable) {
      setMarkError("That fix is too old or uncertain to mark confidently. Try again in a more open location, or record a known landmark.");
      return;
    }
    setMark(fresh);
    setCenter("mark");
  };

  return (
    <Section title="Map & destination" lead="Explore the real map, choose a destination, and open directions in your map app.">
      <form className="vy-nav-search" onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <label htmlFor="navigation-place-search">Where are you going?</label>
        <div className="vy-nav-search-row">
          <input id="navigation-place-search" type="search" autoComplete="off" placeholder="City or postcode" value={query} maxLength={100} onChange={(event) => {
            request.current.id++;
            request.current.controller?.abort();
            setQuery(event.target.value);
            setResults([]);
            setSearchState("idle");
            setSearchError(null);
          }} />
          <Button type="submit" kind="primary" icon="pin" disabled={searchState === "loading" || query.trim().length < 2 || !online}>{searchState === "loading" ? "Searching…" : "Search"}</Button>
        </div>
        <p className="vy-hint">City/postcode search by <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noopener noreferrer">Open-Meteo / GeoNames</a>. Your submitted search is sent to this service. Street addresses and named trailheads can be entered in your navigation app.</p>
      </form>
      <div aria-live="polite">
        {searchError ? <p className="vy-note">{searchError}</p> : null}
        {searchState === "done" && !searchError && results.length === 0 ? <p className="vy-note">No matching city or postcode was returned. Try a nearby city or use coordinates.</p> : null}
        {results.length ? <div className="vy-nav-results" aria-label="Destination search results">{results.map((result) => <Row key={result.id} icon="pin" title={result.label} detail={result.detail} onClick={() => choose(result)} />)}</div> : null}
      </div>

      <details className="vy-details">
        <summary>Use exact destination coordinates</summary>
        <form className="vy-nav-coordinate-form" onSubmit={(event) => {
          event.preventDefault();
          const target = coordinateDestination(coords.lat, coords.lon, coords.name);
          if (!target) { setCoordinateError("Enter valid decimal latitude (−90 to 90) and longitude (−180 to 180). Both fields are required."); return; }
          setCoordinateError(null);
          choose(target);
        }}>
          <label>Place label<input type="text" maxLength={100} value={coords.name} onChange={(event) => setCoords({ ...coords, name: event.target.value })} placeholder="Trailhead, home or meeting point" /></label>
          <div className="vy-nav-coordinate-pair">
            <label>Latitude<input type="text" inputMode="decimal" value={coords.lat} onChange={(event) => setCoords({ ...coords, lat: event.target.value })} placeholder="45.2629" /></label>
            <label>Longitude<input type="text" inputMode="decimal" value={coords.lon} onChange={(event) => setCoords({ ...coords, lon: event.target.value })} placeholder="−122.6926" /></label>
          </div>
          <Button type="submit" icon="pin">Set destination</Button>
          {coordinateError ? <p role="alert" className="vy-note">{coordinateError}</p> : null}
        </form>
      </details>

      <div className="vy-nav-map-toolbar">
        <Button icon="map" onClick={() => setCenter("place")}>{place.name}</Button>
        <Button icon="pin" disabled={locating || !host.locate} onClick={() => { void locate().then((position) => { if (position) { setClock(Date.now()); setCenter("position"); } }); }}>{locating ? "Locating…" : "Locate me"}</Button>
        {destination ? <Button icon="navigate" onClick={() => setCenter("destination")}>Destination</Button> : null}
        {mark ? <Button icon="pin" onClick={() => setCenter("mark")}>Marked position</Button> : null}
      </div>
      <div className="vy-nav-map-frame">
        {mapAllowed && online && embed ? <iframe title={`OpenStreetMap centered on ${mapPoint.label}`} src={embed} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <div className="vy-nav-map-placeholder">
          <Icon name="map" size={48} />
          <h3>{!online ? "Online map unavailable while offline" : !embed ? "This map cannot display polar coordinates" : "Open the map around your chosen place"}</h3>
          <p>{!online ? "Coordinates, bearings and the reviewed field guidance remain available. This map has not been downloaded for offline use." : "Pan and zoom a real OpenStreetMap. Loading sends the displayed coordinates and your connection information to OpenStreetMap."}</p>
          {!mapAllowed && online && embed ? <Button kind="primary" icon="map" onClick={() => setMapAllowed(true)}>Load online map</Button> : null}
        </div>}
      </div>
      <div className="vy-nav-map-caption">
        <span>Marker: {mapPoint.label}. {center === "position" && fix ? positionSummary(fix, clock).text : ""}</span>
        <span>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> · Online map</span>
      </div>
      <div className="vy-callout-actions">
        {pageUrl ? <a className="vy-btn vy-btn-quiet" href={pageUrl} target="_blank" rel="noopener noreferrer">Open full map <Icon name="external" size={15} /></a> : null}
        {mapAllowed ? <Button onClick={() => setMapAllowed(false)}>Close online map</Button> : null}
      </div>
      {mapAllowed ? <p className="vy-hint">If the map is blank or cannot connect, use Open full map or the directions links below. Your coordinates and field guidance remain available.</p> : null}
      {locateError ? <p className="vy-note">{locateError}</p> : null}

      {destination ? <div className="vy-nav-destination">
        <div className="vy-nav-destination-head"><Icon name="navigate" size={28} /><div><h3>{destination.label}</h3><p>{destination.detail}</p></div><Button label="Clear destination" icon="close" onClick={() => { setDestination(null); setCenter("place"); }}>Clear</Button></div>
        <KeyValue rows={[
          { label: "Destination", value: fmtCoord(destination.lat, destination.lon, saved.settings.coordFormat) },
          { label: "Measured from", value: from.label },
          { label: "Straight-line distance", value: distance == null ? "Unavailable" : fmtDistance(distance, saved.prefs.units, distance < 20 ? 1 : 0) },
          { label: "Initial bearing", value: bearing == null ? "Points are too close for a useful bearing" : `${Math.round(bearing) % 360}° true (${compassPoint(bearing)})` },
        ]} />
        {fix ? <p className="vy-hint">Starting fix: {positionSummary(fix, clock).text}. {!positionSummary(fix, clock).reliable ? "Update before relying on this position." : ""}</p> : <p className="vy-hint">The selected forecast place is not your current position. Tap Locate me for a device fix.</p>}
        <Chips label="Navigation travel mode" options={MODES} value={mode} onChange={setMode} wrap />
        <div className="vy-callout-actions">
          {apple ? <a className="vy-btn vy-btn-primary" href={apple} target="_blank" rel="noopener noreferrer">Directions in Apple Maps <Icon name="external" size={15} /></a> : null}
          {google ? <a className="vy-btn vy-btn-quiet" href={google} target="_blank" rel="noopener noreferrer">Directions in Google Maps <Icon name="external" size={15} /></a> : null}
        </div>
        <p className="vy-hint">Opening directions shares this destination with the selected provider. That app chooses your start, calculates the route and shows its ETA. Veyentra has not checked the path, traffic, terrain, access rights or current closures. A straight bearing is not a walkable route; true and magnetic north can differ.</p>
      </div> : <Callout tone="notice" icon="navigate" title="Choose a destination to open directions"><p>Search for a city/postcode, enter coordinates, or mark your current position. Route and turn-by-turn instructions are provided by the map app you open.</p></Callout>}

      <details className="vy-details">
        <summary>Mark a place to return to</summary>
        <p className="vy-lead">Capture a fresh device fix, for example where you parked. It stays in this screen’s memory until you leave or clear it. It is not a recorded breadcrumb trail or a verified return route.</p>
        <div className="vy-callout-actions"><Button icon="pin" disabled={locating || !host.locate} onClick={() => void markPosition()}>{mark ? "Replace marked position" : "Mark my current position"}</Button>
          {mark ? <><Button icon="navigate" onClick={() => choose({ id: `mark-${mark.at}`, label: "Marked position", detail: "Your manually captured device fix", lat: mark.lat, lon: mark.lon })}>Use mark as destination</Button><Button icon="close" onClick={() => { setMark(null); if (center === "mark") setCenter("place"); }}>Clear mark</Button></> : null}</div>
        {mark ? <p className="vy-note">{fmtCoord(mark.lat, mark.lon, saved.settings.coordFormat)} · {positionSummary(mark, clock).text}</p> : null}
        {markError ? <p role="alert" className="vy-note">{markError}</p> : null}
      </details>
    </Section>
  );
}
