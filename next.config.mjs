/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  async redirects() {
    return [{ source: "/lecture-notes", destination: "/library", permanent: true }];
  },
};

export default nextConfig;
