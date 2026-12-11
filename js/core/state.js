'use strict';

// Gemeinsam genutzter Zustand der App (klassische Skripte, lexikalische Bindungen).
let db = null;
let databaseReady = Promise.resolve();
let activeTab = 'favorites';
const menuModes=['favorites','discover'];
let menuOpen=true;
const menuLabels={favorites:'Favoriten',discover:'Entdecken',blank:'Leere Seite'};
const menuIcons={
  favorites:'<svg class="icon" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
  discover:'<svg class="icon" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5.5 5.5M7.3 10.5h6.4m-3.2-3.2v6.4"/></svg>',
  blank:''
};
let volumeValue=.75, volumeDrag=null;
let discoverySearchPending = false;
let presetCount = 5;
let favoriteMap = new Map();
const favoriteChanges = new Set();
let favoriteArtUrls = new Map();
let stations = [];
let discoveryLoaded = false;
let discoveryKey = '', nextOffset = 0, defaultCacheSavedAt = 0;
let discoveryFromCache = false;
let countriesLoaded = false, countriesLoading = false;
let isLoading = false;
let hasMore = false;
let searchAbort = null;
let searchSequence = 0;
let debounceTimer = null;
let toastTimer = null;
let currentStation = null;
let audioHls = null;
let playingSince = null;
let elapsedMs = 0;
let lastAudioState = 'idle';
let playbackRequested = false;
let streamReady = false;
let streamStarted = false;
let streamGeneration = 0;
let playAttempt = 0;
let drag = null;
let dragCandidate = null;
let suppressFavoriteClick = false;
let favoritesRenderPending = false;
let clickContext = null;
let clickBuffer = null;
let editingLabelId = null, labelOpener = null;
