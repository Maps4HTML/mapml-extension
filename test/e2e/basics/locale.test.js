import { test, expect, chromium } from '@playwright/test';
import path from 'path';
import fs from 'fs';

test.describe("Locale Tests", () => {
  let page;
  let context;
  test.beforeAll(async () => {
    context = await chromium.launchPersistentContext('');
    page = context.pages().find((page) => page.url() === 'about:blank') || await context.newPage();
    await page.goto("test/e2e/basics/locale.html");
  });

  test.afterAll(async () => {
    await context.close();
  });

  test("UI button titles", async () => {
    let zoomInTitle = await page.$eval(
      "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.leaflet-control-zoom.leaflet-bar.leaflet-control > a.leaflet-control-zoom-in",
      (tile) => tile.title
    );

    let zoomOutTitle = await page.$eval(
      "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.leaflet-control-zoom.leaflet-bar.leaflet-control > a.leaflet-control-zoom-out",
      (tile) => tile.title
    );

    let reloadTitle = await page.$eval(
      "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.mapml-reload-button.leaflet-bar.leaflet-control > button",
      (tile) => tile.title
    );

    let fullScreenTitle = await page.$eval(
      "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.leaflet-control-fullscreen.leaflet-bar.leaflet-control > a",
      (tile) => tile.title
    );

    expect(zoomInTitle).toBe("Zoom in");
    expect(zoomOutTitle).toBe("Zoom out");
    expect(reloadTitle).toBe("Reload");
    expect(fullScreenTitle).toBe("View fullscreen");
  });
});

test.describe("Other Locale Tests", () => {
  let svContext, svPage;
  test.beforeAll(async () => {
    let pathToExtension = path.join(__dirname, '../../../src/');
    // update to swedish because en and fr locales are 'forced' by the lang attribute
    svContext = await chromium.launchPersistentContext("",{locale: 'sv',
      headless: false,
      slowMo: 50,
      args: [
        '--lang=sv',
        `--disable-extensions-except=${pathToExtension}`,
        `--load-extension=${pathToExtension}`
      ]
    });
    let [background] = svContext.serviceWorkers();
    if (!background)
        background = await svContext.waitForEvent("serviceworker");
    const id = background.url().split("/")[2];
    let newPage = await svContext.newPage();
    await newPage.goto('chrome-extension://' + id +'/popup.html', {waitUntil: "load"});
    svPage = await svContext.newPage();
    await svPage.goto("test/e2e/basics/locale.html", {waitUntil: "load"});
  });

  test.afterAll(async () => {
    await svContext.close();
  });

  test("UI button titles", async () => {
    let reloadTitle = await svPage.$eval(
      "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.mapml-reload-button.leaflet-bar.leaflet-control > button",
      (tile) => tile.title
    );
    
    expect(reloadTitle).toBe("Läs In Igen");
  });
});

// The popup's "Map language" stands in for the browser's language: the
// extension injects the chosen language's messages, and its tag as the
// locale's lang (which maps choose <map-link hreflang> alternatives by).
test.describe("Map language chosen in the popup", () => {
  let context, background, popup, page;
  const RELOAD = "xpath=//html/body/mapml-viewer >> css=div > div.leaflet-control-container > div.leaflet-top.leaflet-left > div.mapml-reload-button.leaflet-bar.leaflet-control > button";
  const message = (lang, key) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, `../../../src/_locales/${lang}/messages.json`), 'utf-8'))[key].message;

  test.beforeAll(async () => {
    context = await chromium.launchPersistentContext('', { locale: 'en-US' });
    [background] = context.serviceWorkers();
    if (!background)
      background = await context.waitForEvent("serviceworker");
    const id = background.url().split("/")[2];
    popup = await context.newPage();
    await popup.goto('chrome-extension://' + id + '/popup.html', { waitUntil: "load" });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  // what is stored; read from the service worker, as the popup reloads the
  // active tab, which here is the popup itself
  const storedLang = () =>
    background.evaluate(() => chrome.storage.local.get("mapLocale").then((o) => o.mapLocale?.lang));

  // the locale the map was given, once the choice is stored
  async function chooseAndLoad(value, tag) {
    await popup.bringToFront();
    await popup.selectOption("#mapLanguage", value);
    if (tag) {
      await popup.fill("#mapLanguageTag", tag);
      await popup.press("#mapLanguageTag", "Tab");
    }
    await expect
      .poll(storedLang)
      .toBe(tag || value || undefined);
    await page.goto("test/e2e/basics/locale.html", { waitUntil: "load" });
    await page.waitForTimeout(500);
    return {
      lang: await page.evaluate(() => M.options.locale.lang),
      reload: await page.$eval(RELOAD, (button) => button.title)
    };
  }

  test("A listed language", async () => {
    expect(await chooseAndLoad("sv")).toEqual({
      lang: "sv",
      reload: message("sv", "cmReload")
    });
  });

  test("Another language tag takes its primary language's messages", async () => {
    expect(await chooseAndLoad("other", "fr-CA")).toEqual({
      lang: "fr-CA",
      reload: message("fr", "cmReload")
    });
  });

  test("A language the extension has no messages for is in English", async () => {
    expect(await chooseAndLoad("other", "de")).toEqual({
      lang: "de",
      reload: message("en", "cmReload")
    });
  });

  test("An invalid language tag isn't saved", async () => {
    await chooseAndLoad("other", "de");
    await popup.fill("#mapLanguageTag", "not a tag!");
    await popup.press("#mapLanguageTag", "Tab");
    await expect(popup.locator("#mapLanguageTag")).toHaveAttribute("aria-invalid", "true");
    expect(await storedLang()).toBe("de");
  });

  test("The browser's language again", async () => {
    expect(await chooseAndLoad("")).toEqual({
      lang: "en",
      reload: message("en", "cmReload")
    });
  });
});
