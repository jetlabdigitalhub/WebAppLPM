require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');
const db = require('./database');
require('./seedCurriculum');
const aiRoutes = require('./routes/ai');
const evaluationRoutes = require('./routes/evaluation');

const app = express();
app.use(cors());
app.use(express.json({limit:'10mb'}));
app.use('/api/ai', aiRoutes);
app.use('/api/evaluation', evaluationRoutes);

const uploadsDir = path.join(__dirname,'..','uploads');
fs.mkdirSync(uploadsDir,{recursive:true});
const upload = multer({dest:uploadsDir,limits:{fileSize:50*1024*1024}});

app.get('/api/health',(_,res)=>res.json({ok:true}));
app.get('/api/faculties',(req,res)=>res.json(db.prepare('SELECT * FROM faculties ORDER BY name').all()));
app.get('/api/study-programs',(req,res)=>{
  const {facultyId}=req.query;
  const programs=facultyId
    ? db.prepare(`SELECT sp.*, f.name faculty_name FROM study_programs sp JOIN faculties f ON f.id=sp.faculty_id WHERE sp.active=1 AND sp.faculty_id=? ORDER BY sp.name`).all(facultyId)
    : db.prepare(`SELECT sp.*, f.name faculty_name FROM study_programs sp JOIN faculties f ON f.id=sp.faculty_id WHERE sp.active=1 ORDER BY f.name,sp.name`).all();
  res.json(programs);
});
app.get('/api/curricula',(req,res)=>{
  const rows=req.query.studyProgramId
    ? db.prepare(`SELECT cv.*, sp.name study_program_name, sp.degree FROM curriculum_versions cv JOIN study_programs sp ON sp.id=cv.study_program_id WHERE cv.study_program_id=? ORDER BY cv.active DESC,cv.created_at DESC`).all(req.query.studyProgramId)
    : db.prepare(`SELECT cv.*, sp.name study_program_name, sp.degree FROM curriculum_versions cv JOIN study_programs sp ON sp.id=cv.study_program_id ORDER BY sp.name,cv.active DESC,cv.created_at DESC`).all();
  res.json(rows);
});
app.get('/api/courses',(req,res)=>{
  const {studyProgramId,curriculumVersionId}=req.query;
  if(!studyProgramId||!curriculumVersionId) return res.status(400).json({error:'studyProgramId dan curriculumVersionId wajib'});
  const validCurriculum=db.prepare('SELECT 1 FROM curriculum_versions WHERE id=? AND study_program_id=?').get(curriculumVersionId,studyProgramId);
  if(!validCurriculum) return res.status(400).json({error:'Versi kurikulum tidak terhubung dengan program studi yang dipilih'});
  res.json(db.prepare('SELECT * FROM courses WHERE study_program_id=? AND curriculum_version_id=? ORDER BY semester,name').all(studyProgramId,curriculumVersionId));
});
app.get('/api/courses/:id',(req,res)=>{
  const course=db.prepare('SELECT c.*, sp.name study_program_name, sp.degree, cv.version_name FROM courses c JOIN study_programs sp ON sp.id=c.study_program_id JOIN curriculum_versions cv ON cv.id=c.curriculum_version_id WHERE c.id=?').get(req.params.id);
  if(!course) return res.status(404).json({error:'Mata kuliah tidak ditemukan'});
  const cpls=db.prepare(`SELECT c.* FROM cpls c JOIN course_cpl cc ON cc.cpl_id=c.id WHERE cc.course_id=?`).all(course.id);
  res.json({...course,cpls});
});

app.post('/api/curriculum/import',upload.array('files',30),(req,res)=>{
  const {studyProgramId,curriculumVersionId}=req.body;
  if(!req.files?.length) return res.status(400).json({error:'Tidak ada berkas'});
  const inserted=[];
  for(const file of req.files){
    const buf=fs.readFileSync(file.path); const sha=crypto.createHash('sha256').update(buf).digest('hex');
    const result=db.prepare(`INSERT INTO curriculum_sources(study_program_id,curriculum_version_id,original_name,stored_path,sha256,import_status) VALUES (?,?,?,?,?,?)`).run(studyProgramId||null,curriculumVersionId||null,file.originalname,file.path,sha,'parsed');
    inserted.push({id:result.lastInsertRowid,file:file.originalname});
  }
  res.status(201).json({imported:inserted});
});

app.post('/api/study-programs',(req,res)=>{
  const {facultyId,name,degree}=req.body;
  if(!name||!degree) return res.status(400).json({error:'Nama dan jenjang wajib'});
  const r=db.prepare('INSERT INTO study_programs(faculty_id,name,degree) VALUES (?,?,?)').run(facultyId||null,name,degree);
  res.status(201).json(db.prepare('SELECT * FROM study_programs WHERE id=?').get(r.lastInsertRowid));
});

app.get('/api/rps',(req,res)=>res.json(db.prepare(`SELECT r.*, c.name course_name, c.code course_code, sp.name study_program_name FROM rps_documents r JOIN courses c ON c.id=r.course_id JOIN study_programs sp ON sp.id=r.study_program_id ORDER BY r.updated_at DESC`).all()));
app.post('/api/rps',(req,res)=>{
  const {studyProgramId,curriculumVersionId,courseId,title,mode='manual',payload={}}=req.body;
  if(!studyProgramId||!curriculumVersionId||!courseId) return res.status(400).json({error:'Program studi, kurikulum, dan mata kuliah wajib'});
  const courseExists=db.prepare('SELECT 1 FROM courses WHERE id=? AND study_program_id=? AND curriculum_version_id=?').get(courseId,studyProgramId,curriculumVersionId);
  if(!courseExists) return res.status(400).json({error:'Mata kuliah tidak sesuai dengan program studi dan kurikulum yang dipilih'});
  const r=db.prepare(`INSERT INTO rps_documents(study_program_id,curriculum_version_id,course_id,title,mode,payload) VALUES (?,?,?,?,?,?)`).run(studyProgramId,curriculumVersionId,courseId,title||'RPS Baru',mode,JSON.stringify(payload));
  res.status(201).json(db.prepare('SELECT * FROM rps_documents WHERE id=?').get(r.lastInsertRowid));
});
app.get('/api/rps/:id',(req,res)=>{
  const r=db.prepare(`SELECT r.*, c.name course_name,c.code course_code,c.sks,c.semester,c.classification,c.description,c.body_of_knowledge,sp.name study_program_name,sp.degree,cv.version_name FROM rps_documents r JOIN courses c ON c.id=r.course_id JOIN study_programs sp ON sp.id=r.study_program_id JOIN curriculum_versions cv ON cv.id=r.curriculum_version_id WHERE r.id=?`).get(req.params.id);
  if(!r) return res.status(404).json({error:'RPS tidak ditemukan'});
  r.cpls=db.prepare(`SELECT c.code,c.formulation FROM cpls c JOIN course_cpl cc ON cc.cpl_id=c.id WHERE cc.course_id=?`).all(r.course_id);
  r.payload=JSON.parse(r.payload||'{}'); r.validation=JSON.parse(r.validation||'{}');
  res.json(r);
});
app.put('/api/rps/:id',(req,res)=>{
  const {title,status,payload}=req.body;
  if(!payload||typeof payload!=='object'||Array.isArray(payload)) return res.status(400).json({error:'Konten RPS wajib berupa objek'});
  const saveRps=db.transaction(()=>{
    const result=db.prepare(`UPDATE rps_documents SET title=COALESCE(?,title),status=COALESCE(?,status),payload=?,validation='{}',updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(title??null,status??null,JSON.stringify(payload),req.params.id);
    if(!result.changes) return false;
    db.prepare('DELETE FROM validation_results WHERE rps_id=?').run(req.params.id);
    return true;
  });
  if(!saveRps()) return res.status(404).json({error:'RPS tidak ditemukan'});
  res.json(db.prepare('SELECT * FROM rps_documents WHERE id=?').get(req.params.id));
});
app.delete('/api/rps/:id',(req,res)=>{
  const removeRps=db.transaction(()=>{
    const exists=db.prepare('SELECT 1 FROM rps_documents WHERE id=?').get(req.params.id);
    if(!exists) return false;
    db.prepare('DELETE FROM validation_results WHERE rps_id=?').run(req.params.id);
    db.prepare('DELETE FROM rps_documents WHERE id=?').run(req.params.id);
    return true;
  });
  if(!removeRps()) return res.status(404).json({error:'RPS tidak ditemukan'});
  res.status(204).end();
});

function validatePayload(p){
  const results=[]; const add=(severity,code,message,section)=>results.push({severity,code,message,section});
  const cpms=p.cpmk||[], subs=p.subCpmk||[], weekly=p.weekly||[], assessments=p.assessments||[];
  cpms.forEach(x=>{if(!x.cpls?.length)add('error','CPMK_CPL','CPMK belum dipetakan ke CPL','CPMK')});
  if(!cpms.length)add('warning','CPMK_EMPTY','Belum ada CPMK','CPMK');
  subs.forEach(x=>{if(!x.parentId)add('error','SUB_PARENT','Sub-CPMK belum memiliki induk CPMK','Sub-CPMK'); if(!x.weight&&x.weight!==0)add('error','SUB_WEIGHT','Bobot Sub-CPMK belum diisi','Sub-CPMK')});
  cpms.forEach(c=>{if(!subs.some(s=>String(s.parentId)===String(c.id)))add('warning','CPMK_SUB','CPMK belum memiliki Sub-CPMK','Sub-CPMK')});
  const subWeight=subs.reduce((n,x)=>n+(Number(x.weight)||0),0); if(subs.length&&(subWeight!==100))add('error','SUB_WEIGHT_SUM',`Total bobot Sub-CPMK ${subWeight}%; harus 100%`,'Tabel 1');
  const assessmentWeight=assessments.reduce((n,x)=>n+(Number(x.weight)||0),0); if(assessments.length&&(assessmentWeight!==100))add('error','ASSESSMENT_SUM',`Total bobot penilaian ${assessmentWeight}%; harus 100%`,'Tabel 2');
  const byWeek=Object.fromEntries(weekly.map(w=>[Number(w.week),w]));
  if(!byWeek[8])add('warning','UTS_WEEK','UTS belum ditempatkan pada minggu ke-8','Rencana Mingguan');
  if(!byWeek[16])add('warning','UAS_WEEK','UAS belum ditempatkan pada minggu ke-16','Rencana Mingguan');
  for(let i=1;i<=16;i++) if(!byWeek[i])add('warning','WEEK_MISSING',`Minggu ${i} belum dilengkapi`,`Rencana Mingguan`);
  if(!p.description)add('warning','DESCRIPTION','Deskripsi mata kuliah belum diisi','Deskripsi MK');
  if(!results.length)add('valid','VALID','RPS memenuhi pemeriksaan minimum','Umum');
  return results;
}
app.post('/api/rps/:id/validate',(req,res)=>{
  const r=db.prepare('SELECT * FROM rps_documents WHERE id=?').get(req.params.id); if(!r)return res.status(404).json({error:'RPS tidak ditemukan'});
  const results=validatePayload(JSON.parse(r.payload||'{}'));
  db.prepare('DELETE FROM validation_results WHERE rps_id=?').run(r.id);
  const ins=db.prepare('INSERT INTO validation_results(rps_id,severity,code,message,section) VALUES (?,?,?,?,?)');
  results.forEach(x=>ins.run(r.id,x.severity,x.code,x.message,x.section));
  db.prepare('UPDATE rps_documents SET validation=? WHERE id=?').run(JSON.stringify(results),r.id);
  res.json(results);
});

function python(command,args,res){
  const exe=path.join(__dirname,'..','.venv','Scripts','python.exe');
  const proc=spawn(exe,[path.join(__dirname,'..','python',command+'.py'),...args],{cwd:path.join(__dirname,'..')});
  let out='',err=''; proc.stdout.on('data',d=>out+=d); proc.stderr.on('data',d=>err+=d); proc.on('close',code=>{const done=typeof res==='function'?res:(body)=>res.status(code!==0?500:200).json(body);if(code!==0)return done({error:'Python service gagal',details:err});try{done(JSON.parse(out||'{}'));}catch(error){done({error:'Respons Python tidak valid',details:error.message});}});
}
app.post('/api/curriculum/analyze',upload.single('file'),(req,res)=>{if(!req.file)return res.status(400).json({error:'Berkas Excel wajib'}); const ext=path.extname(req.file.originalname).toLowerCase()||'.xlsx'; const workbookPath=req.file.path+ext; fs.copyFileSync(req.file.path,workbookPath); python('import_curriculum',[workbookPath,req.file.originalname],(body)=>{fs.unlink(workbookPath,()=>{});res.status(body.error?500:200).json(body);});});
app.post('/api/rps/:id/export',(req,res)=>{
  const r=db.prepare(`SELECT r.*, c.name course_name,c.code course_code,c.sks,c.semester,c.classification,sp.name study_program_name,sp.degree,cv.version_name FROM rps_documents r JOIN courses c ON c.id=r.course_id JOIN study_programs sp ON sp.id=r.study_program_id JOIN curriculum_versions cv ON cv.id=r.curriculum_version_id WHERE r.id=?`).get(req.params.id); if(!r)return res.status(404).json({error:'RPS tidak ditemukan'});
  const filenameSegment=value=>String(value||'Dokumen').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^[.-]+|[.-]+$/g,'')||'Dokumen';
  const exportType=req.body.type==='final'?'final':'draft';
  const downloadName=`${filenameSegment(r.study_program_name)}-${filenameSegment(r.course_name)}-[User].docx`;
  const payload={...JSON.parse(r.payload||'{}'), identity:{title:r.title,courseName:r.course_name,courseCode:r.course_code,sks:r.sks,semester:r.semester,classification:r.classification,studyProgram:r.study_program_name,degree:r.degree,version:r.version_name}};
  const validation=validatePayload(payload); if(exportType==='final'&&validation.some(x=>x.severity==='error'))return res.status(422).json({error:'RPS tidak valid untuk ekspor final',validation});
  const documentsDir=path.join(__dirname,'..','documents');
  const exportId=`${r.id}-${Date.now()}`;
  const temp=path.join(documentsDir,`rps-${exportId}.json`);
  const out=path.join(documentsDir,`RPS-${exportId}-${exportType}.docx`);
  const exe=path.join(__dirname,'..','.venv','Scripts','python.exe');
  try {
    fs.mkdirSync(documentsDir,{recursive:true});
    fs.writeFileSync(temp,JSON.stringify(payload));
  } catch(error) {
    return res.status(500).json({error:'Data ekspor DOCX gagal disiapkan',details:error.message});
  }
  const proc=spawn(exe,[path.join(__dirname,'..','python','generate_docx.py'),temp,out,exportType],{cwd:path.join(__dirname,'..')});
  let stderr='';
  let settled=false;
  const cleanup=()=>{fs.unlink(temp,()=>{});fs.unlink(out,()=>{});};
  proc.stderr.on('data',chunk=>{stderr+=chunk.toString()});
  proc.once('error',error=>{
    if(settled)return;
    settled=true;
    cleanup();
    if(!res.headersSent)res.status(500).json({error:'Layanan Python untuk membuat DOCX gagal dijalankan',details:error.message});
  });
  proc.once('close',code=>{
    if(settled)return;
    settled=true;
    fs.unlink(temp,()=>{});
    if(code!==0)return cleanupAndRespond({error:'Pembuatan DOCX gagal',details:stderr.trim()||`Proses Python keluar dengan kode ${code}`});
    res.download(out,downloadName,error=>{
      fs.unlink(out,()=>{});
      if(error){
        if(!res.headersSent)res.status(500).json({error:'DOCX berhasil dibuat tetapi gagal dikirim',details:error.message});
        else res.destroy(error);
      }
    });
  });
  function cleanupAndRespond(body){cleanup();if(!res.headersSent)res.status(500).json(body);}
});

app.use('/api',(_,res)=>res.status(404).json({error:'Endpoint tidak ditemukan'}));
const frontendDir=path.join(__dirname,'..','frontend','dist');
if(fs.existsSync(frontendDir)){app.use(express.static(frontendDir));app.use((req,res,next)=>{if(req.path.startsWith('/api'))return next();res.sendFile(path.join(frontendDir,'index.html'));});}
const port=process.env.PORT||3001; app.listen(port,()=>console.log(`RPS API berjalan di http://localhost:${port}`));
