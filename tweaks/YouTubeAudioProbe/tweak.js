// YouTube Audio Probe (jinsb app tweak) — READ-ONLY.
// Finds which audio class YouTube actually drives on this build so we know the real hook point.
// It changes NO audio: every hook runs the original untouched and only logs the first time a
// selector fires. Only plain-Objective-C classes are hooked (no AVAudioEngine / AVAudioPlayerNode
// Swift-interop, which crashed at inject in earlier tests).
//
// Read it from the Apps tab: pick YouTube, tap Inject, play a video ~10 s, then read the Log tab.
//   "classes present: ..."  — which candidate classes exist in the process (always-present system
//                             classes; presence alone proves nothing).
//   "CALL  <Class> <sel>"    — that selector actually fired during playback => that class is on
//                             YouTube's audio path, and <sel> is a candidate hook point for a
//                             native build. If NO audio-render CALL appears while a video plays,
//                             YouTube decodes on a C-level path (CoreAudio/AudioToolbox) that an
//                             Objective-C hook — and so a jinsb JS tweak — cannot reach.

function L(m){ log("[YTProbe] " + m); }

var candidates = [
  "AVPlayer", "AVQueuePlayer", "AVPlayerItem", "AVPlayerLayer", "AVAudioPlayer",
  "AVSampleBufferAudioRenderer", "AVSampleBufferRenderSynchronizer",
  "AVSampleBufferVideoRenderer", "AVSampleBufferDisplayLayer",
  "AVAudioEngine", "AVAudioMixerNode", "AVAudioPlayerNode", "AVAudioUnitEQ",
  "AVAudioSession", "MPVolumeView"
];
var present = [];
for (var i = 0; i < candidates.length; i++) {
  try { if (cls(candidates[i])) present.push(candidates[i]); } catch (e) {}
}
L("classes present: " + (present.join(", ") || "none"));

var fired = {};
function watch(c, s) {
  try {
    if (!cls(c)) return;
    hook(c, s, function (self, orig) {
      var k = c + " " + s;
      if (!fired[k]) { fired[k] = 1; L("CALL  " + k); }
      try { return orig.apply(null, Array.prototype.slice.call(arguments, 2)); }
      catch (e) { return; }
    });
    L("watch " + c + " " + s);
  } catch (e) { L("skip " + c + " " + s + ": " + String(e)); }
}

// Plain-ObjC volume / playback selectors only. These never change behaviour here — they just report.
watch("AVSampleBufferAudioRenderer", "setVolume:");   // the prime suspect for a custom video player
watch("AVSampleBufferAudioRenderer", "setMuted:");
watch("AVSampleBufferRenderSynchronizer", "setRate:");
watch("AVSampleBufferRenderSynchronizer", "addRenderer:");
watch("AVPlayer", "setVolume:");
watch("AVPlayer", "play");
watch("AVPlayer", "setRate:");
watch("AVQueuePlayer", "play");
watch("AVAudioPlayer", "setVolume:");
watch("AVAudioPlayer", "play");

L("ready v1.0 — play a video ~10 s, then read the [YTProbe] CALL lines | " + device.model + " " + device.system);
