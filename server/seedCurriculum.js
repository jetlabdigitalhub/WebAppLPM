const fs = require('fs');
const path = require('path');
const db = require('./database');

const curriculumDir = path.join(__dirname, '..', 'curriculum_data');
const programsCatalog = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'programs.json'), 'utf8'));
const academicCatalogPath = path.join(curriculumDir, 'academic_catalog.json');

const seedCurriculum = db.transaction(() => {
  const insertFaculty = db.prepare('INSERT INTO faculties(name) VALUES (?) ON CONFLICT(name) DO NOTHING');
  const findFaculty = db.prepare('SELECT id FROM faculties WHERE name = ?');
  const findProgram = db.prepare('SELECT id FROM study_programs WHERE code = ?');
  const insertProgram = db.prepare(`
    INSERT INTO study_programs(faculty_id,name,degree,code)
    VALUES (@facultyId,@name,@degree,@code)
    ON CONFLICT(name,degree) DO UPDATE SET faculty_id=excluded.faculty_id, code=excluded.code
  `);

  const oldFaculty = db.prepare("SELECT id FROM faculties WHERE name='Fakultas Tarbiyah dan Ilmu Keguruan'").get();
  const tarbiyah = programsCatalog.faculties.find(faculty => faculty.name === 'Fakultas Tarbiyah');
  const oldPai = db.prepare("SELECT id FROM study_programs WHERE name='Pendidikan Agama Islam' AND degree='S1'").get();
  if (oldFaculty && oldPai) {
    insertFaculty.run(tarbiyah.name);
    const newFacultyId = findFaculty.get(tarbiyah.name).id;
    db.prepare("UPDATE study_programs SET faculty_id=?,name=?,code='PAI-S1' WHERE id=?")
      .run(newFacultyId, tarbiyah.programs[0].name, oldPai.id);
    if (db.prepare('SELECT COUNT(*) AS count FROM study_programs WHERE faculty_id=?').get(oldFaculty.id).count === 0) {
      db.prepare('DELETE FROM faculties WHERE id=?').run(oldFaculty.id);
    }
  }

  for (const faculty of programsCatalog.faculties) {
    insertFaculty.run(faculty.name);
    const facultyId = findFaculty.get(faculty.name).id;
    for (const program of faculty.programs) {
      insertProgram.run({
        facultyId,
        name: program.name,
        degree: program.degree,
        code: program.code,
      });
    }
  }

  if (!fs.existsSync(academicCatalogPath)) return;
  const academicCatalog = JSON.parse(fs.readFileSync(academicCatalogPath, 'utf8'));
  const insertVersion = db.prepare(`
    INSERT INTO curriculum_versions(study_program_id,version_name,active)
    VALUES (?,?,0)
    ON CONFLICT(study_program_id,version_name) DO NOTHING
  `);
  const findVersion = db.prepare('SELECT id FROM curriculum_versions WHERE study_program_id=? AND version_name=?');
  const insertSource = db.prepare(`
    INSERT OR IGNORE INTO curriculum_sources(study_program_id,curriculum_version_id,original_name,stored_path,sha256,import_status,import_errors)
    VALUES (?,?,?,?,?,?,?)
  `);
  const insertCourse = db.prepare(`
    INSERT OR IGNORE INTO courses(
      study_program_id,curriculum_version_id,code,name,sks,semester,classification,description,
      body_of_knowledge,source_sheet,source_cell
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `);
  const replaceSourceCourses = db.prepare(`
    DELETE FROM courses
    WHERE curriculum_version_id=? AND source_sheet IS NOT NULL AND source_cell IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM rps_documents WHERE course_id=courses.id)
  `);
  const activeVersions = new Map();

  for (const workbook of academicCatalog.workbooks) {
    if (!workbook.programCode || workbook.status === 'error' || workbook.status === 'unmapped') continue;
    const program = findProgram.get(workbook.programCode);
    if (!program) continue;
    const versionName = workbook.filename;
    insertVersion.run(program.id, versionName);
    const version = findVersion.get(program.id, versionName);
    replaceSourceCourses.run(version.id);
    insertSource.run(
      program.id,
      version.id,
      workbook.filename,
      `${academicCatalog.archive}#${workbook.filename}`,
      workbook.sha256,
      workbook.status,
      JSON.stringify(workbook.errors || []),
    );
    if (workbook.active) activeVersions.set(program.id, version.id);

    for (const course of workbook.courses || []) {
      insertCourse.run(
        program.id,
        version.id,
        course.code,
        course.name,
        course.sks,
        course.semester,
        course.classification,
        course.description,
        course.bodyOfKnowledge,
        course.sourceSheet,
        course.sourceCell,
      );
    }
  }

  const deactivateProgramVersions = db.prepare('UPDATE curriculum_versions SET active=0 WHERE study_program_id=?');
  const activateVersion = db.prepare('UPDATE curriculum_versions SET active=1 WHERE id=?');
  for (const [programId, versionId] of activeVersions) {
    deactivateProgramVersions.run(programId);
    activateVersion.run(versionId);
  }

  const demoCourse = db.prepare(`
    SELECT id,curriculum_version_id FROM courses
    WHERE code='PAI101' AND name='Metodologi Penelitian'
      AND description='[Belum tersedia]—lengkapi dari kurikulum resmi'
      AND NOT EXISTS (SELECT 1 FROM rps_documents WHERE course_id=courses.id)
  `).get();
  if (demoCourse) {
    db.prepare('DELETE FROM courses WHERE id=?').run(demoCourse.id);
    db.prepare(`
      DELETE FROM curriculum_versions
      WHERE id=? AND version_name='Kurikulum 2024'
        AND NOT EXISTS (SELECT 1 FROM courses WHERE curriculum_version_id=?)
        AND NOT EXISTS (SELECT 1 FROM curriculum_sources WHERE curriculum_version_id=?)
        AND NOT EXISTS (SELECT 1 FROM rps_documents WHERE curriculum_version_id=?)
    `).run(demoCourse.curriculum_version_id, demoCourse.curriculum_version_id, demoCourse.curriculum_version_id, demoCourse.curriculum_version_id);
  }

});

seedCurriculum();

module.exports = seedCurriculum;
