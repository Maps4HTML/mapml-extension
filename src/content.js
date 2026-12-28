/*
TODO: add when you want to remove network requests for built in version
let viewerScript = document.querySelector('script[src="https://unpkg.com/@maps4html/mapml@latest/dist/mapml.js"]');
if (viewerScript){
  viewerScript.src = chrome.runtime.getURL("/js/mapml.js");
}*/

/**
 * The map-options element, used to initialize M.options. The map scripts read
 * it once, as they run, which can be before the options are read (they can
 * only be read asynchronously) or the page is parsed (a cached script, or a
 * module script inserted by a script, runs as soon as it can). So it goes in
 * at once, empty and pending: a map script that finds it pending waits for it
 * to be filled in (fillMapOptions), and one that doesn't wait reads {}.
 * An XML document (a MapML document) gets none.
 */
const mapOptionsElem = /^(text\/html|application\/xhtml\+xml)$/.test(document.contentType) &&
  document.documentElement ? document.createElement("map-options") : null;
if (mapOptionsElem) {
  mapOptionsElem.setAttribute("pending", "");
  mapOptionsElem.textContent = "{}";
  (document.head || document.documentElement).appendChild(mapOptionsElem);
  whenHead(() => {
    if (mapOptionsElem.parentNode === document.documentElement) document.head.appendChild(mapOptionsElem);
  });
}

/**
 * Fills in the map-options element with the options, in the head, and says
 * it's no longer pending.
 */
function fillMapOptions(obj) {
  let options = obj.options || {};

  let msgs = ["lang", "cmBack", "cmForward", "cmReload", "cmToggleControls", 
    "cmCopyCoords", "cmToggleDebug", "cmCopyMapML", "cmCopyExtent", 
    "cmCopyLocation", "cmPasteLayer", "cmViewSource", "lmZoomToLayer", 
    "lmCopyLayer", "lmLayerSettings", "lmRemoveLayer", "lmZoomToExtent", 
    "lmCopyExtent", "lmExtentSettings", "lmRemoveExtent", "lmStyle",
    "lmLegend", "lmOpenInNewTab", "lcOpacity", "btnZoomIn", "btnZoomOut", "btnAttribution", "btnFullScreen", 
    "btnExitFullScreen", "btnLocTrackOn", "btnMyLocTrackOn", 
    "btnLocTrackOff", "btnLocTrackLastKnown", "btnMyLastKnownLocTrackOn",
    "btnFocusMap", "btnPrevFeature", "btnNextFeature", "btnFocusControls",
    "btnLayers", "btnClosePopup", "btnClose", "altCGLogo", "attrCG", "lcSublayers",
    "dfMap", "scaleCentimetersTo", "scaleInchesTo", "scaleMeters",
    "scaleKilometers", "scaleFeet", "scaleMiles",
    "amZoom", "amColumn", "amRow", "amMaxZoom", "amMinZoom", "amZoomedOut", 
    "amDraggedOut", "amEastBound", "amWestBound", "amNorthBound", "amSouthBound", 
    "kbdShortcuts", "kbdMovement", "kbdFeature", "kbdPanUp", "kbdPanDown", 
    "kbdPanLeft", "kbdPanRight", "kbdPanIncrement", "kbdZoom", "kbdFocusMap",
    "kbdFocusControls", "kbdPrevFeature", "kbdNextFeature", "dfLayer", "dfExtent", 
    "dfPastedLayer", "dfFeatureCaption", "popupZoom", "popupPropName", 
    "popupPropValue", "fIndexNoFeatures"
  ];

  // The map language chosen in the popup, if any, instead of the
  // browser's: its catalogue's messages, and its language tag as given.
  // A message its catalogue lacks is left out, so the map uses English's.
  const chosen = obj.mapLocale;
  options.locale = {};
  for(let msg of msgs){
    options.locale[msg] = chosen ? chosen.messages[msg] : chrome.i18n.getMessage(msg);
  }
  if (chosen) options.locale.lang = chosen.lang;

  mapOptionsElem.innerHTML = JSON.stringify(options);
  if (mapOptionsElem.parentNode !== document.head) document.head.appendChild(mapOptionsElem);
  mapOptionsElem.removeAttribute("pending");
  filled = true;
  removeMapOptions();
}

function whenHead(callback) {
  if (document.head) return callback();
  const observer = new MutationObserver(() => {
    if (document.head) {
      observer.disconnect();
      callback();
    }
  });
  observer.observe(document, { childList: true, subtree: true });
  // an XML document has no <head>
  window.addEventListener("load", () => observer.disconnect(), { once: true });
}

let filled = false;
let loaded = false;

if (mapOptionsElem) {
  chrome.storage.local.get(["options", "mapLocale"])
    .catch(() => ({}))
    .then((obj) => whenHead(() => fillMapOptions(obj)));
  window.addEventListener("load", () => {
    loaded = true;
    removeMapOptions();
  }, {once: true});
}

/**
 * Removes the map-options element after it's been used: once it's filled in
 * and the page has loaded, as the page's scripts, including those inserted by
 * scripts, have then run. In a later task, so that the map scripts waiting
 * for it to be filled in, which resume in microtasks, read it first.
 */
function removeMapOptions() {
  if (filled && loaded) setTimeout(() => mapOptionsElem.remove());
}
