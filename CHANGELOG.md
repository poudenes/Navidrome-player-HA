# Changelog

All notable changes to this project are documented here.
The project uses [Semantic Versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

- **MAJOR**: changes that need you to change your configuration.
- **MINOR**: new features, backwards compatible.
- **PATCH**: bug fixes.

## [1.3.0] - 2026-11-27

### Added
- Player card: custom volume actions `volume_up_action`, `volume_down_action` and
  `volume_mute_action`, for example to control an amplifier through a remote. They accept every
  standard card action (`perform-action`, `call-service`, `navigate`, `url`, `more-info`, …) and
  are in the visual editor as action pickers. The short form
  `volume: {up: {tap_action: …}, down: …}` works too. When set, the volume row shows − / +
  buttons that run your actions. This applies to the jukebox output only; browser output keeps
  the normal volume slider.

## [1.2.0] - 2026-11-27

### Added
- Player card: `layout: bar`. One slim row (about 100 px high) with the output switch, the
  controls, the progress bar, then title/artist/album stacked, and the cover on the far right.
  Made for a *Panel* view with the library card underneath. On narrow screens the parts wrap
  onto two or three lines. The volume row is hidden by default in this layout
  (`hide: {volume: false}` shows it).

## [1.1.0] - 2026-11-27

### Added
- Player card: `artwork: fade`. A small cover sits against the right edge and fades out to the
  left (and softly at the bottom), with the text on top.
- Player card: `artwork_size` (px) sets the size of the faded cover (default 150).

## [1.0.1] - 2026-11-26

### Added
- Integration icon (`custom_components/navidrome/brand/`), shown on the integrations page
  in Home Assistant 2026 and newer.

## [1.0.0] - 2026-11-26

First public release, installable through HACS.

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
