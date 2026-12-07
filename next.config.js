/**
 * Sent with every response. Vercel already adds Strict-Transport-Security.
 * - frame-ancestors / X-Frame-Options: no other site can put this app (e.g. the sign-in form) inside a frame.
 *   This does not affect the Google map the app itself embeds.
 * - Permissions-Policy: geolocation stays on for this site because "Use my location" on the Store Finder needs it.
 */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=(), usb=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The app doesn't use next/image, so the image optimiser (/_next/image) is switched off: it has had serious
  // security flaws. Turn it back on only together with a Next.js version that has the fixes.
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

module.exports = nextConfig;
