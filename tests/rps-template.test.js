const test = require('node:test');
const assert = require('node:assert/strict');

test('builds a course-specific Indonesian template from curriculum metadata', async () => {
  const { createRpsTemplate } = await import('../frontend/src/rpsTemplate.js');
  const template = createRpsTemplate({
    course_name: 'Psikologi Pendidikan',
    description: 'Teori psikologi perkembangan dan belajar untuk memahami karakteristik peserta didik.',
    body_of_knowledge: 'Ilmu Pendidikan & Kependidikan',
    cpls: [{ code: 'CPL-2', formulation: 'Mampu menerapkan prinsip pendidikan.' }],
  });

  assert.equal(template.description, 'Teori psikologi perkembangan dan belajar untuk memahami karakteristik peserta didik.');
  assert.match(template.materials[0], /Psikologi Pendidikan/);
  assert.match(template.materials[1], /Ilmu Pendidikan & Kependidikan/);
  assert.equal(template.cpls[0].code, 'CPL-2');
  assert.equal(template.cpmk.length, 5);
  assert.equal(template.subCpmk.reduce((sum, item) => sum + item.weight, 0), 100);
  assert.equal(template.weekly.length, 16);
  assert.equal(template.weekly[7].assessment, 'Ujian Tengah Semester');
  assert.equal(template.weekly[15].assessment, 'Ujian Akhir Semester');
  assert.equal(template.assessments.reduce((sum, item) => sum + item.weight, 0), 100);
});

test('fills blank fields without replacing existing user content', async () => {
  const { createRpsTemplate, mergeRpsTemplate } = await import('../frontend/src/rpsTemplate.js');
  const template = createRpsTemplate({
    course_name: 'Bahasa Indonesia',
    description: 'Penguatan kemampuan berbahasa dan penulisan ilmiah.',
    body_of_knowledge: 'Kebahasaan/Linguistik Indonesia',
  });
  const existing = {
    description: 'Deskripsi yang sudah diedit pengguna.',
    weekly: Array.from({ length: 16 }, (_, index) => ({
      week: index + 1,
      topic: index === 0 ? 'Topik pilihan pengguna' : '',
      indicator: '',
      activity: '',
      assessment: '',
      weight: '',
    })),
  };

  const result = mergeRpsTemplate(existing, template);

  assert.equal(result.description, existing.description);
  assert.equal(result.weekly[0].topic, 'Topik pilihan pengguna');
  assert.ok(result.weekly[0].indicator);
  assert.ok(result.weekly[1].topic);
  assert.equal(result.cpmk.length, 5);
  assert.equal(result.assessments.length, 6);
});

test('distinguishes an untouched editor payload from a filled RPS', async () => {
  const { hasRpsContent } = await import('../frontend/src/rpsTemplate.js');
  const defaults = {
    description: '',
    weekly: [{ week: 1, topic: '', indicator: '' }],
    gradeConversions: [{ grade: 'A', range: '80+' }],
  };

  assert.equal(hasRpsContent(structuredClone(defaults), defaults), false);
  assert.equal(hasRpsContent({
    ...structuredClone(defaults),
    weekly: [{ week: 1, topic: 'Pengantar', indicator: '' }],
  }, defaults), true);
  assert.equal(hasRpsContent({
    ...structuredClone(defaults),
    gradeConversions: [{ grade: 'A', range: '85+' }],
  }, defaults), true);
});
