/**
 * vite-plugin-platform-icons
 *
 * A Vite plugin that automatically extracts high-quality platform icons (apple-touch-icon, favicon)
 * from streaming platform homepages and saves them to public/assets/platforms/[name].png.
 *
 * Usage in vite.config.ts:
 *   import { platformIcons } from './plugins/vite-plugin-platform-icons'
 *   plugins: [platformIcons({ platforms: { chzzk: 'https://chzzk.naver.com' } })]
 *
 * To add a new platform, simply add its URL to the platforms option.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import * as cheerio from 'cheerio';
import type { Plugin, ViteDevServer } from 'vite';

export interface PlatformIconsOptions {
    /** Map of platform name -> homepage URL. Icon will be saved as [name].png */
    platforms: Record<string, string>;
    /** Output directory relative to project root. Default: 'public/assets/platforms' */
    outDir?: string;
}

const GOOGLE_FAVICON_API = 'https://www.google.com/s2/favicons?domain=%s&sz=128';

/**
 * Extracts the best icon URL from the platform's HTML.
 * Priority: apple-touch-icon > large favicon > og:image > Google Favicon API fallback
 */
async function extractIconUrl(pageUrl: string, domain: string): Promise<string> {
    try {
        const res = await fetch(pageUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
            },
            signal: AbortSignal.timeout(10_000),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const html = await res.text();
        const $ = cheerio.load(html);

        // 1. Large favicon: sort by sizes attribute if available (e.g. "32x32" -> 32)
        const favicons: { href: string; size: number }[] = [];
        $('link[rel="icon"], link[rel="shortcut icon"]').each((_, el) => {
            const href = $(el).attr('href');
            if (!href) return;
            const sizes = $(el).attr('sizes');
            let size = 0;
            if (sizes && sizes !== 'any') {
                const match = sizes.match(/(\d+)x\d+/);
                if (match && match[1]) {
                    size = parseInt(match[1], 10);
                }
            }
            // 100x100 이상의 아이콘만 사용
            if (size >= 100) {
                favicons.push({ href: resolveUrl(href, pageUrl), size });
            }
        });

        if (favicons.length > 0) {
            // Sort descending by size
            favicons.sort((a, b) => b.size - a.size);
            return favicons[0].href;
        }
    } catch (err) {
        console.warn(`[platform-icons] Failed to parse ${pageUrl}: ${err}`);
    }

    // Fallback: Google Favicon API
    return GOOGLE_FAVICON_API.replace('%s', domain);
}

function resolveUrl(href: string, base: string): string {
    try {
        return new URL(href, base).toString();
    } catch {
        return href;
    }
}

async function downloadIcon(url: string, destPath: string): Promise<void> {
    const res = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok || !res.body) throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
    const fileStream = fs.createWriteStream(destPath);
    await pipeline(Readable.fromWeb(res.body as any), fileStream);
}

async function ensurePlatformIcons(platforms: Record<string, string>, outDir: string): Promise<void> {
    fs.mkdirSync(outDir, { recursive: true });

    for (const [name, pageUrl] of Object.entries(platforms)) {
        const destPath = path.join(outDir, `${name}.png`);

        try {
            const domain = new URL(pageUrl).hostname;
            console.log(`[platform-icons] Extracting icon for "${name}" from ${pageUrl}...`);
            const iconUrl = await extractIconUrl(pageUrl, domain);
            console.log(`[platform-icons] Downloading: ${iconUrl}`);
            await downloadIcon(iconUrl, destPath);
            console.log(`[platform-icons] ✓ Saved ${name}.png`);
        } catch (err) {
            console.warn(`[platform-icons] ⚠ Failed to fetch icon for "${name}": ${err}`);
            // Try Google Favicon API as final fallback
            try {
                const domain = new URL(pageUrl).hostname;
                const fallbackUrl = GOOGLE_FAVICON_API.replace('%s', domain);
                console.log(`[platform-icons] Trying Google Favicon fallback for "${name}"...`);
                await downloadIcon(fallbackUrl, destPath);
                console.log(`[platform-icons] ✓ Saved ${name}.png (via Google Favicon)`);
            } catch (fallbackErr) {
                console.warn(`[platform-icons] ✗ All attempts failed for "${name}": ${fallbackErr}`);
            }
        }
    }
}

export function platformIcons(options: PlatformIconsOptions): Plugin {
    const outDir = options.outDir || 'public/assets/platforms';

    return {
        name: 'vite-plugin-platform-icons',

        // Run during production build
        async buildStart() {
            await ensurePlatformIcons(options.platforms, outDir);
        },

        // Run when dev server starts
        configureServer(_server: ViteDevServer) {
            // Run icon check once when server starts (non-blocking)
            ensurePlatformIcons(options.platforms, outDir).catch((err) => {
                console.warn(`[platform-icons] Dev server icon check failed: ${err}`);
            });
        },
    };
}
