/*
TODO: add when you want to remove network requests for built in version
let viewerScript = document.querySelector('script[src="https://unpkg.com/@maps4html/mapml@latest/dist/mapml.js"]');
if (viewerScript){
  viewerScript.src = chrome.runtime.getURL("/js/mapml.js");
}*/

/**
 * Appends the map-options element to the documents head, used to initialize M.options.
 * The map scripts read it once, as they run, which can be before the page is
 * parsed (a module script inserted by a script runs as soon as it loads), so
 * it goes in as soon as the options are read and there is a <head>.
 */
function appendMapOptions(obj) {
  let mapOptionsElem = document.createElement("map-options");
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
  document.head.appendChild(mapOptionsElem);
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

chrome.storage.local.get(["options", "mapLocale"]).then((obj) => whenHead(() => appendMapOptions(obj)));

/**
 * Removes the map-options element from the document head after it's been used:
 * once the page has loaded, as the page's scripts, including those inserted
 * by scripts, have then run
 */
window.addEventListener("load", () => {
  if(!document.head) return;
  let mapOptions = document.head.querySelector("map-options");
  if (mapOptions) document.head.removeChild(mapOptions);
}, {once: true});
