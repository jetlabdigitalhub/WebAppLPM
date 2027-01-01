const db = require('../database');
const { requestChat } = require('./llmService');
const { sectionPrompt, cpmkPrompt, subCpmkPrompt } = require('./promptTemplates');

function loadCourseContext(rpsId) {
  const rps = db.prepare(`
    SELECT r.*, c.name course_name, c.code course_code, c.sks, c.semester,
      c.classification, c.description course_description, c.body_of_knowledge,
      sp.name study_program_name, sp.degree, cv.version_name
    FROM rps_documents r
    JOIN courses c ON c.id=r.course_id
    JOIN study_programs sp ON sp.id=r.study_program_id
    JOIN curriculum_versions cv ON cv.id=r.curriculum_version_id
    WHERE r.id=?
  `).get(rpsId);
  if (!rps) return null;
  const cpls = db.prepare(`
    SELECT c.code, c.formulation
    FROM cpls c
    JOIN course_cpl cc ON cc.cpl_id=c.id
    WHERE cc.course_id=? ORDER BY c.code
  `).all(rps.course_id);
  let payload = {};
  try { payload = JSON.parse(rps.payload || '{}'); } catch { payload = {}; }
  const payloadCpls = Array.isArray(payload.cpls) ? payload.cpls : [];
  const mergedCpls = [...cpls];
  for (const cpl of payloadCpls) {
    if (!mergedCpls.some(item => item.code === cpl.code)) mergedCpls.push(cpl);
  }
  return {
    rpsId,
    course: {
      code: rps.course_code,
      name: rps.course_name,
      sks: rps.sks,
      semester: rps.semester,
      classification: rps.classification,
      description: rps.course_description,
      bodyOfKnowledge: rps.body_of_knowledge,
      studyProgram: rps.study_program_name,
      degree: rps.degree,
      curriculumVersion: rps.version_name,
    },
    cpls: mergedCpls,
    currentPayload: payload,
  };
}

function parseJson(content) {
  const cleaned = content.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned);
}

async function generateSection(rpsId, section, instruction = '') {
  const context = loadCourseContext(rpsId);
  if (!context) {
    const error = new Error('RPS tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  const prompt = sectionPrompt(section, context, instruction || `Susun teks akademik untuk bagian ${section}.`);
  const result = await requestChat([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.user },
  ], { maxTokens: 700 });
  return { text: result.content.trim(), model: result.model };
}

async function generateCpmk(rpsId, instruction = '', options = {}) {
  const context = loadCourseContext(rpsId);
  if (!context) {
    const error = new Error('RPS tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  const prompt = cpmkPrompt({ ...context, instruction, count: options.count, bloom: options.bloom, focus: options.focus, notes: options.notes });
  const result = await requestChat([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.user },
  ], { responseFormat: 'json', maxTokens: 1000 });
  const json = parseJson(result.content);
  if (!Array.isArray(json.cpmk)) throw new Error('Respons CPMK tidak memiliki array cpmk.');
  return { cpmk: json.cpmk, model: result.model };
}

async function generateSubCpmk(rpsId, parentId, instruction = '') {
  const context = loadCourseContext(rpsId);
  if (!context) {
    const error = new Error('RPS tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  const parent = context.currentPayload.cpmk?.find(item => item.id === parentId);
  if (!parent) {
    const error = new Error('CPMK induk tidak ditemukan pada RPS.');
    error.status = 400;
    throw error;
  }
  const prompt = subCpmkPrompt({ ...context, parentCpmk: parent, instruction });
  const result = await requestChat([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.user },
  ], { responseFormat: 'json', maxTokens: 900 });
  const json = parseJson(result.content);
  if (!Array.isArray(json.subCpmk)) throw new Error('Respons Sub-CPMK tidak memiliki array subCpmk.');
  return { subCpmk: json.subCpmk, model: result.model };
}

async function generateRps(rpsId, instruction = '') {
  const context = loadCourseContext(rpsId);
  if (!context) {
    const error = new Error('RPS tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  const prompt = sectionPrompt('RPS lengkap', context, `${instruction} Susun JSON valid untuk struktur RPS manual dengan keys: cpls (array code/formulation), cpmk (array id/text/cpls/weight/bloom/target/achievement/followUp), subCpmk (array id/text/parentId/weight/bloom/week), description, materials (array), islamicValues, weekly (array 16 minggu dengan week/topic/indicator/activity/assessment/weight), assessments (array name/weight/cpmk/technique/form/week), learningMethods, modality, assessmentMethods, references, prerequisites, rubric (array aspect/indicator/weight/excellent/good/adequate/poor/veryPoor), evaluationAnalysis, evaluationFollowUp, lecturerReflection. Gunakan hanya CPL dan CPMK yang tersedia. Jangan mengarang data pencapaian aktual atau nilai mahasiswa.`);
  const result = await requestChat([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.user },
  ], { responseFormat: 'json', maxTokens: 1800 });
  return { ...parseJson(result.content), model: result.model };
}

module.exports = { generateSection, generateCpmk, generateSubCpmk, generateRps, loadCourseContext };
