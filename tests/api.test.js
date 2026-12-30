const test=require('node:test');const assert=require('node:assert/strict');
const db=require('../server/database');

test('database seeds a study program and course',()=>{assert.ok(db.prepare('SELECT COUNT(*) c FROM study_programs').get().c>=1);assert.ok(db.prepare('SELECT COUNT(*) c FROM courses').get().c>=1)});
