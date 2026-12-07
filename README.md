# <img src="custom_components/navidrome/brand/icon.png" width="44" align="top" alt=""> Navidrome Jukebox for Home Assistant

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories)
[![GitHub release](https://img.shields.io/github/v/release/poudenes/Navidrome-player-HA)](https://github.com/poudenes/Navidrome-player-HA/releases)
[![Validate](https://github.com/poudenes/Navidrome-player-HA/actions/workflows/validate.yml/badge.svg)](https://github.com/poudenes/Navidrome-player-HA/actions/workflows/validate.yml)

Control [Navidrome](https://www.navidrome.org/) from Home Assistant. This custom integration turns
Navidrome's **jukebox mode** into a `media_player`, so Navidrome plays music on the speakers of the
machine it runs on. It also comes with two dashboard cards and an action for your automations.
You can also play the music **in your browser** instead.

<p>
  <img src="docs/images/player-queue.png" width="260" alt="Player card with queue">
  <img src="docs/images/player-compact-shortcuts.png" width="260" alt="Compact player with shortcuts">
  <img src="docs/images/player-background.png" width="260" alt="Player with cover as background">
</p>
<p>
  <img src="docs/images/player-fade.png" width="395" alt="Player with artwork: fade">
</p>
<p>
  <img src="docs/images/library-albums.png" width="395" alt="Library card: albums">
  <img src="docs/images/library-automation.png" width="395" alt="Library card: playlist with automation panel">
</p>

## Features

- **Media player** `media_player.navidrome_jukebox`: play/pause, stop, next/previous, seek, volume,
  title/artist/album/cover, queue, media browser and search (also used by Assist).
- **Action `navidrome.play`**: play a playlist, album or artist **by name or id**, optionally
  shuffled and at a set volume. This is ideal for "when we come home" automations.
- **Player card** with a lot of layout options, shortcut buttons and a visual editor.
- **Library card** to browse playlists, artists and albums and to search. It also shows the **id
  and a ready-made automation** for every playlist, album and artist.
- **Output: Jukebox or Browser**: play on the Navidrome server, or in the browser or app where
  Home Assistant is open. The choice is per device.
- Cards are **loaded automatically**. You don't need to add any extra resources.

## Requirements

- Home Assistant 2026.1 or newer (tested with 2026.11).
- Navidrome 0.50 or newer with **jukebox mode** enabled and a working audio output.
- A Navidrome user that may use the jukebox: an **admin**, or set `ND_JUKEBOX_ADMINONLY=false`.

Example `docker-compose.yml` for Navidrome with jukebox mode:

```yaml
services:
  navidrome:
    image: deluan/navidrome:latest
    ports:
      - "4533:4533"
    environment:
      ND_JUKEBOX_ENABLED: "true"
      # ND_JUKEBOX_ADMINONLY: "false"   # allow non-admin users
      # ND_JUKEBOX_DEFAULT: "..."        # pick an audio device (see Navidrome docs)
    devices:
      - /dev/snd:/dev/snd                # give the container the sound card
    volumes:
      - ./data:/data
      - /path/to/music:/music:ro
```

See the [Navidrome jukebox documentation](https://www.navidrome.org/docs/usage/features/jukebox/)
for details.

## Installation

### HACS (recommended)

1. Open **HACS** → menu (⋮) → **Custom repositories**.
2. Add `https://github.com/poudenes/Navidrome-player-HA` with type **Integration**.
3. Search for **Navidrome Jukebox**, open it and press **Download**.
4. Restart Home Assistant.

HACS shows a new version as an update once a new release is published.

### Manual

Copy `custom_components/navidrome` to `/config/custom_components/navidrome` and restart
Home Assistant.

## Configuration

**Settings → Devices & services → Add integration → Navidrome Jukebox**, then enter:

| Field | Example |
|---|---|
| Server URL | `http://192.168.1.20:4533` (the port defaults to 4533) |
| Username / Password | a Navidrome user that may use the jukebox |
| Verify SSL certificate | turn off for a self-signed certificate |

### Updating: is a restart needed?

The [changelog](CHANGELOG.md) and every release note say **"Restart needed: yes/no"**:

- **yes**: the integration code changed. Restart Home Assistant after the update.
- **no**: only the dashboard cards changed. A normal browser refresh is enough (pull down to
  refresh in the companion app). Home Assistant's Marketplace or HACS still suggests a restart,
  because the cards ship inside the integration. You can skip it.

The cards are served with `Cache-Control: no-cache`, so the browser checks for a new version on
every page load. A hard refresh is not needed.

---

## Player card

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
```

Every option can also be set in the visual editor.

### Options

| Option | Values | Default | Description |
|---|---|---|---|
| `entity` | entity id | **required** | The Navidrome media player. |
| `output` | `jukebox`, `browser` | `jukebox` | Default output for devices that have not picked one with the switch. |
| `layout` | `auto`, `vertical`, `horizontal`, `compact`, `bar` | `auto` | `auto` puts cover and text side by side when the card is wider than about 520 px. `compact` shows a small cover next to the title. `bar` puts everything in one slim row (see below). |
| `artwork` | `cover`, `fade`, `background`, `none` | `cover` | `fade`: a small cover against the right edge that fades out to the left. `background`: the cover fills the whole card and the text sits on top. |
| `artwork_size` | number (px) | `150` | Size of the cover with `artwork: fade` (at most 55% of the card width). |
| `info` | `full`, `short`, `scroll` | `full` | `short`: title and artist only, without album or state line. `scroll`: long titles slide. |
| `accent` | `auto`, `theme`, any CSS colour | `auto` | `auto` takes the colour from the cover. Example: `"#ff9800"`. |
| `backdrop` | `true` / `false` | `true` | Blurred cover behind the card. |
| `group` | `true` / `false` | `false` | No card background or shadow, for use inside a stack. |
| `height` | number (px) | auto | Fixed height. With the queue open, the player turns compact and the queue fills the space. |
| `scale` | number | `1` | Make everything smaller or bigger, for example `0.85`. |
| `queue_open` | `true` / `false` | `false` | Queue open when the card loads. |
| `hide_when_idle` | `true` / `false` | `false` | Hide the card when nothing is playing. |
| `artwork_tap` | `more-info`, `play_pause`, `none` | `more-info` | What tapping the cover does. |
| `volume_stateless` | `true` / `false` | `false` | − / + buttons instead of a slider. |
| `volume_step` | 1–25 | `5` | Step for the − / + buttons, in %. |
| `max_volume` | 5–100 | `100` | Highest volume the card allows, in %. |
| `jump_buttons` | `true` / `false` | `false` | Show buttons to jump back and forward. |
| `jump_amount` | seconds | `10` | How far the jump buttons go. |
| `volume_up_action` | action | – | Your own action for the + button, for example an amplifier (see below). |
| `volume_down_action` | action | – | Your own action for the − button. |
| `volume_mute_action` | action | – | Optional: your own mute action. Long-press the speaker button to run it. |
| `volume_down_name` / `volume_up_name` | text | – | Optional labels on the − / + buttons of your volume actions, for example `Yamaha −` / `Yamaha +`. Shown instead of the − / + icon. |
| `volume_switch` | `true` / `false` | `true` | With custom volume actions, tap the speaker button to switch between your actions and the jukebox volume slider. |
| `add_remote` | `true` / `false` | `false` | Show a remote button left of Jukebox / Browser (see *Remote button*). |
| `add_remote_entity` | entity | – | The `remote.*` entity for that button, for example your Harmony hub. |
| `remote_commands` | list | – | Optional extra buttons in the remote menu that send a command (see *Remote button*). |
| `shortcut_columns` | 1–6 | `3` | Columns for the shortcut buttons. |
| `shortcuts` | list | – | Buttons that start something with one tap (see below). |
| `hide` | object | – | Hide parts of the card (see below). |

### `hide`

All keys are `false` (shown) by default.

| Key | Hides |
|---|---|
| `output` | The Jukebox / Browser switch |
| `artwork` | The cover |
| `state` | The line "Playing · 3 / 12" |
| `title`, `artist`, `album` | That line of text |
| `progress` | The progress bar and times |
| `runtime` | Only the times under the progress bar |
| `controls` | All buttons |
| `shuffle`, `prev`, `play_pause`, `next` | One button |
| `queue` | The queue button and the queue |
| `volume` | The whole volume row |
| `mute` | The speaker (mute) button |
| `volume_level` | The number next to the volume slider |
| `shortcuts` | The shortcut buttons |

### Shortcuts

Shortcut buttons appear under the player and also when nothing is playing. They follow the
selected output (Jukebox or Browser). Each shortcut takes **one** of `playlist`, `album`, `artist`
(name or id) or `random`.

| Key | Description |
|---|---|
| `name` | Button label (default: the playlist, album or artist). |
| `icon` | Any `mdi:` icon. |
| `playlist` / `album` / `artist` | Name or id. For albums, `"Artist - Album"` also works. |
| `random` | Number of random songs, for example `50`. |
| `shuffle` | `true` to play in random order. |
| `volume` | Set the volume (0–100) before playing. |
| `enqueue` | `replace` (default), `add` or `next`. |

### Examples

The card with the queue (screenshot 1):

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
queue_open: true
height: 690
```

Compact with shortcuts (screenshot 2):

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
layout: compact
shortcut_columns: 2
shortcuts:
  - name: Coming home
    icon: mdi:home-heart
    playlist: Coming home      # or the playlist id
    shuffle: true
    volume: 30
  - name: Chill evening
    icon: mdi:sofa
    playlist: Chill evening
  - name: Queen
    icon: mdi:crown
    artist: Queen
  - name: Surprise me
    random: 50
```

Cover as background, with jump buttons and without the output switch (screenshot 3):

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
artwork: background
jump_buttons: true
hide:
  output: true
```

Cover against the right edge, fading out to the left (screenshot 4):

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
artwork: fade
artwork_size: 150
```

### Slim bar above the library (panel view)

`layout: bar` puts everything in **one slim row** of about 100 px: output switch, controls,
progress bar, then title, artist and album stacked, and the cover on the far right. Put it above
the library card in a **Panel** view for a full-screen music page:

<img src="docs/images/panel-bar.png" width="800" alt="Bar layout above the library card">

```yaml
title: Music
views:
  - title: Music
    type: panel
    cards:
      - type: vertical-stack
        cards:
          - type: custom:navidrome-player-card
            entity: media_player.navidrome_jukebox
            layout: bar
          - type: custom:navidrome-library-card
            entity: media_player.navidrome_jukebox
            height: 800
```

In this layout the volume row is hidden by default. Show it with `hide: {volume: false}`, and add
`jump_buttons: true` for ⟲10 / 10⟳. `artwork: fade` and `artwork: background` work too. With
`queue_open: true` or shortcuts, those appear on a line under the bar. On narrow screens the bar
wraps: the progress bar moves to its own line, and on phones the buttons do as well.

A small player for a sidebar or stack:

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
layout: compact
group: true
info: scroll
volume_stateless: true
hide:
  state: true
  album: true
```

### Volume of your amplifier

Does the jukebox play through an amplifier that you control with a remote (Harmony, Broadlink,
IR, …)? Then let the volume buttons control the amplifier instead of the jukebox. As soon as
`volume_up_action` or `volume_down_action` is set, the volume row shows **− / +** buttons that run
your actions. The actions are standard Home Assistant card actions (the same as `tap_action` in
other cards), and the visual editor has the usual action pickers for them under *Volume & seeking*.

The **speaker button** (shown in the accent colour) switches modes:
- **Tap**: switch between your actions (− / +) and the normal jukebox volume slider. The choice is
  remembered per device, and every player card for the same entity follows it.
- **Long press**: run `volume_mute_action`, if you set one.

With `volume_switch: false` the row always uses your actions, and a tap on the speaker button runs
the mute action.

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
volume_up_action:
  action: perform-action
  perform_action: remote.send_command
  target:
    entity_id: remote.logitech_harmony
  data:
    device: Yamaha
    command: VolumeUp
    num_repeats: 5
    delay_secs: 0.1
volume_down_action:
  action: perform-action
  perform_action: remote.send_command
  target:
    entity_id: remote.logitech_harmony
  data:
    device: Yamaha
    command: VolumeDown
    num_repeats: 5
    delay_secs: 0.1
```

Want text on the buttons instead of − / +? Add labels (in the editor: the two text fields under
the action pickers):

```yaml
volume_down_name: Yamaha −
volume_up_name: Yamaha +
```

The short form with `tap_action` works too, including the older `call-service` style:

```yaml
volume:
  up:
    name: Amp Up        # optional label
    tap_action:
      action: call-service
      service: remote.send_command
      target: {entity_id: remote.logitech_harmony}
      data: {device: Yamaha, command: VolumeUp, num_repeats: 5, delay_secs: 0.1}
  down:
    name: Amp Down
    tap_action:
      action: call-service
      service: remote.send_command
      target: {entity_id: remote.logitech_harmony}
      data: {device: Yamaha, command: VolumeDown, num_repeats: 5, delay_secs: 0.1}
```

These actions are only used with the **Jukebox** output. With **Browser** output, the card shows the
normal slider for the browser volume. In `layout: bar`, the − / + buttons appear after the
progress bar.

### Remote button

Switch your amplifier (or a whole Harmony activity) on from the player card, without a separate
entity card. Set `add_remote: true` and pick a `remote.*` entity. A remote button appears left of
the Jukebox / Browser switch; it is coloured when the remote is on. A tap opens a menu with:

- **Activities**: for a hub with activities (such as Logitech Harmony). The current activity is
  marked. A tap starts that activity (`remote.turn_on` with `activity`).
- **Commands**: your own `remote_commands`, if you set any. A tap sends the command
  (`remote.send_command`). The menu stays open, so you can tap a command more than once. The
  command you chose last is marked with a check (remembered per remote on this device).
- **Turn on / Turn off**: `remote.turn_on` / `remote.turn_off`. When the remote does not know its
  state (many IR device remotes show `unknown`), both are shown.

The menu closes when you tap outside it, scroll or press Escape. In the visual editor, the options
are under *Remote*.

```yaml
type: custom:navidrome-player-card
entity: media_player.navidrome_jukebox
add_remote: true
add_remote_entity: remote.harmony_hub
remote_commands:
  - name: Amplifier on
    command: PowerOn
    device: Yamaha        # only needed for a hub; leave out for a device remote
    icon: mdi:power
  - name: Pure Direct
    command: Pure Direct On
    device: Yamaha
  - Mute                  # short form: the name is the command
```

A command item accepts `name`, `command` (required), `device`, `icon`, `num_repeats` and
`delay_secs`. Use the command names your remote knows (for a Harmony device, the `commands`
attribute of its device remote lists them).

### Output: Jukebox or Browser

The switch at the top of the player card chooses where the music plays:

- **Jukebox**: on the Navidrome server (mpv), like any other media player in Home Assistant.
- **Browser**: in the browser or app where this dashboard is open.

The choice is remembered **per device**. Your phone can be on *Browser* while the wall tablet stays on
*Jukebox*. The library card and the shortcuts follow the same choice. Switching pauses the other
output, so you never hear both.

How it works: Home Assistant streams the original audio file from Navidrome and passes it on
(seeking works). The browser only gets **signed links** that are valid for 24 hours for the
logged-in user. Your Navidrome password never reaches the browser. Because everything goes through
Home Assistant, it also works away from home (for example through Nabu Casa).

Good to know:
- The browser queue lives in that browser tab. It keeps playing when you switch dashboards, but
  stops when the tab is closed or reloaded.
- On phones, playback may stop when the app goes to the background or the screen locks (iOS is
  strict about this). Lock-screen controls work where the browser supports them.
- Actions and automations always play on the **jukebox**.

---

## Library card

```yaml
type: custom:navidrome-library-card
entity: media_player.navidrome_jukebox
```

| Option | Values | Default | Description |
|---|---|---|---|
| `entity` | entity id | **required** | The Navidrome media player. |
| `start` | `playlists`, `artists`, `albums`, `search` | `albums` | Tab to open first. |
| `album_list` | `newest`, `recent`, `frequent`, `starred`, `random`, `alphabeticalByName` | `newest` | Album list to show first. |
| `height` | number (px) | `640` | Height of the card. The content scrolls inside it. |

What you can do:
- **Tabs** for playlists, artists, albums (recently added, recently played, most played, starred,
  random, A–Z) and search.
- **Tiles** have buttons to *play*, *add to queue* and *play next*.
- **Album, playlist and artist pages** have *Play*, *Shuffle*, *Add to queue* and *Play next*.
  Clicking a song plays the whole album or playlist from that song.
- **The filter box** filters the list you are looking at.
- **Automation** on an album, playlist or artist page shows its **id** and a ready-made
  `navidrome.play` block with a copy button.

Tip: give the player card and the library card the same `height` to make them line up side by side.

---

## Using `navidrome.play` in automations

`navidrome.play` plays a playlist, album or artist on the jukebox. Give **one** of `playlist`,
`album` or `artist`, by **name or id**.

| Field | Required | Description |
|---|---|---|
| `playlist` | one of these | Playlist name or id. |
| `album` | one of these | Album name, `"Artist - Album"`, or id. |
| `artist` | one of these | Artist name or id. Plays all albums of the artist. |
| `shuffle` | no | `true` to play in random order. Default `false`. |
| `volume` | no | Set the volume (0–100) before playing. |
| `enqueue` | no | `replace` (default), `add` (end of the queue) or `next` (after the current song). |

**Names or ids?** Names are easy to read and are matched case-insensitively. A unique part of a name
also works. Ids keep working when you rename a playlist. If a name matches more than one item, the
action stops with a message that lists the ids to choose from, so it never plays the wrong thing.
Find an id with the **Automation** button in the library card.

### Play a playlist when you come home

```yaml
alias: Music when we come home
triggers:
  - trigger: state
    entity_id: person.you          # or a group / zone.home count
    to: home
conditions:
  - condition: time
    after: "08:00:00"
    before: "22:00:00"
  - condition: state               # don't interrupt music that is already playing
    entity_id: media_player.navidrome_jukebox
    state: idle
actions:
  - action: navidrome.play
    target:
      entity_id: media_player.navidrome_jukebox
    data:
      playlist: Coming home
      shuffle: true
      volume: 30
```

### Wake up with an album

```yaml
alias: Morning album
triggers:
  - trigger: time
    at: "07:00:00"
conditions:
  - condition: time
    weekday: [mon, tue, wed, thu, fri]
actions:
  - action: navidrome.play
    target:
      entity_id: media_player.navidrome_jukebox
    data:
      album: "Norah Jones - Come Away with Me"
      volume: 20
```

### Play by id (from the library card)

```yaml
action: navidrome.play
target:
  entity_id: media_player.navidrome_jukebox
data:
  playlist: "4fH2kq9ZpLx7Wm1Rt8Yc"   # Coming home
  shuffle: true
```

### Use what was played

The action returns what it played (`type`, `id`, `name`, `songs`, `shuffle`):

```yaml
actions:
  - action: navidrome.play
    target:
      entity_id: media_player.navidrome_jukebox
    data:
      artist: Queen
      shuffle: true
    response_variable: played
  - action: notify.mobile_app_phone
    data:
      message: >-
        Now playing {{ played['media_player.navidrome_jukebox'].name }}
        ({{ played['media_player.navidrome_jukebox'].songs }} songs)
```

### Other actions

| Action | Fields | Description |
|---|---|---|
| `navidrome.play_random` | `count` (1–500, default 50), `enqueue` (true/false) | Play random songs, or add them to the queue. |
| `navidrome.shuffle_queue` | – | Shuffle the jukebox queue. |
| `navidrome.clear_queue` | – | Stop and empty the queue. |
| `navidrome.remove_from_queue` | `index` (0-based) | Remove one song from the queue. |

The standard `media_player.play_media` also works, with ids like `album:<id>`, `playlist:<id>`,
`artist:<id>` or `song:<id>`:

```yaml
action: media_player.play_media
target:
  entity_id: media_player.navidrome_jukebox
data:
  media_content_type: music
  media_content_id: "album:7bN3xQ2LmP9sTk4Vw6Hd"
  enqueue: add
```

### Attributes

Besides the usual media player attributes, the entity has `queue_index` (0-based) and
`queue_size`.

---

## Notes

- The jukebox API has no "insert". *Play next* rebuilds the queue and returns to the current
  position, so you may hear a very short gap.
- The jukebox state is polled every 5 seconds.
- The jukebox only plays songs from the Navidrome library, not TTS or radio.
- Cover art is fetched by Home Assistant, so your Navidrome credentials never reach the browser.

## Versions

This project uses [Semantic Versioning](https://semver.org). See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
