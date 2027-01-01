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
|

## LockHTML wallpapers
| name | about | URL
|---|---|---|
| Neon Cyber | Cool Neon cyber style interactive lockscreen | https://xandergreer.github.io/jinsb-source/LockHTML/Neoncyber/ |
| Fluid | Glowing fluid colors on OLED black that follow your taps and drags | https://xandergreer.github.io/jinsb-source/LockHTML/Fluid/ |
|

## Adding or changing a tweak

Each tweak is a folder in `tweaks/` with `package.json` (what the app shows + its settings) and
`tweak.js` (the tweak). After editing, rebuild the single hosted file and push:

```
python3 make_source.py . --inline repo.json
git commit -am "update" && git push
```

`make_source.py` is the official builder, copied from jinsb. The JS tweak API is documented in
jinsb's `source_template/README.md`.
