const express = require('express');
const db = require('../database');
const { calculate } = require('../services/cplCalculation');

const router = express.Router();

router.post('/calculate', (req, res) => {
  const rpsId = Number(req.body.rpsId);
  if (!Number.isInteger(rpsId) || rpsId <= 0) return res.status(400).json({ error: 'rpsId wajib berupa bilangan bulat positif.' });
  const rps = db.prepare('SELECT payload FROM rps_documents WHERE id=?').get(rpsId);
  if (!rps) return res.status(404).json({ error: 'RPS tidak ditemukan.' });
  let payload;
  try { payload = JSON.parse(rps.payload || '{}'); } catch { return res.status(422).json({ error: 'Payload RPS tidak valid JSON.' }); }
  if (!Array.isArray(req.body.assessmentScores)) return res.status(400).json({ error: 'assessmentScores wajib berupa array.' });
  if (!req.body.assessmentAllocations || typeof req.body.assessmentAllocations !== 'object') {
    return res.status(400).json({ error: 'assessmentAllocations wajib berupa objek alokasi CPMK per asesmen.' });
  }
  const result = calculate({
    payload,
    assessmentScores: req.body.assessmentScores,
    assessmentAllocations: req.body.assessmentAllocations,
    targetThreshold: req.body.targetThreshold,
  });
  res.json(result);
});

module.exports = router;
