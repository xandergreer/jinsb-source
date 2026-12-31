// App Volume (jinsb app tweak) — scales THIS app's own audio-player volume to the % you set.
// Run it from the Apps tab: pick the app, tap Inject. It lasts until the app is closed; re-inject
// after a relaunch. This is in-process scaling of the app's AVFoundation players — iOS has no
// OS-level per-app gain. It only affects audio the app renders in its own process through the
// plain Objective-C AVFoundation players (AVPlayer / AVAudioPlayer). Audio rendered by a system
// daemon (e.g. parts of Apple Music) or via raw CoreAudio / WebRTC is not reachable from here.
//
// v1.1: hooks ONLY the two plain-ObjC players. The earlier AVAudioEngine hooks
// (AVAudioMixerNode / AVAudioPlayerNode) are Swift-interop classes; swizzling them at inject time
// crashed the app, and video/music apps don't use them. Each hook is fail-open and guarded against
// reentrancy, so a bad call can never crash the app — it just passes the original volume through.

function clampPct(v){ v = Number(v); if (!(v >= 0)) v = 100; if (v > 100) v = 100; return Math.round(v); }

var level = clampPct(pref("level"));   // 0..100
var scale = level / 100;
var on = true;
var seen = [];                          // {obj, base, sel} of players we've scaled (capped)
var busy = false;                       // reentrancy guard

function eff(){ return on ? scale : 1; }

function track(obj, base, sel){
  seen.push({ obj: obj, base: base, sel: sel });
  if (seen.length > 24) seen.shift();
}

// Treat each incoming volume as the app's intended "base", remember it, pass through base*scale.
// Fail-open: any error (or reentry) just forwards the original value, never throws into the app.
function scaler(sel){
  return function(self, orig, v){
    try {
      if (busy) return orig(v);
      var base = Number(v);
      if (!(base >= 0)) return orig(v);
      track(self, base, sel);
      busy = true;
      var r = orig(base * eff());
      busy = false;
      return r;
    } catch(e){
      busy = false;
      try { return orig(v); } catch(e2){ return; }
    }
  };
}

function hookVol(clsName, sel){
  if (!cls(clsName)) return null;
  try { hook(clsName, sel, scaler(sel)); return clsName + "." + sel.replace(":",""); }
  catch(e){ log("[AppVol] hook fail", clsName, sel, String(e)); return null; }
}

var hooked = [];
[["AVPlayer","setVolume:"],
 ["AVAudioPlayer","setVolume:"]].forEach(function(h){
  var r = hookVol(h[0], h[1]); if (r) hooked.push(r);
});

// Re-apply the current scale to everything we've already scaled (slider moved / toggled).
function reapply(){
  for (var i=0;i<seen.length;i++){
    var e = seen[i];
    try { e.obj.call(e.sel, e.base); } catch(err){}
  }
}

onPrefs(function(){ level = clampPct(pref("level")); scale = level/100; reapply(); });
onSwitch(function(s){ on = s; reapply(); });

// Probe: which plain-ObjC AVFoundation players exist in this app. When you play something, the
// app's audio path shows itself in jinsb's "first call of -[AVPlayer setVolume:]" lines.
log("[AppVol] v1.1 level " + level + "% | hooks: " + (hooked.join(", ") || "NONE") +
    " | present AVPlayer:" + (cls("AVPlayer")?"y":"n") +
    " AVAudioPlayer:" + (cls("AVAudioPlayer")?"y":"n") +
    " | " + device.model + " " + device.system);
