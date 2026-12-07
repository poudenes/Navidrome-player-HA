# Changelog

All notable changes to this project are documented here.
The project uses [Semantic Versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

- **MAJOR**: changes that need you to change your configuration.
- **MINOR**: new features, backwards compatible.
- **PATCH**: bug fixes.

Every version says whether Home Assistant needs a **restart**:
- **Restart needed: yes**: the integration's Python code changed. Restart Home Assistant after
  the update.
- **Restart needed: no**: only the dashboard cards changed. Refreshing the browser is enough.
  The Marketplace / HACS still offers a restart, because the cards ship inside the integration.
  You can skip it.

## [1.5.1] - 2026-12-07

**Restart needed: no** (cards only; a normal browser refresh is enough)

### Changed
- Remote menu: the command you chose last is marked (accent colour and a check). It is remembered
  per remote on this device, so it is still marked when you open the menu again.

## [1.5.0] - 2026-12-07

**Restart needed: no** (cards only; a normal browser refresh is enough)

### Added
- Player card: **remote button**. With `add_remote: true` and `add_remote_entity: remote.…`, a
  remote button appears left of the Jukebox / Browser switch. It opens a menu with the hub's
  activities (Harmony), optional commands of your own (`remote_commands`) and turn on / off. The
  button is coloured while the remote is on. The options are in the visual editor under *Remote*.

## [1.4.2] - 2026-11-28

**Restart needed: no** (cards only; a normal browser refresh is enough)

### Added
- Player card: `volume_down_name` and `volume_up_name` put your own label on the − / + buttons of
  the custom volume actions, for example "Yamaha −" / "Yamaha +" or "Amp Down" / "Amp Up". The
  short form `volume: {up: {name: …}}` works too, and the visual editor has two text fields for it.

## [1.4.1] - 2026-11-27

**Restart needed: no** (cards only; a normal browser refresh is enough)

### Changed
- The card picker shows the card version (for example "· v1.4.1") in the description of both
  cards, so you can see which version your browser has loaded.

## [1.4.0] - 2026-11-27

**Restart needed: no** (cards only; a normal browser refresh is enough)

### Added
- Player card: with custom volume actions, **tap the speaker icon** to switch between your actions
  (− / +, for example the amplifier) and the normal jukebox volume slider. The choice is remembered
  per device and all player cards for the same entity follow it. `volume_switch: false` turns
  switching off.

### Changed
- `volume_mute_action` now runs on a **long press** of the speaker icon (a tap switches the
  volume mode). With `volume_switch: false`, a tap runs it as before.

## [1.3.1] - 2026-11-27

**Restart needed: yes** (one last time; it is needed for this change)

### Changed
- The cards are served with `Cache-Control: no-cache`. Browsers check for a new version on every
  page load (a quick "not modified" when nothing changed). From now on, a normal refresh is
  enough after a cards-only update: no restart and no hard refresh.

### Docs
- The changelog and release notes say for every version whether a restart is needed.

## [1.3.0] - 2026-11-27

**Restart needed: no** (cards only; hard refresh with Ctrl/Cmd + Shift + R)

### Added
- Player card: custom volume actions `volume_up_action`, `volume_down_action` and
  `volume_mute_action`, for example to control an amplifier through a remote. They accept every
  standard card action (`perform-action`, `call-service`, `navigate`, `url`, `more-info`, …) and
  are in the visual editor as action pickers. The short form
  `volume: {up: {tap_action: …}, down: …}` works too. When set, the volume row shows − / +
  buttons that run your actions. This applies to the jukebox output only; browser output keeps
  the normal volume slider.

## [1.2.0] - 2026-11-27

**Restart needed: no** (cards only; hard refresh with Ctrl/Cmd + Shift + R)

### Added
- Player card: `layout: bar`. One slim row (about 100 px high) with the output switch, the
  controls, the progress bar, then title/artist/album stacked, and the cover on the far right.
  Made for a *Panel* view with the library card underneath. On narrow screens the parts wrap
  onto two or three lines. The volume row is hidden by default in this layout
  (`hide: {volume: false}` shows it).

## [1.1.0] - 2026-11-27

**Restart needed: no** (cards only; hard refresh with Ctrl/Cmd + Shift + R)

### Added
- Player card: `artwork: fade`. A small cover sits against the right edge and fades out to the
  left (and softly at the bottom), with the text on top.
- Player card: `artwork_size` (px) sets the size of the faded cover (default 150).

## [1.0.1] - 2026-11-26

**Restart needed: yes** (the icon is picked up when Home Assistant loads the integration)

### Added
- Integration icon (`custom_components/navidrome/brand/`), shown on the integrations page
  in Home Assistant 2026 and newer.

## [1.0.0] - 2026-11-26

First public release, installable through HACS.

**Restart needed: yes**

### Integration
- `media_player` entity for the Navidrome **jukebox** (play/pause, stop, next/previous, seek,
  volume, enqueue, media browser, search).
- UI config flow with re-authentication.
- Action `navidrome.play`: play a playlist, album or artist **by name or id**, with shuffle,
  volume and queue mode. Returns what it played.
- Actions `navidrome.shuffle_queue`, `navidrome.clear_queue`, `navidrome.remove_from_queue`,
  `navidrome.play_random`.
- Album lists page through the whole library (no 100-album limit).
- **Browser output**: stream music to the browser through Home Assistant with signed URLs
  (credentials never reach the browser, seeking supported).

### Cards (loaded automatically)
- `navidrome-player-card`: cover art with accent colour, progress, controls, volume, queue,
  output switch (Jukebox / Browser), layouts (`auto`, `vertical`, `horizontal`, `compact`),
  artwork modes (`cover`, `background`, `none`), `hide` options, stateless volume, jump buttons,
  shortcuts and a visual editor.
- `navidrome-library-card`: playlists, artists, albums (6 lists), search, filter, album/playlist/
  artist pages with play, shuffle, add to queue, play next, and an **Automation** panel with the
  id and ready-to-copy YAML.

### History before 1.0.0 (private versions)
- 0.5.0 Browser output.
- 0.4.0 Player card options (mini-media-player style) and shortcuts.
- 0.3.x `navidrome.play`, ids in the library card, equal card heights.
- 0.2.x Player and library cards, filter fixes.
- 0.1.x Jukebox media player, media browser, album list paging.
