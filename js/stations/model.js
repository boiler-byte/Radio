'use strict';

// Normalisierung und Anzeige von Senderdaten, URL-Prüfung.
const normalizeStation = function normalizeStation(raw) {
  const name = String(raw?.name || 'Unbekannter Sender').trim() || 'Unbekannter Sender';
  return {
    stationuuid: String(raw?.stationuuid || ''), name,
    url: String(raw?.url || ''), url_resolved: String(raw?.url_resolved || ''),
    favicon: String(raw?.favicon || ''), country: String(raw?.country || ''),
    countrycode: String(raw?.countrycode || ''), state: String(raw?.state || ''),
    language: String(raw?.language || ''), tags: String(raw?.tags || ''),
    codec: String(raw?.codec || ''), bitrate: Number(raw?.bitrate) || 0,
    hls: Number(raw?.hls) || 0, clickcount: Number(raw?.clickcount) || 0,
    votes: Number(raw?.votes) || 0, iso_3166_2: String(raw?.iso_3166_2 || '')
  };
};
const displayNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['de'], {type:'region'}) : null;
const displayCountry = function displayCountry(station) {
  const code = String(station.countrycode || '').toUpperCase();
  if (/^[A-Z]{2}$/.test(code) && displayNames) return displayNames.of(code);
  return station.country?.trim() || code || 'Weltweit';
};
const displayPlace = function displayPlace(station) {
  const region = station.state?.trim();
  const country = displayCountry(station);
  return region ? `${region} · ${country}` : country;
};
const shortTag = function shortTag(station) {
  return station.tags?.split(',').map(x => x.trim()).find(x => x.length > 1)?.slice(0, 23) || 'Live-Radio';
};
const initials = function initials(station) {
  const words = station.name.replace(/[^\p{L}\p{N} ]/gu,' ').split(/\s+/).filter(Boolean);
  return ((words.length > 1 ? words[0][0] + words[1][0] : (words[0] || 'FM').slice(0,2)) || 'FM').toUpperCase();
};

const safeUrl = function safeUrl(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
