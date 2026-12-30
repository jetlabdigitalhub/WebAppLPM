const test=require('node:test');const assert=require('node:assert/strict');
require('../server/seedCurriculum');
const db=require('../server/database');

test('seeds all requested faculties and programs, including professional level',()=>{
  assert.equal(db.prepare('SELECT COUNT(*) c FROM faculties').get().c,5);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM study_programs').get().c,31);
  assert.equal(db.prepare("SELECT degree FROM study_programs WHERE code='PPG-PROF'").get().degree,'Profesi');
  assert.equal(db.prepare("SELECT COUNT(*) c FROM study_programs WHERE faculty_id=(SELECT id FROM faculties WHERE name='Fakultas Tarbiyah')").get().c,10);
});

test('imports real courses with source traceability and program-specific versions',()=>{
  assert.equal(db.prepare('SELECT COUNT(*) c FROM curriculum_sources').get().c,29);
  assert.ok(db.prepare('SELECT COUNT(*) c FROM courses').get().c>1400);
  const pbaS2=db.prepare(`
    SELECT COUNT(*) c FROM courses c
    JOIN study_programs sp ON sp.id=c.study_program_id
    JOIN curriculum_versions cv ON cv.id=c.curriculum_version_id
    WHERE sp.code='PBA-S2' AND cv.active=1
  `).get().c;
  assert.ok(pbaS2>0);
  const paiS1=db.prepare(`
    SELECT COUNT(*) c FROM courses c
    JOIN study_programs sp ON sp.id=c.study_program_id
    JOIN curriculum_versions cv ON cv.id=c.curriculum_version_id
    WHERE sp.code='PAI-S1' AND cv.active=1
  `).get().c;
  assert.equal(paiS1,67);
  assert.equal(db.prepare(`
    SELECT COUNT(*) c FROM courses c
    JOIN study_programs sp ON sp.id=c.study_program_id
    JOIN curriculum_versions cv ON cv.id=c.curriculum_version_id
    WHERE sp.code='PAI-S1' AND cv.active=1
      AND c.code IS NULL AND c.sks IS NULL AND c.semester IS NULL AND c.classification IS NULL
  `).get().c,0);
  assert.equal(db.prepare(`
    SELECT COUNT(*) c FROM courses
    WHERE code IS NULL AND sks IS NULL AND semester IS NULL AND classification IS NULL
  `).get().c,0);
  assert.equal(db.prepare(`
    SELECT COUNT(*) c FROM courses
    WHERE lower(name) LIKE 'keterangan%'
      OR lower(name) LIKE '%to indicate students are introduced%'
      OR lower(name) LIKE '%indicates the outcome is reinforced%'
      OR lower(name) LIKE '%indicates that students have had sufficient practice%'
      OR lower(name) LIKE '%indicates where evidence might be collected%'
  `).get().c,0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM courses WHERE code='PAI101' AND name='Metodologi Penelitian'").get().c,0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM courses c JOIN study_programs sp ON sp.id=c.study_program_id WHERE sp.code='FALAK-S1'").get().c,0);
  assert.ok(db.prepare("SELECT COUNT(*) c FROM courses WHERE source_sheet IS NOT NULL AND source_cell IS NOT NULL").get().c>1400);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});
