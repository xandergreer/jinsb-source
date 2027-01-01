# Arctic's jinsb tweaks

A personal [jinsb](https://github.com/34306/jinsb) source (tweak repo). JavaScript tweaks only — no
modified IPA needed. Add it in jinsb's **Sources** tab:

```
https://raw.githubusercontent.com/xandergreer/jinsb-source/main/repo.json
```

## Tweaks

| tweak | what it does |
|---|---|
| Camera Remap | Remap the Camera Control button (iPhone 16/17): a press runs your choice — launch an app, run a Shortcut, flashlight, screenshot, lock, mute — instead of opening the Camera. Configure it in the tweak's settings. |
| LockHTML Touch | Lets you touch and draw on the page LockHTML Reborn shows on the lock screen. Needs LockHTML Reborn. Swiping up still unlocks; notifications, buttons and the passcode are left alone. |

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

### How to use them

1. Install **LockHTML Reborn** from [jxyytf's source](https://github.com/JayyBG/jinsb-cooltweaks).
2. To touch and draw on the pages, also install **LockHTML Touch** from this source.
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

## Adding or changing a tweak

Each tweak is a folder in `tweaks/` with `package.json` (what the app shows + its settings) and
`tweak.js` (the tweak). After editing, rebuild the single hosted file and push:

```
python3 make_source.py . --inline repo.json
git commit -am "update" && git push
```

`make_source.py` is the official builder, copied from jinsb. The JS tweak API is documented in
jinsb's `source_template/README.md`.
