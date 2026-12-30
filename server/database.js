const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(process.env.DATABASE_PATH || path.join(__dirname, '..', 'data.sqlite'));
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS faculties (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS study_programs (id INTEGER PRIMARY KEY AUTOINCREMENT, faculty_id INTEGER, name TEXT NOT NULL, degree TEXT NOT NULL CHECK(degree IN ('S1','S2','S3','Profesi')), active INTEGER DEFAULT 1, code TEXT, FOREIGN KEY(faculty_id) REFERENCES faculties(id));
CREATE TABLE IF NOT EXISTS curriculum_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, study_program_id INTEGER NOT NULL, version_name TEXT NOT NULL, active INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(study_program_id) REFERENCES study_programs(id), UNIQUE(study_program_id,version_name));
CREATE TABLE IF NOT EXISTS curriculum_sources (id INTEGER PRIMARY KEY AUTOINCREMENT, study_program_id INTEGER, curriculum_version_id INTEGER, original_name TEXT NOT NULL, stored_path TEXT NOT NULL, sha256 TEXT, import_status TEXT DEFAULT 'pending', import_errors TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(study_program_id) REFERENCES study_programs(id), FOREIGN KEY(curriculum_version_id) REFERENCES curriculum_versions(id));
CREATE TABLE IF NOT EXISTS worksheet_mappings (id INTEGER PRIMARY KEY AUTOINCREMENT, source_id INTEGER NOT NULL, worksheet_name TEXT NOT NULL, alias TEXT, classification TEXT, column_mapping TEXT, confirmed INTEGER DEFAULT 0, FOREIGN KEY(source_id) REFERENCES curriculum_sources(id));
CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY AUTOINCREMENT, study_program_id INTEGER NOT NULL, curriculum_version_id INTEGER NOT NULL, code TEXT, name TEXT NOT NULL, sks INTEGER, semester INTEGER, classification TEXT, description TEXT, body_of_knowledge TEXT, source_sheet TEXT, source_cell TEXT, UNIQUE(curriculum_version_id,code,name));
CREATE TABLE IF NOT EXISTS cpls (id INTEGER PRIMARY KEY AUTOINCREMENT, study_program_id INTEGER NOT NULL, curriculum_version_id INTEGER NOT NULL, code TEXT NOT NULL, formulation TEXT NOT NULL, source_sheet TEXT, source_cell TEXT, UNIQUE(curriculum_version_id,code));
CREATE TABLE IF NOT EXISTS course_cpl (course_id INTEGER NOT NULL, cpl_id INTEGER NOT NULL, PRIMARY KEY(course_id,cpl_id), FOREIGN KEY(course_id) REFERENCES courses(id), FOREIGN KEY(cpl_id) REFERENCES cpls(id));
CREATE TABLE IF NOT EXISTS rps_documents (id INTEGER PRIMARY KEY AUTOINCREMENT, study_program_id INTEGER NOT NULL, curriculum_version_id INTEGER NOT NULL, course_id INTEGER NOT NULL, title TEXT NOT NULL, mode TEXT CHECK(mode IN ('manual','ai')), status TEXT DEFAULT 'draft', payload TEXT NOT NULL DEFAULT '{}', validation TEXT NOT NULL DEFAULT '{}', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(study_program_id) REFERENCES study_programs(id), FOREIGN KEY(curriculum_version_id) REFERENCES curriculum_versions(id), FOREIGN KEY(course_id) REFERENCES courses(id));
CREATE TABLE IF NOT EXISTS llm_configs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, provider TEXT, base_url TEXT, model TEXT, active INTEGER DEFAULT 0, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS validation_results (id INTEGER PRIMARY KEY AUTOINCREMENT, rps_id INTEGER NOT NULL, severity TEXT NOT NULL, code TEXT NOT NULL, message TEXT NOT NULL, section TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(rps_id) REFERENCES rps_documents(id));
`);

const studyProgramsSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='study_programs'").get().sql;
if (!studyProgramsSql.includes("'Profesi'")) {
  db.pragma('foreign_keys = OFF');
  db.pragma('legacy_alter_table = ON');
  try {
    db.exec(`
      BEGIN;
      ALTER TABLE study_programs RENAME TO study_programs_legacy;
      CREATE TABLE study_programs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        faculty_id INTEGER,
        name TEXT NOT NULL,
        degree TEXT NOT NULL CHECK(degree IN ('S1','S2','S3','Profesi')),
        active INTEGER DEFAULT 1,
        code TEXT,
        FOREIGN KEY(faculty_id) REFERENCES faculties(id)
      );
      INSERT INTO study_programs(id,faculty_id,name,degree,active)
        SELECT id,faculty_id,name,degree,active FROM study_programs_legacy;
      DROP TABLE study_programs_legacy;
      COMMIT;
    `);
  } catch (error) {
    if (db.inTransaction) db.exec('ROLLBACK');
    throw error;
  } finally {
    db.pragma('legacy_alter_table = OFF');
    db.pragma('foreign_keys = ON');
  }
  const foreignKeyErrors = db.prepare('PRAGMA foreign_key_check').all();
  if (foreignKeyErrors.length) {
    throw new Error(`Foreign-key errors after study program migration: ${JSON.stringify(foreignKeyErrors)}`);
  }
}

const studyProgramColumns = new Set(db.prepare('PRAGMA table_info(study_programs)').all().map(row => row.name));
if (!studyProgramColumns.has('code')) db.exec('ALTER TABLE study_programs ADD COLUMN code TEXT');
const courseColumns = new Set(db.prepare('PRAGMA table_info(courses)').all().map(row => row.name));
if (!courseColumns.has('body_of_knowledge')) db.exec('ALTER TABLE courses ADD COLUMN body_of_knowledge TEXT');
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_study_programs_name_degree ON study_programs(name,degree);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_study_programs_code ON study_programs(code) WHERE code IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_curriculum_sources_sha256 ON curriculum_sources(sha256) WHERE sha256 IS NOT NULL;
`);

module.exports = db;
