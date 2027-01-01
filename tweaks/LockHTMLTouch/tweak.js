// LockHTML Touch - passes touches on the lock screen to the page of LockHTML Reborn.
//
// LockHTML Reborn puts its web view at the very back of the cover sheet. iOS has full-screen views in front of it, and
// they take every touch, whatever "Let it receive touches" says. This tweak watches the events of the lock screen's
// window, always lets iOS handle them as usual, and repeats them inside the page as pointer, touch and click events.
//
// Not passed on: the passcode (the page may come from the internet), notifications, and buttons such as the flashlight.

const WEB_TAG = 934521;                                    // the tag LockHTML Reborn gives its web view
const PRIVATE = /passcode|numberpad|keypad|keyboard|pinpad/i, BUSY = /notification.*(cell|platter|shortlook|longlook)/i;
const BEGAN = 0, MOVED = 1, STILL = 2, ENDED = 3, CANCELLED = 4, GAP = 12;      // (ms between two moves: about 60-80 a second)

// Runs in the page. kind: 0 down, 1 move, 2 up, 3 cancel; w: the width of the web view in points.
const RECEIVER = "window.__lockTouch||(window.__lockTouch=(function(){var on={};return function(k,id,x,y,w){" +
  "var s=innerWidth/w||1;x*=s;y*=s;var f=on[id];" +
  "if(k===0){f=on[id]={t:document.elementFromPoint(x,y)||document.documentElement,x:x,y:y,far:0,at:Date.now(),first:!Object.keys(on).length}}if(!f)return;" +
  "if(Math.abs(x-f.x)+Math.abs(y-f.y)>10)f.far=1;f.cx=x;f.cy=y;if(k>1)delete on[id];" +
  "var o={bubbles:true,cancelable:true,composed:true,view:window,clientX:x,clientY:y,screenX:x,screenY:y};" +
  "var p=Object.assign({pointerId:id,pointerType:'touch',isPrimary:f.first,width:20,height:20,pressure:k>1?0:.5,button:k===1?-1:0,buttons:k>1?0:1},o);" +
  "f.t.dispatchEvent(new PointerEvent(['pointerdown','pointermove','pointerup','pointercancel'][k],p));" +
  "try{var mk=function(i,q){return new Touch({identifier:+i,target:q.t,clientX:q.cx,clientY:q.cy,pageX:q.cx,pageY:q.cy})},all=Object.keys(on).map(function(i){return mk(i,on[i])});" +
  "f.t.dispatchEvent(new TouchEvent(['touchstart','touchmove','touchend','touchcancel'][k],{bubbles:true,cancelable:true,composed:true,touches:all,targetTouches:all.filter(function(q){return q.target===f.t}),changedTouches:[mk(id,f)]}))}catch(e){}" +
  "if(k===2&&!f.far&&Date.now()-f.at<700)f.t.dispatchEvent(new MouseEvent('click',o))}})());";

let on = true, passcode = false, hooked = null, seq = 0, web = null, width = 0, lastEvent = 0;
const fingers = new Map();                                 // the touches that are passed on: hash -> { id, x, y, sent }
let frozen = [];                                           // scroll views that are held still meanwhile
const said = {};
function say(key, msg) { if (said[key] !== msg) { said[key] = msg; log("LockHTML Touch:", msg); } }
function attempt(what, fn) { try { return fn(); } catch (e) { say(what, what + ": " + e); return null; } }

function coverSheet() {
  const m = cls("SBLockScreenManager").sharedInstance(), c = m ? m.coverSheetViewController() : null;
  return c ? c.viewIfLoaded() : null;
}
function shared(name, sels) { const c = cls(name); if (!c) return null; for (const s of sels) if (c.respondsToSelector_(s)) return c.call(s); return null; }
function away() {                                          // no lock screen, or the display is off
  const p = shared("SBCoverSheetPresentationManager", ["sharedInstance"]), b = shared("SBBacklightController", ["sharedInstanceForMainDisplay", "sharedInstance"]);
  return !!(p && p.respondsToSelector_("isVisible") && !p.isVisible()) || !!(b && b.respondsToSelector_("screenIsOn") && !b.screenIsOn());
}
function thaw() { const l = frozen; frozen = []; for (const v of l) attempt("scrolling", () => v.setScrollEnabled_(true)); }
function forget() {
  if (fingers.size && web) attempt("page", () => run([...fingers.values()].map(f => `__lockTouch(3,${f.id},${f.x},${f.y},${width})`).join(";")));
  fingers.clear(); thaw();
}
function run(code) { if (code && web) web.evaluateJavaScript_completionHandler_("window.__lockTouch&&(function(){" + code + "})()", null); }

// A finger comes down. Is it on the free part of the lock screen? -> the scroll views below it, or null: leave it alone.
function free(window, touch) {
  if (passcode) { say("why", "a touch was left alone: passcode"); return null; }
  const host = coverSheet(), w = host ? host.window() : null; if (!w || !w.isEqual_(window)) return null;
  const page = host.viewWithTag_(WEB_TAG); if (!page) { say("why", "no page of LockHTML Reborn on the lock screen"); return null; }
  const scrolls = [], Scroll = cls("UIScrollView"), Control = cls("UIControl");
  let v = touch.view();
  for (let i = 0; v && i < 60; i++, v = v.superview()) {
    const name = String(v.class());
    if (v.isEqual_(page)) return null;                     // it reaches the page by itself
    if (PRIVATE.test(name) || BUSY.test(name) || v.isKindOfClass_(Control)) { say("why", "a touch was left alone: " + name); return null; }
    if (v.isKindOfClass_(Scroll) && v.isScrollEnabled()) scrolls.push(v);
  }
  web = page; width = page.bounds()[2]; return scrolls;
}

// ---------------- swipe down to Search ----------------
// Two ways, since the names differ between versions of iOS: a gesture that says it is for Search is switched off before it
// sees the touch, and the object that opens Search for the lock screen does not do so. Today View keeps its own search.
const SEARCH = /search|spotlight/i, TODAY = /today|widget|spotlight|searchbar|searchfield/i;
const noSearch = () => on && pref("nosearch") === true;
let silenced = [], looked = new Map(), presenters = new Set();
function forSearch(g) {                                    // by the action and the class of its targets, as its description has them
  const key = String(g.hash()); let yes = looked.get(key); if (yes !== undefined) return yes;
  const text = String(g.description()), parts = [...text.matchAll(/action=([^,>]+),\s*target=<?\(?<?(\w+)/g)];
  yes = parts.some(p => SEARCH.test(p[1]) || SEARCH.test(p[2])); looked.set(key, yes); return yes;
}
function silence(window, touch) {
  const host = coverSheet(), w = host ? host.window() : null; if (!w || !w.isEqual_(window)) return;
  const chain = []; let v = touch.view();
  for (let i = 0; v && i < 60; i++, v = v.superview()) { const name = String(v.class()); if (TODAY.test(name) || PRIVATE.test(name)) return; chain.push(v); }
  for (const c of chain) for (const g of c.gestureRecognizers() || []) if (forSearch(g) && g.isEnabled()) { g.setEnabled_(false); silenced.push(g); say("gesture", "switched off a Search gesture on " + String(c.class())); }
}
function restoreSearch() { const l = silenced; silenced = []; looked.clear(); for (const g of l) attempt("gesture", () => g.setEnabled_(true)); }
function onLaunch(self, orig, ...args) {
  const source = args.find(a => a && typeof a === "object" && !Array.isArray(a)), from = attempt("source", () => source ? String(source.class()) : "") || "";
  if (!noSearch() || /today|widget/i.test(from)) { log("LockHTML Touch: Search opened from", from || "?"); return orig(); }
  log("LockHTML Touch: kept Search closed, asked by", from || "?");       // (no orig(): it does not open)
}
function findPresenter() {
  const names = ["SBCoverSheetSpotlightPresenter", "SBDashBoardSpotlightPresenter"], c = cls("SBLockScreenManager").sharedInstance().coverSheetViewController();
  if (c && c.respondsToSelector_("spotlightPresenter")) { const p = c.spotlightPresenter(); if (p) names.unshift(String(p.class())); }
  for (const name of names) {
    if (presenters.has(name) || !cls(name)) continue; presenters.add(name);
    const found = [];
    for (const line of String(cls(name)._shortMethodDescription()).split("\n")) {
      const m = /^\s*-\s*\(void\)\s*([^;]+);/.exec(line); if (!m) continue;
      const sel = m[1].includes(":") ? (m[1].match(/\w+:/g) || []).join("") : m[1].trim();
      if (/^_?(launch|present|show)\w*(spotlight|search)/i.test(sel)) found.push(sel);
    }
    for (const sel of found) hook(name, sel, onLaunch);
    log("LockHTML Touch: Search is opened by", name, found.join(" ") || "(no method found)");
  }
  if (!presenters.size) say("presenter", "what opens Search was not found");
}

function watch(window, event) {
  if (Number(event.type()) !== 0) return "";               // 0: touches
  const set = event.touchesForWindow_(window); if (!set) return "";
  const now = Date.now(), out = []; lastEvent = now;
  for (const t of set.allObjects()) {
    const phase = Number(t.phase()); if (phase === STILL || (phase !== BEGAN && !fingers.size)) continue;
    const key = String(t.hash()); let f = fingers.get(key);
    if (phase === BEGAN) {
      if (noSearch()) attempt("search gesture", () => silence(window, t));
      const scrolls = free(window, t); if (!scrolls) continue;
      const [x, y] = t.locationInView_(web); f = { id: 100 + (++seq % 1000), x, y, sent: now }; fingers.set(key, f);
      // Not from the bottom edge: that is the swipe that unlocks.
      if (pref("still") !== false && y < web.bounds()[3] - 70) for (const s of scrolls) { s.setScrollEnabled_(false); frozen.push(s); }
      out.push(`__lockTouch(0,${f.id},${x},${y},${width})`); say("first", "passing touches to the page"); continue;
    }
    if (!f) continue;
    if (passcode) { out.push(`__lockTouch(3,${f.id},${f.x},${f.y},${width})`); fingers.delete(key); continue; }
    if (phase === MOVED && now - f.sent < GAP) continue;
    const [x, y] = t.locationInView_(web); f.x = x; f.y = y; f.sent = now;
    out.push(`__lockTouch(${phase === MOVED ? 1 : phase === ENDED ? 2 : 3},${f.id},${x},${y},${width})`);
    if (phase !== MOVED) fingers.delete(key);
  }
  return out.join(";");
}

function onEvent(self, orig, event) {
  let code = ""; if (on && event) code = attempt("touch", () => watch(self, event)) || "";
  orig();                                                  // iOS always gets the event
  if (code) attempt("page", () => { if (code.startsWith("__lockTouch(0") || code.includes(";__lockTouch(0")) web.evaluateJavaScript_completionHandler_(RECEIVER, null); run(code); });
  if (!fingers.size && frozen.length) thaw();
}

// The passcode comes up on the same screen.
for (const c of ["SBDashBoardLockScreenEnvironment", "SBLockScreenViewControllerBase"])
  hook(c, "setPasscodeLockVisible:intent:ignoringPreflightRequirementsForPresentation:animated:completion:", (self, orig, visible) => { passcode = !!visible; if (passcode) forget(); orig(); });

function tick() {
  if (!on) return;
  if (!hooked) attempt("window", () => {                   // the lock screen has a window only while it is there
    const host = coverSheet(), w = host ? host.window() : null; if (!w) return;
    const name = String(w.class()); if (hook(name, "sendEvent:", onEvent) !== false) { hooked = name; log("LockHTML Touch: watching", name); } else say("window", "cannot watch " + name);
  });
  if ((fingers.size || frozen.length) && Date.now() - lastEvent > 5000) forget();       // an end that never came
  if (noSearch() && !presenters.size) attempt("presenter", findPresenter);
  if ((passcode || looked.size) && attempt("display", away)) { passcode = false; looked.clear(); }
}

log("LockHTML Touch 1.1: start on", device.model, "iOS", device.system);
tick(); every(1, tick);
onPrefs(() => { if (pref("still") === false) thaw(); if (noSearch()) attempt("presenter", findPresenter); else restoreSearch(); });
onSwitch(state => { on = !!state; if (!on) { forget(); restoreSearch(); } });
