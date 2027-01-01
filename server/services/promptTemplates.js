const SYSTEM = `Anda adalah ahli OBE, pengembangan kurikulum perguruan tinggi, standar pendidikan tinggi Indonesia, pemetaan CPL-CPMK, dan asesmen akademik. Tulis formal dalam Bahasa Indonesia. Gunakan kata kerja terukur. Jangan mengarang CPL, kode, kurikulum, prasyarat, referensi, atau persyaratan akademik. Gunakan hanya data yang diberikan. Jika data tidak cukup, nyatakan keterbatasannya. Jangan menjelaskan proses berpikir.`;

function sectionPrompt(section, context, instruction) {
  return {
    system: SYSTEM,
    user: `DATA TERSEDIA:\n${JSON.stringify(context, null, 2)}\n\nBAGIAN: ${section}\nINSTRUKSI: ${instruction}\n\nKembalikan hanya teks akademik final untuk bagian tersebut. Jangan gunakan markdown atau penjelasan tambahan.`,
  };
}

function cpmkPrompt(context) {
  const count = Number(context.count);
  const countInstruction = Number.isInteger(count) && count > 0
    ? `Susun tepat ${count} CPMK.`
    : 'Susun 3–5 CPMK.';
  return {
    system: SYSTEM,
    user: `DATA TERSEDIA:\n${JSON.stringify(context, null, 2)}\n\n${countInstruction} Setiap CPMK harus terukur, logis, sesuai karakter mata kuliah, dan dipetakan hanya ke CPL yang tersedia. Level Bloom, fokus kompetensi, dan catatan tambahan pada data harus dipenuhi jika tersedia. Kembalikan JSON valid dengan bentuk {"cpmk":[{"id":"CPMK-1","text":"...","cpls":["CPL-..."],"weight":0,"bloom":"..."}]}.\nGunakan id CPMK-1, CPMK-2, ... dan bobot hanya jika dapat dibagi secara wajar; jika tidak, gunakan 0. Jangan mengarang CPL.`,
  };
}

function subCpmkPrompt(context) {
  return {
    system: SYSTEM,
    user: `DATA TERSEDIA:\n${JSON.stringify(context, null, 2)}\n\nSusun 2–3 Sub-CPMK bertahap untuk CPMK induk yang diberikan. Kembalikan JSON valid dengan bentuk {"subCpmk":[{"id":"Sub-CPMK-1","text":"...","parentId":"CPMK-1","weight":0}]}. Jangan mengarang induk CPMK atau CPL.`,
  };
}

module.exports = { sectionPrompt, cpmkPrompt, subCpmkPrompt };
