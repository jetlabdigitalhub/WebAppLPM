const express = require('express');
const { generateSection, generateCpmk, generateSubCpmk, generateRps } = require('../services/rpsGenerator');
const { generateEvaluationReport } = require('../services/evaluationReportGenerator');
const { getConfig, requestChat } = require('../services/llmService');

const router = express.Router();

function validateRpsId(req, res, next) {
  const rpsId = Number(req.body.rpsId);
  if (!Number.isInteger(rpsId) || rpsId <= 0) return res.status(400).json({ error: 'rpsId wajib berupa bilangan bulat positif.' });
  req.rpsId = rpsId;
  next();
}

function respondError(res, error) {
  const status = error.status || 500;
  const body = { error: error.message || 'Layanan AI gagal diproses.' };
  if (error.details) body.details = error.details;
  res.status(status).json(body);
}

router.get('/config', (_, res) => {
  res.json(getConfig());
});

router.post('/test', async (_, res) => {
  try {
    const result = await requestChat([
      { role: 'user', content: 'Jawab dengan satu kata: OK' },
    ], { maxTokens: 100, temperature: 0 });
    res.json({
      ok: true,
      status: 'Terhubung',
      model: result.model,
      response: result.content.trim(),
    });

  } catch (error) {
    res.status(error.status || 500).json({
      ok: false,
      status: 'Gagal',
      error: error.message || 'Uji koneksi LLM gagal.',
      details: error.details,
    });
  }
});

router.post('/chat', async (req, res) => {
  const messages = Array.isArray(req.body.messages) ? req.body.messages.slice(-20) : [];
  const validMessages = messages
    .filter(message => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string')
    .map(message => ({ role: message.role, content: message.content.slice(0, 4000) }));
  if (!validMessages.length) return res.status(400).json({ error: 'messages percakapan wajib.' });
  try {
    const result = await requestChat([
      {
        role: 'system',
        content: 'Anda adalah asisten akademik untuk pengembangan program studi dan kurikulum perguruan tinggi di Indonesia. Jawab dalam bahasa Indonesia yang jelas, terstruktur, dan praktis. Jika informasi resmi tidak tersedia, nyatakan keterbatasannya dan jangan mengarang.',
      },
      ...validMessages,
    ], { maxTokens: 1600, temperature: 0.3 });
    res.json({ content: result.content, model: result.model });
  } catch (error) { respondError(res, error); }
});

router.post('/generate-rps', validateRpsId, async (req, res) => {
  try {
    res.json(await generateRps(req.rpsId, String(req.body.instruction || '').slice(0, 1000)));
  } catch (error) { respondError(res, error); }
});

router.post('/generate-cpmk', validateRpsId, async (req, res) => {
  try {
    res.json(await generateCpmk(req.rpsId, String(req.body.instruction || '').slice(0, 1000), {
      count: Number(req.body.count),
      bloom: String(req.body.bloom || ''),
      focus: String(req.body.focus || ''),
      notes: String(req.body.notes || ''),
    }));
  } catch (error) { respondError(res, error); }
});

router.post('/generate-subcpmk', validateRpsId, async (req, res) => {
  const parentId = String(req.body.parentId || '').trim();
  if (!parentId) return res.status(400).json({ error: 'parentId CPMK induk wajib.' });
  try {
    res.json(await generateSubCpmk(req.rpsId, parentId, String(req.body.instruction || '').slice(0, 1000)));
  } catch (error) { respondError(res, error); }
});

router.post('/generate-section', validateRpsId, async (req, res) => {
  const section = String(req.body.section || '').trim();
  if (!section) return res.status(400).json({ error: 'section wajib.' });
  try {
    res.json(await generateSection(req.rpsId, section.slice(0, 80), String(req.body.instruction || '').slice(0, 1000)));
  } catch (error) { respondError(res, error); }
});

router.post('/generate-evaluation-report', async (req, res) => {
  if (!req.body.calculation || typeof req.body.calculation !== 'object') {
    return res.status(400).json({ error: 'calculation hasil perhitungan terverifikasi wajib.' });
  }
  try {
    res.json(await generateEvaluationReport(req.body.calculation, req.body.context || {}));
  } catch (error) { respondError(res, error); }
});

module.exports = router;
