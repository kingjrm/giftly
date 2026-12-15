/** @type {import('next').NextConfig} */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const imageHost = supabaseUrl ? new URL(supabaseUrl) : null;

const nextConfig = {
  images: {
    remotePatterns: imageHost ? [{
      protocol: imageHost.protocol.replace(":", ""),
      hostname: imageHost.hostname,
      port: imageHost.port,
      pathname: "/storage/v1/object/sign/wishlist-images/**",
    }] : [],
  },
};

export default nextConfig;
