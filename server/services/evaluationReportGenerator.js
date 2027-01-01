const { requestChat } = require('./llmService');

async function generateEvaluationReport(calculation, context = {}) {
  const system = `Anda adalah ahli evaluasi CPL, OBE, dan jaminan mutu pendidikan tinggi. Tulis formal dalam Bahasa Indonesia. Anda hanya boleh menafsirkan angka yang diberikan. Jangan menghitung ulang, mengubah angka, membuat data mahasiswa, atau menyimpulkan sebab kausal tanpa bukti. Bedakan fakta, interpretasi, dan keterbatasan. Jika data tidak lengkap, nyatakan keterbatasannya.`;
  const user = `HASIL PERHITUNGAN TERVERIFIKASI:\n${JSON.stringify(calculation, null, 2)}\n\nKONTEKS RPS:\n${JSON.stringify(context, null, 2)}\n\nSusun laporan evaluasi akademik dengan bagian: latar belakang, metodologi, ringkasan CPL, analisis CPMK, target vs aktual, kesenjangan, implementasi pembelajaran, rekomendasi kurikulum, rekomendasi asesmen, dan tindak lanjut PPEPP. Kembalikan JSON valid dengan keys: background, methodology, cplSummary, cpmkAnalysis, targetVsActual, gaps, implementation, curriculumRecommendations, assessmentRecommendations, ppeppFollowUp.`;
  const result = await requestChat([
    { role: 'system', content: system },
    { role: 'user', content: user },
  ], { responseFormat: 'json', maxTokens: 2200 });
  const cleaned = result.content.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return { report: JSON.parse(cleaned), model: result.model };
}

module.exports = { generateEvaluationReport };
