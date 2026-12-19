let options = {};

/**
 * Saves the options to storage
 */
function saveOptions() {
  chrome.runtime.sendMessage({type: 'options', options});
  chrome.storage.local.set({
    options: options
  });
}

/**
 * Loads the users options from storage and sets it to the global (global to this file) options object
 * it also updates the respective elements to reflect the current state
 */
function loadOptions() {
  chrome.storage.local.get("options", function (o) {
    options = o.options || {
      announceMovement: true,
      announceScale: 'metric',
      featureIndexOverlayOption: false,
      renderMap: false,
      defaultExtCoor: 'pcrs',
      defaultLocCoor: 'gcrs',
      contentPreference: []
    };
    for (let name in options) {
      let elem = document.getElementById(name);
      if (elem) {
        switch (typeof options[name]) {
          case "boolean":
            elem.checked = options[name];
            break;
          case "string":
            Array.from(elem.children).forEach(el => el.value === options[name]? 
                                              el.selected = true : el.selected = false);
            break;
          case "object":
            if (Array.isArray(options[name])) {
              Array.from(elem.children).forEach(o => {
                if (options[name].includes(o.value)) {
                  o.defaultSelected = true;
                }
              });
            }
            break;
        }
      }
    }
  });
}

/**
 * Handles checkbox changes, changes are then reflected in the users options in storage
 * @param e - Event object
 */
function handleCheckboxChange(e) {
  let option = e.target.id;
  options[option] = e.target.checked;
  console.log(options);
  saveOptions();
}

function handleDropdownChange(e) {
  let option = e.target.id;
  if (option === 'contentPreference') {
    options[option] = Array.from(e.target.children).filter(el => el.selected).map( el => el.value);
  } else {
    options[option] = Array.from(e.target.children).find(el => el.selected).value;
  }
  saveOptions();
}

// You cannot call a function directly from popup.html, you need to attach a listener in the accompanying JS file

// The languages the extension has messages for (_locales/)
const CATALOGUES = ['en', 'fr', 'ja', 'sv', 'uk'];
// A BCP 47 language tag, loosely: a language, then subtags
const LANGUAGE_TAG = /^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/;

/**
 * The map language chosen instead of the browser's: content.js injects it,
 * and the messages of its catalogue (its primary language's, else English's)
 * in place of the browser's. Stored apart from the other options, which
 * content.js copies into <map-options> as they are.
 * @param {string} lang - a language tag, or '' for the browser's language
 */
async function saveMapLanguage(lang) {
  if (!lang) {
    await chrome.storage.local.remove('mapLocale');
  } else {
    const primary = lang.split('-')[0].toLowerCase();
    const catalogue = CATALOGUES.includes(primary) ? primary : 'en';
    const response = await fetch(chrome.runtime.getURL(`_locales/${catalogue}/messages.json`));
    const raw = await response.json();
    const messages = {};
    for (const key in raw) messages[key] = raw[key].message;
    await chrome.storage.local.set({ mapLocale: { lang, messages } });
  }
  // content.js only runs once options have been saved
  saveOptions();
  reloadActiveTab();
}

function reloadActiveTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id !== undefined) chrome.tabs.reload(tabs[0].id);
  });
}

function loadMapLanguage() {
  chrome.storage.local.get('mapLocale', ({ mapLocale }) => {
    const lang = mapLocale?.lang || '';
    const select = document.getElementById('mapLanguage');
    const listed = Array.from(select.options).some((o) => o.value === lang && lang !== 'other');
    select.value = listed ? lang : 'other';
    document.getElementById('mapLanguageTag').value = listed ? '' : lang;
    document.getElementById('mapLanguageOther').hidden = listed;
  });
}

function handleMapLanguageChange(e) {
  const other = e.target.value === 'other';
  document.getElementById('mapLanguageOther').hidden = !other;
  if (other) {
    document.getElementById('mapLanguageTag').focus();
  } else {
    saveMapLanguage(e.target.value);
  }
}

function handleMapLanguageTagChange(e) {
  const tag = e.target.value.trim();
  const valid = LANGUAGE_TAG.test(tag);
  e.target.classList.toggle('is-invalid', !valid);
  e.target.setAttribute('aria-invalid', String(!valid));
  if (valid) saveMapLanguage(tag);
}

/**
 * Attaches event handlers to the user inputs (i.e. checkboxes), and initializes the options
 */
document.addEventListener("DOMContentLoaded", () => {
  loadOptions();
  loadMapLanguage();
  document.getElementById("mapLanguage").addEventListener("change", handleMapLanguageChange);
  document.getElementById("mapLanguageTag").addEventListener("change", handleMapLanguageTagChange);
  document.getElementById("announceMovement").addEventListener("change", handleCheckboxChange);
  document.getElementById("announceScale").addEventListener("change", handleDropdownChange);
  document.getElementById("featureIndexOverlayOption").addEventListener("change", handleCheckboxChange);
  document.getElementById("renderMap").addEventListener("change", handleCheckboxChange);
  document.getElementById("defaultExtCoor").addEventListener("change", handleDropdownChange);
  document.getElementById("defaultLocCoor").addEventListener("change", handleDropdownChange);
  document.getElementById('contentPreference').addEventListener("change", handleDropdownChange);
});

