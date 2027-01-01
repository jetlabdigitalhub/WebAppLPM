function parseCpmkCodes(value) {
  if (Array.isArray(value)) return value.map(String).map(code => code.trim()).filter(Boolean);
  return String(value || '').split(',').map(code => code.trim()).filter(Boolean);
}

function round(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculate({ payload, assessmentScores, assessmentAllocations, targetThreshold }) {
  const warnings = [];
  const cpmks = Array.isArray(payload.cpmk) ? payload.cpmk : [];
  const cpls = Array.isArray(payload.cpls) ? payload.cpls : [];
  const assessments = Array.isArray(payload.assessments) ? payload.assessments : [];
  const students = [...new Set((assessmentScores || []).map(row => String(row.studentId ?? 'anonymous')))];
  const threshold = Number(targetThreshold);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
    warnings.push('Target threshold tidak valid atau tidak diberikan; status tercapai/tidak tercapai tidak ditentukan.');
  }
  if (!cpmks.length) warnings.push('CPMK tidak tersedia pada RPS.');
  if (!cpls.length) warnings.push('CPL tidak tersedia pada RPS.');
  if (!assessments.length) warnings.push('Komponen asesmen tidak tersedia pada RPS.');
  if (!assessmentScores?.length) warnings.push('Skor aktual mahasiswa tidak tersedia.');

  const allocations = assessmentAllocations || {};
  const cpmkResults = {};
  const studentResults = {};

  for (const studentId of students) {
    const studentScores = (assessmentScores || []).filter(row => String(row.studentId ?? 'anonymous') === studentId);
    const cpmkValues = {};
    for (const cpmk of cpmks) {
      let weightedSum = 0;
      let weightSum = 0;
      for (const assessment of assessments) {
        const mapped = parseCpmkCodes(assessment.cpmk);
        if (!mapped.includes(cpmk.id)) continue;
        const allocation = Number(allocations[assessment.name]?.[cpmk.id]);
        if (!Number.isFinite(allocation) || allocation <= 0) {
          warnings.push(`Alokasi CPMK "${cpmk.id}" pada asesmen "${assessment.name}" belum tersedia atau tidak valid.`);
          continue;
        }
        const scoreRow = studentScores.find(row => row.assessmentName === assessment.name);
        const score = Number(scoreRow?.score);
        const assessmentWeight = Number(assessment.weight);
        if (!Number.isFinite(score) || score < 0 || score > 100) {
          warnings.push(`Skor aktual "${assessment.name}" untuk mahasiswa ${studentId} tidak valid atau tidak tersedia.`);
          continue;
        }
        if (!Number.isFinite(assessmentWeight) || assessmentWeight <= 0) {
          warnings.push(`Bobot asesmen "${assessment.name}" tidak valid.`);
          continue;
        }
        const contribution = assessmentWeight * allocation / 100;
        weightedSum += score * contribution;
        weightSum += contribution;
      }
      if (weightSum > 0) cpmkValues[cpmk.id] = round(weightedSum / weightSum);
    }
    studentResults[studentId] = cpmkValues;
  }

  const cpmkIds = cpmks.map(item => item.id);
  for (const cpmkId of cpmkIds) {
    const values = Object.values(studentResults).map(result => result[cpmkId]).filter(Number.isFinite);
    cpmkResults[cpmkId] = values.length ? round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
  }

  const cplResults = {};
  for (const cpl of cpls) {
    const mapped = cpmks.filter(cpmk => parseCpmkCodes(cpmk.cpls).includes(cpl.code));
    let weightedSum = 0;
    let weightSum = 0;
    for (const cpmk of mapped) {
      const achievement = cpmkResults[cpmk.id];
      const weight = Number(cpmk.weight);
      if (Number.isFinite(achievement) && Number.isFinite(weight) && weight > 0) {
        weightedSum += achievement * weight;
        weightSum += weight;
      }
    }
    const achievement = weightSum > 0 ? round(weightedSum / weightSum) : null;
    cplResults[cpl.code] = {
      achievement,
      target: Number.isFinite(threshold) ? threshold : null,
      status: achievement !== null && Number.isFinite(threshold)
        ? (achievement >= threshold ? 'achieved' : 'unachieved')
        : 'undetermined',
      gap: achievement !== null && Number.isFinite(threshold) ? round(achievement - threshold) : null,
      mappedCpmk: mapped.map(item => item.id),
    };
  }

  return {
    method: 'Deterministic weighted calculation from RPS mapping and supplied actual scores.',
    targetThreshold: Number.isFinite(threshold) ? threshold : null,
    studentResults,
    classCpmkResults: cpmkResults,
    cplResults,
    warnings: [...new Set(warnings)],
  };
}

module.exports = { calculate };
