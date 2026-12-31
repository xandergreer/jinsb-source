// Camera Remap — a press of the Camera Control button (iPhone 16 / 17) does what you choose
// instead of opening the Camera.
//
// How it works: SpringBoard routes every camera-button launch through
// -[SBCameraHardwareButton _launchCameraIfReady]. We hook that one method. When the button is
// mapped to something other than the Camera, we run that action and skip the original call, so
// the Camera never opens. Mirrors how RealActionButton remaps the Action button.
//
// Built from the iOS 26.1 SpringBoard (iPhone 17 family). If iOS 27 renamed the class or method,
// the load line below logs it and nothing is hooked (no crash) — send me that log and I'll adjust.

var BTN = "SBCameraHardwareButton";
var on = true;

function action() { return String(pref("action") || "Open Camera (default)"); }

// Perform the chosen action. All of these are plain SpringBoard message sends (same set as
// RealActionButton). Wrapped so a bad app id / shortcut name can never take SpringBoard down.
function fire() {
  var app = cls("UIApplication").sharedApplication();
  var a = action();
  try {
    if (a === "Launch an app") {
      var id = String(pref("appid") || "").trim();
      if (id.length) app.launchApplicationWithIdentifier_suspended_(id, false);
    } else if (a === "Run a Shortcut") {
      var name = String(pref("shortcut") || "").trim();
      if (name.length) {
        var url = cls("NSURL").URLWithString_("shortcuts://run-shortcut?name=" + encodeURIComponent(name));
        if (url) app.openURL_options_completionHandler_(url, {}, null);
      }
    } else if (a === "Flashlight") {
      var fc = cls("SBUIFlashlightController").sharedInstance();
      if (fc) fc.setLevel_(fc.level() ? 0 : 4);
    } else if (a === "Screenshot") {
      app.takeScreenshot();
    } else if (a === "Lock") {
      app._simulateLockButtonPress();
    } else if (a === "Mute ring") {
      var r = app.ringerControl();
      if (r) r.setRingerMuted_withFeedback_reason_clientType_(!r._accessibilityIsRingerMuted(), true, "CameraRemap", 0);
    }
    // "Nothing" -> swallow the press.  "Open Camera (default)" never reaches fire().
  } catch (e) { log("[CameraRemap] action error:", String(e)); }
}

// Mirror SpringBoard's own gate so we act at exactly the moment the Camera would have launched,
// not on the intermediate calls where it would no-op. If the getters aren't present (e.g. a
// different iOS build), treat it as ready and act on entry.
function ready(self) {
  try {
    var s = self.shouldLaunchCameraCondition();
    var l = self.longPressCondition();
    if (!s || !l) return true;
    return !!s.isMet() && !!l.isMet();
  } catch (e) { return true; }
}

hook(BTN, "_launchCameraIfReady", function(self, orig) {
  if (!on) return orig();                              // tweak switched off
  if (action() === "Open Camera (default)") return orig();  // leave stock behavior
  try {
    if (!ready(self)) return orig();                   // not a real launch yet; let it no-op
  } catch (e) { return orig(); }
  fire();                                               // our action instead of the Camera
  // no orig() -> the Camera does not open
});

onSwitch(function(state) { on = state; });

// One-time diagnostic, so we can confirm the class/method on the actual device.
(function () {
  var c = cls(BTN);
  log("[CameraRemap] loaded — class " + BTN + " " + (c ? "present" : "MISSING") +
      " | action=" + action() + " | " + device.model + " " + device.system);
})();
