import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { chromium } from "playwright";

type Link = { href: string; x: number; y: number; w: number; h: number };
type Shot = { image: string; links: Link[] };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: "string" },
    out: { type: "string", short: "o" },
  },
});

const input = positionals[0];
if (!input) {
  console.error(
    "Usage: pnpm export:slide <slide-id | path/to/slide.md> [--base http://localhost:4321] [-o out.pdf]",
  );
  process.exit(1);
}

const slug = input
  .replace(/^.*src\/content\/slides\//, "")
  .replace(/\.mdx?$/, "");
const slidePath = `/slides/${slug}`;
const outPath = resolve(values.out ?? `exports/${basename(slug)}.pdf`);
mkdirSync(dirname(outPath), { recursive: true });

async function isReady(base: string, timeout = 5000) {
  try {
    const res = await fetch(`${base}${slidePath}`, {
      signal: AbortSignal.timeout(timeout),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function startDevServer(): Promise<{ server: ChildProcess; base: string }> {
  console.log("Starting dev server...");
  // `--ignore-lock` keeps the server in the foreground so this script owns it:
  // otherwise Astro 7 backgrounds itself when a coding agent runs it, and exits
  // when another dev server holds the lock.
  const server = spawn("pnpm", ["astro", "dev", "--ignore-lock"], {
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  return new Promise((resolvePromise, reject) => {
    let output = "";
    const onData = (chunk: Buffer) => {
      output += stripVTControlCharacters(chunk.toString());
      // Plain text in a terminal, JSON (with escaped newlines) under a coding agent.
      const match = output.match(/Local\s+(https?:\/\/[^\s/"\\]+)/);
      if (match) {
        server.stdout?.off("data", onData);
        server.stdout?.resume();
        server.stderr?.resume();
        resolvePromise({ server, base: match[1] });
      }
    };
    server.stdout?.on("data", onData);
    server.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    server.on("exit", (code) =>
      reject(new Error(`Dev server exited (${code}):\n${output}`)),
    );
  });
}

function stopDevServer(server: ChildProcess) {
  if (server.pid && server.exitCode === null) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {}
  }
}

let server: ChildProcess | undefined;
let base = (values.base ?? "http://localhost:4321").replace(/\/$/, "");

const browser = await chromium.launch();
try {
  if (!(await isReady(base))) {
    if (values.base) throw new Error(`${base}${slidePath} is not reachable`);
    ({ server, base } = await startDevServer());
    process.once("SIGINT", () => {
      stopDevServer(server as ChildProcess);
      process.exit(130);
    });
    if (!(await isReady(base, 120_000)))
      throw new Error(`${base}${slidePath} is not reachable`);
  }

  const url = `${base}${slidePath}`;
  console.log(`Exporting ${url}`);

  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
  });

  const res = await page.goto(url, {
    waitUntil: "networkidle",
    timeout: 120_000,
  });
  if (!res?.ok()) throw new Error(`Failed to load ${url}: ${res?.status()}`);

  await page.waitForSelector(".slide-container .reveal.ready");
  await page.addStyleTag({
    content: `
      *, *::before, *::after { transition: none !important; animation: none !important; }
      .slide-wrapper { width: 1280px !important; }
      .slide-container { border: none !important; border-radius: 0 !important; box-shadow: none !important; }
      .slide-share, .mona-slide-fullscreen, .reveal .controls, .reveal .progress, .reveal .slide-number { display: none !important; }
      .reveal .fragment { opacity: 1 !important; visibility: inherit !important; }
    `,
  });

  await page.evaluate(() => window.dispatchEvent(new Event("resize")));

  const container = page.locator(".slide-container");
  const box = await container.boundingBox();
  if (!box) throw new Error("Slide container not visible");
  await page.mouse.click(box.x + 5, box.y + 5);

  const leafSelector = ".reveal .slides section:not(:has(section))";
  const total = await page.locator(leafSelector).count();
  const currentIndex = () =>
    page.evaluate((sel) => {
      const leaves = Array.from(document.querySelectorAll(sel));
      return leaves.findIndex((el) => el.classList.contains("present"));
    }, leafSelector);
  const currentLinks = () =>
    page.evaluate(() => {
      const origin = document
        .querySelector(".slide-container")
        ?.getBoundingClientRect();
      if (!origin) return [];
      return Array.from(
        document.querySelectorAll<HTMLAnchorElement>(
          ".reveal section.present a[href]",
        ),
      )
        .filter((a) => /^(https?|mailto):/.test(a.href))
        .flatMap((a) =>
          Array.from(a.getClientRects()).map((r) => ({
            href: a.href,
            x: r.left - origin.left,
            y: r.top - origin.top,
            w: r.width,
            h: r.height,
          })),
        );
    });

  const shots: Shot[] = [];
  let index = -1;
  let stalled = 0;
  while (shots.length < total) {
    const next = await currentIndex();
    if (next === index) {
      if (++stalled > 50)
        throw new Error(`Navigation stuck at slide ${index + 1}`);
    } else {
      index = next;
      stalled = 0;
      await page.waitForLoadState("networkidle");
      await page.evaluate(() =>
        Promise.all(
          Array.from(
            document.querySelectorAll<HTMLImageElement>(
              ".reveal section.present img",
            ),
          ).map((img) => img.decode().catch(() => {})),
        ),
      );
      await page.waitForTimeout(300);
      const image = (
        await container.screenshot({ type: "jpeg", quality: 90 })
      ).toString("base64");
      shots.push({ image, links: await currentLinks() });
      console.log(`Captured slide ${shots.length}/${total}`);
      if (shots.length === total) break;
    }
    await page.keyboard.press("n");
  }

  const escapeAttr = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const pdfPage = await browser.newPage();
  await pdfPage.setContent(`
    <style>
      @page { size: 1280px 720px; margin: 0; }
      html, body { margin: 0; }
      .page { position: relative; width: 1280px; height: 720px; overflow: hidden; break-after: page; }
      .page img { display: block; width: 100%; height: 100%; }
      .page a { position: absolute; display: block; }
    </style>
    ${shots
      .map(
        ({ image, links }) => `<div class="page">
          <img src="data:image/jpeg;base64,${image}">
          ${links
            .map(
              (l) =>
                `<a href="${escapeAttr(l.href)}" style="left:${l.x}px;top:${l.y}px;width:${l.w}px;height:${l.h}px"></a>`,
            )
            .join("")}
        </div>`,
      )
      .join("")}
  `);
  await pdfPage.pdf({
    path: outPath,
    width: "1280px",
    height: "720px",
    printBackground: true,
  });

  console.log(`Saved ${outPath}`);
} finally {
  await browser.close();
  if (server) stopDevServer(server);
}
