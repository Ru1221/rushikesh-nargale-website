const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"], // local development only
  images: { unoptimized: true }, // plain <img> tags are used; this also turns the image optimizer endpoint off
  async redirects() {
    // the blog was taken off the site; old links land on the home page
    return [
      ...["/blog", "/blog/:slug*"].map((source) => ({ source, destination: "/", permanent: false })),
      { source: "/office", destination: "https://rushitech-ai-office.onrender.com", permanent: false },
    ];
  },
  async headers() {
    // pictures and recordings carry a version in their address, so browsers may keep them for a long time
    const keep = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }];
    return [{ source: "/:path*", headers }, ...["gallery", "office", "brand"].map((dir) => ({ source: `/${dir}/:file*`, headers: keep }))];
  },
};

export default nextConfig;
