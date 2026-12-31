// Camera Remap — a press of the Camera Control button (iPhone 16 / 17) does what you choose
// instead of opening the Camera.
//
// On iPhone 16/17 the Camera Control button is -[SBCaptureHardwareButton]. Its gesture recognizer
// calls _captureButtonGestureRecognizerAction: with a state: 1 = pressed down, 3 = released (a
// click), 4 = cancelled. SpringBoard launches the Camera on release. We hook that method: when the
// button is mapped to something else we swallow the down and, on release, run the chosen action and
// skip the original, so the Camera never opens.
//
// Older camera-button devices use -[SBCameraHardwareButton _launchCameraIfReady]; we hook that too
// as a fallback. Both hooks are skipped cleanly (no crash) if the class/method is absent.

var CAPTURE = "SBCaptureHardwareButton";   // iPhone 16 / 17 Camera Control
var CAMERA  = "SBCameraHardwareButton";    // older camera-button path (fallback)
var on = true;

function action() { return String(pref("action") || "Open Camera (default)"); }
function active() { return on && action() !== "Open Camera (default)"; }

// Perform the chosen action. All plain SpringBoard message sends (same set as RealActionButton),
// wrapped so a bad app id / shortcut name can never take SpringBoard down.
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

// Primary: the Camera Control button on iPhone 16/17.
hook(CAPTURE, "_captureButtonGestureRecognizerAction:", function (self, orig, recognizer) {
  if (!active()) return orig(recognizer);
  var st;
  try { st = recognizer.state(); } catch (e) { return orig(recognizer); }
  if (st === 1) return;            // swallow button-down (no viewfinder / prepare)
  if (st === 3) { fire(); return; } // released: our action, and the Camera never launches
  return orig(recognizer);         // cancelled (4) etc.: let SpringBoard clean up
});

// Fallback: older devices whose camera button funnels through _launchCameraIfReady.
hook(CAMERA, "_launchCameraIfReady", function (self, orig) {
  if (!active()) return orig();
  fire();
  // no orig() -> the Camera does not open
});

onSwitch(function (state) { on = state; });

// One-time diagnostic, so we can see which button class is present on this device.
(function () {
  log("[CameraRemap] loaded — capture:" + (cls(CAPTURE) ? "yes" : "no") +
      " camera:" + (cls(CAMERA) ? "yes" : "no") +
      " | action=" + action() + " | " + device.model + " " + device.system);
})();
