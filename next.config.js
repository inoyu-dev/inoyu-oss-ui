/** @type {import('next').NextConfig} */
const { i18n } = require('./next-i18next.config');
const path = require('path');
const nextConfig = {
  i18n,
  reactStrictMode: true,
  pageExtensions: ['ts', 'tsx', 'jsx', 'js'],
  serverExternalPackages: ['node:sqlite'],
  // Next 16 defaults to Turbopack; keep webpack alias for `next build --webpack`.
  turbopack: {
    resolveAlias: {
      '@styles': path.join(__dirname, 'src/styles'),
    },
  },
  webpack: (config) => {
    config.resolve.alias['@styles'] = path.join(__dirname, 'src/styles');
    return config;
  },
  env: {
    // AI provider configuration (OSS). Social OAuth belongs in Pro UI, not OSS.
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_MODEL: process.env.AI_MODEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
    MISTRAL_API_KEY: process.env.MISTRAL_API_KEY,
    OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
    SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN,
    SLACK_CHANNEL_ID: process.env.SLACK_CHANNEL_ID,
    // Do not bake UNOMI_URL — runtime k8s/env must win for server-side health/proxy.
    NEXT_PUBLIC_UNOMI_URL: process.env.NEXT_PUBLIC_UNOMI_URL || 'http://localhost:8181',

    SESSION_SECRET: process.env.SESSION_SECRET,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    SECRET_COOKIE_PASSWORD: process.env.SECRET_COOKIE_PASSWORD,

    UNOMI_CALLBACK_BASE_URL: process.env.UNOMI_CALLBACK_BASE_URL,
    UNOMI_CALLBACK_API_KEY: process.env.UNOMI_CALLBACK_API_KEY,
    UNOMI_VERSION: process.env.UNOMI_VERSION,
    // Note: UNOMI_PUBLIC_API_KEY and UNOMI_PRIVATE_API_KEY are no longer used
    // API keys are now dynamically resolved from Unomi at startup
    UNOMI_TENANT_ID: process.env.UNOMI_TENANT_ID, // Still needed as input to identify which tenant to use
    UNOMI_CALLBACK_ALLOWED_ENDPOINTS: process.env.UNOMI_CALLBACK_ALLOWED_ENDPOINTS,

    SLACK_SIGNING_SECRET: process.env.SLACK_SIGNING_SECRET,
  },
  async rewrites() {
    return [
      {
        source: '/api/proxy/unomi/tracker.js',
        destination: '/api/proxy/unomi/tracker',
      },
    ];
  },
};

module.exports = nextConfig;
