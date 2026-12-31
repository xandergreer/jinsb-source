// App Volume (jinsb app tweak) — scales THIS app's own audio-player volume to the % you set.
// Run it from the Apps tab: pick the app, tap Inject. It lasts until the app is closed; re-inject
// after a relaunch. This is in-process scaling of the app's AVFoundation players — iOS has no
// OS-level per-app gain. It only affects audio the app renders in its own process through
// AVFoundation (AVPlayer / AVAudioPlayer / AVAudioEngine mixer nodes). Audio rendered by a system
// daemon (e.g. parts of Apple Music) or via raw CoreAudio / WebRTC is not reachable from here.

function clampPct(v){ v = Number(v); if (!(v >= 0)) v = 100; if (v > 100) v = 100; return Math.round(v); }

var level = clampPct(pref("level"));   // 0..100
var scale = level / 100;
var on = true;
var seen = [];                          // {obj, base, sel} of players we've scaled (capped)

function eff(){ return on ? scale : 1; }

function track(obj, base, sel){
  seen.push({ obj: obj, base: base, sel: sel });
  if (seen.length > 24) seen.shift();
}

// Treat each incoming volume as the app's intended "base", remember it, pass through base*scale.
// Re-applying later calls the same setter with the stored base, which re-enters here and
// re-scales correctly — no double-scaling, no reentrancy guard needed.
function scaler(sel){
  return function(self, orig, v){
    var base = Number(v);
    if (!(base >= 0)) return orig(v);
    track(self, base, sel);
    return orig(base * eff());
  };
}

function hookVol(clsName, sel){
  if (!cls(clsName)) return null;
  try { hook(clsName, sel, scaler(sel)); return clsName + "." + sel.replace(":",""); }
  catch(e){ log("[AppVol] hook fail", clsName, sel, String(e)); return null; }
}

var hooked = [];
[["AVPlayer","setVolume:"],
 ["AVAudioPlayer","setVolume:"],
 ["AVAudioMixerNode","setOutputVolume:"],
 ["AVAudioPlayerNode","setVolume:"]].forEach(function(h){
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

// Probe: which AVFoundation audio classes exist in this app. The app's audio path then shows
// itself in jinsb's "first call of -[AVPlayer setVolume:]" lines when you play something.
log("[AppVol] level " + level + "% | hooks: " + (hooked.join(", ") || "NONE") +
    " | present AVPlayer:" + (cls("AVPlayer")?"y":"n") +
    " AVAudioPlayer:" + (cls("AVAudioPlayer")?"y":"n") +
    " AVAudioEngine:" + (cls("AVAudioEngine")?"y":"n") +
    " | " + device.model + " " + device.system);
