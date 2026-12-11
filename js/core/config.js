'use strict';

// Konstanten, DOM-Referenzen und SVG-Symbole.
const API_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://all.api.radio-browser.info'
];
const PAGE_SIZE = 36;
const DB_NAME = 'weltwelle-radio';
const DB_VERSION = 2;
const STORE = 'favorites';
const DISCOVERY_STORE = 'discoveryCache';
const DEFAULT_DISCOVERY_ID = 'de-mv-default';
const DISCOVERY_TTL = 24 * 60 * 60 * 1000;
const LOGO_RETRY_TTL = 7 * 24 * 60 * 60 * 1000;
const SETTINGS_KEY = 'weltwelleRadio';
const $ = (id) => document.getElementById(id);
const els = {
  tabFavorites: $('tab-favorites'), menuGlyph: $('menu-glyph'),
  volumeDial: $('volume-dial'), volumeRotor: $('volume-rotor'), volumeRing: $('volume-ring-level'),
  panelFavorites: $('panel-favorites'), panelDiscover: $('panel-discover'),
  favoritesGrid: $('favorites-grid'), favoritesEmpty: $('favorites-empty'),
  favoritesCount: $('favorites-count'), favoritePresets: $('favorite-presets'), magicEye: $('magic-eye'), magicEyeLight: $('magic-eye-light'), favoriteHint: $('favorite-sort-hint'), discoverGrid: $('discover-grid'),
  resultsLabel: $('results-label'), sortLabel: $('sort-label'), loadMore: $('load-more'), refreshDiscovery: $('refresh-discovery'),
  searchForm: $('search-form'), name: $('search-name'), country: $('country'),
  filterToggle: $('filter-toggle'), filterOptions: $('filter-options'), filterSummary: $('filter-summary'), filterDone: $('filter-done'),
  region: $('region'), genre: $('genre'), language: $('language'),
  sort: $('sort'), bitrate: $('bitrate'), httpsOnly: $('https-only'),
  apiStatus: $('api-status'), apiStatusText: $('api-status-text'),
  radioInfo: $('radio-info'), radioInfoClose: $('radio-info-close'),
  labelDialog: $('preset-label-dialog'), labelForm: $('preset-label-form'), labelInput: $('preset-label-input'),
  labelStation: $('preset-label-station'), labelCancel: $('preset-label-cancel'), labelReset: $('preset-label-reset'),
  player: $('player'), playerArt: $('player-art'), playerName: $('player-name'),
  playerSub: $('player-sub'), playerStatus: $('player-status'),
  playerElapsed: $('player-elapsed'), playerToggle: $('player-toggle'), playerFavorite: $('player-favorite'),
  led: $('on-air-led'), audio: $('stream-audio'),
  spectrum: $('spectrum'), spectrumToggle: $('spectrum-toggle'), spectrumBars: [$('spectrum-low'),$('spectrum-mid'),$('spectrum-high')],
  spectrumMirrors: [$('spectrum-low-mirror'),$('spectrum-mid-mirror'),$('spectrum-high-mirror')],
  volume: $('volume'), toast: $('toast')
};

const ICONS = {
  play: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 12 7-12 7V5Z"/></svg>',
  pause: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M16 5v14"/></svg>',
  heart: '<svg class="icon icon-sm heart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
  waveform: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h2l2-7 4 14 4-14 3 10 2-3h3"/></svg>',
  signal: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19v-8m-4 8h8M12 7v.01M8 4a6 6 0 0 0 0 9m8-9a6 6 0 0 1 0 9"/></svg>'
};
