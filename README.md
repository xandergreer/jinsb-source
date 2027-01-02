# Arctic's jinsb tweaks

<p>
  <img src="screenshots/fluid.png" width="240" alt="Fluid lock screen: glowing ink on black">
  <img src="screenshots/neon-cyber.png" width="240" alt="Neon Cyber lock screen: a neon particle network">
  <img src="screenshots/wonderland.png" width="240" alt="Wonderland lock screen: a gold stopwatch on black">
</p>

**[Try the lock screens in your browser](https://xandergreer.github.io/jinsb-source/)**

A personal [jinsb](https://github.com/34306/jinsb) source (tweak repo). JavaScript tweaks only — no
modified IPA needed. Add it in jinsb's **Sources** tab:

```
https://raw.githubusercontent.com/xandergreer/jinsb-source/main/repo.json
```

## Tweaks

| | tweak | what it does |
|---|---|---|
| <img src="tweaks/LockHTMLTouch/icon.png" width="44" alt=""> | [LockHTML Touch](#lockhtml-touch) | Touch and draw on the page LockHTML Reborn shows |
| <img src="tweaks/CameraRemap/icon.png" width="44" alt=""> | [Camera Remap](#camera-remap) | Choose what the Camera Control button does |

### LockHTML Touch

LockHTML Reborn puts its page behind everything else on the lock screen, so iOS takes the touches first. This
tweak passes them on to the page. Needs **LockHTML Reborn**; swiping up still unlocks.

- **Keep the lock screen still while you draw** (on by default): swiping sideways draws instead of opening the
  camera or widgets.
- Touches on notifications, buttons and the passcode never reach the page.

Known issues:

- With that setting on, swiping up from an empty spot draws instead of showing older notifications. Start the
  swipe on a notification, or turn the setting off.
- Holding your finger still may open Apple's wallpaper editor.

### Camera Remap

Changes what a press of the Camera Control button does on iPhone 16 and 17. Pick one in the tweak's settings:

- Open Camera (default), Flashlight, Screenshot, Lock, Mute ring or Nothing
- Launch an app: enter its bundle id, such as `com.apple.mobilenotes`
- Run a Shortcut: enter its name

After a respring, open jinsb once to inject.

## LockHTML wallpapers

Interactive lock screen pages for **LockHTML Reborn**. Copy a link and paste it into the tweak's settings.

**Fluid**: glowing fluid colors on OLED black that follow your taps and drags.

```
https://xandergreer.github.io/jinsb-source/LockHTML/Fluid/
```

**Neon Cyber**: a neon particle network that reacts to your touch, with four color themes.

```
https://xandergreer.github.io/jinsb-source/LockHTML/Neoncyber/
```

**Wonderland**: a gold stopwatch. Spin the hands fast, about three times round, and the whole screen falls into a
color spiral. Tap the dial to start or stop it, and the top button to reset. Contains strong moving patterns, which
can bother people who are sensitive to them.

```
https://xandergreer.github.io/jinsb-source/LockHTML/Wonderland/
```

### How to use them

1. Install **LockHTML Reborn** from [jxyytf's source](https://github.com/JayyBG/jinsb-cooltweaks).
2. To touch and draw on the pages, also install [**LockHTML Touch**](#lockhtml-touch) from this source.
3. In LockHTML Reborn's settings, set **Show** to "Web page (URL)" and paste a link from above into
   **Web page URL**. Leave "Let it receive touches" off: LockHTML Touch does that part.
4. Tap **Inject** on jinsb's Log tab, then lock your phone.

### Fluid options

Add these to the end of the Fluid link, for example `https://xandergreer.github.io/jinsb-source/LockHTML/Fluid/?palette=aurora&drift=0`

| option | what it does |
|---|---|
| `palette=` | `spectrum`, `neon`, `aurora`, `ember` or `ice` |
| `drift=0` | stays black until you touch it |
| `clock=1` | shows the page's own clock |
| `controls=0` | hides the color and drift buttons |

### Wonderland options

| option | what it does |
|---|---|
| `palette=` | always uses `wonder`, `hearts`, `classic` or `tea`; otherwise the colors change each time |
| `auto=1` | spins by itself every 20 seconds, for when touches are off |
| `run=0` | the stopwatch waits at zero |
| `sway=1` | the watch swings on its chain |

## Repo layout

| path | what it is |
|---|---|
| `tweaks/<name>/` | one folder per tweak |
| `LockHTML/<name>/index.html` | one folder per lock screen page |
| `repo.json` | the built source that jinsb reads; don't edit it by hand |
| `source.json`, `icon.png` | the source's name, description and icon |
| `index.html`, `screenshots/` | the website and its pictures |

## Adding or changing a tweak

Each tweak is a folder in `tweaks/` with `package.json` (what the app shows + its settings) and
`tweak.js` (the tweak). After editing, rebuild the single hosted file and push:

```
python3 make_source.py . --inline repo.json
git commit -am "update" && git push
```

`make_source.py` is the official builder, copied from jinsb. The JS tweak API is documented in
jinsb's `source_template/README.md`.
