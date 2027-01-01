const db = require('../database');

const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_RETRIES = 2;

function numberFrom(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function getConfig() {
  const active = db.prepare(`
    SELECT provider, base_url, model
    FROM llm_configs
    WHERE active = 1
    ORDER BY updated_at DESC, id DESC
    LIMIT 1
  `).get();

  const provider = process.env.LLM_PROVIDER || active?.provider || 'groq';
  const baseUrl = (process.env.LLM_BASE_URL || active?.base_url || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  const model = process.env.LLM_MODEL || active?.model || 'openai/gpt-oss-20b';
  const apiKey = process.env.LLM_API_KEY || '';

  return {
    provider,
    baseUrl,
    model,
    apiKey,
    timeoutMs: numberFrom(process.env.LLM_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    retries: Math.floor(numberFrom(process.env.LLM_RETRIES, DEFAULT_RETRIES)),
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function providerError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  error.code = 'LLM_PROVIDER_ERROR';
  return error;
}

async function requestChat(messages, options = {}) {
  const config = getConfig();
  if (!config.apiKey) {
    throw providerError(503, 'LLM_API_KEY belum dikonfigurasi pada server.', 'Setel LLM_API_KEY pada .env.');
  }
  if (config.provider !== 'groq') {
    throw providerError(503, `Provider "${config.provider}" belum didukung oleh layanan LLM saat ini.`, 'Gunakan LLM_PROVIDER=groq.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? config.timeoutMs);
  const body = {
    model: options.model || config.model,
    messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 1200,
  };
  if (options.responseFormat === 'json') body.response_format = { type: 'json_object' };

  let lastError;
  try {
    for (let attempt = 0; attempt <= config.retries; attempt += 1) {
      try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      let json;
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        throw providerError(502, 'Respons provider LLM bukan JSON yang valid.', text.slice(0, 300));
      }
      if (!response.ok) {
        const providerMessage = json.error?.message || json.message || `HTTP ${response.status}`;
        if (response.status === 429) {
          throw providerError(429, 'Batas permintaan LLM tercapai. Coba lagi sesaat.', providerMessage);
        }
        if (response.status === 404) {
          throw providerError(503, `Model LLM "${body.model}" tidak tersedia.`, providerMessage);
        }
        if ([500, 502, 503, 504].includes(response.status)) {
          throw providerError(response.status, 'Provider LLM sementara tidak tersedia.', providerMessage);
        }
        throw providerError(response.status, 'Provider LLM menolak permintaan.', providerMessage);
      }
      const content = json.choices?.[0]?.message?.content;
      if (!content || typeof content !== 'string') {
        throw providerError(502, 'Provider LLM tidak mengembalikan isi respons.', JSON.stringify(json).slice(0, 300));
      }
        return { content, model: json.model || body.model, usage: json.usage || null };
      } catch (error) {
        lastError = error;
        const retryable = error.name === 'AbortError'
          || error.name === 'TypeError'
          || error.status === 429
          || [500, 502, 503, 504].includes(error.status);
        if (!retryable || attempt === config.retries) break;
        await sleep(300 * (attempt + 1));
      }
    }
  } finally {
    clearTimeout(timeout);
  }
  if (lastError?.name === 'AbortError') {
    throw providerError(504, 'Permintaan LLM melewati batas waktu.', `Timeout ${config.timeoutMs} ms.`);
  }
  throw lastError;
}

function getPublicConfig() {
  const config = getConfig();
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    configured: Boolean(config.apiKey),
  };
}

module.exports = { requestChat, getConfig: getPublicConfig };
