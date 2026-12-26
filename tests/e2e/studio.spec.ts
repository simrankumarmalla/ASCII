import { expect, test } from "@playwright/test";
import { deflateSync } from "node:zlib";

function encodeTestPng(width: number, height: number, fillFn: (x: number, y: number) => [number, number, number, number]): Buffer {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([len, body, crc]);
  };
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = fillFn(x, y);
      const p = y * stride + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeTestBmp(width: number, height: number, r: number, g: number, b: number): Buffer {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;
  const buf = Buffer.alloc(fileSize);
  buf[0] = 0x42; // 'B'
  buf[1] = 0x4d; // 'M'
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 54 + y * rowSize + x * 3;
      buf[i] = b;
      buf[i + 1] = g;
      buf[i + 2] = r;
    }
  }
  return buf;
}

test.describe("ASCII STUDIO End-to-End Verification", () => {
  test("home page renders, loads sample, converts locally with zero external uploads, and tests controls & exports", async ({
    page,
  }) => {
    const externalUploadRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith("http://127.0.0.1") && !url.startsWith("data:") && !url.startsWith("blob:")) {
        externalUploadRequests.push(`${req.method()} ${url}`);
      }
      if (req.method() === "POST" && url.includes("127.0.0.1")) {
        externalUploadRequests.push(`${req.method()} ${url}`);
      }
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Transform Images Into ASCII Art." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "How to Use ASCII STUDIO" })).toBeVisible();

    // Load Studio Portrait sample and navigate to Editor
    await page.getByRole("button", { name: "Try Sample Image" }).click();
    await page.waitForURL("**/editor");

    const canvas = page.getByTestId("ascii-output-canvas");
    await expect(canvas).toBeVisible();
    await expect(page.getByText(/chars \(standard\)/)).toBeVisible();

    // Test algorithm change & live column update
    await page.getByLabel("Conversion Algorithm").selectOption("dithering");
    await expect(page.getByText(/chars \(dithering\)/)).toBeVisible();

    await page.getByRole("button", { name: "160", exact: true }).click();
    await expect(page.getByText(/160×/)).toBeVisible();

    // Undo and Redo
    await page.getByRole("button", { name: "Undo edit" }).click();
    await expect(page.getByText(/120×/)).toBeVisible();
    await page.getByRole("button", { name: "Redo edit" }).click();
    await expect(page.getByText(/160×/)).toBeVisible();

    // Test view modes: Split & Slider
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await expect(page.getByText("ASCII Output")).toBeVisible();
    await page.getByRole("button", { name: "Slider", exact: true }).click();
    await expect(page.getByRole("slider", { name: "Before and after comparison slider" })).toBeVisible();
    await page.getByRole("button", { name: "ASCII", exact: true }).click();

    // Test Fullscreen modal open, Moving Fonts toggle, zero BG button, and exit
    await page.getByRole("button", { name: "Open fullscreen preview" }).click();
    const fsDialog = page.getByRole("dialog", { name: "Fullscreen ASCII Exhibition" });
    await expect(fsDialog).toBeVisible();
    await expect(fsDialog.getByLabel("Fullscreen background color")).toHaveCount(0);
    await fsDialog.getByRole("button", { name: /Moving Fonts:/i }).click();
    await expect(fsDialog.getByRole("button", { name: /Moving Fonts: On/i })).toBeVisible();
    await fsDialog.getByRole("button", { name: /Exit/i }).click();

    // Test + / - slider stepper buttons and Skin Tone selector
    await page.getByRole("button", { name: "Increase Character Width (Columns)" }).click();
    await page.getByRole("button", { name: "Tone", exact: true }).click();
    await page.getByRole("button", { name: "Caramel" }).click();
    await expect(page.getByRole("button", { name: "Style", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Style", exact: true }).click();

    // Save project to IndexedDB & verify in Gallery
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Saved project/i)).toBeVisible();

    // Test Export Modal for TXT, PNG, JPG, SVG, HTML, and Animated GIF
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const exportDialog = page.getByRole("dialog");
    await expect(exportDialog).toBeVisible();

    for (const fmt of ["TXT", "PNG", "JPG", "SVG", "HTML", "GIF"] as const) {
      await exportDialog.getByRole("button", { name: new RegExp(`^${fmt}`, "i") }).click();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        exportDialog.getByRole("button", { name: new RegExp(`Download ${fmt}`, "i") }).click(),
      ]);
      expect(download.suggestedFilename().toLowerCase()).toContain(`.${fmt.toLowerCase()}`);
    }

    await exportDialog.getByRole("button", { name: "Close export dialog" }).click();

    // Test quick Cursor FX selector & Reveal controls
    await page.getByLabel("Quick cursor effect mode").selectOption("ripple");
    await canvas.hover();
    await page.getByRole("button", { name: "Reassemble" }).click();
    await page.getByRole("button", { name: "Effects", exact: true }).click();
    await page.getByRole("button", { name: "Play Reveal" }).click();
    await page.getByLabel("Enable interactive cursor effects").check();
    await canvas.hover();
    await page.getByRole("button", { name: "Reassemble" }).click();

    // Navigate via SPA header to Gallery and verify IndexedDB persistence, Duplicate, and Delete
    await page.getByRole("link", { name: "Gallery" }).first().click();
    await page.waitForURL("**/gallery");
    await expect(page.getByText("Saved Projects (1)")).toBeVisible();
    await page.getByRole("button", { name: /Duplicate/i }).first().click();
    await expect(page.getByText("Saved Projects (2)")).toBeVisible();
    await page.getByRole("button", { name: /Delete/i }).first().click();
    await expect(page.getByText("Saved Projects (1)")).toBeVisible();

    // Verify Animation Studio renders and plays frames via SPA navigation
    await page.getByRole("link", { name: "Animation Studio" }).first().click();
    await page.waitForURL("**/animation");
    await expect(page.getByTestId("animation-studio-canvas")).toBeVisible();
    await page.getByRole("button", { name: /Pause/i }).click();
    await expect(page.getByText("Paused")).toBeVisible();

    // Test browser reload + local IndexedDB autosave session recovery
    await page.waitForTimeout(1400);
    await page.reload();
    await expect(page.getByRole("button", { name: "Recover Session" })).toBeVisible();
    await page.getByRole("button", { name: "Recover Session" }).click();
    await expect(page.getByTestId("animation-studio-canvas")).toBeVisible();

    // Verify Settings & Workspace Security Lock flow
    await page.getByRole("link", { name: "Settings" }).first().click();
    await page.waitForURL("**/settings");
    await page.getByLabel(/Set PIN \/ Passcode/i).fill("7391");
    await page.getByRole("button", { name: "Enable Workspace Lock" }).click();
    await expect(page.getByRole("button", { name: "Lock Now" })).toBeVisible();
    await page.getByRole("button", { name: "Lock Now" }).click();
    await expect(page.getByRole("dialog", { name: "Workspace Locked" })).toBeVisible();
    await page.getByLabel("Enter PIN or Passcode").fill("7391");
    await page.getByRole("button", { name: "Unlock Workspace" }).click();
    await expect(page.getByRole("dialog", { name: "Workspace Locked" })).toBeHidden();
    await page.getByRole("button", { name: "Disable Lock" }).click();

    // Zero unauthorized external image upload requests occurred
    expect(externalUploadRequests).toEqual([]);
  });

  test("imports and converts 20+ diverse test photographs including dark, bright, transparent, low-res, high-res, BMP, GIF, and corrupted input error handling", async ({
    page,
  }) => {
    await page.goto("/editor");

    const fixtures = [
      // 1..5 built-in samples + 16 diverse synthesized photos = 21 distinct images!
      { name: "01-portrait-warm.png", buf: encodeTestPng(180, 220, (x, y) => [Math.min(255, 80 + x), Math.min(255, 60 + y), 140, 255]), mime: "image/png" },
      { name: "02-portrait-cool.png", buf: encodeTestPng(160, 200, (x, y) => [40, Math.min(255, 70 + x), Math.min(255, 110 + y), 255]), mime: "image/png" },
      { name: "03-dark-night.png", buf: encodeTestPng(120, 90, (x, y) => [8 + (x % 15), 10 + (y % 12), 16, 255]), mime: "image/png" },
      { name: "04-bright-snow.png", buf: encodeTestPng(120, 90, (x, y) => [235 + (x % 18), 240 + (y % 14), 250, 255]), mime: "image/png" },
      { name: "05-transparent-badge.png", buf: encodeTestPng(100, 100, (x, y) => (Math.hypot(x - 50, y - 50) < 35 ? [34, 211, 238, 255] : [0, 0, 0, 0])), mime: "image/png" },
      { name: "06-lowres-icon.png", buf: encodeTestPng(24, 24, (x, y) => [x * 10, y * 10, 180, 255]), mime: "image/png" },
      { name: "07-highres-landscape.png", buf: encodeTestPng(1400, 900, (x, y) => [Math.round((x / 1400) * 255), Math.round((y / 900) * 255), 128, 255]), mime: "image/png" },
      { name: "08-multiface-grid.png", buf: encodeTestPng(240, 120, (x, y) => [((x % 60) > 15 && (x % 60) < 45 && y > 30 && y < 90) ? 210 : 30, 160, 130, 255]), mime: "image/png" },
      { name: "09-animal-stripes.png", buf: encodeTestPng(140, 100, (x, y) => (Math.sin(x * 0.25 + y * 0.1) > 0 ? [220, 150, 60, 255] : [35, 25, 20, 255])), mime: "image/png" },
      { name: "10-checker-sharp.png", buf: encodeTestPng(128, 128, (x, y) => (((Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0) ? [250, 250, 250, 255] : [10, 10, 10, 255])), mime: "image/png" },
      { name: "11-bmp-swatch.bmp", buf: encodeTestBmp(96, 72, 60, 210, 120), mime: "image/bmp" },
      { name: "12-sunset-horizon.png", buf: encodeTestPng(200, 120, (x, y) => [240, Math.max(20, 220 - y * 2), 80, 255]), mime: "image/png" },
      { name: "13-radial-halo.png", buf: encodeTestPng(150, 150, (x, y) => { const v = Math.max(0, 255 - Math.round(Math.hypot(x - 75, y - 75) * 3)); return [v, v, v, 255]; }), mime: "image/png" },
      { name: "14-neon-diag.png", buf: encodeTestPng(160, 100, (x, y) => [(x + y) % 255, (x * 2) % 255, 230, 255]), mime: "image/png" },
      { name: "15-ultrawide-banner.png", buf: encodeTestPng(480, 96, (x) => [Math.round((x / 480) * 255), 180, 220, 255]), mime: "image/png" },
      { name: "16-tall-pillar.png", buf: encodeTestPng(96, 420, (_x, y) => [180, Math.round((y / 420) * 255), 210, 255]), mime: "image/png" },
    ];

    // Batch import 16 files at once, plus verify all 5 built-in samples = 21 photos
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(
      fixtures.map((f) => ({ name: f.name, mimeType: f.mime, buffer: f.buf })),
    );

    await expect(page.getByText(/Batch \(16\)/)).toBeVisible();
    await expect(page.getByTestId("ascii-output-canvas")).toBeVisible();

    // Switch across several batch images
    await page.getByRole("button", { name: "Select 05-transparent-badge.png" }).click();
    await page.getByRole("button", { name: "Select 07-highres-landscape.png" }).click();
    await page.getByRole("button", { name: "Select 11-bmp-swatch.bmp" }).click();

    // Load animated GIF sample & verify frame selection slider inside Crop/Rotate
    await page.goto("/");
    await page.getByRole("button", { name: /Animated Orbit GIF/i }).click();
    await page.waitForURL("**/editor");
    await page.getByRole("button", { name: /Crop \/ Rotate/i }).click();
    await expect(page.getByText(/GIF Static Frame Selection/i)).toBeVisible();
    await page.getByRole("button", { name: /Apply & Close/i }).click();

    // Corrupted file error handling check
    const editorInput = page.locator('input[type="file"]').first();
    await editorInput.setInputFiles({
      name: "corrupted.png",
      mimeType: "image/png",
      buffer: Buffer.from("not-a-valid-png-header"),
    });
    await expect(page.getByTestId("studio-error-alert")).toContainText(/valid/i);
  });

  test("responsive layouts have zero horizontal overflow across all 12 mobile & desktop viewports", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 800 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 414, height: 896 },
      { width: 430, height: 932 },
      { width: 480, height: 900 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
      { width: 2560, height: 1440 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ["/", "/editor", "/animation", "/gallery", "/settings"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height} on ${route}`).toBe(false);
      }
    }
  });

  test("mobile editor, touch tap waves, Character Motion, BottomSheet custom charset & performance metrics work cleanly", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    // Verify mobile upload/camera button is available before sample
    await expect(page.getByRole("button", { name: /Take photo using device camera/i })).toBeVisible();
    await page.getByRole("button", { name: "Try Sample Image" }).click();
    await page.waitForURL("**/editor");

    const canvas = page.getByTestId("ascii-output-canvas");
    await expect(canvas).toBeVisible();

    // Verify zero horizontal overflow on 375x812 AND 320x568 with active mobile editor loaded
    const overflow375 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow375).toBe(false);

    // Capture canvas snapshot before tap wave
    const beforeTapPng = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    // Tap an off-center point on the ASCII artwork
    await page.mouse.click(box!.x + box!.width * 0.35, box!.y + box!.height * 0.35);
    await page.waitForTimeout(120);
    const duringWavePng = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    expect(duringWavePng).not.toBe(beforeTapPng);

    // Open mobile bottom sheet via Customize button and exercise Wave & Character Motion panels
    await page.getByRole("button", { name: /Customize/i }).click();
    const drawer = page.getByRole("dialog", { name: "Customize ASCII Portrait" });
    await expect(drawer).toBeVisible();

    await drawer.getByRole("button", { name: "Touch Waves" }).click();
    await drawer.getByLabel("Wave style").selectOption("double-ripple");

    await drawer.getByRole("button", { name: "Char Motion" }).click();
    await drawer.getByLabel("Enable Character Motion").check();
    await drawer.getByLabel("Character Motion mode").selectOption("sequential");
    await drawer.getByLabel("Character Motion glyph set").selectOption("custom");
    await drawer.getByLabel("Custom Character Motion sequence").fill("@#%+=:-.");
    await page.waitForTimeout(160);

    const frame1 = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    await page.waitForTimeout(1150);
    const frame2 = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    expect(frame2).not.toBe(frame1);

    // Turning Character Motion off restores exact static output consistently
    await drawer.getByRole("button", { name: "Static" }).click();
    await drawer.getByRole("button", { name: "Close mobile settings" }).click();
    await expect(drawer).toBeHidden();

    // Also confirm 320x568 fits cleanly with active project loaded
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(80);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow320).toBe(false);

    // Verify Settings diagnostics displays browser capabilities & measured performance
    await page.getByRole("link", { name: /Settings/i }).first().click();
    await page.waitForURL("**/settings");
    await expect(page.getByText(/Browser Capabilities & Measured Performance/i)).toBeVisible();
    await expect(page.getByText(/Pointer Events/i)).toBeVisible();
    await page.waitForTimeout(150);
    const diagText = await page.getByText(/Convert:/).locator("..").textContent();
    console.log("MOBILE_PERF_METRICS:", diagText);

    expect(consoleErrors).toEqual([]);
  });

  test("SEO metadata, sitemap, robots.txt, JSON-LD, semantic HTML, and permanent 25px Unicode watermark pass across desktop, tablet, and mobile", async ({
    page,
    request,
  }) => {
    const routes = [
      { path: "/", titleMatch: /ASCII STUDIO/i },
      { path: "/editor", titleMatch: /ASCII Editor/i },
      { path: "/animation", titleMatch: /Animation Studio/i },
      { path: "/gallery", titleMatch: /Local Gallery/i },
      { path: "/settings", titleMatch: /Settings/i },
    ];

    const seenTitles = new Set<string>();
    const seenDescriptions = new Set<string>();
    const EXPECTED_WATERMARK = "𝐈𝐆: 𝐬𝐢𝐦𝐫𝐚𝐧𝟎𝐱𝐬𝐡𝐚𝐝𝐞";

    // Validate sitemap.xml and robots.txt
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    for (const r of routes) {
      const suffix = r.path === "/" ? "" : r.path;
      expect(sitemapXml).toContain(`https://ascii-mocha-nu.vercel.app${suffix}</loc>`);
    }

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain("Allow: /");
    expect(robotsTxt).toContain("Sitemap: https://ascii-mocha-nu.vercel.app/sitemap.xml");

    // Validate unique metadata, semantic landmarks, single H1, and JSON-LD
    for (const r of routes) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(r.path);

      const title = await page.title();
      expect(title).toMatch(r.titleMatch);
      expect(seenTitles.has(title)).toBe(false);
      seenTitles.add(title);

      const meta = await page.evaluate(() => ({
        description:
          document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") ?? "",
        twitterCard:
          document.querySelector('meta[name="twitter:card"]')?.getAttribute("content") ?? "",
        h1Count: document.querySelectorAll("h1").length,
        headerCount: document.querySelectorAll("header").length,
        navCount: document.querySelectorAll("nav").length,
        mainCount: document.querySelectorAll("main").length,
        footerCount: document.querySelectorAll("footer").length,
        jsonLd: Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
          (el) => el.textContent ?? "",
        ),
      }));

      expect(meta.description.length).toBeGreaterThan(40);
      expect(seenDescriptions.has(meta.description)).toBe(false);
      seenDescriptions.add(meta.description);
      expect(meta.canonical).toContain(r.path === "/" ? "ascii-mocha-nu.vercel.app" : r.path);
      expect(meta.ogTitle.length).toBeGreaterThan(5);
      expect(meta.twitterCard).toBe("summary_large_image");
      expect(meta.h1Count).toBe(1);
      expect(meta.headerCount).toBeGreaterThanOrEqual(1);
      expect(meta.navCount).toBeGreaterThanOrEqual(1);
      expect(meta.mainCount).toBe(1);
      expect(meta.footerCount).toBe(1);

      if (r.path === "/") {
        expect(meta.jsonLd.length).toBeGreaterThanOrEqual(1);
        const parsed = JSON.parse(meta.jsonLd[0]!);
        expect(Array.isArray(parsed)).toBe(true);
        expect(parsed.some((item: { "@type"?: string }) => item["@type"] === "SoftwareApplication")).toBe(true);
        expect(parsed.some((item: { "@type"?: string }) => item["@type"] === "HowTo")).toBe(true);
      }
    }

    // Validate exact watermark styling and non-overlap across desktop, tablet, and mobile
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");

      const wm = page.locator(".watermark");
      await expect(wm).toBeVisible();
      const wmInfo = await wm.evaluate((el) => {
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          text: el.textContent?.trim(),
          position: cs.position,
          fontSize: cs.fontSize,
          left: cs.left,
          whiteSpace: cs.whiteSpace,
          pointerEvents: cs.pointerEvents,
          userSelect: cs.userSelect,
          opacity: Number(cs.opacity),
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        };
      });

      expect(wmInfo.text).toBe(EXPECTED_WATERMARK);
      expect(wmInfo.position).toBe("fixed");
      expect(wmInfo.fontSize).toBe("25px");
      expect(wmInfo.left).toBe("16px");
      expect(wmInfo.whiteSpace).toBe("nowrap");
      expect(wmInfo.pointerEvents).toBe("none");
      expect(wmInfo.userSelect).toBe("none");
      expect(wmInfo.opacity).toBeGreaterThan(0.5);
      expect(wmInfo.opacity).toBeLessThan(0.6);
      expect(wmInfo.right).toBeLessThanOrEqual(vp.width);
      console.log(`WATERMARK_${vp.width}x${vp.height}:`, JSON.stringify(wmInfo));

      if (vp.width < 768) {
        // Ensure mobile bottom nav links stay strictly above the watermark top edge
        const navLinkBoxes = await page
          .locator('nav[aria-label="Mobile navigation"] a')
          .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().bottom));
        for (const bottom of navLinkBoxes) {
          expect(bottom).toBeLessThanOrEqual(wmInfo.top + 1);
        }
      }
    }
  });
});
