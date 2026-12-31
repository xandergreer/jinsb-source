// App Volume (jinsb app tweak) — holds THIS app's own AVFoundation player at the % you set.
// Run it from the Apps tab: pick the app, tap Inject. It lasts until the app is closed; re-inject
// after a relaunch. This is in-process scaling of the app's AVFoundation players — iOS has no
// OS-level per-app gain. It only affects audio the app renders in its own process through the
// plain Objective-C AVFoundation players (AVPlayer / AVAudioPlayer). Audio rendered by a system
// daemon (e.g. parts of Apple Music) or via raw CoreAudio / WebRTC is not reachable from here.
//
// v1.2: some apps (YouTube) never call setVolume: at all — they leave the player at 1.0 — so a
// multiply-on-set hook has nothing to catch. This version ALSO force-sets the player volume when
// playback starts or changes: it hooks -[AVPlayer play] / setRate: / replaceCurrentItemWithPlayerItem:
// and -[AVAudioPlayer play] / prepareToPlay, and after the original call pushes volume = level onto
// that player. Those hooks double as a probe: jinsb logs "first call of -[AVPlayer play]" etc., so
// the log shows whether the app even drives AVPlayer. Every hook is fail-open and reentrancy-guarded,
// so a bad call never crashes the app — it just passes the original through. Only plain-ObjC classes
// are hooked (no AVAudioEngine Swift-interop, which crashed at inject in v1.0).

function clampPct(v){ v = Number(v); if (!(v >= 0)) v = 100; if (v > 100) v = 100; return Math.round(v); }

var level = clampPct(pref("level"));   // 0..100
var scale = level / 100;
var on = true;
var seen = [];                          // AVPlayer/AVAudioPlayer objects we've touched (capped)
var busy = false;                       // reentrancy guard around our own setVolume: calls

function eff(){ return on ? scale : 1; }

function remember(obj){
  for (var i=0;i<seen.length;i++) if (seen[i] === obj) return;
  seen.push(obj);
  if (seen.length > 24) seen.shift();
}

// Push the current effective volume straight onto a player, bypassing our multiply hook (busy=true),
// so the player's output level becomes exactly `eff()` regardless of what the app set (or didn't).
function force(obj){
  try {
    busy = true;
    obj.call("setVolume:", eff());
    busy = false;
  } catch(e){ busy = false; }
}

// setVolume: — for apps that DO set volume: treat the incoming value as the app's intended base and
// pass base*scale. Guarded so our own force() calls above go through untouched.
function scaler(self, orig, v){
  try {
    if (busy) return orig(v);
    var base = Number(v);
    if (!(base >= 0)) return orig(v);
    remember(self);
    busy = true;
    var r = orig(base * eff());
    busy = false;
    return r;
  } catch(e){
    busy = false;
    try { return orig(v); } catch(e2){ return; }
  }
}

// play / setRate: / replaceCurrentItemWithPlayerItem: / prepareToPlay — run the original first, then
// force our level onto the player. This is what actually lowers apps that never call setVolume:.
function forcer(self, orig){
  var r;
  try { r = orig.apply(null, Array.prototype.slice.call(arguments, 2)); }
  catch(e){ r = undefined; }
  try { remember(self); force(self); } catch(e){}
  return r;
}

function tryHook(clsName, sel, fn, tag){
  if (!cls(clsName)) return null;
  try { hook(clsName, sel, fn); return tag || (clsName + "." + sel.replace(/:/g,"")); }
  catch(e){ log("[AppVol] hook fail", clsName, sel, String(e)); return null; }
}

var hooked = [];
function add(r){ if (r) hooked.push(r); }

// Multiply-on-set (apps that set volume themselves).
add(tryHook("AVPlayer","setVolume:", scaler));
add(tryHook("AVAudioPlayer","setVolume:", scaler));
// Force-on-play (apps that never set volume — and the AVPlayer-usage probe).
add(tryHook("AVPlayer","play", forcer));
add(tryHook("AVPlayer","setRate:", forcer));
add(tryHook("AVPlayer","replaceCurrentItemWithPlayerItem:", forcer));
add(tryHook("AVAudioPlayer","play", forcer));
add(tryHook("AVAudioPlayer","prepareToPlay", forcer));

function reapply(){ for (var i=0;i<seen.length;i++){ try { force(seen[i]); } catch(e){} } }

onPrefs(function(){ level = clampPct(pref("level")); scale = level/100; reapply(); });
onSwitch(function(s){ on = s; reapply(); });

log("[AppVol] v1.2 level " + level + "% | hooks: " + (hooked.join(", ") || "NONE") +
    " | present AVPlayer:" + (cls("AVPlayer")?"y":"n") +
    " AVAudioPlayer:" + (cls("AVAudioPlayer")?"y":"n") +
    " | " + device.model + " " + device.system);
