/*
 * Navidrome Jukebox cards for Home Assistant
 *   custom:navidrome-player-card   – now playing, controls, volume and queue
 *   custom:navidrome-library-card  – browse playlists, artists, albums and search
 * Served and loaded automatically by the navidrome integration.
 */

const ND_VERSION = "1.5.1";

/* ------------------------------------------------------------------ i18n */

const ND_TEXT = {
  en: {
    nothing: "Nothing playing",
    nothing_sub: "Pick something from your library, or start a random mix.",
    random_mix: "Random mix",
    unavailable: "Navidrome is not reachable",
    queue: "Queue",
    shuffle: "Shuffle queue",
    clear: "Clear queue",
    remove: "Remove",
    playlists: "Playlists",
    artists: "Artists",
    albums: "Albums",
    search: "Search",
    search_hint: "Search artists, albums and songs…",
    filter: "Filter…",
    play: "Play",
    shuffle_play: "Shuffle",
    add_queue: "Add to queue",
    play_next: "Play next",
    added: "Added to queue",
    next_added: "Will play next",
    playing: "Playing",
    paused: "Paused",
    songs: "Songs",
    back: "Back",
    empty: "Nothing here",
    no_results: "No results",
    loading: "Loading…",
    error: "Something went wrong",
    more: "more",
    automation: "Automation",
    volume: "Volume",
    amplifier: "Amplifier",
    vol_switch_hint: "Tap: switch between amplifier and jukebox volume",
    vol_mute_hint: "Hold: mute",
    remote: "Remote",
    remote_on: "On",
    remote_off: "Off",
    remote_turn_on: "Turn on",
    remote_turn_off: "Turn off",
    remote_activities: "Activities",
    remote_commands: "Commands",
    remote_missing: "Remote entity not found",
    remote_unknown: "State unknown",
    automation_hint: "Use this in an automation or script. The name works too instead of the id.",
    copy: "Copy",
    copied: "Copied",
    album: "Album",
    playlist: "Playlist",
    artist: "Artist",
  },
  nl: {
    nothing: "Er speelt niets",
    nothing_sub: "Kies iets uit je bibliotheek of start een random mix.",
    random_mix: "Random mix",
    unavailable: "Navidrome is niet bereikbaar",
    queue: "Wachtrij",
    shuffle: "Wachtrij shuffelen",
    clear: "Wachtrij leegmaken",
    remove: "Verwijderen",
    playlists: "Afspeellijsten",
    artists: "Artiesten",
    albums: "Albums",
    search: "Zoeken",
    search_hint: "Zoek artiesten, albums en nummers…",
    filter: "Filter…",
    play: "Afspelen",
    shuffle_play: "Shuffle",
    add_queue: "Aan wachtrij",
    play_next: "Als volgende",
    added: "Toegevoegd aan wachtrij",
    next_added: "Speelt hierna",
    playing: "Speelt nu",
    paused: "Gepauzeerd",
    songs: "Nummers",
    back: "Terug",
    empty: "Niets te zien",
    no_results: "Geen resultaten",
    loading: "Laden…",
    error: "Er ging iets mis",
    more: "meer",
    automation: "Automatisering",
    volume: "Volume",
    amplifier: "Versterker",
    vol_switch_hint: "Tik: wissel tussen versterker en jukebox-volume",
    vol_mute_hint: "Vasthouden: dempen",
    remote: "Afstandsbediening",
    remote_on: "Aan",
    remote_off: "Uit",
    remote_turn_on: "Aanzetten",
    remote_turn_off: "Uitzetten",
    remote_activities: "Activiteiten",
    remote_commands: "Commando's",
    remote_missing: "Remote-entiteit niet gevonden",
    remote_unknown: "Status onbekend",
    automation_hint: "Gebruik dit in een automatisering of script. In plaats van het ID mag je ook de naam gebruiken.",
    copy: "Kopiëren",
    copied: "Gekopieerd",
    album: "Album",
    playlist: "Afspeellijst",
    artist: "Artiest",
  },
};

const ALBUM_LIST_NL = {
  newest: "Recent toegevoegd",
  recent: "Recent gespeeld",
  frequent: "Meest gespeeld",
  starred: "Favorieten",
  random: "Willekeurig",
  alphabeticalByName: "A-Z",
};

function ndLang(hass) {
  const lang = (hass && ((hass.locale && hass.locale.language) || hass.language)) || "en";
  return lang.startsWith("nl") ? "nl" : "en";
}

function ndT(hass, key) {
  return ND_TEXT[ndLang(hass)][key] || ND_TEXT.en[key] || key;
}

function ndTime(seconds) {
  if (seconds == null || isNaN(seconds)) return "–:––";
  seconds = Math.max(0, Math.floor(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function ndEsc(text) {
  return String(text == null ? "" : text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

/** Split the browse titles the integration builds ("Artist – Title (Year)", "3. Artist – Title"). */
function ndSplitTitle(item) {
  let title = item.title || "";
  let index = null;
  if (item.media_content_type === "queue") {
    const m = title.match(/^(\d+)\.\s(.*)$/);
    if (m) {
      index = m[1];
      title = m[2];
    }
  }
  let subtitle = "";
  const cls = item.media_class;
  if ((cls === "track" || cls === "album") && title.includes(" – ")) {
    const pos = title.indexOf(" – ");
    subtitle = title.slice(0, pos);
    title = title.slice(pos + 3);
  }
  if (cls === "playlist") {
    const m = title.match(/^(.*)\s\((\d+)\)$/);
    if (m) {
      title = m[1];
      subtitle = `${m[2]} ♪`;
    }
  }
  return { title, subtitle, index };
}

/** Pick a pleasant accent colour from a cover image (same-origin proxy URL). */
function ndAccentFromImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        let best = null;
        let bestScore = -1;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < data.length; i += 4) {
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const max = Math.max(pr, pg, pb), min = Math.min(pr, pg, pb);
          const sat = max ? (max - min) / max : 0;
          const light = (max + min) / 510;
          const score = sat * (1 - Math.abs(light - 0.55) * 1.6);
          r += pr; g += pg; b += pb; n++;
          if (score > bestScore) {
            bestScore = score;
            best = [pr, pg, pb];
          }
        }
        if (!best || bestScore < 0.15) best = [r / n, g / n, b / n];
        resolve(best.map((v) => Math.round(v)));
      } catch (err) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

const ND_SHARED_CSS = `
  :host {
    --nd-accent: var(--primary-color, #03a9f4);
    --nd-accent-rgb: 3, 169, 244;
    --nd-radius: var(--ha-card-border-radius, 16px);
    --nd-muted: var(--secondary-text-color, #8a8a8a);
    --nd-surface: rgba(127, 127, 127, 0.08);
    --nd-surface-strong: rgba(127, 127, 127, 0.16);
    display: block;
  }
  * { box-sizing: border-box; }
  ha-card { overflow: hidden; position: relative; }
  button {
    font: inherit; color: inherit; background: none; border: 0; padding: 0;
    cursor: pointer; -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible { outline: 2px solid var(--nd-accent); outline-offset: 2px; }
  .icon-btn {
    width: 40px; height: 40px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
    color: var(--primary-text-color); transition: background .15s, transform .1s;
    --mdc-icon-size: 22px;
  }
  .icon-btn:hover { background: var(--nd-surface-strong); }
  .icon-btn:active { transform: scale(.92); }
  .icon-btn[disabled] { opacity: .35; pointer-events: none; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 16px;
    border-radius: 18px; background: var(--nd-surface-strong); font-weight: 500; font-size: 14px;
    transition: background .15s, transform .1s; white-space: nowrap; --mdc-icon-size: 18px;
  }
  .pill:hover { background: rgba(var(--nd-accent-rgb), .22); }
  .pill:active { transform: scale(.96); }
  .pill.primary { background: var(--nd-accent); color: var(--text-primary-color, #fff); }
  .pill.primary:hover { filter: brightness(1.08); }
  .toast {
    position: absolute; left: 50%; bottom: 16px; transform: translate(-50%, 20px);
    background: var(--primary-text-color); color: var(--card-background-color, #fff);
    padding: 8px 16px; border-radius: 20px; font-size: 13px; font-weight: 500;
    opacity: 0; pointer-events: none; transition: opacity .2s, transform .2s; z-index: 5;
    white-space: nowrap;
  }
  .toast.show { opacity: .92; transform: translate(-50%, 0); }
  .cover-fallback {
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, rgba(var(--nd-accent-rgb), .35), rgba(var(--nd-accent-rgb), .1));
    color: rgba(255, 255, 255, .85);
  }
`;

class NdBase extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  t(key) {
    return ndT(this._hass, key);
  }

  get stateObj() {
    return this._hass && this._config ? this._hass.states[this._config.entity] : undefined;
  }

  callService(domain, service, data = {}) {
    return this._hass
      .callService(domain, service, { entity_id: this._config.entity, ...data })
      .catch((err) => this.toast(err && err.message ? err.message : this.t("error")));
  }

  playMedia(item, enqueue = "replace") {
    return this.callService("media_player", "play_media", {
      media_content_id: item.media_content_id,
      media_content_type: item.media_content_type,
      enqueue,
    });
  }

  browse(type, id) {
    const msg = { type: "media_player/browse_media", entity_id: this._config.entity };
    if (type) {
      msg.media_content_type = type;
      msg.media_content_id = id || "";
    }
    return this._hass.callWS(msg);
  }

  toast(text) {
    const el = this.shadowRoot.querySelector(".toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  static findEntity(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    return (
      ids.find((e) => e.startsWith("media_player.navidrome")) ||
      ids.find((e) => e.startsWith("media_player.")) ||
      "media_player.navidrome_jukebox"
    );
  }
}

/* ======================================================= BROWSER PLAYER */
/*
 * Output "browser": the songs play in this browser tab instead of on the jukebox.
 * One player per entity is shared by all cards on the page; it keeps playing while
 * you move between dashboards. Audio and covers come through Home Assistant
 * (signed URLs), so Navidrome's password never reaches the browser.
 */

const ND_OUTPUT_KEY = (entity) => `navidrome-output:${entity}`;
window.__ndOutputDefaults = window.__ndOutputDefaults || {};

function ndGetOutput(entity) {
  let stored = null;
  try {
    stored = localStorage.getItem(ND_OUTPUT_KEY(entity));
  } catch (err) {
    /* private mode */
  }
  return stored || window.__ndOutputDefaults[entity] || "jukebox";
}

function ndSetOutput(entity, mode) {
  try {
    localStorage.setItem(ND_OUTPUT_KEY(entity), mode);
  } catch (err) {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent("navidrome-output-changed", { detail: { entity, mode } }));
}

class NdBrowserPlayer extends EventTarget {
  static get(entity) {
    const all = (window.__ndBrowserPlayers = window.__ndBrowserPlayers || {});
    if (!all[entity]) all[entity] = new NdBrowserPlayer(entity);
    return all[entity];
  }

  constructor(entity) {
    super();
    this.entity = entity;
    this.queue = [];
    this.index = -1;
    this.audio = new Audio();
    this.audio.preload = "auto";
    let vol = 0.8;
    try {
      vol = Number(localStorage.getItem(`navidrome-volume:${entity}`) ?? 0.8);
    } catch (err) {
      /* ignore */
    }
    this.audio.volume = isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.8;
    const emit = () => this.dispatchEvent(new Event("change"));
    for (const ev of ["play", "pause", "loadedmetadata", "durationchange", "volumechange", "seeked"]) {
      this.audio.addEventListener(ev, emit);
    }
    this.audio.addEventListener("ended", () => {
      if (this.index + 1 < this.queue.length) this.playIndex(this.index + 1);
      else emit();
    });
    this.audio.addEventListener("error", () => {
      this.lastError = this.audio.error ? `Audio error ${this.audio.error.code}` : "Audio error";
      this.dispatchEvent(new CustomEvent("error", { detail: this.lastError }));
      emit();
    });
    this._setupMediaSession();
  }

  get current() {
    return this.index >= 0 && this.index < this.queue.length ? this.queue[this.index] : null;
  }

  get playing() {
    return !!this.current && !this.audio.paused && !this.audio.ended;
  }

  get position() {
    return this.audio.currentTime || 0;
  }

  get duration() {
    const d = this.audio.duration;
    return isFinite(d) && d > 0 ? d : (this.current && this.current.duration) || 0;
  }

  get volume() {
    return this.audio.volume;
  }

  /** Fetch songs through Home Assistant and queue them. */
  async load(hass, request, { enqueue = "replace", start = 0 } = {}) {
    const res = await hass.callWS({ type: "navidrome/songs", entity_id: this.entity, ...request });
    this.add(res.songs || [], enqueue, start);
    return res;
  }

  add(songs, enqueue = "replace", start = 0) {
    if (!songs.length) return;
    if (enqueue === "add" && this.current) {
      this.queue.push(...songs);
    } else if (enqueue === "next" && this.current) {
      this.queue.splice(this.index + 1, 0, ...songs);
    } else {
      this.queue = [...songs];
      this.playIndex(Math.min(Math.max(0, start), songs.length - 1));
      return;
    }
    this.dispatchEvent(new Event("change"));
  }

  playIndex(i) {
    if (i < 0 || i >= this.queue.length) return;
    this.index = i;
    this.lastError = null;
    this.audio.src = this.queue[i].url;
    this.audio.play().catch((err) => {
      // Autoplay rules: only after a click in this tab.
      this.lastError = err && err.name === "NotAllowedError" ? "Click play to start" : String(err);
      this.dispatchEvent(new Event("change"));
    });
    this._updateMediaSession();
    this.dispatchEvent(new Event("change"));
  }

  play() {
    if (!this.current) return;
    if (!this.audio.src) this.playIndex(this.index);
    else this.audio.play().catch(() => {});
  }

  pause() {
    this.audio.pause();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  next() {
    if (this.index + 1 < this.queue.length) this.playIndex(this.index + 1);
  }

  prev() {
    if (this.position > 5 || this.index <= 0) this.seek(0);
    else this.playIndex(this.index - 1);
  }

  seek(seconds) {
    if (!this.current) return;
    this.audio.currentTime = Math.max(0, Math.min(seconds, this.duration || seconds));
  }

  setVolume(v) {
    this.audio.volume = Math.min(1, Math.max(0, v));
    try {
      localStorage.setItem(`navidrome-volume:${this.entity}`, String(this.audio.volume));
    } catch (err) {
      /* ignore */
    }
  }

  remove(i) {
    if (i < 0 || i >= this.queue.length) return;
    const wasPlaying = this.playing;
    this.queue.splice(i, 1);
    if (!this.queue.length) {
      this.clear();
      return;
    }
    if (i < this.index) {
      this.index -= 1;
    } else if (i === this.index) {
      const next = Math.min(i, this.queue.length - 1);
      if (wasPlaying) this.playIndex(next);
      else {
        this.index = next;
        this.audio.removeAttribute("src");
        this.audio.load();
      }
    }
    this.dispatchEvent(new Event("change"));
  }

  shuffle() {
    const cur = this.current;
    const rest = this.queue.filter((_, i) => i !== this.index);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    this.queue = cur ? [cur, ...rest] : rest;
    this.index = cur ? 0 : -1;
    this.dispatchEvent(new Event("change"));
  }

  clear() {
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
    this.queue = [];
    this.index = -1;
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
    this.dispatchEvent(new Event("change"));
  }

  _setupMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const handlers = {
      play: () => this.play(),
      pause: () => this.pause(),
      previoustrack: () => this.prev(),
      nexttrack: () => this.next(),
      seekbackward: () => this.seek(this.position - 10),
      seekforward: () => this.seek(this.position + 10),
      seekto: (d) => this.seek(d.seekTime),
    };
    for (const [action, fn] of Object.entries(handlers)) {
      try {
        ms.setActionHandler(action, fn);
      } catch (err) {
        /* unsupported action */
      }
    }
  }

  _updateMediaSession() {
    if (!("mediaSession" in navigator) || !this.current) return;
    const s = this.current;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: s.title,
        artist: s.artist,
        album: s.album,
        artwork: s.cover ? [{ src: new URL(s.cover, location.origin).href, sizes: "600x600" }] : [],
      });
    } catch (err) {
      /* ignore */
    }
  }
}

/* ============================================================ PLAYER CARD */

const ND_HIDE_DEFAULTS = {
  output: false,
  artwork: false,
  state: false,
  title: false,
  artist: false,
  album: false,
  progress: false,
  runtime: false,
  controls: false,
  shuffle: false,
  prev: false,
  play_pause: false,
  next: false,
  jump: true,
  queue: false,
  volume: false,
  mute: false,
  volume_level: false,
  shortcuts: false,
};

const ND_PLAYER_LABELS = {
  entity: "Entity",
  output: "Default output on this device",
  layout: "Layout",
  artwork: "Artwork",
  info: "Text",
  accent: "Accent colour",
  height: "Height in px (empty = automatic)",
  scale: "Scale",
  artwork_size: "Artwork size for fade (px)",
  backdrop: "Blurred cover behind the card",
  group: "No card background (for stacks)",
  hide_when_idle: "Hide the card when nothing plays",
  artwork_tap: "Tap on artwork",
  queue_open: "Queue open by default",
  volume_stateless: "Volume buttons instead of slider",
  volume_step: "Volume step",
  max_volume: "Maximum volume",
  jump_amount: "Jump seconds",
  jump_buttons: "Show jump buttons (−/+ seconds)",
  volume_up_action: "Volume + action (e.g. your amplifier; jukebox output only)",
  volume_down_action: "Volume − action",
  volume_mute_action: "Mute action (optional, long-press the speaker icon)",
  volume_down_name: "Label on the − button (e.g. Yamaha −)",
  volume_up_name: "Label on the + button (e.g. Yamaha +)",
  add_remote: "Remote button next to Jukebox / Browser",
  add_remote_entity: "Remote entity (e.g. your Harmony hub)",
  remote_commands: "Extra commands in the remote menu (optional)",
  volume_switch: "Tap the speaker icon to switch between your actions and the jukebox slider",
  shortcut_columns: "Shortcut columns",
  shortcuts: "Shortcuts",
  hide: "Hide",
  output_h: "Output switch (Jukebox / Browser)",
  artwork_h: "Artwork",
  state: "State line (Playing · 1/20)",
  title: "Title",
  artist: "Artist",
  album: "Album",
  progress: "Progress bar",
  runtime: "Times",
  controls: "All controls",
  shuffle: "Shuffle button",
  prev: "Previous",
  play_pause: "Play/pause",
  next: "Next",
  jump: "Jump buttons (−/+ seconds)",
  queue: "Queue",
  volume: "Volume",
  mute: "Mute button",
  volume_level: "Volume number",
};

/** Turn any CSS colour into [r, g, b] (or null). */
function ndParseColor(color) {
  if (!color) return null;
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.fillStyle = "#010203";
  ctx.fillStyle = String(color).trim();
  const v = ctx.fillStyle;
  if (v === "#010203" && String(color).trim().toLowerCase() !== "#010203") return null;
  if (v.startsWith("#")) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  const m = v.match(/\d+(\.\d+)?/g);
  return m ? m.slice(0, 3).map((x) => Math.round(Number(x))) : null;
}

class NavidromePlayerCard extends NdBase {
  static getConfigForm() {
    const sel = (options) => ({ select: { mode: "dropdown", options } });
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "media_player" } } },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "layout", selector: sel(["auto", "vertical", "horizontal", "compact", "bar"]) },
            { name: "artwork", selector: sel(["cover", "fade", "background", "none"]) },
            { name: "info", selector: sel(["full", "short", "scroll"]) },
            {
              name: "accent",
              selector: { select: { mode: "dropdown", custom_value: true, options: ["auto", "theme", "#e91e63", "#ff9800", "#4caf50", "#2196f3", "#9c27b0"] } },
            },
            { name: "height", selector: { number: { min: 150, max: 1400, step: 10, mode: "box" } } },
            { name: "scale", selector: { number: { min: 0.6, max: 1.6, step: 0.05, mode: "box" } } },
            { name: "artwork_size", selector: { number: { min: 60, max: 400, step: 5, mode: "box" } } },
          ],
        },
        {
          type: "expandable",
          name: "",
          title: "Behaviour",
          schema: [
            { name: "output", selector: sel(["jukebox", "browser"]) },
            { name: "backdrop", selector: { boolean: {} } },
            { name: "group", selector: { boolean: {} } },
            { name: "hide_when_idle", selector: { boolean: {} } },
            { name: "queue_open", selector: { boolean: {} } },
            { name: "artwork_tap", selector: sel(["more-info", "play_pause", "none"]) },
          ],
        },
        {
          type: "expandable",
          name: "",
          title: "Volume & seeking",
          schema: [
            { name: "volume_stateless", selector: { boolean: {} } },
            { name: "jump_buttons", selector: { boolean: {} } },
            { name: "volume_up_action", selector: { ui_action: { default_action: "none" } } },
            { name: "volume_down_action", selector: { ui_action: { default_action: "none" } } },
            { name: "volume_mute_action", selector: { ui_action: { default_action: "none" } } },
            {
              type: "grid",
              name: "",
              schema: [
                { name: "volume_down_name", selector: { text: {} } },
                { name: "volume_up_name", selector: { text: {} } },
              ],
            },
            { name: "volume_switch", selector: { boolean: {} } },
            {
              type: "grid",
              name: "",
              schema: [
                { name: "volume_step", selector: { number: { min: 1, max: 25, mode: "box" } } },
                { name: "max_volume", selector: { number: { min: 5, max: 100, mode: "box" } } },
                { name: "jump_amount", selector: { number: { min: 5, max: 120, mode: "box" } } },
              ],
            },
          ],
        },
        {
          type: "expandable",
          name: "",
          title: "Remote",
          schema: [
            { name: "add_remote", selector: { boolean: {} } },
            { name: "add_remote_entity", selector: { entity: { domain: "remote" } } },
            {
              name: "remote_commands",
              selector: {
                object: {
                  multiple: true,
                  label_field: "name",
                  fields: {
                    name: { label: "Name", selector: { text: {} } },
                    command: { label: "Command (as known by the remote)", required: true, selector: { text: {} } },
                    device: { label: "Device (only for a hub, e.g. Yamaha)", selector: { text: {} } },
                    icon: { label: "Icon", selector: { icon: {} } },
                    num_repeats: { label: "Repeats", selector: { number: { min: 1, max: 20, mode: "box" } } },
                  },
                },
              },
            },
          ],
        },
        {
          type: "expandable",
          name: "hide",
          title: "Hide elements",
          schema: [
            {
              type: "grid",
              name: "",
              schema: Object.keys(ND_HIDE_DEFAULTS)
                .filter((k) => k !== "jump")
                .map((k) => ({ name: k, selector: { boolean: {} } })),
            },
          ],
        },
        {
          type: "expandable",
          name: "",
          title: "Shortcuts",
          schema: [
            { name: "shortcut_columns", selector: { number: { min: 1, max: 6, mode: "box" } } },
            {
              name: "shortcuts",
              selector: {
                object: {
                  multiple: true,
                  label_field: "name",
                  fields: {
                    name: { label: "Name", selector: { text: {} } },
                    icon: { label: "Icon", selector: { icon: {} } },
                    playlist: { label: "Playlist (name or id)", selector: { text: {} } },
                    album: { label: "Album (name or id)", selector: { text: {} } },
                    artist: { label: "Artist (name or id)", selector: { text: {} } },
                    random: { label: "Random songs (count)", selector: { number: { min: 1, max: 500, mode: "box" } } },
                    shuffle: { label: "Shuffle", selector: { boolean: {} } },
                    volume: { label: "Volume %", selector: { number: { min: 0, max: 100, mode: "box" } } },
                  },
                },
              },
            },
          ],
        },
      ],
      computeLabel: (s) =>
        (s.selector && s.selector.boolean && (s.name === "artwork" || s.name === "output")
          ? ND_PLAYER_LABELS[`${s.name}_h`]
          : ND_PLAYER_LABELS[s.name]) || s.name,
    };
  }

  static getStubConfig(hass) {
    return { entity: NdBase.findEntity(hass) };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("Please set an entity");
    const hide = { ...ND_HIDE_DEFAULTS, ...((config && config.hide) || {}) };
    // Custom volume actions, e.g. an amplifier through a remote. Accepts
    //   volume_up_action: {action: ...}            (visual editor)
    //   volume: {up: {tap_action: {action: ...}}}  (short form)
    const nested = config.volume && typeof config.volume === "object" ? config.volume : {};
    const pickAction = (flat, key) => {
      let a = config[flat] !== undefined ? config[flat] : nested[key];
      if (a && typeof a === "object" && a.tap_action) a = a.tap_action;
      return a && typeof a === "object" && a.action && a.action !== "none" ? a : null;
    };
    this._volActions = {
      up: pickAction("volume_up_action", "up"),
      down: pickAction("volume_down_action", "down"),
      mute: pickAction("volume_mute_action", "mute"),
    };
    // Optional button labels for the custom actions, e.g. "Yamaha −" / "Yamaha +".
    const pickName = (flat, key) => {
      const n = config[flat] !== undefined ? config[flat] : nested[key] && nested[key].name;
      return n === undefined || n === null ? "" : String(n).trim();
    };
    this._volNames = { down: pickName("volume_down_name", "down"), up: pickName("volume_up_name", "up") };
    this._extVolume = !!(this._volActions.up || this._volActions.down);
    // Remote button (e.g. switch the amplifier on through a Harmony hub).
    this._remote = config.add_remote && config.add_remote_entity ? String(config.add_remote_entity) : null;
    this._remoteCommands = (Array.isArray(config.remote_commands) ? config.remote_commands : [])
      .map((x) => (typeof x === "string" ? { name: x, command: x } : x))
      .filter((x) => x && x.command);
    this._closeRemoteMenu();
    // Which volume the − / + row controls on this device: "ext" (your actions) or "native" (jukebox slider).
    try {
      this._volMode = localStorage.getItem(`navidrome-volmode:${config.entity}`) || "ext";
    } catch (err) {
      this._volMode = "ext";
    }
    // layout: bar is meant to be slim: no volume row unless asked for (or actions are set).
    if (config.layout === "bar" && !(config.hide && "volume" in config.hide) && !this._extVolume) hide.volume = true;
    // Options from earlier versions.
    if (config.show_volume === false) hide.volume = true;
    if (config.show_queue === false) hide.queue = true;
    // Jump buttons are off unless jump_buttons: true (or hide: {jump: false}).
    const userHide = (config && config.hide) || {};
    hide.jump = userHide.jump !== undefined ? !!userHide.jump : !config.jump_buttons;
    this._config = {
      output: "jukebox",
      layout: "auto",
      artwork: "cover",
      info: "full",
      accent: "auto",
      backdrop: true,
      group: false,
      hide_when_idle: false,
      queue_open: false,
      artwork_tap: "more-info",
      volume_stateless: false,
      volume_step: 5,
      max_volume: 100,
      jump_amount: 10,
      volume_switch: true,
      scale: 1,
      shortcut_columns: 3,
      shortcuts: [],
      ...config,
      hide,
    };
    this._queueOpen = !!this._config.queue_open && !hide.queue;
    window.__ndOutputDefaults[this._config.entity] = this._config.output === "browser" ? "browser" : "jukebox";
    this._built = false;
    this._coverUrl = undefined;
    this._coverBase = undefined;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    if (this._config && this._config.layout === "compact") return 3;
    return this._queueOpen ? 10 : 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 4, rows: "auto" };
  }

  connectedCallback() {
    this._timer = setInterval(() => this._tick(), 500);
    this._onOutput = (ev) => {
      if (!this._config || ev.detail.entity !== this._config.entity) return;
      this._queueKey = null;
      this._coverUrl = undefined;
      this._coverBase = undefined;
      this._render();
    };
    window.addEventListener("navidrome-output-changed", this._onOutput);
    this._onVolMode = (ev) => {
      if (!this._config || ev.detail.entity !== this._config.entity || ev.detail.mode === this._volMode) return;
      this._volMode = ev.detail.mode;
      this._render();
    };
    window.addEventListener("navidrome-volmode-changed", this._onVolMode);
    this._subscribePlayer();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    window.removeEventListener("navidrome-output-changed", this._onOutput);
    window.removeEventListener("navidrome-volmode-changed", this._onVolMode);
    this._closeRemoteMenu();
    if (this._bpSub) this._bpSub.player.removeEventListener("change", this._bpSub.fn);
    this._bpSub = null;
  }

  /* ---------------------------------------------------------- remote menu */

  _remoteText(rs) {
    if (!rs) return this.t("remote_missing");
    if (rs.state === "on") return rs.attributes.current_activity || this.t("remote_on");
    if (rs.state === "off") return this.t("remote_off");
    if (rs.state === "unavailable") return rs.state;
    return this.t("remote_unknown");
  }

  _updateRemote() {
    const btn = this.$(".remote-btn");
    if (!btn) return;
    const rs = this._hass.states[this._remote];
    btn.classList.toggle("on", !!rs && rs.state === "on");
    btn.classList.toggle("missing", !rs);
    btn.title = `${(rs && rs.attributes.friendly_name) || this.t("remote")}: ${this._remoteText(rs)}`;
    if (this._remoteMenu && this._remoteMenu.state !== rs) this._renderRemoteMenu();
  }

  _toggleRemoteMenu(btn) {
    if (this._remoteMenu) return this._closeRemoteMenu();
    // The menu lives on <body>, so the card's rounded corners don't clip it.
    const host = document.createElement("div");
    host.className = "navidrome-remote-menu";
    const root = host.attachShadow({ mode: "open" });
    const card = this.shadowRoot.querySelector("ha-card");
    const accent = getComputedStyle(card).getPropertyValue("--nd-accent").trim();
    const accentRgb = getComputedStyle(card).getPropertyValue("--nd-accent-rgb").trim();
    root.innerHTML = `<style>${NavidromePlayerCard.menuCss}</style><div class="menu" role="menu"></div>`;
    host.style.cssText = `position:fixed;z-index:9999;top:0;left:0;${accent ? `--nd-accent:${accent};` : ""}${accentRgb ? `--nd-accent-rgb:${accentRgb};` : ""}`;
    document.body.appendChild(host);
    const close = (ev) => {
      const path = ev.composedPath ? ev.composedPath() : [];
      if (path.includes(host) || path.includes(btn)) return;
      this._closeRemoteMenu();
    };
    const onKey = (ev) => ev.key === "Escape" && this._closeRemoteMenu();
    const onResize = () => this._closeRemoteMenu();
    const onScroll = (ev) => {
      if (!(ev.composedPath ? ev.composedPath() : []).includes(host)) this._closeRemoteMenu();
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    this._remoteMenu = {
      host,
      root,
      btn,
      state: undefined,
      cleanup: () => {
        document.removeEventListener("pointerdown", close, true);
        document.removeEventListener("keydown", onKey, true);
        document.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onResize);
      },
    };
    btn.classList.add("open");
    this._renderRemoteMenu();
    this._placeRemoteMenu();
  }

  _closeRemoteMenu() {
    const m = this._remoteMenu;
    if (!m) return;
    this._remoteMenu = null;
    m.cleanup();
    m.host.remove();
    m.btn.classList.remove("open");
  }

  _placeRemoteMenu() {
    const m = this._remoteMenu;
    if (!m) return;
    const menu = m.root.querySelector(".menu");
    const r = m.btn.getBoundingClientRect();
    const w = menu.offsetWidth;
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 220 && above > below;
    menu.style.maxHeight = `${Math.max(120, up ? above : below)}px`;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    const h = menu.offsetHeight;
    m.host.style.left = `${left}px`;
    m.host.style.top = `${up ? r.top - 6 - h : r.bottom + 6}px`;
  }

  _renderRemoteMenu() {
    const m = this._remoteMenu;
    if (!m) return;
    const rs = this._hass.states[this._remote];
    m.state = rs;
    const menu = m.root.querySelector(".menu");
    const scroll = menu.scrollTop;
    menu.textContent = "";
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const item = (icon, label, { active = false, keepOpen = false, trail = false, onClick }) => {
      const b = el("button", `item${active ? " active" : ""}`);
      b.setAttribute("role", "menuitem");
      const i = el("ha-icon");
      i.setAttribute("icon", icon);
      b.append(i, el("span", "", label));
      if (trail) {
        const t = el("ha-icon", "trail");
        t.setAttribute("icon", "mdi:check");
        b.appendChild(t);
      }
      b.addEventListener("click", () => {
        onClick();
        if (keepOpen) {
          b.classList.remove("pulse");
          void b.offsetWidth;
          b.classList.add("pulse");
        } else this._closeRemoteMenu();
      });
      menu.appendChild(b);
      return b;
    };
    const head = el("div", "head");
    head.append(el("div", "name", (rs && rs.attributes.friendly_name) || this._remote), el("div", "state", this._remoteText(rs)));
    menu.appendChild(head);
    if (!rs) return;
    const call = (service, data) => this.callService("remote", service, { entity_id: this._remote, ...data });
    const on = rs.state === "on";
    const activities = Array.isArray(rs.attributes.activity_list) ? rs.attributes.activity_list : [];
    if (activities.length) {
      menu.appendChild(el("div", "section", this.t("remote_activities")));
      for (const a of activities) {
        const current = on && rs.attributes.current_activity === a;
        item(current ? "mdi:check-circle" : "mdi:play-circle-outline", a, {
          active: current,
          onClick: () => {
            call("turn_on", { activity: a });
            this.toast(`▶ ${a}`);
          },
        });
      }
    }
    if (this._remoteCommands.length) {
      menu.appendChild(el("div", "section", this.t("remote_commands")));
      // The last command you chose stays marked (per remote, remembered on this device).
      const storeKey = `navidrome-remotecmd:${this._remote}`;
      const cmdKey = (cmd) => `${cmd.device || ""}|${cmd.command}`;
      let last = null;
      try {
        last = localStorage.getItem(storeKey);
      } catch (err) {
        last = null;
      }
      for (const cmd of this._remoteCommands) {
        const key = cmdKey(cmd);
        const b = item(cmd.icon || "mdi:gesture-tap-button", cmd.name || cmd.command, {
          keepOpen: true,
          active: key === last,
          trail: true,
          onClick: () => {
            try {
              localStorage.setItem(storeKey, key);
            } catch (err) {
              /* private mode: only this menu shows it */
            }
            menu.querySelectorAll(".item.cmd").forEach((x) => x.classList.toggle("active", x === b));
            const data = { command: cmd.command };
            if (cmd.device) data.device = cmd.device;
            if (Number(cmd.num_repeats) > 1) data.num_repeats = Number(cmd.num_repeats);
            if (cmd.delay_secs != null) data.delay_secs = Number(cmd.delay_secs);
            call("send_command", data);
          },
        });
        b.classList.add("cmd");
      }
    }
    menu.appendChild(el("div", "sep"));
    // A known state gets one power item; an unknown one (IR devices with assumed state) gets both.
    const known = rs.state === "on" || rs.state === "off";
    if (!known || !on) item("mdi:power", this.t("remote_turn_on"), { onClick: () => call("turn_on") }).classList.add("power-on");
    if (!known || on) item("mdi:power", this.t("remote_turn_off"), { onClick: () => call("turn_off") }).classList.add("power-off");
    menu.scrollTop = scroll;
  }

  _subscribePlayer() {
    if (!this._config || !this.isConnected) return;
    const player = NdBrowserPlayer.get(this._config.entity);
    if (this._bpSub && this._bpSub.player === player) return;
    if (this._bpSub) this._bpSub.player.removeEventListener("change", this._bpSub.fn);
    const fn = () => {
      if (this._isBrowser) this._render();
    };
    player.addEventListener("change", fn);
    this._bpSub = { player, fn };
  }

  get _isBrowser() {
    return !!this._config && ndGetOutput(this._config.entity) === "browser";
  }

  get _bp() {
    return NdBrowserPlayer.get(this._config.entity);
  }

  /** What to show, from the jukebox entity or from the browser player. */
  _vm() {
    if (this._isBrowser) {
      const p = this._bp;
      const s = p.current;
      return {
        unavailable: false,
        idle: !s,
        playing: p.playing,
        paused: !!s && !p.playing,
        title: s ? s.title : "",
        artist: s ? s.artist : "",
        album: s ? s.album : "",
        duration: p.duration,
        picture: s ? s.cover : null,
        volume: p.volume,
        qi: p.index,
        qs: p.queue.length,
        key: s ? `b|${s.id}|${p.index}|${p.queue.length}` : "b",
        error: p.lastError,
      };
    }
    const st = this.stateObj;
    const unavailable = !st || st.state === "unavailable" || st.state === "unknown";
    const a = (st && st.attributes) || {};
    return {
      unavailable,
      idle: !unavailable && (st.state === "idle" || st.state === "off" || !a.media_title),
      playing: !!st && st.state === "playing",
      paused: !!st && st.state === "paused",
      title: a.media_title || "",
      artist: a.media_artist || "",
      album: a.media_album_name || "",
      duration: a.media_duration || 0,
      picture: a.entity_picture || null,
      volume: a.volume_level || 0,
      qi: a.queue_index,
      qs: a.queue_size,
      key: `j|${a.media_content_id}|${a.queue_index}|${a.queue_size}`,
    };
  }

  /** Run a player command on the jukebox or in the browser. */
  _cmd(name, arg) {
    if (this._isBrowser) {
      const p = this._bp;
      switch (name) {
        case "toggle": p.toggle(); break;
        case "prev": p.prev(); break;
        case "next": p.next(); break;
        case "seek": p.seek(arg); break;
        case "volume": p.setVolume(arg); break;
        case "shuffle": p.shuffle(); this.toast(this.t("shuffle")); break;
        case "clear": p.clear(); break;
        case "jump": p.playIndex(arg); break;
        case "remove": p.remove(arg); break;
        case "random": return this._loadBrowser({ random: 50 });
      }
      this._queueKey = null;
      this._render();
      return Promise.resolve();
    }
    const st = this.stateObj;
    switch (name) {
      case "toggle": return this.callService("media_player", st && st.state === "playing" ? "media_pause" : "media_play");
      case "prev": return this.callService("media_player", "media_previous_track");
      case "next": return this.callService("media_player", "media_next_track");
      case "seek": return this.callService("media_player", "media_seek", { seek_position: Math.max(0, Math.round(arg)) });
      case "volume": return this.callService("media_player", "volume_set", { volume_level: arg });
      case "shuffle":
        return this.callService("navidrome", "shuffle_queue").then(() => {
          this.toast(this.t("shuffle"));
          this._queueKey = null;
        });
      case "clear": return this.callService("media_player", "clear_playlist");
      case "jump": return this.callService("media_player", "play_media", { media_content_type: "queue", media_content_id: String(arg) });
      case "remove":
        this._queueKey = null;
        return this.callService("navidrome", "remove_from_queue", { index: arg });
      case "random": return this.callService("navidrome", "play_random", { count: 50 });
    }
    return Promise.resolve();
  }

  _loadBrowser(request, opts) {
    return this._bp.load(this._hass, request, opts).catch((err) => this.toast((err && err.message) || this.t("error")));
  }

  get _maxVol() {
    return Math.min(100, Math.max(1, Number(this._config.max_volume) || 100)) / 100;
  }

  _build() {
    const c = this._config;
    const height = Number(c.height);
    const scale = Number(c.scale) || 1;
    const shortcuts = Array.isArray(c.shortcuts) ? c.shortcuts : [];
    const classes = [
      `layout-${c.layout}`,
      `art-${c.artwork}`,
      `info-${c.info}`,
      height ? "fixed" : "",
      c.backdrop === false ? "no-backdrop" : "",
      c.group ? "group" : "",
      c.volume_stateless ? "stateless" : "",
      c.artwork_tap === "none" ? "no-tap" : "",
      this._remote ? "has-remote" : "",
      ...Object.entries(c.hide).filter(([, v]) => v).map(([k]) => `hide-${k}`),
    ].filter(Boolean);
    const artSize = Math.min(400, Math.max(60, Number(c.artwork_size) || 150));
    const style = [height ? `--nd-height:${height}px` : "", scale !== 1 ? `zoom:${scale}` : "", `--nd-art-size:${artSize}px`, `--nd-sc-cols:${Math.min(6, Math.max(1, Number(c.shortcut_columns) || 3))}`]
      .filter(Boolean)
      .join(";");

    this.shadowRoot.innerHTML = `
      <style>${ND_SHARED_CSS}${NavidromePlayerCard.css}</style>
      <ha-card class="${classes.join(" ")}" style="${style}">
        <div class="backdrop"></div>
        <div class="shade"></div>
        <div class="fade-art"></div>
        <div class="content">
          <div class="output-bar">
            ${this._remote ? `<button class="remote-btn" aria-haspopup="menu"><ha-icon icon="mdi:remote"></ha-icon></button>` : ""}
            <div class="output-seg">
              <button class="out-btn" data-out="jukebox"><ha-icon icon="mdi:speaker"></ha-icon><span>Jukebox</span></button>
              <button class="out-btn" data-out="browser"><ha-icon icon="mdi:monitor-speaker"></ha-icon><span>Browser</span></button>
            </div>
          </div>
          <div class="main">
            <div class="cover-wrap">
              <img class="cover" alt="" hidden>
              <div class="cover cover-fallback"><ha-icon icon="mdi:music"></ha-icon></div>
            </div>
            <div class="side">
              <div class="meta">
                <div class="eyebrow"></div>
                <div class="title"><span></span></div>
                <div class="artist"></div>
                <div class="album"></div>
              </div>
              <div class="progress">
                <div class="bar" role="slider" tabindex="0" aria-label="Position">
                  <div class="bar-fill"></div><div class="bar-knob"></div>
                </div>
                <div class="times"><span class="pos">0:00</span><span class="dur">0:00</span></div>
              </div>
              <div class="controls">
                <button class="icon-btn shuffle"><ha-icon icon="mdi:shuffle-variant"></ha-icon></button>
                <button class="icon-btn prev"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
                <button class="icon-btn jump jump-back"><ha-icon icon="mdi:rewind-10"></ha-icon></button>
                <button class="play"><ha-icon icon="mdi:play"></ha-icon></button>
                <button class="icon-btn jump jump-fwd"><ha-icon icon="mdi:fast-forward-10"></ha-icon></button>
                <button class="icon-btn next"><ha-icon icon="mdi:skip-next"></ha-icon></button>
                <button class="icon-btn queue-btn"><ha-icon icon="mdi:playlist-music"></ha-icon></button>
              </div>
              <div class="volume">
                <button class="icon-btn vol-icon"><ha-icon icon="mdi:volume-high"></ha-icon></button>
                <button class="icon-btn vol-minus"><ha-icon icon="mdi:minus"></ha-icon><span class="vol-lbl"></span></button>
                <input class="slider" type="range" min="0" max="${Math.round(this._maxVol * 100)}" step="1" aria-label="Volume">
                <span class="vol-val"></span>
                <button class="icon-btn vol-plus"><ha-icon icon="mdi:plus"></ha-icon><span class="vol-lbl"></span></button>
              </div>
            </div>
          </div>
          <div class="idle">
            <ha-icon icon="mdi:music-note-off-outline"></ha-icon>
            <div class="idle-title"></div>
            <div class="idle-sub"></div>
            <button class="pill primary random"><ha-icon icon="mdi:dice-multiple"></ha-icon><span></span></button>
          </div>
          ${shortcuts.length ? `<div class="shortcuts">${shortcuts
            .map(
              (s, i) => `<button class="shortcut" data-i="${i}" title="${ndEsc(s.name || s.playlist || s.album || s.artist || "")}">
                <ha-icon icon="${ndEsc(s.icon || (s.random ? "mdi:dice-multiple" : s.album ? "mdi:album" : s.artist ? "mdi:account-music" : "mdi:playlist-music"))}"></ha-icon>
                <span>${ndEsc(s.name || s.playlist || s.album || s.artist || (s.random ? this.t("random_mix") : "?"))}</span>
              </button>`
            )
            .join("")}</div>` : ""}
          <div class="queue">
            <div class="queue-head">
              <span class="queue-title"></span>
              <span class="grow"></span>
              <button class="icon-btn q-shuffle"><ha-icon icon="mdi:shuffle-variant"></ha-icon></button>
              <button class="icon-btn q-clear"><ha-icon icon="mdi:playlist-remove"></ha-icon></button>
            </div>
            <div class="queue-list"></div>
          </div>
        </div>
        <div class="toast"></div>
      </ha-card>`;

    const $ = (s) => this.shadowRoot.querySelector(s);
    this.$ = $;
    const playPause = () => this._cmd("toggle");
    if (this._remote) $(".remote-btn").addEventListener("click", (ev) => this._toggleRemoteMenu(ev.currentTarget));
    this.shadowRoot.querySelectorAll(".out-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (ndGetOutput(c.entity) === btn.dataset.out) return;
        // Stop the other output so you don't hear both.
        if (btn.dataset.out === "jukebox") this._bp.pause();
        else if (this.stateObj && this.stateObj.state === "playing") this.callService("media_player", "media_pause");
        ndSetOutput(c.entity, btn.dataset.out);
        this.toast(btn.dataset.out === "browser" ? "▶ Browser" : "▶ Jukebox");
      })
    );
    $(".play").addEventListener("click", playPause);
    $(".prev").addEventListener("click", () => this._cmd("prev"));
    $(".next").addEventListener("click", () => this._cmd("next"));
    const jump = (sign) => this._cmd("seek", this._position() + sign * (Number(c.jump_amount) || 10));
    $(".jump-back").addEventListener("click", () => jump(-1));
    $(".jump-fwd").addEventListener("click", () => jump(1));
    const amount = Number(c.jump_amount) || 10;
    if (![5, 10, 15, 30].includes(amount)) {
      $(".jump-back ha-icon").setAttribute("icon", "mdi:rewind");
      $(".jump-fwd ha-icon").setAttribute("icon", "mdi:fast-forward");
    } else if (amount !== 10) {
      $(".jump-back ha-icon").setAttribute("icon", `mdi:rewind-${amount}`);
      $(".jump-fwd ha-icon").setAttribute("icon", `mdi:fast-forward-${amount}`);
    }
    const shuffle = () => this._cmd("shuffle");
    $(".shuffle").addEventListener("click", shuffle);
    $(".q-shuffle").addEventListener("click", shuffle);
    $(".q-clear").addEventListener("click", () => this._cmd("clear"));
    $(".queue-btn").addEventListener("click", () => {
      this._queueOpen = !this._queueOpen;
      this._queueKey = null;
      this._render();
    });
    $(".random").addEventListener("click", () => this._cmd("random"));

    $(".cover-wrap").addEventListener("click", () => {
      if (c.artwork_tap === "play_pause") playPause();
      else if (c.artwork_tap !== "none") {
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: c.entity }, bubbles: true, composed: true }));
      }
    });

    this.shadowRoot.querySelectorAll(".shortcut").forEach((btn) =>
      btn.addEventListener("click", () => this._runShortcut(shortcuts[Number(btn.dataset.i)]))
    );

    const slider = $(".slider");
    slider.addEventListener("input", () => {
      this._volDragging = true;
      this._setVolumeLabel(slider.value / 100);
    });
    slider.addEventListener("change", () => {
      this._volDragging = false;
      this._setVolume(slider.value / 100);
    });
    const step = (Number(c.volume_step) || 5) / 100;
    const current = () => this._vm().volume || 0;
    const useExt = () => this._useExtVolume;
    $(".vol-minus").addEventListener("click", (ev) => {
      if (useExt()) return this._runAction(this._volActions.down, ev.currentTarget);
      this._setVolume(Math.round((current() - step) * 100) / 100);
    });
    $(".vol-plus").addEventListener("click", (ev) => {
      if (useExt()) return this._runAction(this._volActions.up, ev.currentTarget);
      this._setVolume(Math.round((current() + step) * 100) / 100);
    });
    // Speaker icon: with custom volume actions, a tap switches between your actions and the
    // jukebox slider and a long press runs the mute action. Without them it mutes the jukebox.
    const volIcon = $(".vol-icon");
    let pressTimer = null;
    let longPressed = false;
    volIcon.addEventListener("pointerdown", () => {
      longPressed = false;
      if (!this._canExtVolume || !this._volActions.mute) return;
      pressTimer = setTimeout(() => {
        longPressed = true;
        this._runAction(this._volActions.mute, volIcon);
      }, 600);
    });
    const cancelPress = () => clearTimeout(pressTimer);
    volIcon.addEventListener("pointerup", cancelPress);
    volIcon.addEventListener("pointerleave", cancelPress);
    volIcon.addEventListener("contextmenu", (ev) => {
      if (this._canExtVolume) ev.preventDefault();
    });
    volIcon.addEventListener("click", (ev) => {
      // The click that ends a long press is not a tap.
      if (longPressed) {
        longPressed = false;
        return;
      }
      if (this._canExtVolume) {
        if (c.volume_switch !== false) return this._toggleVolumeMode();
        return this._volActions.mute ? this._runAction(this._volActions.mute, ev.currentTarget) : undefined;
      }
      const vol = current();
      if (vol > 0) {
        this._lastVol = vol;
        this._setVolume(0);
      } else {
        this._setVolume(this._lastVol || Math.min(0.5, this._maxVol));
      }
    });

    const bar = $(".bar");
    const seekFromEvent = (ev) => {
      const dur = this._vm().duration;
      if (!dur) return;
      const rect = bar.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
      this._seekPreview = frac * dur;
      this._tick();
      return frac * dur;
    };
    bar.addEventListener("pointerdown", (ev) => {
      bar.setPointerCapture(ev.pointerId);
      this._seeking = true;
      seekFromEvent(ev);
    });
    bar.addEventListener("pointermove", (ev) => {
      if (this._seeking) seekFromEvent(ev);
    });
    bar.addEventListener("pointerup", (ev) => {
      if (!this._seeking) return;
      this._seeking = false;
      const pos = seekFromEvent(ev);
      if (pos != null) this._cmd("seek", Math.round(pos));
      setTimeout(() => (this._seekPreview = null), 1500);
    });
    bar.addEventListener("keydown", (ev) => {
      if (!this._vm().duration) return;
      const delta = ev.key === "ArrowRight" ? amount : ev.key === "ArrowLeft" ? -amount : 0;
      if (!delta) return;
      ev.preventDefault();
      this._cmd("seek", this._position() + delta);
    });

    this._applyStaticAccent();
    this._subscribePlayer();
    this._built = true;
  }

  /** Custom volume actions are available on this output (jukebox only). */
  get _canExtVolume() {
    return this._extVolume && !this._isBrowser;
  }

  /** The volume row currently runs the custom actions (not the jukebox slider). */
  get _useExtVolume() {
    return this._canExtVolume && (this._config.volume_switch === false || this._volMode !== "native");
  }

  _toggleVolumeMode() {
    this._volMode = this._volMode === "native" ? "ext" : "native";
    try {
      localStorage.setItem(`navidrome-volmode:${this._config.entity}`, this._volMode);
    } catch (err) {
      /* private mode */
    }
    this.toast(this._volMode === "native" ? `${this.t("volume")}: Jukebox` : `${this.t("volume")}: ${this.t("amplifier")}`);
    window.dispatchEvent(
      new CustomEvent("navidrome-volmode-changed", { detail: { entity: this._config.entity, mode: this._volMode } })
    );
    this._render();
  }

  /** Let Home Assistant run a standard card action (perform-action, call-service, navigate, ...). */
  _runAction(action, button) {
    if (!action) return;
    if (button) {
      button.classList.remove("pulse");
      void button.offsetWidth;
      button.classList.add("pulse");
    }
    this.dispatchEvent(
      new CustomEvent("hass-action", {
        bubbles: true,
        composed: true,
        detail: { config: { entity: this._config.entity, tap_action: action }, action: "tap" },
      })
    );
  }

  _setVolume(vol) {
    vol = Math.min(this._maxVol, Math.max(0, vol));
    this._setVolumeLabel(vol);
    return this._cmd("volume", vol);
  }

  _runShortcut(s) {
    if (!s) return;
    const label = s.name || s.playlist || s.album || s.artist || this.t("random_mix");
    let call;
    if (this._isBrowser) {
      const req = { shuffle: !!s.shuffle };
      if (s.random) req.random = Number(s.random) || 50;
      else for (const key of ["playlist", "album", "artist"]) if (s[key]) req[key] = String(s[key]);
      if (!req.random && !req.playlist && !req.album && !req.artist) {
        this.toast("Shortcut needs a playlist, album, artist or random");
        return;
      }
      if (s.volume != null && s.volume !== "") this._bp.setVolume(Number(s.volume) / 100);
      call = this._loadBrowser(req, { enqueue: s.enqueue || "replace" });
    } else if (s.random) {
      call = this.callService("navidrome", "play_random", { count: Number(s.random) || 50 });
    } else {
      const data = { shuffle: !!s.shuffle };
      for (const key of ["playlist", "album", "artist"]) if (s[key]) data[key] = String(s[key]);
      if (s.volume != null && s.volume !== "") data.volume = Number(s.volume);
      if (s.enqueue) data.enqueue = s.enqueue;
      if (!data.playlist && !data.album && !data.artist) {
        this.toast("Shortcut needs a playlist, album, artist or random");
        return;
      }
      call = this.callService("navidrome", "play", data);
    }
    call.then(() => this.toast(`▶ ${label}`));
  }

  _applyStaticAccent() {
    const a = String(this._config.accent || "auto").trim();
    if (a === "auto") return;
    if (a === "theme") {
      const rgb = ndParseColor(getComputedStyle(this).getPropertyValue("--primary-color")) || [3, 169, 244];
      this._applyAccent(rgb, true);
      return;
    }
    this._applyAccent(ndParseColor(a), true);
  }

  _position() {
    if (this._seekPreview != null) return this._seekPreview;
    if (this._isBrowser) return this._bp.position;
    const st = this.stateObj;
    if (!st) return 0;
    const a = st.attributes;
    let pos = a.media_position || 0;
    if (st.state === "playing" && a.media_position_updated_at) {
      pos += (Date.now() - new Date(a.media_position_updated_at).getTime()) / 1000;
    }
    return a.media_duration ? Math.min(pos, a.media_duration) : pos;
  }

  _tick() {
    if (!this._built || (!this.stateObj && !this._isBrowser)) return;
    const dur = this._vm().duration || 0;
    const pos = this._position();
    const pct = dur ? (pos / dur) * 100 : 0;
    this.$(".bar-fill").style.width = `${pct}%`;
    this.$(".bar-knob").style.left = `${pct}%`;
    this.$(".pos").textContent = ndTime(pos);
    this.$(".dur").textContent = ndTime(dur);
  }

  _setVolumeLabel(vol) {
    this.$(".vol-val").textContent = `${Math.round(vol * 100)}`;
    let icon = vol === 0 ? "mdi:volume-off" : vol < 0.35 ? "mdi:volume-low" : vol < 0.7 ? "mdi:volume-medium" : "mdi:volume-high";
    if (this._useExtVolume) icon = "mdi:speaker";
    this.$(".vol-icon ha-icon").setAttribute("icon", icon);
    this.$(".slider").style.setProperty("--val", `${(vol / this._maxVol) * 100}%`);
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const $ = this.$;
    const c = this._config;
    const st = this.stateObj;
    const card = this.shadowRoot.querySelector("ha-card");
    const vm = this._vm();
    const browser = this._isBrowser;
    const { unavailable, idle } = vm;
    const queueShown = !c.hide.queue && this._queueOpen && !idle && !unavailable;
    card.classList.toggle("out-browser", browser);
    card.classList.toggle("ext-volume", this._useExtVolume);
    card.classList.toggle("vol-switch", this._canExtVolume && c.volume_switch !== false);
    card.classList.toggle("ext-mute", !!this._volActions.mute);
    $(".vol-icon").title = this._canExtVolume
      ? `${c.volume_switch !== false ? this.t("vol_switch_hint") : ""}${this._volActions.mute ? ` · ${this.t("vol_mute_hint")}` : ""}`
      : "";
    if (this._remote) this._updateRemote();
    const extNow = this._useExtVolume;
    $(".vol-minus").disabled = extNow && !this._volActions.down;
    $(".vol-plus").disabled = extNow && !this._volActions.up;
    for (const [sel, key] of [[".vol-minus", "down"], [".vol-plus", "up"]]) {
      const btn = $(sel);
      const name = extNow ? this._volNames[key] : "";
      btn.classList.toggle("named", !!name);
      btn.querySelector(".vol-lbl").textContent = name;
      btn.title = name;
    }
    this.shadowRoot.querySelectorAll(".out-btn").forEach((b) => b.classList.toggle("on", b.dataset.out === (browser ? "browser" : "jukebox")));

    // Hide the whole card when nothing plays (but never in the card editor).
    const hideCard = c.hide_when_idle && (idle || unavailable) && !this.preview && !this.editMode;
    this.style.display = hideCard ? "none" : "";

    card.classList.toggle("is-idle", idle || unavailable);
    card.classList.toggle("is-playing", vm.playing);
    card.classList.toggle("show-queue", queueShown);
    card.classList.toggle("compact", c.layout === "compact" || (c.layout !== "bar" && !!Number(c.height) && queueShown));

    $(".idle-title").textContent = unavailable ? this.t("unavailable") : this.t("nothing");
    $(".idle-sub").textContent = unavailable ? (st ? st.entity_id : c.entity) : this.t("nothing_sub");
    if (browser && vm.error) $(".idle-sub").textContent = vm.error;
    $(".random").hidden = unavailable;
    $(".random span").textContent = this.t("random_mix");
    $(".queue-title").textContent = this.t("queue");
    $(".shuffle").title = this.t("shuffle");
    $(".q-shuffle").title = this.t("shuffle");
    $(".q-clear").title = this.t("clear");
    $(".queue-btn").title = this.t("queue");
    $(".queue-btn").classList.toggle("active", this._queueOpen);

    if (unavailable || idle) {
      this._setCover(null);
      return;
    }

    const titleSpan = $(".title span");
    if (titleSpan.textContent !== vm.title) {
      titleSpan.textContent = vm.title;
      this._marquee();
    }
    $(".artist").textContent = vm.artist;
    $(".album").textContent = vm.album;
    const qi = vm.qi, qs = vm.qs;
    const label = vm.playing ? this.t("playing") : this.t("paused");
    $(".eyebrow").textContent = (qs ? `${label}  ·  ${qi + 1} / ${qs}` : label) + (browser ? "  ·  Browser" : "");
    $(".play ha-icon").setAttribute("icon", vm.playing ? "mdi:pause" : "mdi:play");
    $(".next").disabled = qs != null && qi >= qs - 1;

    if (!this._volDragging) {
      const vol = vm.volume || 0;
      $(".slider").value = Math.round(vol * 100);
      this._setVolumeLabel(vol);
    }
    this._setCover(vm.picture);
    this._tick();

    if (queueShown && vm.key !== this._queueKey) {
      this._queueKey = vm.key;
      this._loadQueue(qi);
    }
  }

  /** info: scroll – slide long titles back and forth. */
  _marquee() {
    if (this._config.info !== "scroll") return;
    requestAnimationFrame(() => {
      const box = this.$(".title");
      const span = this.$(".title span");
      const over = span.scrollWidth - box.clientWidth;
      box.classList.toggle("marquee", over > 4);
      box.style.setProperty("--nd-over", `${-over - 8}px`);
      box.style.setProperty("--nd-dur", `${Math.max(6, over / 25 + 4)}s`);
    });
  }

  _setCover(url) {
    if (url === this._coverUrl) return;
    this._coverUrl = url;
    const img = this.$("img.cover");
    const fallback = this.$(".cover-fallback");
    const backdrop = this.$(".backdrop");
    const fadeArt = this.$(".fade-art");
    // The proxy URL carries a rotating token; compare without it to avoid flicker.
    const base = url ? url.replace(/([?&])token=[^&]*&?/, "$1") : null;
    if (base && base === this._coverBase) return;
    this._coverBase = base;
    if (!url) {
      img.hidden = true;
      fallback.hidden = false;
      backdrop.style.backgroundImage = "";
      fadeArt.style.backgroundImage = "";
      if (this._config.accent === "auto") this._applyAccent(null);
      return;
    }
    img.onload = () => {
      img.hidden = false;
      fallback.hidden = true;
    };
    img.onerror = () => {
      img.hidden = true;
      fallback.hidden = false;
    };
    img.src = url;
    backdrop.style.backgroundImage = `url("${url}")`;
    fadeArt.style.backgroundImage = `url("${url}")`;
    if (this._config.accent === "auto") {
      ndAccentFromImage(url).then((rgb) => {
        if (this._coverBase === base) this._applyAccent(rgb);
      });
    }
  }

  _applyAccent(rgb) {
    const host = this.shadowRoot.host;
    if (!rgb) {
      host.style.removeProperty("--nd-accent");
      host.style.removeProperty("--nd-accent-rgb");
      return;
    }
    host.style.setProperty("--nd-accent", `rgb(${rgb.join(",")})`);
    host.style.setProperty("--nd-accent-rgb", rgb.join(","));
  }

  async _loadQueue(current) {
    const list = this.$(".queue-list");
    let items;
    if (this._isBrowser) {
      items = this._bp.queue.map((s) => ({ title: s.title, artist: s.artist, thumbnail: s.cover, media_class: "song" }));
    } else {
      if (!list.children.length) list.innerHTML = `<div class="q-empty">${this.t("loading")}</div>`;
      let result;
      try {
        result = await this.browse("queue", "");
      } catch (err) {
        list.innerHTML = `<div class="q-empty">${this.t("error")}</div>`;
        return;
      }
      items = result.children || [];
    }
    if (!items.length) {
      list.innerHTML = `<div class="q-empty">${this.t("empty")}</div>`;
      return;
    }
    list.innerHTML = items
      .map((item, i) => {
        const { title, subtitle } = item.artist !== undefined ? { title: item.title, subtitle: item.artist } : ndSplitTitle(item);
        const cur = i === current;
        return `
        <div class="q-row ${cur ? "current" : ""}" data-i="${i}">
          <div class="q-thumb">${item.thumbnail ? `<img loading="lazy" src="${ndEsc(item.thumbnail)}" alt="">` : `<ha-icon icon="mdi:music-note"></ha-icon>`}
            ${cur ? `<div class="eq"><span></span><span></span><span></span></div>` : ""}</div>
          <div class="q-text"><div class="q-title">${ndEsc(title)}</div><div class="q-sub">${ndEsc(subtitle)}</div></div>
          <button class="icon-btn q-remove" data-i="${i}" title="${this.t("remove")}"><ha-icon icon="mdi:close"></ha-icon></button>
        </div>`;
      })
      .join("");
    list.querySelectorAll(".q-row").forEach((row) =>
      row.addEventListener("click", (ev) => {
        if (ev.target.closest(".q-remove")) return;
        this._cmd("jump", Number(row.dataset.i));
      })
    );
    list.querySelectorAll(".q-remove").forEach((btn) =>
      btn.addEventListener("click", () => this._cmd("remove", Number(btn.dataset.i)))
    );
    const curRow = list.querySelector(".q-row.current");
    if (curRow && !this._queueScrolled) {
      this._queueScrolled = true;
      // Show the previous song in full above the current one.
      const target = curRow.previousElementSibling || curRow;
      list.scrollTop = target.offsetTop - list.offsetTop;
    }
  }
}

NavidromePlayerCard.menuCss = `
  :host { --nd-accent: var(--primary-color); --nd-accent-rgb: 3, 169, 244; }
  * { box-sizing: border-box; }
  .menu {
    min-width: 220px; max-width: 300px; overflow-y: auto; padding: 6px; border-radius: 14px;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c)); color: var(--primary-text-color);
    box-shadow: 0 8px 28px rgba(0, 0, 0, .35), 0 0 0 1px rgba(127, 127, 127, .18);
    font-family: var(--ha-font-family-body, var(--mdc-typography-font-family, Roboto, sans-serif));
    animation: nd-menu-in .12s ease-out;
  }
  @keyframes nd-menu-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
  .head { padding: 8px 10px 10px; }
  .name { font-size: 14px; font-weight: 600; }
  .state { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .section { padding: 8px 10px 4px; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--secondary-text-color); }
  .sep { height: 1px; margin: 6px 4px; background: rgba(127, 127, 127, .2); }
  .item {
    display: flex; align-items: center; gap: 10px; width: 100%; min-height: 38px; padding: 0 10px; border: 0; border-radius: 9px;
    background: none; color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; --mdc-icon-size: 20px;
  }
  .item ha-icon { color: var(--secondary-text-color); flex: none; }
  .item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item:hover, .item:focus-visible { background: rgba(127, 127, 127, .14); outline: none; }
  .item.active { color: var(--nd-accent); font-weight: 600; }
  .item.active ha-icon, .power-on ha-icon { color: var(--nd-accent); }
  .power-off ha-icon { color: var(--error-color, #db4437); }
  .item .trail { visibility: hidden; margin-left: auto; --mdc-icon-size: 18px; }
  .item.active .trail { visibility: visible; }
  .pulse { animation: nd-pulse .35s ease-out; }
  @keyframes nd-pulse { 0% { background: rgba(var(--nd-accent-rgb), .45); } 100% { background: none; } }
`;

NavidromePlayerCard.css = `
  ha-card { container-type: inline-size; min-height: 72px; color: var(--primary-text-color); }
  .backdrop {
    position: absolute; inset: -40px; background-size: cover; background-position: center;
    filter: blur(40px) saturate(1.5); opacity: .55; transition: opacity .6s; pointer-events: none;
  }
  .shade {
    position: absolute; inset: 0; pointer-events: none;
    background:
      linear-gradient(180deg, rgba(var(--nd-accent-rgb), .18), transparent 45%),
      linear-gradient(0deg, var(--card-background-color, var(--ha-card-background, #fff)) 0%,
        color-mix(in srgb, var(--card-background-color, #fff) 70%, transparent) 100%);
  }
  .is-idle .backdrop, .no-backdrop:not(.art-background) .backdrop { opacity: 0; }
  .content { position: relative; padding: 20px; }
  .main { display: flex; flex-direction: column; align-items: center; gap: 18px; }
  .is-idle .main, .is-idle .queue { display: none !important; }
  .idle { display: none; }
  .is-idle .idle {
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; padding: 18px 8px;
    --mdc-icon-size: 44px;
  }
  .idle > ha-icon { color: var(--nd-muted); margin-bottom: 6px; }
  .idle-title { font-size: 18px; font-weight: 600; }
  .idle-sub { color: var(--nd-muted); font-size: 14px; margin-bottom: 12px; }

  .cover-wrap { position: relative; width: min(280px, 72%); aspect-ratio: 1; flex: none; cursor: pointer; }
  .no-tap .cover-wrap { cursor: default; }
  .cover {
    position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
    border-radius: 14px; box-shadow: 0 18px 40px -12px rgba(0, 0, 0, .55), 0 4px 12px rgba(0, 0, 0, .18);
    transition: transform .4s cubic-bezier(.2, .8, .2, 1);
  }
  .cover-fallback { --mdc-icon-size: 64px; }
  .cover[hidden] { display: none; }
  ha-card:not(.is-playing) .cover { transform: scale(.94); }
  .side { width: 100%; display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  .meta { text-align: center; min-width: 0; }
  .eyebrow {
    font-size: 11px; letter-spacing: .12em; text-transform: uppercase; font-weight: 600;
    color: var(--nd-accent); margin-bottom: 6px; min-height: 13px; filter: brightness(1.15);
  }
  .title {
    font-size: 22px; font-weight: 700; line-height: 1.2; letter-spacing: -.01em;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .artist { font-size: 16px; margin-top: 4px; font-weight: 500; opacity: .9; }
  .album { font-size: 14px; color: var(--nd-muted); margin-top: 2px; }
  .artist, .album { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* info: short = one line each, no album; scroll = sliding title */
  .info-short .album, .info-short .eyebrow { display: none; }
  .info-short .title, .info-scroll .title { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .info-scroll .title { text-overflow: clip; }
  .title span { display: inline-block; }
  .title.marquee span { animation: nd-marquee var(--nd-dur, 10s) ease-in-out infinite alternate; }
  @keyframes nd-marquee { 0%, 15% { transform: translateX(0); } 85%, 100% { transform: translateX(var(--nd-over)); } }

  .bar { position: relative; height: 18px; cursor: pointer; touch-action: none; }
  .bar::before, .bar-fill { content: ""; position: absolute; left: 0; top: 7px; height: 4px; border-radius: 2px; }
  .bar::before { right: 0; background: var(--nd-surface-strong); }
  .bar-fill { background: var(--nd-accent); width: 0; }
  .bar-knob {
    position: absolute; top: 3px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%;
    background: var(--nd-accent); box-shadow: 0 1px 4px rgba(0, 0, 0, .35); transform: scale(0); transition: transform .15s;
  }
  .bar:hover .bar-knob, .bar:focus-visible .bar-knob { transform: scale(1); }
  .times { display: flex; justify-content: space-between; font-size: 12px; color: var(--nd-muted); font-variant-numeric: tabular-nums; margin-top: 2px; }

  .controls { display: flex; align-items: center; justify-content: center; gap: 10px; }
  .controls .prev, .controls .next { width: 48px; height: 48px; --mdc-icon-size: 32px; }
  .play {
    width: 64px; height: 64px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
    background: var(--nd-accent); color: #fff; --mdc-icon-size: 34px; flex: none;
    box-shadow: 0 8px 22px -6px rgba(var(--nd-accent-rgb), .8); transition: transform .12s, box-shadow .2s, background .4s;
  }
  .play:hover { transform: scale(1.05); }
  .play:active { transform: scale(.94); }
  .queue-btn.active { color: var(--nd-accent); background: rgba(var(--nd-accent-rgb), .15); }

  .volume { display: flex; align-items: center; gap: 8px; }
  .vol-icon { width: 36px; height: 36px; --mdc-icon-size: 20px; color: var(--nd-muted); }
  .vol-val { width: 28px; text-align: right; font-size: 12px; color: var(--nd-muted); font-variant-numeric: tabular-nums; }
  .vol-minus, .vol-plus { display: none; width: 36px; height: 36px; --mdc-icon-size: 20px; background: var(--nd-surface); }
  .slider {
    flex: 1; -webkit-appearance: none; appearance: none; height: 4px; border-radius: 2px; margin: 0;
    background: linear-gradient(90deg, var(--nd-accent) var(--val, 50%), var(--nd-surface-strong) var(--val, 50%)); cursor: pointer;
  }
  .slider::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .4); }
  .slider::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .4); }
  /* volume_stateless: − 45 + instead of a slider */
  .stateless .slider { display: none; }
  .stateless .vol-minus, .stateless .vol-plus { display: inline-flex; }
  .stateless .volume { justify-content: center; }
  .stateless .vol-val { width: 36px; text-align: center; font-size: 14px; color: var(--primary-text-color); }
  /* Custom volume actions (e.g. an amplifier): − / + run the actions, the level is unknown. */
  .ext-volume .slider, .ext-volume .vol-val { display: none; }
  .ext-volume .vol-minus, .ext-volume .vol-plus { display: inline-flex; width: 44px; }
  .ext-volume .volume { justify-content: center; gap: 10px; }
  .ext-volume:not(.ext-mute):not(.vol-switch) .vol-icon { pointer-events: none; }
  .vol-switch .vol-icon { color: var(--nd-accent); background: rgba(var(--nd-accent-rgb), .12); }
  .vol-switch .vol-icon:hover { background: rgba(var(--nd-accent-rgb), .24); }
  .ext-volume .vol-minus, .ext-volume .vol-plus { border-radius: 18px; }
  .layout-bar.ext-volume .volume { flex: 0 0 auto; min-width: 0; }
  .vol-lbl { display: none; }
  .ext-volume .vol-minus.named, .ext-volume .vol-plus.named { width: auto; max-width: 160px; padding: 0 14px; }
  .named ha-icon { display: none; }
  .named .vol-lbl { display: block; font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pulse { animation: nd-pulse .35s ease-out; }
  @keyframes nd-pulse { 0% { background: rgba(var(--nd-accent-rgb), .45); transform: scale(.92); } 100% { transform: scale(1); } }

  /* Shortcuts */
  .shortcuts { display: grid; grid-template-columns: repeat(var(--nd-sc-cols, 3), minmax(0, 1fr)); gap: 8px; margin-top: 16px; }
  .is-idle .shortcuts { margin-top: 4px; }
  .shortcut {
    display: flex; align-items: center; gap: 8px; min-width: 0; height: 40px; padding: 0 12px; border-radius: 12px;
    background: var(--nd-surface-strong); font-size: 13px; font-weight: 500; --mdc-icon-size: 18px; transition: background .15s, transform .1s;
  }
  .shortcut ha-icon { color: var(--nd-accent); flex: none; }
  .shortcut span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .shortcut:hover { background: rgba(var(--nd-accent-rgb), .22); }
  .shortcut:active { transform: scale(.96); }

  /* Queue */
  .queue { display: none; margin-top: 18px; border-top: 1px solid var(--divider-color, rgba(127,127,127,.2)); padding-top: 10px; }
  .show-queue .queue { display: block; }
  .queue-head { display: flex; align-items: center; gap: 2px; padding: 0 0 6px 4px; }
  .queue-title { font-weight: 600; font-size: 15px; }
  .grow { flex: 1; }
  .queue-list { max-height: 340px; overflow-y: auto; scrollbar-width: thin; margin: 0 -8px; padding: 0 8px; }
  .q-row { display: flex; align-items: center; gap: 12px; padding: 6px; border-radius: 10px; cursor: pointer; transition: background .15s; }
  .q-row:hover { background: var(--nd-surface); }
  .q-row.current { background: rgba(var(--nd-accent-rgb), .14); }
  .q-row.current .q-title { color: var(--nd-accent); filter: brightness(1.1); }
  .q-thumb {
    position: relative; width: 40px; height: 40px; flex: none; border-radius: 6px; overflow: hidden;
    background: var(--nd-surface-strong); display: flex; align-items: center; justify-content: center; --mdc-icon-size: 20px; color: var(--nd-muted);
  }
  .q-thumb img { width: 100%; height: 100%; object-fit: cover; }
  .q-text { flex: 1; min-width: 0; }
  .q-title, .q-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .q-title { font-size: 14px; font-weight: 500; }
  .q-sub { font-size: 12px; color: var(--nd-muted); }
  .q-remove { width: 32px; height: 32px; --mdc-icon-size: 18px; opacity: 0; color: var(--nd-muted); }
  .q-row:hover .q-remove { opacity: 1; }
  @media (hover: none) { .q-remove { opacity: .6; } }
  .q-empty { padding: 16px; text-align: center; color: var(--nd-muted); font-size: 14px; }
  .eq { position: absolute; inset: 0; background: rgba(0, 0, 0, .45); display: flex; align-items: flex-end; justify-content: center; gap: 2px; padding-bottom: 11px; }
  .eq span { width: 3px; background: #fff; border-radius: 1px; height: 6px; }
  .is-playing .eq span { animation: nd-eq 0.9s ease-in-out infinite; }
  .eq span:nth-child(2) { animation-delay: -.3s !important; }
  .eq span:nth-child(3) { animation-delay: -.6s !important; }
  @keyframes nd-eq { 0%, 100% { height: 4px; } 50% { height: 16px; } }

  /* Output switch */
  .output-bar { display: flex; justify-content: flex-end; margin: -8px -8px 6px 0; }
  .output-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 16px; background: var(--nd-surface-strong); }
  .out-btn {
    display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 10px; border-radius: 13px;
    font-size: 12px; font-weight: 500; color: var(--nd-muted); --mdc-icon-size: 15px; transition: background .15s, color .15s;
  }
  .out-btn:hover { color: var(--primary-text-color); }
  .out-btn.on { background: var(--nd-accent); color: #fff; }
  .compact .output-bar, .layout-compact .output-bar { margin: -4px -4px 4px 0; }
  .output-bar { align-items: center; gap: 6px; }
  .remote-btn {
    display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 16px;
    background: var(--nd-surface-strong); color: var(--nd-muted); --mdc-icon-size: 17px; transition: background .15s, color .15s;
  }
  .remote-btn:hover { color: var(--primary-text-color); }
  .remote-btn.on { color: var(--nd-accent); background: rgba(var(--nd-accent-rgb), .18); }
  .remote-btn.open { background: var(--nd-accent); color: #fff; }
  .remote-btn.missing { opacity: .5; }

  /* hide: { ... } */
  .hide-artwork .cover-wrap, .hide-state .eyebrow, .hide-title .title, .hide-artist .artist, .hide-album .album,
  .hide-progress .progress, .hide-runtime .times, .hide-controls .controls, .hide-shuffle .shuffle, .hide-prev .prev,
  .hide-play_pause .play, .hide-next .next, .hide-jump .jump, .hide-queue .queue-btn, .hide-queue .queue,
  .hide-volume .volume, .hide-mute .vol-icon, .hide-output:not(.has-remote) .output-bar, .hide-output .output-seg, .hide-volume_level .vol-val, .hide-shortcuts .shortcuts { display: none !important; }
  .hide-runtime .bar { margin: 4px 0; }

  /* group: no card chrome, for use inside stacks */
  ha-card.group { background: none; box-shadow: none; border: none; }
  .group .content { padding: 8px 4px; }
  .group .shade, .group:not(.art-background) .backdrop { display: none; }

  /* artwork: fade – small cover against the right edge, fading out to the left (and bottom) */
  .fade-art { display: none; }
  .art-fade .fade-art {
    display: block; position: absolute; top: 0; right: 0; z-index: 0; pointer-events: none;
    width: min(var(--nd-art-size, 150px), 55%); aspect-ratio: 1;
    background-size: cover; background-position: center; transition: opacity .4s;
    -webkit-mask-image: linear-gradient(to right, transparent 0%, rgba(0, 0, 0, .35) 40%, #000 85%),
      linear-gradient(to bottom, #000 60%, transparent 100%);
    -webkit-mask-composite: source-in;
    mask-image: linear-gradient(to right, transparent 0%, rgba(0, 0, 0, .35) 40%, #000 85%),
      linear-gradient(to bottom, #000 60%, transparent 100%);
    mask-composite: intersect;
  }
  .art-fade.is-idle .fade-art, .hide-artwork .fade-art { display: none; }
  .art-fade .cover-wrap { display: none !important; }
  .art-fade .main { align-items: stretch; }
  .art-fade .meta { text-align: left; padding-right: calc(min(var(--nd-art-size, 150px), 55%) * .5); }
  .art-fade .output-bar { justify-content: flex-start; margin: -8px 0 6px -8px; }
  .compact.art-fade .main { grid-template-columns: minmax(0, 1fr); }
  .compact.art-fade .meta { grid-column: 1; }

  /* artwork: none */
  .art-none .cover-wrap { display: none !important; }

  /* artwork: background – the cover fills the card, text on top */
  .art-background .cover-wrap { display: none !important; }
  .art-background .backdrop { inset: 0; filter: none; opacity: 1; }
  .art-background.is-idle .backdrop { opacity: 0; }
  .art-background:not(.is-idle) .shade { background: linear-gradient(0deg, rgba(0, 0, 0, .9) 0%, rgba(0, 0, 0, .6) 45%, rgba(0, 0, 0, .15) 100%); }
  .art-background:not(.is-idle) .content {
    color: #fff; --primary-text-color: #fff; --nd-muted: rgba(255, 255, 255, .72);
    --nd-surface: rgba(255, 255, 255, .1); --nd-surface-strong: rgba(255, 255, 255, .2);
  }
  .art-background:not(.compact):not(.fixed) .main { min-height: 340px; justify-content: flex-end; }
  .art-background .main { justify-content: flex-end; }
  .art-background .eyebrow { color: #fff; opacity: .85; }

  /* Fixed height: the queue fills what is left, otherwise the player is centred. */
  ha-card.fixed { height: var(--nd-height); display: flex; flex-direction: column; }
  /* The output switch stays on top; the rest is centred in the space below it. */
  .fixed .content { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: flex-start; overflow-y: auto; scrollbar-width: thin; }
  .fixed .main, .fixed .idle { margin-top: auto; }
  .fixed .content::after { content: ""; margin-top: auto; }
  .fixed.show-queue .content { overflow: hidden; }
  .fixed.show-queue .main { margin-top: 0; }
  .fixed.art-background .content::after { display: none; }
  .fixed .main { flex: none; }
  .fixed.show-queue .queue { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .fixed .queue-list { flex: 1; min-height: 0; max-height: none; }

  /* layout: horizontal (always side by side) */
  .layout-horizontal .main { flex-direction: row; align-items: stretch; gap: 24px; }
  .layout-horizontal .cover-wrap { width: min(220px, 38%); align-self: center; }
  .layout-horizontal .side { justify-content: center; }
  .layout-horizontal .meta { text-align: left; }
  .layout-horizontal .controls { justify-content: flex-start; margin-left: -8px; }

  /* compact: small cover next to the title (layout: compact, or fixed height with the queue open) */
  .compact .content { padding: 14px 16px; }
  .compact .main { display: grid; grid-template-columns: 112px minmax(0, 1fr); column-gap: 16px; row-gap: 10px; align-items: center; }
  .layout-compact .main { grid-template-columns: 84px minmax(0, 1fr); }
  .compact.art-none .main, .compact.art-background .main, .compact.hide-artwork .main { grid-template-columns: minmax(0, 1fr); }
  .compact .side { display: contents; }
  .compact .cover-wrap { width: 100%; grid-column: 1; grid-row: 1; }
  .compact .meta { grid-column: 2; grid-row: 1; text-align: left; }
  .compact.art-none .meta, .compact.art-background .meta, .compact.hide-artwork .meta { grid-column: 1; }
  .compact .cover { border-radius: 10px; box-shadow: 0 8px 20px -8px rgba(0, 0, 0, .5); }
  .compact .title { font-size: 18px; }
  .compact .artist { font-size: 14px; }
  .compact .album { font-size: 13px; }
  .compact .eyebrow { margin-bottom: 4px; }
  .compact .progress, .compact .controls, .compact .volume { grid-column: 1 / -1; }
  .compact .controls { justify-content: center; margin-left: 0; gap: 4px; }
  .layout-compact .play { width: 48px; height: 48px; --mdc-icon-size: 28px; }
  .layout-compact .controls .prev, .layout-compact .controls .next { width: 40px; height: 40px; --mdc-icon-size: 26px; }
  .compact .queue { margin-top: 12px; }
  .compact .shortcuts { margin-top: 12px; }

  /* layout: bar – one slim row: [output] [controls] [progress] [volume] [title/artist/album] [cover] */
  .layout-bar .content { display: flex; flex-wrap: wrap; align-items: center; column-gap: 14px; padding: 10px 14px; }
  .layout-bar .output-bar { order: 0; margin: 0; }
  .layout-bar .out-btn span { display: none; }
  .layout-bar .out-btn { padding: 0 8px; }
  .layout-bar .main {
    order: 1; flex: 1 1 0; min-width: 0; display: flex; flex-direction: row; align-items: center; gap: 16px;
  }
  .layout-bar .idle, .layout-bar .shortcuts, .layout-bar .queue { order: 2; flex-basis: 100%; }
  .layout-bar .side { display: contents; }
  .layout-bar .controls { order: 1; flex: none; gap: 2px; justify-content: flex-start; margin: 0; }
  .layout-bar .controls .icon-btn { width: 36px; height: 36px; --mdc-icon-size: 22px; }
  .layout-bar .controls .prev, .layout-bar .controls .next { width: 38px; height: 38px; --mdc-icon-size: 26px; }
  .layout-bar .play { width: 44px; height: 44px; --mdc-icon-size: 26px; margin: 0 4px; box-shadow: 0 4px 14px -4px rgba(var(--nd-accent-rgb), .8); }
  .layout-bar .progress { order: 2; flex: 1 1 160px; min-width: 120px; display: flex; align-items: center; gap: 10px; }
  .layout-bar .times { display: contents; }
  .layout-bar .pos { order: 0; } .layout-bar .bar { order: 1; flex: 1; } .layout-bar .dur { order: 2; }
  .layout-bar .pos, .layout-bar .dur { font-size: 12px; color: var(--nd-muted); font-variant-numeric: tabular-nums; }
  .layout-bar.hide-runtime .pos, .layout-bar.hide-runtime .dur { display: none; }
  .layout-bar .volume { order: 3; flex: 0 1 180px; min-width: 120px; gap: 4px; }
  .layout-bar .slider { min-width: 0; width: 100%; }
  .layout-bar .meta { order: 4; flex: 0 1 260px; min-width: 120px; text-align: left; }
  .layout-bar .eyebrow { font-size: 10px; margin-bottom: 2px; min-height: 0; }
  .layout-bar .title { display: block; font-size: 15px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .layout-bar .artist { font-size: 13px; margin-top: 1px; }
  .layout-bar .album { font-size: 12px; margin-top: 0; }
  .layout-bar .cover-wrap { order: 5; width: 64px; flex: none; align-self: center; }
  .layout-bar .cover { border-radius: 8px; box-shadow: 0 6px 16px -6px rgba(0, 0, 0, .5); }
  .layout-bar .cover-fallback { --mdc-icon-size: 28px; }
  .layout-bar.art-background:not(.compact):not(.fixed) .main, .layout-bar.art-background .main { min-height: 0; justify-content: normal; }
  .layout-bar .queue { margin-top: 10px; }
  .layout-bar .shortcuts { margin-top: 10px; }
  .layout-bar.art-fade .meta { padding-right: calc(min(var(--nd-art-size, 150px), 55%) * .35); }
  .layout-bar.is-idle .idle { flex-direction: row; justify-content: flex-start; gap: 12px; padding: 4px 0; --mdc-icon-size: 24px; flex-basis: auto; flex: 1; order: 1; }
  .layout-bar .idle > ha-icon { margin: 0; }
  .layout-bar .idle-title { font-size: 15px; }
  .layout-bar .idle-sub { display: none; }
  .layout-bar .random { margin-left: auto; }
  /* Narrow screens: the progress bar moves to its own line. */
  @container (max-width: 640px) {
    .layout-bar .main { flex-wrap: wrap; row-gap: 8px; }
    .layout-bar .meta { flex: 1 1 0; }
    .layout-bar .progress { order: 6; flex-basis: 100%; }
    .layout-bar .volume { order: 7; flex-basis: 100%; }
  }
  /* Phones: title and cover on top, the buttons on their own line below. */
  @container (max-width: 480px) {
    .layout-bar .meta { order: 1; }
    .layout-bar .cover-wrap { order: 2; width: 56px; }
    .layout-bar .controls { order: 3; flex-basis: 100%; justify-content: center; }
    .layout-bar .output-bar { flex-basis: 100%; margin-bottom: 6px; }
  }

  /* layout: auto – side by side when the card is wide enough */
  @container (min-width: 520px) {
    .layout-auto:not(.compact) .main { flex-direction: row; align-items: stretch; gap: 24px; }
    .layout-auto:not(.compact) .cover-wrap { width: 200px; }
    .layout-auto:not(.compact) .side { justify-content: center; }
    .layout-auto:not(.compact) .meta { text-align: left; }
    .layout-auto:not(.compact) .title { font-size: 24px; }
    .layout-auto:not(.compact) .controls { justify-content: flex-start; margin-left: -8px; }
    .layout-compact .controls { justify-content: flex-start; }
  }
  @container (min-width: 760px) {
    .layout-auto:not(.compact) .cover-wrap { width: 240px; }
    .layout-auto:not(.compact) .title { font-size: 28px; }
  }
`;

/* =========================================================== LIBRARY CARD */

const ND_TABS = [
  { key: "playlists", icon: "mdi:playlist-music", type: "playlists" },
  { key: "artists", icon: "mdi:account-music", type: "artists" },
  { key: "albums", icon: "mdi:album", type: "album_lists" },
  { key: "search", icon: "mdi:magnify", type: null },
];
const ND_PAGE = 120;

class NavidromeLibraryCard extends NdBase {
  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "media_player" } } },
        {
          name: "start",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "playlists", label: "Playlists" },
                { value: "artists", label: "Artists" },
                { value: "albums", label: "Albums" },
                { value: "search", label: "Search" },
              ],
            },
          },
        },
        { name: "album_list", selector: { select: { mode: "dropdown", options: Object.keys(ALBUM_LIST_NL) } } },
        { name: "height", selector: { number: { min: 300, max: 1400, step: 20, unit_of_measurement: "px", mode: "box" } } },
      ],
      computeLabel: (s) =>
        ({ entity: "Entity", start: "Start tab", album_list: "Default album list", height: "Height" })[s.name],
    };
  }

  static getStubConfig(hass) {
    return { entity: NdBase.findEntity(hass) };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("Please set an entity");
    this._config = { start: "albums", album_list: "newest", height: 640, ...config };
    this._built = false;
    this._tab = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._built) this._render();
    else this._updateNowPlaying();
  }

  getCardSize() {
    return 10;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    if (!this._tab) this._selectTab(this._config.start);
  }

  _build() {
    this.shadowRoot.innerHTML = `
      <style>${ND_SHARED_CSS}${NavidromeLibraryCard.css}</style>
      <ha-card style="--nd-height:${Number(this._config.height) || 640}px">
        <div class="head">
          <div class="tabs">
            ${ND_TABS.map(
              (t) => `<button class="tab" data-tab="${t.key}" title="${this.t(t.key)}"><ha-icon icon="${t.icon}"></ha-icon><span>${this.t(t.key)}</span></button>`
            ).join("")}
          </div>
          <div class="toolbar">
            <button class="icon-btn back" title="${this.t("back")}"><ha-icon icon="mdi:arrow-left"></ha-icon></button>
            <div class="crumb"></div>
            <div class="search-box">
              <ha-icon icon="mdi:magnify"></ha-icon>
              <input class="search" type="search" autocomplete="off" spellcheck="false">
              <button class="icon-btn clear-search"><ha-icon icon="mdi:close-circle"></ha-icon></button>
            </div>
          </div>
          <div class="chips"></div>
        </div>
        <div class="body"><div class="view"></div></div>
        <div class="toast"></div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this.$ = $;
    this.shadowRoot.querySelectorAll(".tab").forEach((b) =>
      b.addEventListener("click", () => this._selectTab(b.dataset.tab))
    );
    $(".back").addEventListener("click", () => this._back());
    const input = $(".search");
    input.addEventListener("input", () => {
      clearTimeout(this._searchTimer);
      $(".clear-search").hidden = !input.value;
      if (this._tab === "search") {
        this._searchTimer = setTimeout(() => this._doSearch(input.value), 350);
      } else {
        this._filter = input.value.toLowerCase();
        this._limit = ND_PAGE;
        this._renderList();
      }
    });
    $(".clear-search").addEventListener("click", () => {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      input.focus();
    });
    $(".clear-search").hidden = true;
    this._observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && this._items && this._limit < this._filtered().length) {
          this._limit += ND_PAGE;
          this._renderList(true);
        }
      },
      { root: $(".body"), rootMargin: "400px" }
    );
    this._built = true;
  }

  /* ---------------- navigation ---------------- */

  _selectTab(key) {
    if (!ND_TABS.some((t) => t.key === key)) key = "albums";
    this._tab = key;
    this._stack = [];
    this.shadowRoot.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === key));
    const input = this.$(".search");
    input.value = "";
    this.$(".clear-search").hidden = true;
    this._filter = "";
    if (key === "search") {
      this._showList(null, [], { search: true });
      setTimeout(() => input.focus(), 50);
      return;
    }
    if (key === "albums") {
      this._open({ media_content_type: "album_list", media_content_id: this._config.album_list, title: "" }, true);
      return;
    }
    const tab = ND_TABS.find((t) => t.key === key);
    this._open({ media_content_type: tab.type, media_content_id: "", title: this.t(key) }, true);
  }

  _back() {
    if (this._stack.length <= 1) return;
    this._stack.pop();
    const prev = this._stack.pop();
    if (prev.item.search) {
      this._doSearch(prev.item.query, prev.scroll);
      return;
    }
    this._open(prev.item, false, prev.scroll, true, prev.filter);
  }

  _setFilter(value) {
    this.$(".search").value = value;
    this.$(".clear-search").hidden = !value;
    this._filter = value.toLowerCase();
  }

  async _open(item, reset, restoreScroll, fromBack, restoreFilter) {
    if (reset) this._stack = [];
    const body = this.$(".body");
    if (this._stack.length && !fromBack) {
      const top = this._stack[this._stack.length - 1];
      top.scroll = body.scrollTop;
      top.filter = this.$(".search").value;
    }
    if (this._tab !== "search") this._setFilter(fromBack ? restoreFilter || "" : "");
    this._stack.push({ item });
    const token = (this._loadToken = Symbol());
    this.$(".view").innerHTML = `<div class="state"><div class="spinner"></div></div>`;
    this._updateToolbar(item);
    let result;
    try {
      result = await this.browse(item.media_content_type, item.media_content_id);
    } catch (err) {
      if (token !== this._loadToken) return;
      this.$(".view").innerHTML = `<div class="state">${this.t("error")}<br><small>${ndEsc(err.message || "")}</small></div>`;
      return;
    }
    if (token !== this._loadToken) return;
    this._stack[this._stack.length - 1].item = { ...item, title: result.title };
    this._updateToolbar(result);
    this._showList(result, result.children || [], {});
    body.scrollTop = restoreScroll || 0;
  }

  _updateToolbar(item) {
    const depth = this._stack.length;
    const searching = this._tab === "search" && depth === 0;
    const card = this.shadowRoot.querySelector("ha-card");
    card.classList.toggle("deep", depth > 1);
    card.classList.toggle("searching", this._tab === "search" && depth <= 1);
    this.$(".crumb").textContent = depth > 1 ? ndSplitTitle(item).title : "";
    const input = this.$(".search");
    input.placeholder = this._tab === "search" ? this.t("search_hint") : this.t("filter");
    // Album list chips only at the top of the Albums tab.
    const chips = this.$(".chips");
    if (this._tab === "albums" && depth === 1) {
      const current = item.media_content_id || this._config.album_list;
      chips.innerHTML = Object.keys(ALBUM_LIST_NL)
        .map((key) => {
          const label = ndLang(this._hass) === "nl" ? ALBUM_LIST_NL[key] : null;
          return `<button class="chip ${key === current ? "active" : ""}" data-key="${key}">${ndEsc(label || NavidromeLibraryCard.albumListEn[key])}</button>`;
        })
        .join("");
      chips.querySelectorAll(".chip").forEach((c) =>
        c.addEventListener("click", () => {
          this.$(".search").value = "";
          this._filter = "";
          this._open({ media_content_type: "album_list", media_content_id: c.dataset.key, title: "" }, true);
        })
      );
      chips.hidden = false;
    } else {
      chips.hidden = true;
    }
    if (searching) chips.hidden = true;
  }

  /* ---------------- search ---------------- */

  async _doSearch(query, restoreScroll) {
    query = query.trim();
    this._stack = [{ item: { search: true, query, title: query } }];
    this._updateToolbar(this._stack[0].item);
    if (!query) {
      this._showList(null, [], { search: true });
      return;
    }
    const token = (this._loadToken = Symbol());
    this.$(".view").innerHTML = `<div class="state"><div class="spinner"></div></div>`;
    try {
      const res = await this._hass.callWS({
        type: "media_player/search_media",
        entity_id: this._config.entity,
        search_query: query,
      });
      if (token !== this._loadToken) return;
      this._showList(null, res.result || [], { search: true, query });
      this.$(".body").scrollTop = restoreScroll || 0;
    } catch (err) {
      if (token !== this._loadToken) return;
      this.$(".view").innerHTML = `<div class="state">${this.t("error")}</div>`;
    }
  }

  /* ---------------- rendering ---------------- */

  _showList(parent, items, opts) {
    this._parent = parent;
    this._items = items;
    this._origIndex = new Map(items.map((it, i) => [it, i]));
    this._opts = opts;
    this._limit = ND_PAGE;
    if (opts.search) this._filter = "";
    this._renderList();
  }

  _filtered() {
    if (!this._filter) return this._items || [];
    return this._items.filter((i) => (i.title || "").toLowerCase().includes(this._filter));
  }

  _renderList(append) {
    const view = this.$(".view");
    const parent = this._parent;
    const items = this._filtered();
    const opts = this._opts || {};

    if (append && this._renderedCount != null) {
      const grid = view.querySelector(".grid");
      if (grid) {
        const slice = items.slice(this._renderedCount, this._limit);
        grid.insertAdjacentHTML("beforeend", slice.map((it) => this._tileHtml(it, this._origIndex.get(it))).join(""));
        this._renderedCount += slice.length;
        this._wire(view);
        this._moveSentinel(view, items.length);
        return;
      }
    }

    if (opts.search && !opts.query) {
      view.innerHTML = `<div class="state"><ha-icon icon="mdi:text-search"></ha-icon>${this.t("search_hint")}</div>`;
      return;
    }
    if (!items.length) {
      view.innerHTML = `<div class="state"><ha-icon icon="mdi:music-off"></ha-icon>${this.t(opts.search ? "no_results" : "empty")}</div>`;
      return;
    }

    const isDetail = parent && parent.can_play && ["album", "playlist", "artist"].includes(parent.media_content_type);
    let html = "";
    if (isDetail) html += this._detailHeader(parent, items);

    if (opts.search) {
      const groups = [
        ["artist", this.t("artists")],
        ["album", this.t("albums")],
        ["track", this.t("songs")],
      ];
      for (const [cls, label] of groups) {
        const group = items.filter((i) => i.media_class === cls);
        if (!group.length) continue;
        html += `<div class="section">${label}</div>`;
        html += cls === "track"
          ? `<div class="tracks">${group.map((it) => this._trackHtml(it, this._origIndex.get(it), false)).join("")}</div>`
          : `<div class="grid">${group.map((it) => this._tileHtml(it, this._origIndex.get(it))).join("")}</div>`;
      }
      this._renderedCount = null;
    } else if (items.every((i) => i.media_class === "track")) {
      const numbered = parent && parent.media_content_type === "album";
      html += `<div class="tracks">${items.map((it) => this._trackHtml(it, this._origIndex.get(it), numbered)).join("")}</div>`;
      this._renderedCount = null;
    } else {
      const slice = items.slice(0, this._limit);
      html += `<div class="grid ${parent && parent.media_content_type === "artists" ? "round" : ""}">${slice
        .map((it) => this._tileHtml(it, this._origIndex.get(it)))
        .join("")}</div>`;
      this._renderedCount = slice.length;
    }
    view.innerHTML = html + `<div class="sentinel"></div>`;
    this._wire(view);
    if (this._renderedCount != null) this._moveSentinel(view, items.length);
    this._updateNowPlaying();
  }

  _moveSentinel(view, total) {
    const sentinel = view.querySelector(".sentinel");
    this._observer.disconnect();
    if (sentinel && this._renderedCount < total) {
      sentinel.innerHTML = `<div class="spinner small"></div>`;
      this._observer.observe(sentinel);
    } else if (sentinel) {
      sentinel.innerHTML = "";
    }
  }

  _thumb(item, cls = "") {
    if (item.thumbnail) {
      return `<img class="${cls}" loading="lazy" decoding="async" src="${ndEsc(item.thumbnail)}" alt="">`;
    }
    const icon = { artist: "mdi:account-music", playlist: "mdi:playlist-music", album: "mdi:album", directory: "mdi:folder-music" }[item.media_class] || "mdi:music";
    return `<div class="${cls} cover-fallback"><ha-icon icon="${icon}"></ha-icon></div>`;
  }

  _tileHtml(item, index) {
    const { title, subtitle } = ndSplitTitle(item);
    const playable = item.can_play;
    return `
      <div class="tile" data-index="${index}" tabindex="0">
        <div class="art">
          ${this._thumb(item, "art-img")}
          ${playable ? `
          <div class="overlay">
            <button class="mini act" data-act="add" title="${this.t("add_queue")}"><ha-icon icon="mdi:playlist-plus"></ha-icon></button>
            <button class="big act" data-act="play" title="${this.t("play")}"><ha-icon icon="mdi:play"></ha-icon></button>
            <button class="mini act" data-act="next" title="${this.t("play_next")}"><ha-icon icon="mdi:playlist-play"></ha-icon></button>
          </div>` : ""}
        </div>
        <div class="tile-title">${ndEsc(title)}</div>
        <div class="tile-sub">${ndEsc(subtitle)}</div>
      </div>`;
  }

  _trackHtml(item, index, numbered) {
    const pos = index;
    const { title, subtitle } = ndSplitTitle(item);
    return `
      <div class="track" data-index="${index}" data-pos="${pos}" data-id="${ndEsc(item.media_content_id)}" tabindex="0">
        <div class="num">${numbered ? pos + 1 : this._thumb(item, "t-img")}<div class="t-eq"><span></span><span></span><span></span></div></div>
        <div class="t-text"><div class="t-title">${ndEsc(title)}</div><div class="t-sub">${ndEsc(subtitle)}</div></div>
        <button class="icon-btn act" data-act="next" title="${this.t("play_next")}"><ha-icon icon="mdi:playlist-play"></ha-icon></button>
        <button class="icon-btn act" data-act="add" title="${this.t("add_queue")}"><ha-icon icon="mdi:playlist-plus"></ha-icon></button>
      </div>`;
  }

  _detailHeader(parent, items) {
    const { title, subtitle } = ndSplitTitle(parent);
    const thumbItem = parent.thumbnail ? parent : items.find((i) => i.thumbnail) || parent;
    const kind = { album: this.t("album"), playlist: this.t("playlist"), artist: this.t("artist") }[parent.media_content_type] || "";
    const count = items.length;
    const unit = items.every((i) => i.media_class === "track") ? "♪" : this.t("albums").toLowerCase();
    return `
      <div class="detail">
        <div class="d-art">${this._thumb(thumbItem, "d-img")}</div>
        <div class="d-info">
          <div class="d-kind">${ndEsc(kind)}</div>
          <div class="d-title">${ndEsc(title)}</div>
          <div class="d-sub">${ndEsc(subtitle)}${subtitle ? " · " : ""}${count} ${unit}</div>
          <div class="d-actions">
            <button class="pill primary d-act" data-act="play"><ha-icon icon="mdi:play"></ha-icon>${this.t("play")}</button>
            <button class="pill d-act" data-act="shuffle"><ha-icon icon="mdi:shuffle-variant"></ha-icon>${this.t("shuffle_play")}</button>
            <button class="pill d-act" data-act="add"><ha-icon icon="mdi:playlist-plus"></ha-icon>${this.t("add_queue")}</button>
            <button class="pill d-act" data-act="next"><ha-icon icon="mdi:playlist-play"></ha-icon>${this.t("play_next")}</button>
            <button class="pill d-auto"><ha-icon icon="mdi:robot-outline"></ha-icon>${this.t("automation")}</button>
          </div>
        </div>
      </div>
      ${this._automationPanel(parent)}`;
  }

  _automationYaml(parent) {
    const key = parent.media_content_type; // playlist | album | artist
    const name = ndSplitTitle(parent);
    const label = name.subtitle && key === "album" ? `${name.subtitle} - ${name.title}` : name.title;
    return [
      "action: navidrome.play",
      "target:",
      `  entity_id: ${this._config.entity}`,
      "data:",
      `  ${key}: "${parent.media_content_id}"  # ${label.replace(/\s+\(\d{4}\)$/, "")}`,
      "  shuffle: false",
    ].join("\n");
  }

  _automationPanel(parent) {
    if (!["playlist", "album", "artist"].includes(parent.media_content_type)) return "";
    return `
      <div class="auto" hidden>
        <div class="auto-row">
          <span class="auto-label">ID</span>
          <code class="auto-id">${ndEsc(parent.media_content_id)}</code>
          <button class="icon-btn auto-copy" data-copy="id" title="${this.t("copy")}"><ha-icon icon="mdi:content-copy"></ha-icon></button>
        </div>
        <div class="auto-hint">${this.t("automation_hint")}</div>
        <div class="auto-code">
          <div class="auto-code-head">
            <span class="auto-label">YAML</span>
            <button class="pill auto-copy" data-copy="yaml"><ha-icon icon="mdi:content-copy"></ha-icon>${this.t("copy")}</button>
          </div>
          <pre>${ndEsc(this._automationYaml(parent))}</pre>
        </div>
      </div>`;
  }

  async _copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // http:// (no secure context): fall back to a hidden textarea.
        const area = document.createElement("textarea");
        area.value = text;
        area.style.cssText = "position:fixed;opacity:0;left:-9999px";
        this.shadowRoot.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      this.toast(this.t("copied"));
    } catch (err) {
      this.toast(this.t("error"));
    }
  }

  _wire(view) {
    const autoBtn = view.querySelector(".d-auto:not([data-wired])");
    if (autoBtn) {
      autoBtn.dataset.wired = "1";
      autoBtn.addEventListener("click", () => {
        const panel = view.querySelector(".auto");
        panel.hidden = !panel.hidden;
        autoBtn.classList.toggle("on", !panel.hidden);
      });
      view.querySelectorAll(".auto-copy").forEach((btn) =>
        btn.addEventListener("click", () =>
          this._copy(btn.dataset.copy === "id" ? this._parent.media_content_id : this._automationYaml(this._parent))
        )
      );
    }
    view.querySelectorAll("img:not([data-wired])").forEach((img) => {
      img.dataset.wired = "1";
      img.addEventListener("error", () => {
        const div = document.createElement("div");
        div.className = `${img.className} cover-fallback`;
        div.innerHTML = '<ha-icon icon="mdi:music"></ha-icon>';
        img.replaceWith(div);
      });
    });
    view.querySelectorAll(".tile:not([data-wired])").forEach((tile) => {
      tile.dataset.wired = "1";
      const item = this._items[Number(tile.dataset.index)];
      tile.addEventListener("click", (ev) => {
        const act = ev.target.closest(".act");
        if (act) {
          ev.stopPropagation();
          this._action(item, act.dataset.act);
          return;
        }
        if (item.can_expand) this._open(item);
        else if (item.can_play) this._action(item, "play");
      });
      tile.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") tile.click();
      });
    });
    view.querySelectorAll(".track:not([data-wired])").forEach((row) => {
      row.dataset.wired = "1";
      const item = this._items[Number(row.dataset.index)];
      row.addEventListener("click", (ev) => {
        const act = ev.target.closest(".act");
        if (act) {
          ev.stopPropagation();
          this._action(item, act.dataset.act);
          return;
        }
        this._playTrack(item, Number(row.dataset.pos));
      });
      row.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") row.click();
      });
    });
    view.querySelectorAll(".d-act:not([data-wired])").forEach((btn) => {
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => this._action(this._parent, btn.dataset.act));
    });
  }

  get _isBrowser() {
    return !!this._config && ndGetOutput(this._config.entity) === "browser";
  }

  /** Browser output: fetch the songs through Home Assistant and play them here. */
  async _browserPlay(item, enqueue, extra = {}) {
    try {
      await NdBrowserPlayer.get(this._config.entity).load(
        this._hass,
        { media_content_type: item.media_content_type, media_content_id: item.media_content_id, shuffle: !!extra.shuffle },
        { enqueue, start: extra.start || 0 }
      );
    } catch (err) {
      this.toast((err && err.message) || this.t("error"));
      throw err;
    }
  }

  connectedCallback() {
    this._onBp = () => this._updateNowPlaying();
    this._bpRef = this._config ? NdBrowserPlayer.get(this._config.entity) : null;
    if (this._bpRef) this._bpRef.addEventListener("change", this._onBp);
    window.addEventListener("navidrome-output-changed", this._onBp);
  }

  disconnectedCallback() {
    if (this._bpRef) this._bpRef.removeEventListener("change", this._onBp);
    window.removeEventListener("navidrome-output-changed", this._onBp);
  }

  async _action(item, act) {
    if (this._isBrowser) {
      const title = ndSplitTitle(item).title;
      if (act === "play") await this._browserPlay(item, "replace");
      else if (act === "add") await this._browserPlay(item, "add");
      else if (act === "next") await this._browserPlay(item, "next");
      else if (act === "shuffle") await this._browserPlay(item, "replace", { shuffle: true });
      this.toast(
        act === "add" ? this.t("added") : act === "next" ? this.t("next_added") : `${act === "shuffle" ? "🔀" : "▶"} ${title} · Browser`
      );
      return;
    }
    if (act === "play") {
      await this.playMedia(item, "replace");
      this.toast(`▶ ${ndSplitTitle(item).title}`);
    } else if (act === "add") {
      await this.playMedia(item, "add");
      this.toast(this.t("added"));
    } else if (act === "next") {
      await this.playMedia(item, "next");
      this.toast(this.t("next_added"));
    } else if (act === "shuffle") {
      await this.playMedia(item, "replace");
      await this.callService("navidrome", "shuffle_queue");
      await this.callService("media_player", "play_media", { media_content_type: "queue", media_content_id: "0" });
      this.toast(`🔀 ${ndSplitTitle(item).title}`);
    }
  }

  /** Clicking a song inside an album or playlist plays the whole list from that song. */
  async _playTrack(item, pos) {
    const parent = this._parent;
    if (this._isBrowser) {
      if (parent && ["album", "playlist"].includes(parent.media_content_type)) await this._browserPlay(parent, "replace", { start: pos });
      else await this._browserPlay(item, "replace");
      this.toast(`▶ ${ndSplitTitle(item).title} · Browser`);
      return;
    }
    if (parent && ["album", "playlist"].includes(parent.media_content_type)) {
      await this.playMedia(parent, "replace");
      if (pos > 0) {
        await this.callService("media_player", "play_media", {
          media_content_type: "queue",
          media_content_id: String(pos),
        });
      }
    } else {
      await this.playMedia(item, "replace");
    }
    this.toast(`▶ ${ndSplitTitle(item).title}`);
  }

  _updateNowPlaying() {
    if (!this._built) return;
    const st = this.stateObj;
    let id = st && st.attributes.media_content_id;
    let playing = st && st.state === "playing";
    if (this._isBrowser) {
      const p = NdBrowserPlayer.get(this._config.entity);
      id = p.current && p.current.id;
      playing = p.playing;
    }
    this.shadowRoot.querySelectorAll(".track").forEach((row) => {
      row.classList.toggle("now", !!id && row.dataset.id === id);
      row.classList.toggle("is-playing", !!playing);
    });
  }
}

NavidromeLibraryCard.albumListEn = {
  newest: "Recently added",
  recent: "Recently played",
  frequent: "Most played",
  starred: "Starred",
  random: "Random",
  alphabeticalByName: "A-Z",
};

NavidromeLibraryCard.css = `
  ha-card { display: flex; flex-direction: column; height: var(--nd-height); color: var(--primary-text-color); }
  .head { padding: 12px 12px 4px; display: flex; flex-direction: column; gap: 10px; flex: none; }
  .tabs { display: flex; gap: 4px; background: var(--nd-surface); padding: 4px; border-radius: 14px; }
  .tab {
    flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 38px; border-radius: 10px;
    font-size: 14px; font-weight: 500; color: var(--nd-muted); transition: background .15s, color .15s;
    --mdc-icon-size: 20px; min-width: 0;
  }
  .tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tab:hover { color: var(--primary-text-color); }
  .tab.active {
    background: var(--card-background-color, var(--ha-card-background, #fff)); color: var(--nd-accent);
    box-shadow: 0 1px 4px rgba(0, 0, 0, .12);
  }
  @container (max-width: 420px) { .tab span { display: none; } }
  ha-card { container-type: inline-size; }

  .toolbar { display: flex; align-items: center; gap: 6px; min-height: 40px; }
  .back { display: none; flex: none; }
  .deep .back { display: inline-flex; }
  .crumb { display: none; font-weight: 600; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
  .deep .crumb { display: block; }
  .search-box {
    flex: 1; display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 4px 0 12px; border-radius: 20px;
    background: var(--nd-surface); color: var(--nd-muted); --mdc-icon-size: 20px; min-width: 0;
  }
  .deep .search-box { flex: 0 1 200px; }
  .search-box:focus-within { background: var(--nd-surface-strong); color: var(--primary-text-color); }
  .search {
    flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 15px;
    color: var(--primary-text-color); height: 100%;
  }
  .search::-webkit-search-cancel-button { display: none; }
  .clear-search { width: 32px; height: 32px; --mdc-icon-size: 18px; color: var(--nd-muted); }
  .clear-search[hidden] { display: none; }

  .chips { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .chips[hidden] { display: none; }
  .chips::-webkit-scrollbar { display: none; }
  .chip {
    flex: none; height: 32px; padding: 0 14px; border-radius: 16px; font-size: 13px; font-weight: 500;
    border: 1px solid var(--divider-color, rgba(127, 127, 127, .3)); transition: all .15s;
  }
  .chip:hover { background: var(--nd-surface); }
  .chip.active { background: var(--nd-accent); border-color: transparent; color: var(--text-primary-color, #fff); }

  .body { flex: 1; overflow-y: auto; padding: 8px 12px 16px; scrollbar-width: thin; min-height: 220px; }
  .state {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
    padding: 48px 16px; color: var(--nd-muted); text-align: center; --mdc-icon-size: 40px;
  }
  .spinner {
    width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--nd-surface-strong);
    border-top-color: var(--nd-accent); animation: nd-spin .8s linear infinite;
  }
  .spinner.small { width: 20px; height: 20px; border-width: 2px; margin: 12px auto; }
  @keyframes nd-spin { to { transform: rotate(360deg); } }
  .section { font-weight: 700; font-size: 15px; margin: 14px 2px 10px; }
  .section:first-child { margin-top: 2px; }

  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 18px 14px; }
  .tile { cursor: pointer; min-width: 0; outline: none; }
  .art {
    position: relative; aspect-ratio: 1; border-radius: 10px; overflow: hidden; background: var(--nd-surface-strong);
    box-shadow: 0 4px 14px -6px rgba(0, 0, 0, .35); transition: transform .2s, box-shadow .2s;
  }
  .tile:hover .art, .tile:focus-visible .art { transform: translateY(-3px); box-shadow: 0 10px 24px -8px rgba(0, 0, 0, .45); }
  .art-img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .art .cover-fallback { width: 100%; height: 100%; --mdc-icon-size: 40px; }
  .round .art { border-radius: 50%; }
  .overlay {
    position: absolute; inset: 0; display: flex; align-items: flex-end; justify-content: center; gap: 8px; padding: 10px;
    background: linear-gradient(0deg, rgba(0, 0, 0, .6), transparent 60%); opacity: 0; transition: opacity .2s;
  }
  .tile:hover .overlay, .tile:focus-within .overlay { opacity: 1; }
  @media (hover: none) { .overlay { opacity: 1; background: linear-gradient(0deg, rgba(0, 0, 0, .45), transparent 45%); } .overlay .mini { display: none; } }
  .overlay button { border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #fff; transition: transform .12s, background .15s; }
  .overlay .big { width: 44px; height: 44px; background: var(--nd-accent); --mdc-icon-size: 26px; box-shadow: 0 4px 12px rgba(0, 0, 0, .4); }
  .overlay .mini { width: 34px; height: 34px; background: rgba(0, 0, 0, .5); backdrop-filter: blur(6px); --mdc-icon-size: 18px; }
  .overlay button:hover { transform: scale(1.1); }
  .round .overlay { border-radius: 50%; }
  .tile-title { margin-top: 8px; font-size: 14px; font-weight: 600; line-height: 1.25;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .tile-sub { font-size: 12px; color: var(--nd-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .round .tile-title, .round .tile-sub { text-align: center; }

  .detail { display: flex; gap: 18px; align-items: flex-end; margin: 4px 0 18px; }
  .d-art { width: 150px; aspect-ratio: 1; flex: none; border-radius: 12px; overflow: hidden; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); }
  .d-img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .d-art .cover-fallback { width: 100%; height: 100%; --mdc-icon-size: 48px; }
  .d-info { min-width: 0; flex: 1; }
  .d-kind { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; font-weight: 600; color: var(--nd-accent); }
  .d-title { font-size: 24px; font-weight: 800; line-height: 1.15; margin: 4px 0; letter-spacing: -.01em; overflow-wrap: anywhere; }
  .d-sub { font-size: 14px; color: var(--nd-muted); }
  .d-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  @container (max-width: 480px) {
    .detail { flex-direction: column; align-items: center; text-align: center; }
    .d-actions { justify-content: center; }
    .d-actions .pill:nth-child(n+3) span, .d-actions .pill:nth-child(n+3) { padding: 0 12px; }
  }

  .d-auto.on { background: rgba(var(--nd-accent-rgb), .22); color: var(--nd-accent); }
  .auto {
    margin: -4px 0 18px; padding: 14px; border-radius: 12px; background: var(--nd-surface);
    border: 1px solid var(--divider-color, rgba(127, 127, 127, .2)); display: flex; flex-direction: column; gap: 10px;
  }
  .auto[hidden] { display: none; }
  .auto-row { display: flex; align-items: center; gap: 10px; }
  .auto-label { font-size: 11px; font-weight: 700; letter-spacing: .1em; color: var(--nd-muted); }
  .auto-id {
    flex: 1; min-width: 0; font-family: var(--code-font-family, ui-monospace, Menlo, monospace); font-size: 13px;
    padding: 6px 10px; border-radius: 8px; background: var(--nd-surface-strong); user-select: all;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .auto-hint { font-size: 12px; color: var(--nd-muted); }
  .auto-code { display: flex; flex-direction: column; gap: 6px; }
  .auto-code-head { display: flex; align-items: center; justify-content: space-between; }
  .auto-code pre {
    margin: 0; padding: 12px; border-radius: 8px; background: rgba(0, 0, 0, .25); overflow-x: auto;
    font-family: var(--code-font-family, ui-monospace, Menlo, monospace); font-size: 12.5px; line-height: 1.5;
    user-select: all;
  }
  .auto-code .pill { height: 30px; padding: 0 12px; font-size: 12px; }

  .tracks { display: flex; flex-direction: column; }
  .track {
    display: flex; align-items: center; gap: 12px; padding: 6px 6px; border-radius: 10px; cursor: pointer; outline: none;
    transition: background .15s;
  }
  .track:hover, .track:focus-visible { background: var(--nd-surface); }
  .num {
    position: relative; width: 40px; height: 40px; flex: none; display: flex; align-items: center; justify-content: center;
    color: var(--nd-muted); font-variant-numeric: tabular-nums; font-size: 14px; border-radius: 6px; overflow: hidden;
  }
  .t-img { width: 40px; height: 40px; object-fit: cover; display: block; }
  .num .cover-fallback { width: 40px; height: 40px; --mdc-icon-size: 20px; }
  .t-eq { display: none; position: absolute; inset: 0; align-items: flex-end; justify-content: center; gap: 2px; padding-bottom: 12px; background: var(--card-background-color, #fff); }
  .track.now .t-eq { display: flex; }
  .t-eq span { width: 3px; height: 6px; background: var(--nd-accent); border-radius: 1px; }
  .track.now.is-playing .t-eq span { animation: nd-eq .9s ease-in-out infinite; }
  .t-eq span:nth-child(2) { animation-delay: -.3s !important; }
  .t-eq span:nth-child(3) { animation-delay: -.6s !important; }
  @keyframes nd-eq { 0%, 100% { height: 4px; } 50% { height: 16px; } }
  .track.now .t-title { color: var(--nd-accent); }
  .t-text { flex: 1; min-width: 0; }
  .t-title, .t-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t-title { font-size: 14px; font-weight: 500; }
  .t-sub { font-size: 12px; color: var(--nd-muted); }
  .track .act { width: 36px; height: 36px; --mdc-icon-size: 20px; color: var(--nd-muted); opacity: 0; }
  .track:hover .act, .track:focus-within .act { opacity: 1; }
  @media (hover: none) { .track .act { opacity: .7; } }
  .sentinel { min-height: 1px; }
`;

customElements.get("navidrome-player-card") || customElements.define("navidrome-player-card", NavidromePlayerCard);
customElements.get("navidrome-library-card") || customElements.define("navidrome-library-card", NavidromeLibraryCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "navidrome-player-card")) {
  window.customCards.push(
    {
      type: "navidrome-player-card",
      name: "Navidrome Player",
      description: `Now playing with cover art, controls, volume and the jukebox queue. · v${ND_VERSION}`,
      preview: true,
    },
    {
      type: "navidrome-library-card",
      name: "Navidrome Library",
      description: `Browse playlists, artists and albums and search your Navidrome library. · v${ND_VERSION}`,
      preview: false,
    }
  );
}

console.info(`%c NAVIDROME-CARDS %c ${ND_VERSION} `, "background:#3b82f6;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#1e293b;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
