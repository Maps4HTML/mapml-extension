import { test, expect, chromium } from '@playwright/test';

test.describe("Popup test", () => {
    let page;
    let context;
    test.beforeAll(async () => {
        context = await chromium.launchPersistentContext('');
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        page = context.pages().find((page) => page.url() === 'about:blank') || await context.newPage();

        let [background] = context.serviceWorkers();
        if (!background)
            background = await context.waitForEvent("serviceworker");

        const id = background.url().split("/")[2];
        await page.goto('chrome-extension://' + id +'/popup.html');
    });

    // The popup saves options to chrome.storage asynchronously; a page opened
    // before the save lands still gets the old ones.
    const savedOption = (name) => page.evaluate((n) => new Promise((resolve) =>
        chrome.storage.local.get("options", (o) => resolve(o.options?.[n]))), name);

    test.afterAll(async () => {
        await context.close();
    });

    test("Turn on options", async ()=>{

        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Space"); // tabs and toggles show feature index (announce zoom is on by default)
        

        let newPage = await context.newPage();
        await newPage.goto("test/e2e/basics/locale.html", { waitUntil: "domcontentloaded" });
        await newPage.keyboard.press("Tab");
        await newPage.waitForTimeout(500);
        await newPage.keyboard.press("ArrowUp");
        await newPage.waitForTimeout(1000);

        const featureIndexOverlayOutput = newPage.locator('.mapml-feature-index');
        const featureIndexOverlay = await featureIndexOverlayOutput.evaluate((output) => output.textContent);
        expect(featureIndexOverlay).not.toEqual(null);

        const announceZoomOutput = newPage.locator('.mapml-screen-reader-output');
        const announceZoom = await announceZoomOutput.evaluate((output) => output.textContent
        );
        expect(announceZoom).toEqual("zoom level 2");
        
        const scaleBarOutput = await newPage.locator('.mapml-screen-reader-output-scale');
        const announceScale = await scaleBarOutput.evaluate(
            (output) => output.textContent
        );
        expect(announceScale).toEqual("2 centimeters to 1000 kilometers");  

        await newPage.close();
    });

    test("Turn off options", async () => {
        await page.keyboard.press("Space");
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Space");
        // Render MapML resources is on or off at first, depending on whether
        // the extension had stored its default options when the popup opened.
        // Focus goes back to Announce Zoom, where the next tests expect it.
        await page.locator("#renderMap").uncheck();
        await page.locator("#announceMovement").focus();
        await expect.poll(() => savedOption("renderMap")).toBe(false);

        await page.waitForTimeout(1000);
        let newPage = await context.newPage();
        await newPage.goto("test/e2e/basics/locale.html", { waitUntil: "domcontentloaded" });
        await newPage.waitForTimeout(500);
        await newPage.keyboard.press("Tab");
        await newPage.waitForTimeout(500);
        await newPage.keyboard.press("ArrowUp");
        await newPage.waitForTimeout(1000);

        const viewer = newPage.locator('mapml-viewer');
        
        // The feature index overlay is always in the map, but off and hidden
        expect(await viewer.evaluate((viewer) => viewer.featureIndex)).toBe(false);
        await expect(newPage.locator('.mapml-feature-index-box')).toBeHidden();

        // When off, the feature index output is a .mapml-screen-reader-output too
        const announceZoomOutput = newPage.locator('.mapml-screen-reader-output:not(.mapml-feature-index)');
        const announceZoomOutputContentExists = await announceZoomOutput.evaluate((output) => output.textContent !== "");
        expect(announceZoomOutputContentExists).toBe(false);

        // "Render MapML resources" is off: a MapML document from another
        // origin, served as application/xml, isn't rendered
        await newPage.goto("http://127.0.0.1:30002/test/e2e/data/remote.mapml?alt=xml", { waitUntil: "load" });
        await newPage.waitForTimeout(1000);
        await expect(newPage.locator("mapml-viewer")).toHaveCount(0);
        await newPage.close();
    });

    test("Change coordinate system for copying location", async () => {
        await page.bringToFront();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await expect.poll(() => savedOption("defaultLocCoor")).toBe("pcrs");

        let newPage = await context.newPage();
        await newPage.goto("test/e2e/basics/popup.test.html", { waitUntil: "load" });
        await newPage.waitForTimeout(1000);
        await newPage.click("body > mapml-viewer");
        await newPage.keyboard.press("Shift+F10");
        await newPage.keyboard.press("Tab");
        await newPage.waitForTimeout(100);
        await newPage.keyboard.press("Enter");
        await newPage.keyboard.press("Tab");
        await newPage.waitForTimeout(100);
        await newPage.keyboard.press("Tab");
        await newPage.waitForTimeout(100);
        await newPage.keyboard.press("Enter");
        await newPage.waitForTimeout(100);

        const text = await newPage.evaluate(() => navigator.clipboard.readText());
        const coordinates = await newPage.evaluate((t) => {
          let d = document.createElement('div');
          d.insertAdjacentHTML('afterbegin', t);
          return d.querySelector('map-coordinates').textContent;
        },text); 
        expect(coordinates).toEqual("-8426877 5684775");
    });

    test("Change coordinate system for copying extent", async () => {
        await page.bringToFront();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await expect.poll(() => savedOption("defaultExtCoor")).toBe("gcrs");

        let newPage = await context.newPage();
        await newPage.goto("test/e2e/basics/popup.test.html", { waitUntil: "load" });
        await newPage.waitForTimeout(500);
        await newPage.click("body > mapml-viewer");
        await newPage.keyboard.press("Shift+F10");
        await newPage.keyboard.press("Tab");
        await newPage.keyboard.press("Enter");
        await newPage.keyboard.press("Tab");
        await newPage.keyboard.press("Enter");

        let text = await newPage.evaluate(() => navigator.clipboard.readText());
        // Compared to 9 decimal places: the last digits differ between Chromium versions.
        expect(text).toMatch(/^<map-meta name="extent" content="[^"]*"><\/map-meta>$/);
        const extent = text.match(/content="([^"]*)"/)[1].split(", ").map((p) => p.split("="));
        expect(extent.map(([name]) => name)).toEqual(["top-left-longitude", "top-left-latitude", "bottom-right-longitude", "bottom-right-latitude"]);
        const expected = [-76.57882690429689, 45.74644367422244, -74.82101440429689, 45.052180659942316];
        extent.forEach(([, value], i) => expect(+value).toBeCloseTo(expected[i], 9));
    });
});
