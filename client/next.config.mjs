const apiUrl = process.env.API_URL || "http://localhost:4000";

export default {
  turbopack: { root: import.meta.dirname },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};
