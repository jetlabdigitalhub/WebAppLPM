import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import { BookOpen, CircleHelp, LayoutDashboard, FilePlus2, Files, GraduationCap, Database, Bot, Settings, Upload, CheckCircle2, AlertTriangle, Menu, Save, Download, Trash2, ArrowLeft, Plus, X, PanelLeftClose, PanelLeftOpen, Send, Sparkles } from 'lucide-react'
import { createRpsTemplate, hasRpsContent } from './rpsTemplate'
import './App.css'
import './Editor.css'
import './Navigation.css'
import './Markdown.css'
import HomePage from './HomePage'

const api=axios.create({baseURL:'/api'})

function DashboardApp(){
 const [page,setPage]=useState('dashboard');const [faculties,setFaculties]=useState([]);const [rps,setRps]=useState([]);const [menu,setMenu]=useState(false);const [sidebarCollapsed,setSidebarCollapsed]=useState(false);const [loadError,setLoadError]=useState('');const [editingRpsId,setEditingRpsId]=useState(null);const [isNewRps,setIsNewRps]=useState(false);const [aiRpsId,setAiRpsId]=useState(null)
 useEffect(()=>{let cancelled=false;Promise.all([api.get('/faculties'),api.get('/rps')]).then(([facultyResponse,rpsResponse])=>{if(!cancelled){setFaculties(facultyResponse.data);setRps(rpsResponse.data);setLoadError('')}}).catch(()=>{if(!cancelled)setLoadError('Data aplikasi gagal dimuat. Pastikan server API berjalan, lalu muat ulang halaman.')});return()=>{cancelled=true}},[page])
 const nav=[['dashboard','Dashboard',LayoutDashboard],['create','Buat RPS Baru',FilePlus2],['documents','Dokumen Saya',Files],['curriculum','Analisis Kurikulum',Database],['programs','ChatLPM',GraduationCap],['llm','Konfigurasi LLM',Bot],['admin','Administrasi',Settings]]
 return <div className={'app '+(sidebarCollapsed?'collapsed':'')}><aside className={menu?'open':''}><div className="brand"><img src="/iain-chrome-192x192.png" alt="Logo IAIN Curup"/><span className="brand-label">RPS OBE IAIN Curup</span></div><nav>{nav.map(([id,label,Icon])=><button key={id} className={page===id?'active':''} onClick={()=>{setPage(id);setMenu(false)}} title={sidebarCollapsed?label:undefined}><Icon size={18}/><span className="nav-label">{label}</span></button>)}</nav><button type="button" className="sidebar-toggle" onClick={()=>setSidebarCollapsed(value=>!value)} aria-label={sidebarCollapsed?'Tampilkan navigasi':'Sembunyikan navigasi'} title={sidebarCollapsed?'Tampilkan navigasi':'Sembunyikan navigasi'}>{sidebarCollapsed?<PanelLeftOpen size={20}/>:<><PanelLeftClose size={20}/><span className="toggle-label">Ciutkan</span></>}</button></aside>
 <main>{page!=='edit'&&<header><button className="menu" onClick={()=>setMenu(!menu)}><Menu/></button><div className="user-header"><strong>[USERNAME]</strong><small>[NIP]</small></div><div className="avatar">A</div></header>}
 <div className={'content '+(page==='edit'?'edit-content':'')}>{loadError&&<div className="alert error">{loadError}</div>}{page==='dashboard'&&<Dashboard rps={rps} setPage={setPage} onEdit={id=>{setEditingRpsId(id);setIsNewRps(false);setPage('edit')}}/>} {page==='create'&&<CreateRps faculties={faculties} onCreated={id=>{setEditingRpsId(id);setIsNewRps(true);setPage('edit')}} onAiCreated={id=>{setAiRpsId(id);setPage('ai')}}/>} {page==='ai'&&aiRpsId&&<AiRpsWizard id={aiRpsId} onDone={id=>{setEditingRpsId(id);setIsNewRps(true);setPage('edit')}}/>} {page==='documents'&&<Documents rps={rps} onEdit={id=>{setEditingRpsId(id);setIsNewRps(false);setPage('edit')}} onRpsChange={setRps}/>} {page==='edit'&&editingRpsId&&<RpsEditor id={editingRpsId} isNew={isNewRps} onBack={()=>{setIsNewRps(false);setPage('documents')}}/>} {page==='curriculum'&&<Curriculum/>}  {page==='llm'&&<LlmConfiguration/>} {page==='programs'&&<ProgramStudio/>} {page==='admin'&&<Placeholder page="admin"/>}</div></main></div>
}

function ProtectedDashboard(){
 const access=sessionStorage.getItem('lpm-dashboard-access')
 return access? <DashboardApp/> : <Navigate to="/" replace/>
}

function App(){
 return <BrowserRouter>
  <Routes>
   <Route path="/" element={<HomePage/>}/>
   <Route path="/dashboard" element={<ProtectedDashboard/>}/>
   <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
 </BrowserRouter>
}

function Card({children,className=''}){return <section className={'card '+className}>{children}</section>}

function ConfirmDialog({title,description,confirmLabel='Lanjutkan',cancelLabel='Batal',danger=false,onConfirm,onCancel}){
 useEffect(()=>{const close=e=>{if(e.key==='Escape')onCancel()};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[onCancel]);
 return <div className="app-dialog-backdrop" onClick={event=>{if(event.target===event.currentTarget)onCancel()}}>
  <section className="app-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
   <header className="app-dialog-header"><div><span className="app-dialog-eyebrow">KONFIRMASI</span><h2 id="confirm-dialog-title">{title}</h2></div><button type="button" className="app-dialog-close" aria-label="Tutup dialog" onClick={onCancel}><X size={20}/></button></header>
   <div className="app-dialog-content"><div className={danger?'app-dialog-icon danger':'app-dialog-icon'}><AlertTriangle size={24}/></div><p>{description}</p></div>
   <footer className="app-dialog-footer"><button type="button" className="app-dialog-cancel" onClick={onCancel}>{cancelLabel}</button><button type="button" className={danger?'app-dialog-confirm danger':'app-dialog-confirm'} onClick={onConfirm}>{confirmLabel}</button></footer>
  </section>
 </div>
}

function Dashboard({rps,setPage,onEdit}){return <><div className="page-title"><div><h1>Dashboard</h1><p>Ringkasan penyusunan RPS</p></div><button className="primary" onClick={()=>setPage('create')}><FilePlus2 size={18}/>Buat RPS Baru</button></div><div className="stats"><Card><span>Dokumen RPS</span><strong>{rps.length}</strong></Card><Card className="dashboard-menu-card"><span>Evaluasi CPL RPS</span><button type="button" className="dashboard-menu-button" onClick={()=>{}}>Mulai Evaluasi</button></Card><Card><span>Konversi Nilai Mahasiswa (Siakad &gt; RPS)</span><strong>{rps.filter(x=>x.status==='ready').length}</strong></Card></div><Card><h2>Dokumen Terbaru</h2>{rps.length?rps.slice(0,5).map(x=><button type="button" className="list-row recent-document" key={x.id} onClick={()=>onEdit(x.id)} aria-label={`Edit RPS ${x.course_name}`}><div><strong>{x.course_name}</strong><small>{x.study_program_name} · {x.course_code}</small></div><span className={'status '+x.status}>{x.status}</span></button>):<div className="empty">Belum ada dokumen RPS</div>}</Card></>}

function CreateRps({faculties,onCreated,onAiCreated}){
 const [faculty,setFaculty]=useState('');const [programs,setPrograms]=useState([]);const [program,setProgram]=useState('');const [curricula,setCurricula]=useState([]);const [curriculum,setCurriculum]=useState('');const [courses,setCourses]=useState([]);const [semester,setSemester]=useState('');const [course,setCourse]=useState('');const [mode,setMode]=useState('manual');const [busy,setBusy]=useState(false);const [loadingCourses,setLoadingCourses]=useState(false);const [error,setError]=useState('');const [catalogError,setCatalogError]=useState('');
 useEffect(()=>{let cancelled=false;setPrograms([]);setProgram('');setCurricula([]);setCurriculum('');setCourses([]);setCourse('');if(!faculty)return;api.get('/study-programs',{params:{facultyId:faculty}}).then(r=>{if(!cancelled)setPrograms(r.data)}).catch(()=>{if(!cancelled)setCatalogError('Daftar program studi gagal dimuat.')});return()=>{cancelled=true}},[faculty]);
 useEffect(()=>{let cancelled=false;setCurricula([]);setCurriculum('');setCourses([]);setSemester('');setCourse('');if(!program)return;api.get('/curricula',{params:{studyProgramId:program}}).then(r=>{if(cancelled)return;setCurricula(r.data);const active=r.data.find(c=>c.active);if(active)setCurriculum(String(active.id))}).catch(()=>{if(!cancelled)setCatalogError('Versi kurikulum gagal dimuat.')});return()=>{cancelled=true}},[program]);
 useEffect(()=>{let cancelled=false;setCourses([]);setSemester('');setCourse('');setCatalogError('');if(!program||!curriculum){setLoadingCourses(false);return}setLoadingCourses(true);api.get('/courses',{params:{studyProgramId:program,curriculumVersionId:curriculum}}).then(r=>{if(!cancelled)setCourses(r.data)}).catch(e=>{if(!cancelled)setCatalogError(e.response?.data?.error||'Data mata kuliah gagal dimuat.')}).finally(()=>{if(!cancelled)setLoadingCourses(false)});return()=>{cancelled=true}},[program,curriculum]);
 const semesters=[...new Set(courses.map(c=>c.semester==null?'unassigned':String(c.semester)))].sort((a,b)=>{if(a==='unassigned')return 1;if(b==='unassigned')return -1;return Number(a)-Number(b)});
 const semesterCourses=courses.filter(c=>(c.semester==null?'unassigned':String(c.semester))===semester);
 const create=async()=>{setBusy(true);setError('');try{const response=await api.post('/rps',{studyProgramId:Number(program),curriculumVersionId:Number(curriculum),courseId:Number(course),title:'RPS Baru',mode,payload:{}});if(mode==='ai')onAiCreated(response.data.id);else onCreated(response.data.id)}catch(e){setError(e.response?.data?.error||'Gagal membuat RPS')}finally{setBusy(false)}}
 return <>
  <div className="page-title"><div><h1>Buat RPS Baru</h1><p>Pilih fakultas, program studi, kurikulum, semester, lalu mata kuliah.</p></div></div>
  <Card>
   <div className="step">1</div><h2>Identitas Akademik</h2>
   <div className="form-grid">
    <label>Fakultas<select value={faculty} onChange={e=>{setFaculty(e.target.value);setCatalogError('')}}><option value="">Pilih fakultas</option>{faculties.map(f=><option value={f.id} key={f.id}>{f.name}</option>)}</select></label>
    <label>Program Studi<select value={program} disabled={!faculty} onChange={e=>{setProgram(e.target.value);setCatalogError('')}}><option value="">{faculty?'Pilih program studi':'Pilih fakultas terlebih dahulu'}</option>{programs.map(p=><option value={p.id} key={p.id}>{p.name} ({p.degree})</option>)}</select></label>
   </div>
   {program&&<div className="form-grid curriculum-select"><label>Versi Kurikulum<select value={curriculum} onChange={e=>setCurriculum(e.target.value)} disabled={!curricula.length}><option value="">{curricula.length?'Pilih kurikulum':'Kurikulum belum tersedia'}</option>{curricula.map(c=><option value={c.id} key={c.id}>{c.version_name}{c.active?' · Aktif':''}</option>)}</select></label></div>}
   {catalogError&&<div className="alert error">{catalogError}</div>}
  </Card>
  <Card>
   <div className="step">2</div><h2>Pilih Mata Kuliah</h2>
   {loadingCourses&&<div className="empty">Memuat mata kuliah dari kurikulum...</div>}
   {!loadingCourses&&program&&!curricula.length&&<div className="alert">Data kurikulum prodi ini belum tersedia. Mata kuliah tidak dibuat dari data perkiraan.</div>}
   {!loadingCourses&&curriculum&&courses.length===0&&!catalogError&&<div className="empty">Belum ada mata kuliah yang dapat ditampilkan pada versi kurikulum ini.</div>}
   {!loadingCourses&&courses.length>0&&<>
    <div className="form-grid semester-select"><label>Semester
     <select value={semester} onChange={e=>{setSemester(e.target.value);setCourse('')}}>
      <option value="">Pilih semester</option>
      {semesters.map(value=><option value={value} key={value}>{value==='unassigned'?'Semester belum tercatat':`Semester ${value}`}</option>)}
     </select>
    </label></div>
    {!semester&&<div className="empty">Pilih semester untuk melihat mata kuliah.</div>}
    {semester&&semesterCourses.length===0&&<div className="empty">Tidak ada mata kuliah pada semester ini.</div>}
    <div className="course-grid">{semesterCourses.map(c=><button key={c.id} className={'course '+(String(course)===String(c.id)?'selected':'')} onClick={()=>setCourse(String(c.id))}><strong>{c.name}</strong><small>{c.code||'Kode tidak tercatat'} · {c.sks??'SKS belum tercatat'} SKS · Semester {c.semester??'belum tercatat'}</small></button>)}</div>
   </>}
  </Card>
  <Card>
   <div className="step">3</div><h2>Mode Pembuatan</h2>
   <div className="mode-grid"><button className={mode==='manual'?'selected':''} onClick={()=>setMode('manual')}><strong>Manual</strong><span>Buat dan edit setiap komponen secara langsung</span></button><button className={mode==='ai'?'selected':''} onClick={()=>setMode('ai')}><strong>Bantuan AI</strong><span>Alur AI bertahap, lalu lanjut ke editor RPS yang sama</span></button></div>
   {error&&<div className="alert error">{error}</div>}
   <button className="primary" disabled={!course||!curriculum||busy} onClick={create}>{busy?'Memproses...':'Buat Draf RPS'}</button>
  </Card>
 </>}

function Documents({rps,onEdit,onRpsChange}){
 const [validation,setValidation]=useState({});const [busyId,setBusyId]=useState(null);const [error,setError]=useState('');const [deleteTarget,setDeleteTarget]=useState(null);
 const validate=async(id)=>{setBusyId(id);setError('');try{const r=await api.post(`/rps/${id}/validate`);setValidation(v=>({...v,[id]:r.data}))}catch{setError('Pemeriksaan kelengkapan gagal. Coba lagi.')}finally{setBusyId(null)}};
 const remove=async()=>{if(!deleteTarget)return;const id=deleteTarget.id;setBusyId(id);setError('');try{await api.delete(`/rps/${id}`);onRpsChange(current=>current.filter(item=>item.id!==id));setValidation(current=>{const next={...current};delete next[id];return next});setDeleteTarget(null)}catch(e){setError(e.response?.data?.error||'Dokumen RPS gagal dihapus.')}finally{setBusyId(null)}};
 return <><div className="page-title"><h1>Dokumen Saya</h1></div>{error&&<div className="alert error">{error}</div>}<Card>{rps.length?rps.map(r=><div className="document-row" key={r.id}><div><strong>{r.course_name}</strong><small>{r.course_code||'Kode tidak tercatat'} · {r.study_program_name}</small></div><div className="actions"><button disabled={busyId===r.id} onClick={()=>validate(r.id)}>{busyId===r.id?'Memproses...':'Cek Kelengkapan'}</button><button onClick={()=>onEdit(r.id)}>Edit</button><button className="danger-button" disabled={busyId===r.id} onClick={()=>setDeleteTarget(r)}><Trash2 size={16}/>Hapus</button></div>{validation[r.id]&&<div className="validation">{validation[r.id].map((v,i)=><div key={i} className={v.severity}>{v.severity==='valid'?<CheckCircle2/>:<AlertTriangle/>}<span>{v.message}</span></div>)}</div>}</div>):<div className="empty">Belum ada dokumen RPS</div>}</Card>{deleteTarget&&<ConfirmDialog title="Hapus Dokumen RPS?" description={`Dokumen “${deleteTarget.course_name}” akan dihapus secara permanen dan tidak dapat dikembalikan.`} confirmLabel={busyId===deleteTarget.id?'Menghapus...':'Hapus Dokumen'} cancelLabel="Batal" danger onConfirm={remove} onCancel={()=>setDeleteTarget(null)}/>}</>}

const emptyWeekly=()=>Array.from({length:16},(_,index)=>({week:index+1,topic:'',indicator:'',activity:'',assessment:'',weight:''}));
const emptyPayload=()=>({cpls:[],cpmk:[],subCpmk:[],description:'',materials:[],islamicValues:'',weekly:emptyWeekly(),assessments:[],learningMethods:'',modality:'',assessmentMethods:'',references:'',prerequisites:'',rubric:[],gradeConversions:[{grade:'A',s1:'≥ 80',s2:'≥ 85',s3:'≥ 85'},{grade:'B',s1:'70–79',s2:'75–84',s3:'75–84'},{grade:'C',s1:'60–69',s2:'65–74',s3:'65–74'},{grade:'D',s1:'50–59',s2:'55–64',s3:'55–64'},{grade:'E',s1:'< 50',s2:'< 55',s3:'< 55'}],integrityStatement:'Penggunaan kecerdasan buatan dalam tugas mahasiswa wajib dijelaskan secara transparan, mematuhi integritas akademik, dan tidak menggantikan proses berpikir serta tanggung jawab akademik mahasiswa.'});
const RPS_GUIDE=[
 {title:'Identitas Dokumen',items:[
  ['Judul dokumen','Nama dokumen RPS yang mudah dikenali, misalnya nama mata kuliah dan tahun akademik.'],
  ['Program studi, mata kuliah, kode, SKS, semester','Informasi akademik yang diambil dari kurikulum terpilih. Cocokkan dengan kurikulum resmi; data ini tidak diedit pada halaman ini.'],
 ]},
 {title:'A. Capaian Pembelajaran',items:[
  ['CPL — Kode dan Rumusan','Capaian Pembelajaran Lulusan adalah kompetensi yang diharapkan dari lulusan program studi. Gunakan kode dan rumusan resmi dari kurikulum.'],
  ['CPMK — Kode dan Rumusan','Capaian Pembelajaran Mata Kuliah adalah kemampuan terukur yang harus dikuasai mahasiswa setelah mengikuti mata kuliah. Rumuskan dengan kata kerja yang dapat diamati dan petakan ke CPL terkait.'],
  ['Bobot CPMK','Proporsi kontribusi CPMK dalam penilaian mata kuliah. Tetapkan secara konsisten dengan rencana asesmen dan pastikan jumlahnya sesuai ketentuan program studi.'],
  ['Sub-CPMK dan Induk CPMK','Tahapan kemampuan yang lebih spesifik untuk mendukung CPMK. Hubungkan setiap Sub-CPMK ke CPMK yang tepat dan susun berurutan dari kemampuan dasar ke lanjutan.'],
  ['Bobot Sub-CPMK','Proporsi penilaian untuk tiap Sub-CPMK. Selaraskan dengan asesmen yang mengukur ketercapaiannya.'],
 ]},
 {title:'B. Deskripsi Mata Kuliah dan Bahan Kajian',items:[
  ['Deskripsi mata kuliah','Ringkasan ruang lingkup, tujuan, dan relevansi mata kuliah berdasarkan kurikulum. Hindari klaim yang tidak didukung sumber resmi.'],
  ['Bahan kajian','Konsep, teori, prinsip, data, atau topik inti yang dipelajari. Pilih pokok bahasan yang mendukung CPMK.'],
 ]},
 {title:'C. Nilai Keislaman dan Moderasi Beragama',items:[
  ['Nilai keislaman dan moderasi beragama','Jelaskan nilai atau perspektif yang relevan dengan bahan kajian, seperti kejujuran, keadilan, tanggung jawab, dan sikap menghargai perbedaan. Integrasikan secara kontekstual, bukan sekadar menambahkan istilah.'],
 ]},
 {title:'D. Rencana Pembelajaran Mingguan',items:[
  ['Capaian / Materi','Tuliskan Sub-CPMK atau kemampuan yang dituju beserta pokok bahasan pada minggu tersebut. Pastikan urutannya mendukung capaian akhir.'],
  ['Indikator','Bukti spesifik dan dapat diamati bahwa capaian minggu itu telah dikuasai, misalnya kemampuan menjelaskan, membandingkan, atau menghasilkan karya.'],
  ['Metode & Aktivitas','Cara belajar dan kegiatan nyata dosen serta mahasiswa, misalnya diskusi, telaah sumber, praktik, atau studi kasus.'],
  ['Penilaian','Teknik dan bukti yang digunakan untuk mengukur capaian minggu tersebut, misalnya kuis, laporan, unjuk kerja, atau umpan balik formatif.'],
  ['Bobot mingguan','Persentase kontribusi penilaian minggu tersebut. Selaraskan dengan tabel rencana penilaian dan ketentuan program studi.'],
 ]},
 {title:'E. Rencana Penilaian',items:[
  ['Komponen','Bentuk asesmen yang digunakan, misalnya tugas, kuis, presentasi, UTS, atau UAS.'],
  ['Bobot (%)','Persentase kontribusi setiap komponen terhadap nilai akhir. Pastikan jumlah bobot sesuai ketentuan yang berlaku, umumnya 100%.'],
  ['Alokasi CPMK','Kode CPMK yang diukur oleh komponen tersebut. Setiap capaian perlu dinilai dengan bukti yang sesuai.'],
 ]},
 {title:'F. Karakteristik Pembelajaran dan Rujukan',items:[
  ['Metode pembelajaran','Pendekatan untuk mencapai CPMK, seperti diskusi, pembelajaran berbasis masalah, praktik, atau telaah sumber. Pilih sesuai karakter materi.'],
  ['Modalitas','Bentuk penyelenggaraan pembelajaran, misalnya tatap muka, daring, atau bauran, sesuai kebijakan program studi.'],
  ['Teknik penilaian','Cara mengumpulkan bukti belajar, seperti tes, observasi, penilaian produk, presentasi, atau portofolio.'],
  ['Referensi','Sumber yang benar-benar digunakan dan relevan. Cantumkan informasi bibliografis yang cukup serta utamakan sumber ilmiah dan mutakhir.'],
  ['Prasyarat','Mata kuliah atau kemampuan yang perlu dimiliki sebelumnya. Cantumkan hanya prasyarat yang ditetapkan program studi.'],
 ]},
 {title:'Lampiran dan ketentuan akademik',items:[
  ['Rubrik penilaian','Kriteria dan deskripsi mutu untuk tiap tingkat kinerja. Buat perbedaan antarlevel jelas, teramati, dan terkait langsung dengan tugas atau CPMK.'],
  ['Target, capaian, dan tindak lanjut CPMK','Target adalah standar ketercapaian yang direncanakan; capaian diisi berdasarkan hasil asesmen aktual; tindak lanjut menjelaskan perbaikan berdasarkan kesenjangan yang ditemukan.'],
  ['Konversi nilai','Rentang nilai untuk setiap jenjang/program. Gunakan aturan penilaian resmi yang berlaku, bukan perkiraan.'],
  ['Pernyataan integritas akademik','Aturan penggunaan AI, sitasi, dan kejujuran akademik. Sesuaikan dengan kebijakan institusi dan jelaskan batas penggunaan yang diperbolehkan.'],
 ]},
];
const filenameSegment=value=>String(value||'Dokumen').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^[.-]+|[.-]+$/g,'')||'Dokumen';
function AiGenerateButton({rpsId,section,endpoint='/ai/generate-section',body={},currentValue='',onGenerated,label='Generate with AI'}){
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const generate=async()=>{
  if(String(currentValue||'').trim()&&!window.confirm('Isi saat ini akan diganti dengan hasil AI. Lanjutkan?'))return;
  setBusy(true);setError('');
  try{
   const response=await api.post(endpoint,{rpsId,...body,section});
   onGenerated(response.data);
  }catch(e){setError(e.response?.data?.error||'Generasi AI gagal. Coba lagi.')}
  finally{setBusy(false)}
 };
 return <span className="ai-button-wrap"><button type="button" className="ai-button" disabled={busy} onClick={generate}><Bot size={15}/>{busy?'Menghasilkan...':label}</button>{error&&<small className="ai-error">{error}</small>}</span>
}
function TextField({label,value,onChange,multiline=false,rows=3,rpsId,aiSection,onGenerated}){return <label className="editor-field">{label}{rpsId&&aiSection&&<AiGenerateButton rpsId={rpsId} section={aiSection} currentValue={value} onGenerated={data=>onGenerated?onGenerated(data):onChange(data.text)}/>} {multiline?<textarea rows={rows} value={value??''} onChange={event=>onChange(event.target.value)}/>:<input value={value??''} onChange={event=>onChange(event.target.value)}/>}</label>}
function AddRow({label,onClick}){return <button type="button" className="add-row" onClick={onClick}><Plus size={16}/>{label}</button>}
function RemoveRow({onClick}){return <button type="button" className="remove-row" aria-label="Hapus baris" onClick={onClick}><X size={16}/></button>}
function EditableTable({headers,children,className=''}){return <div className="editor-table-wrap"><table className={`editor-table ${className}`}><thead><tr>{headers.map(header=><th key={header}>{header}</th>)}<th aria-label="Aksi"/></tr></thead><tbody>{children}</tbody></table></div>}

function RpsEditor({id,isNew,onBack}){
 const [rpsDocument,setRpsDocument]=useState(null);const [payload,setPayload]=useState(emptyPayload);const [title,setTitle]=useState('');const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [saved,setSaved]=useState(false);const [error,setError]=useState('');const [templateApplied,setTemplateApplied]=useState(false);const [guideOpen,setGuideOpen]=useState(false);const [templateConfirm,setTemplateConfirm]=useState(false)
 const revision=useRef(0);
 useEffect(()=>{let cancelled=false;api.get(`/rps/${id}`).then(response=>{if(cancelled)return;setRpsDocument(response.data);setPayload({...emptyPayload(),...response.data.payload,weekly:response.data.payload?.weekly?.length?response.data.payload.weekly:emptyWeekly()});setTitle(response.data.title||'RPS Baru');setLoading(false)}).catch(e=>{if(!cancelled){setError(e.response?.data?.error||'Dokumen RPS gagal dimuat.');setLoading(false)}});return()=>{cancelled=true}},[id]);
 const markDirty=()=>{revision.current+=1;setSaved(false)};
 const applyTemplate=()=>{
  markDirty();
  setPayload({...emptyPayload(),...createRpsTemplate(rpsDocument)});
  if(!title.trim()||title==='RPS Baru')setTitle(`RPS ${rpsDocument.course_name}`);
  setTemplateApplied(true);
  setTemplateConfirm(false);
 };
 const useTemplate=()=>{if(hasRpsContent(payload,emptyPayload())){setTemplateConfirm(true);return;}applyTemplate();};
 const setValue=(key,value)=>{markDirty();setPayload(current=>({...current,[key]:value}))};
 const setItem=(key,index,field,value)=>{markDirty();setPayload(current=>({...current,[key]:current[key].map((item,itemIndex)=>itemIndex===index?{...item,[field]:value}:item)}))};
 const setArrayValue=(key,index,value)=>{markDirty();setPayload(current=>({...current,[key]:current[key].map((item,itemIndex)=>itemIndex===index?value:item)}))};
 const addItem=(key,item)=>{markDirty();setPayload(current=>({...current,[key]:[...current[key],item]}))};
 const removeItem=(key,index)=>{markDirty();setPayload(current=>({...current,[key]:current[key].filter((_,itemIndex)=>itemIndex!==index)}))};
 const save=async()=>{const revisionAtSave=revision.current;setSaving(true);setError('');try{await api.put(`/rps/${id}`,{title,payload});if(revision.current===revisionAtSave)setSaved(true)}catch(e){setError(e.response?.data?.error||'Dokumen gagal disimpan. Coba lagi.')}finally{setSaving(false)}};
 const download=async()=>{setError('');try{const response=await api.post(`/rps/${id}/export`,{type:'draft'},{responseType:'blob'});const url=URL.createObjectURL(response.data);const anchor=globalThis.document.createElement('a');anchor.href=url;anchor.download=`${filenameSegment(rpsDocument.study_program_name)}-${filenameSegment(rpsDocument.course_name)}-[User].docx`;globalThis.document.body.appendChild(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){let message=e.response?.data?.error;if(e.response?.data instanceof Blob){try{const body=JSON.parse(await e.response.data.text());message=body.error||body.details}catch{message='Server mengembalikan respons ekspor yang tidak valid.'}}setError(message||'Unduhan DOCX gagal. Periksa server API lalu coba lagi.')}};
 if(loading)return <div className="empty">Memuat dokumen RPS...</div>;
 if(!rpsDocument)return <><div className="editor-actions"><button onClick={onBack}><ArrowLeft size={17}/>Kembali</button></div><div className="alert error">{error}</div></>;
 const cpls=payload.cpls||[],cpms=payload.cpmk||[],subs=payload.subCpmk||[],weekly=payload.weekly||[],assessments=payload.assessments||[],rubric=payload.rubric||[],gradeConversions=payload.gradeConversions||[];
 const degreeKey=['S1','S2','S3'].includes(rpsDocument.degree)?rpsDocument.degree.toLowerCase():null;
 const gradeConversionFields=degreeKey?[['grade','Nilai'],[degreeKey,`Rentang ${degreeKey.toUpperCase()}`]]:[['grade','Nilai'],['s1','Rentang S1'],['s2','Rentang S2'],['s3','Rentang S3']];
 return <>
  <div className="editor-actions"><button className={'editor-save '+(saved?'is-saved':'')} onClick={save} disabled={saving}>{saving?<><Save size={17}/>Menyimpan...</>:saved?<><CheckCircle2 size={17}/>Tersimpan</>:<><Save size={17}/>Simpan</>}</button>{saved&&<button className="editor-download" onClick={download}><Download size={17}/>Unduh DOCX</button>}</div>
  <div className="page-title editor-title"><div><button className="back-button" onClick={onBack}><ArrowLeft size={16}/>Dokumen Saya</button><h1>{isNew?'Buat RPS Baru':'Edit RPS'}</h1><p>{rpsDocument.course_name} · {rpsDocument.course_code||'Kode tidak tercatat'} · {rpsDocument.study_program_name}</p><div className="editor-tools"><button type="button" className="template-button" onClick={useTemplate}><BookOpen size={17}/>Gunakan Template</button><button type="button" className="guide-button" onClick={()=>setGuideOpen(true)}><CircleHelp size={17}/>Pedoman</button></div></div></div>
  <div className="alert">{templateApplied?'Template diterapkan. Tinjau kembali CPMK, bobot, referensi, pemetaan CPL, dan seluruh isian sebelum digunakan.':'Template menggunakan informasi kurikulum yang tersedia dan menghasilkan draf yang perlu ditinjau. Jika RPS sudah berisi data, aplikasi akan meminta konfirmasi sebelum menggantinya.'}</div>
  {templateApplied&&!(rpsDocument.cpls||[]).length&&<div className="alert">Data kurikulum yang tersedia belum memuat pemetaan CPL resmi untuk mata kuliah ini. Tambahkan dan petakan CPL program studi secara manual.</div>}
  {error&&<div className="alert error">{error}</div>}
  <Card className="editor-card"><h2>Identitas Dokumen</h2><TextField label="Judul dokumen" value={title} onChange={value=>{markDirty();setTitle(value)}}/><div className="identity-grid"><span>Program Studi<strong>{rpsDocument.study_program_name}</strong></span><span>Mata Kuliah<strong>{rpsDocument.course_name}</strong></span><span>Kode · SKS · Semester<strong>{rpsDocument.course_code||'—'} · {rpsDocument.sks??'—'} SKS · {rpsDocument.semester??'—'}</strong></span></div></Card>
  <Card className="editor-card"><h2>A. Capaian Pembelajaran</h2><h3>Capaian Pembelajaran Lulusan (CPL)</h3><EditableTable headers={['Kode CPL','Rumusan CPL']}>{cpls.map((item,index)=><tr key={index}><td><input aria-label="Kode CPL" value={item.code||''} onChange={e=>setItem('cpls',index,'code',e.target.value)}/></td><td><textarea aria-label="Rumusan CPL" value={item.formulation||''} onChange={e=>setItem('cpls',index,'formulation',e.target.value)}/></td><td><RemoveRow onClick={()=>removeItem('cpls',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah CPL" onClick={()=>addItem('cpls',{code:'',formulation:''})}/>
   <h3>CPMK</h3><EditableTable headers={['Kode','CPMK','CPL','Bobot (%)']}>{cpms.map((item,index)=><tr key={index}><td><input aria-label="Kode CPMK" value={item.id||''} onChange={e=>setItem('cpmk',index,'id',e.target.value)}/></td><td><textarea aria-label="Rumusan CPMK" value={item.text||''} onChange={e=>setItem('cpmk',index,'text',e.target.value)}/></td><td><input aria-label="Pemetaan CPL" value={Array.isArray(item.cpls)?item.cpls.join(', '):item.cpls||''} onChange={e=>setItem('cpmk',index,'cpls',e.target.value)}/></td><td><input type="number" min="0" max="100" step="any" inputMode="decimal" aria-label="Bobot CPMK (%)" value={item.weight??''} onChange={e=>setItem('cpmk',index,'weight',e.target.value)}/></td><td><AiGenerateButton rpsId={id} section="CPMK" endpoint="/ai/generate-cpmk" currentValue={item.text} onGenerated={data=>{const generated=data.cpmk?.[0];if(generated){markDirty();setItem('cpmk',index,'text',generated.text||'');setItem('cpmk',index,'cpls',Array.isArray(generated.cpls)?generated.cpls.join(', '):generated.cpls||'')}}}/><RemoveRow onClick={()=>removeItem('cpmk',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah CPMK" onClick={()=>addItem('cpmk',{id:'',text:'',cpls:'',weight:'',target:'',achievement:'',followUp:''})}/>
   <h3>Sub-CPMK</h3><EditableTable className="sub-cpmk-table" headers={['Kode','Sub-CPMK','Induk CPMK','Bobot (%)']}>{subs.map((item,index)=><tr key={index}><td><input aria-label="Kode Sub-CPMK" value={item.id||''} onChange={e=>setItem('subCpmk',index,'id',e.target.value)}/></td><td><textarea aria-label="Rumusan Sub-CPMK" value={item.text||''} onChange={e=>setItem('subCpmk',index,'text',e.target.value)}/></td><td><input aria-label="Induk CPMK" value={item.parentId||''} onChange={e=>setItem('subCpmk',index,'parentId',e.target.value)}/></td><td><input type="number" min="0" max="100" step="any" inputMode="decimal" aria-label="Bobot Sub-CPMK (%)" value={item.weight??''} onChange={e=>setItem('subCpmk',index,'weight',e.target.value)}/></td><td><RemoveRow onClick={()=>removeItem('subCpmk',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah Sub-CPMK" onClick={()=>addItem('subCpmk',{id:'',text:'',parentId:'',weight:''})}/>
  </Card>
  <Card className="editor-card"><h2>B. Deskripsi Mata Kuliah dan Bahan Kajian</h2><TextField label="Deskripsi mata kuliah" multiline rows={5} value={payload.description} onChange={value=>setValue('description',value)} rpsId={id} aiSection="Deskripsi mata kuliah"/><h3>Bahan Kajian</h3>{(payload.materials||[]).map((material,index)=><div className="editor-inline-row" key={index}><textarea aria-label={`Bahan kajian ${index+1}`} value={material} onChange={e=>setArrayValue('materials',index,e.target.value)}/><RemoveRow onClick={()=>removeItem('materials',index)}/></div>)}<AddRow label="Tambah bahan kajian" onClick={()=>addItem('materials','')}/></Card>
  <Card className="editor-card"><h2>C. Nilai Keislaman dan Moderasi Beragama</h2><TextField label="Nilai keislaman dan moderasi beragama" multiline rows={4} value={payload.islamicValues} onChange={value=>setValue('islamicValues',value)} rpsId={id} aiSection="Nilai keislaman dan moderasi beragama"/></Card>
  <Card className="editor-card"><h2>D. Rencana Pembelajaran Mingguan</h2><EditableTable className="weekly-table" headers={['Minggu','Capaian / Materi','Indikator','Metode & Aktivitas','Penilaian','Bobot (%)']}>{weekly.map((item,index)=><tr key={item.week||index}><th>{item.week||index+1}</th><td><textarea aria-label={`Materi minggu ${item.week||index+1}`} value={item.topic||''} onChange={e=>setItem('weekly',index,'topic',e.target.value)}/></td><td><textarea aria-label={`Indikator minggu ${item.week||index+1}`} value={item.indicator||''} onChange={e=>setItem('weekly',index,'indicator',e.target.value)}/></td><td><textarea aria-label={`Aktivitas minggu ${item.week||index+1}`} value={item.activity||''} onChange={e=>setItem('weekly',index,'activity',e.target.value)}/></td><td><textarea aria-label={`Penilaian minggu ${item.week||index+1}`} value={item.assessment||''} onChange={e=>setItem('weekly',index,'assessment',e.target.value)}/></td><td><input type="number" min="0" max="100" step="any" inputMode="decimal" aria-label={`Bobot minggu ${item.week||index+1} (%)`} value={item.weight??''} onChange={e=>setItem('weekly',index,'weight',e.target.value)}/></td><td/></tr>)}</EditableTable></Card>
  <Card className="editor-card"><h2>E. Tabel 2: Rencana Penilaian</h2><EditableTable headers={['Komponen','Bobot (%)','Alokasi CPMK']}>{assessments.map((item,index)=><tr key={index}><td><input aria-label="Komponen penilaian" value={item.name||''} onChange={e=>setItem('assessments',index,'name',e.target.value)}/></td><td><input type="number" min="0" max="100" step="any" inputMode="decimal" aria-label="Bobot penilaian (%)" value={item.weight??''} onChange={e=>setItem('assessments',index,'weight',e.target.value)}/></td><td><input aria-label="Alokasi CPMK penilaian" value={item.cpmk||''} onChange={e=>setItem('assessments',index,'cpmk',e.target.value)}/></td><td><RemoveRow onClick={()=>removeItem('assessments',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah komponen penilaian" onClick={()=>addItem('assessments',{name:'',weight:'',cpmk:''})}/></Card>
  <Card className="editor-card"><h2>F. Karakteristik Pembelajaran dan Rujukan</h2><TextField label="Metode pembelajaran" multiline value={payload.learningMethods} onChange={value=>setValue('learningMethods',value)} rpsId={id} aiSection="Metode pembelajaran"/><TextField label="Modalitas" value={payload.modality} onChange={value=>setValue('modality',value)} rpsId={id} aiSection="Modalitas"/><TextField label="Teknik penilaian" multiline value={payload.assessmentMethods} onChange={value=>setValue('assessmentMethods',value)} rpsId={id} aiSection="Teknik penilaian"/><TextField label="Referensi" multiline value={payload.references} onChange={value=>setValue('references',value)} rpsId={id} aiSection="Referensi"/><TextField label="Prasyarat" value={payload.prerequisites} onChange={value=>setValue('prerequisites',value)} rpsId={id} aiSection="Prasyarat"/></Card>
  <Card className="editor-card"><h2>Lampiran A. Rubrik Penilaian</h2><EditableTable headers={['Aspek','Sangat Baik','Baik','Cukup','Kurang']}>{rubric.map((item,index)=><tr key={index}>{[['aspect','Aspek'],['excellent','Sangat Baik'],['good','Baik'],['adequate','Cukup'],['poor','Kurang']].map(([field,label])=><td key={field}><textarea aria-label={label} value={item[field]||''} onChange={e=>setItem('rubric',index,field,e.target.value)}/></td>)}<td><RemoveRow onClick={()=>removeItem('rubric',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah aspek rubrik" onClick={()=>addItem('rubric',{aspect:'',excellent:'',good:'',adequate:'',poor:''})}/></Card>
  <Card className="editor-card"><h2>Lampiran C. Evaluasi Ketercapaian CPMK dan Tindak Lanjut</h2><EditableTable headers={['CPMK','Target','Capaian','Tindak Lanjut']}>{cpms.map((item,index)=><tr key={index}><td>{item.id||`CPMK ${index+1}`}</td><td><textarea aria-label="Target CPMK" value={item.target||''} onChange={e=>setItem('cpmk',index,'target',e.target.value)}/></td><td><textarea aria-label="Capaian CPMK" value={item.achievement||''} onChange={e=>setItem('cpmk',index,'achievement',e.target.value)}/></td><td><textarea aria-label="Tindak lanjut CPMK" value={item.followUp||''} onChange={e=>setItem('cpmk',index,'followUp',e.target.value)}/></td><td/></tr>)}</EditableTable></Card>
  <Card className="editor-card"><h2>Konversi Nilai</h2><EditableTable className="grade-conversion-table" headers={gradeConversionFields.map(([,label])=>label)}>{gradeConversions.map((item,index)=><tr key={index}>{gradeConversionFields.map(([field,label])=><td key={field}><input aria-label={label} value={item[field]||''} onChange={e=>setItem('gradeConversions',index,field,e.target.value)}/></td>)}<td><RemoveRow onClick={()=>removeItem('gradeConversions',index)}/></td></tr>)}</EditableTable><AddRow label="Tambah rentang nilai" onClick={()=>addItem('gradeConversions',{grade:'',s1:'',s2:'',s3:''})}/></Card>
  <Card className="editor-card"><h2>Pernyataan Integritas Akademik</h2><TextField label="Pernyataan penggunaan AI dan integritas akademik" multiline rows={3} value={payload.integrityStatement} onChange={value=>setValue('integrityStatement',value)}/></Card>
  {templateConfirm&&<ConfirmDialog title="Ganti Isi RPS dengan Template?" description="RPS ini sudah berisi data. Jika dilanjutkan, seluruh isian RPS akan diganti dengan isi template." confirmLabel="Gunakan Template" cancelLabel="Batal" onConfirm={applyTemplate} onCancel={()=>setTemplateConfirm(false)}/>} 
  {guideOpen&&<RpsGuideDialog onClose={()=>setGuideOpen(false)}/>}
 </>}

function RpsGuideDialog({onClose}){
 return <div className="guide-backdrop" onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
  <section className="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
   <header className="guide-header"><div><span className="guide-eyebrow">PANDUAN PENGISIAN</span><h2 id="guide-title">Pedoman Penyusunan RPS</h2><p>Definisi singkat dan arahan untuk setiap bagian. Pastikan isi akhir merujuk kurikulum serta kebijakan program studi.</p></div><button type="button" className="guide-close" aria-label="Tutup pedoman" onClick={onClose}><X size={20}/></button></header>
   <div className="guide-content">{RPS_GUIDE.map((section,index)=><section className="guide-section" key={section.title}><div className="guide-section-heading"><span>{String(index+1).padStart(2,'0')}</span><h3>{section.title}</h3></div><div className="guide-items">{section.items.map(([label,definition])=><article className="guide-item" key={label}><h4>{label}</h4><p>{definition}</p></article>)}</div></section>)}</div>
   <footer className="guide-footer"><span>Template dan pedoman adalah bantuan penyusunan, bukan pengganti penelaahan akademik.</span><button type="button" className="primary" onClick={onClose}>Tutup</button></footer>
  </section>
 </div>
}

function Curriculum(){
 const [file,setFile]=useState(null);
 const [result,setResult]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('curriculumAnalysisResult'))}catch{return null}});
 const [sourceName,setSourceName]=useState(()=>sessionStorage.getItem('curriculumAnalysisSourceName')||'');
 const [analyzing,setAnalyzing]=useState(false);
 const [error,setError]=useState('');
 const upload=async()=>{if(!file)return;setAnalyzing(true);setError('');const fd=new FormData();fd.append('file',file);try{const r=await api.post('/curriculum/analyze',fd);setResult(r.data);setSourceName(file.name);sessionStorage.setItem('curriculumAnalysisResult',JSON.stringify(r.data));sessionStorage.setItem('curriculumAnalysisSourceName',file.name)}catch(e){setError(e.response?.data?.error||'File kurikulum gagal dianalisis. Coba lagi dengan workbook Excel yang valid.')}finally{setAnalyzing(false)}};
 const reset=()=>{setFile(null);setResult(null);setSourceName('');setError('');sessionStorage.removeItem('curriculumAnalysisResult');sessionStorage.removeItem('curriculumAnalysisSourceName');const input=globalThis.document.querySelector('#curriculum-file-input');if(input)input.value=''};
 return <>
  <div className="page-title"><div><h1>Analisis Kurikulum</h1><p>Unggah dan telaah struktur workbook kurikulum Excel.</p></div></div>
  <Card>
   <h2>Analisis Workbook Excel</h2>
   <p>Pilih file kurikulum untuk melihat daftar lembar kerja, jumlah baris dan kolom, serta pratinjau isi dokumen.</p>
   <div className="upload curriculum-upload"><div className="upload-icon"><Upload size={21}/></div><div className="upload-main"><label htmlFor="curriculum-file-input">Berkas Excel Kurikulum</label><input id="curriculum-file-input" type="file" accept=".xlsx,.xls" onChange={e=>{setFile(e.target.files[0]||null);setError('')}}/><small>{file?`Dipilih: ${file.name}`:sourceName?`Hasil tersimpan: ${sourceName}`:'Format yang didukung: .xlsx atau .xls'}</small></div><div className="upload-actions"><button className="primary" onClick={upload} disabled={!file||analyzing}>{analyzing?'Menganalisis...':'Analisis Excel'}</button>{(result||sourceName)&&<button type="button" className="curriculum-reset" onClick={reset} disabled={analyzing}><Trash2 size={16}/>Reset</button>}</div></div>
   {analyzing&&<div className="curriculum-loading" role="status"><span className="analysis-spinner"/><div><strong>Memproses kurikulum...</strong><p>Sistem sedang membaca lembar kerja dan menyiapkan pratinjau.</p></div></div>}
   {error&&<div className="alert error">{error}</div>}
   {result&&!analyzing&&<><div className="analysis-result-header"><div><span className="analysis-result-eyebrow">HASIL ANALISIS</span><h2>{sourceName||'Workbook Kurikulum'}</h2></div><div className="analysis-count"><strong>{result.sheetCount}</strong><span>lembar ditemukan</span></div></div><div className="sheet-list">{result.sheets?.map((s,index)=><details className="sheet-card" key={s.name}><summary><span className="sheet-number">{String(index+1).padStart(2,'0')}</span><div><strong>{s.name}</strong><small>{s.rows} baris · {s.columns} kolom</small></div><span className="sheet-toggle">Pratinjau</span></summary><div className="preview"><table><tbody>{s.preview?.slice(0,8).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div></details>)}</div></>}
  </Card>
 </>}

function Placeholder({page}){const labels={llm:['Konfigurasi LLM','Konfigurasi disimpan sebagai variabel lingkungan pada server.'],admin:['Administrasi','Kelola sumber kurikulum, pengguna, dan riwayat versi.']};const [title,desc]=labels[page];return <><div className="page-title"><h1>{title}</h1></div><Card><h2>{title}</h2><p>{desc}</p></Card></>}

function ProgramStudio(){
 const [messages,setMessages]=useState([{role:'assistant',content:'Halo! Saya siap membantu membahas pengembangan program studi, kurikulum, CPL, capaian pembelajaran, pemetaan mata kuliah, atau strategi peningkatan mutu akademik.'}]);const [prompt,setPrompt]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [activePrompt,setActivePrompt]=useState('');const chatEnd=useRef(null);
 useEffect(()=>{chatEnd.current?.scrollIntoView({behavior:'smooth'})},[messages,busy]);
 const submit=async event=>{event?.preventDefault();const text=prompt.trim();if(!text||busy)return;const next=[...messages,{role:'user',content:text}];setMessages(next);setPrompt('');setActivePrompt(text);setBusy(true);setError('');try{const response=await api.post('/ai/chat',{messages:next});setMessages([...next,{role:'assistant',content:response.data.content}])}catch(e){setError(e.response?.data?.error||'Respons AI gagal diterima. Coba lagi.')}finally{setBusy(false);setActivePrompt('')}};
 return <div className="program-studio"><div className="program-chat-body">{messages.map((message,index)=><article key={index} className={'chat-message '+message.role}><div className="chat-avatar">{message.role==='assistant'?<Sparkles size={17}/>:'A'}</div><div className={'chat-bubble '+(message.role==='assistant'?'markdown':'')}>{message.role==='assistant'?<ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw,rehypeSanitize]} components={{table:({children})=> <div className="markdown-table-wrap"><table>{children}</table></div>,a:({href,children})=> <a href={href} target="_blank" rel="noreferrer">{children}</a>}}>{message.content}</ReactMarkdown>:message.content}</div></article>)}{busy&&<article className="chat-message assistant"><div className="chat-avatar"><Sparkles size={17}/></div><div className="chat-bubble chat-thinking">Menyiapkan respons untuk “{activePrompt}”<span/><span/><span/></div></article>}<div ref={chatEnd}/></div>{error&&<div className="program-chat-error">{error}</div>}<form className="program-chat-composer" onSubmit={submit}><div className="program-chat-input-wrap"><textarea rows={2} value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}}} placeholder="Tanyakan tentang program studi, kurikulum, CPL, atau pengembangan akademik..." aria-label="Prompt AI"/><button type="submit" disabled={!prompt.trim()||busy} aria-label="Kirim prompt"><Send size={20}/></button></div><small>Enter untuk kirim · Shift + Enter untuk baris baru</small></form></div>
}

function LlmConfiguration(){
 const [config,setConfig]=useState(null);const [test,setTest]=useState(null);const [loading,setLoading]=useState(true);const [testing,setTesting]=useState(false);const [error,setError]=useState('');
 const load=async()=>{setLoading(true);setError('');try{const response=await api.get('/ai/config');setConfig(response.data)}catch(e){setError(e.response?.data?.error||'Status konfigurasi LLM gagal dimuat.')}finally{setLoading(false)}};
 const runTest=async()=>{setTesting(true);setTest(null);try{const response=await api.post('/ai/test');setTest(response.data)}catch(e){setTest({ok:false,status:'Gagal',error:e.response?.data?.error||'Uji koneksi gagal.',details:e.response?.data?.details})}finally{setTesting(false)}};
 useEffect(()=>{load();runTest()},[]);
 if(loading&&!config)return <><div className="page-title"><h1>Konfigurasi LLM</h1></div><Card><div className="empty">Memuat konfigurasi LLM...</div></Card></>;
 return <>
  <div className="page-title"><div><h1>Konfigurasi LLM</h1><p>Status layanan kecerdasan buatan yang digunakan aplikasi RPS OBE.</p></div><button type="button" className="primary" disabled={testing} onClick={runTest}>{testing?'Menguji API...':'Uji Koneksi API'}</button></div>
  {error&&<div className="alert error">{error}</div>}
  <Card>
   <h2>LLM yang digunakan</h2>
   <div className="llm-status-grid">
    <span>Provider<strong>{config?.provider||'Tidak diketahui'}</strong></span>
    <span>Model aktif<strong>{config?.model||'Tidak dikonfigurasi'}</strong></span>
    <span>Endpoint API<strong>{config?.baseUrl||'Tidak dikonfigurasi'}</strong></span>
    <span>API key saya<strong className={config?.configured?'llm-ok':'llm-bad'}>{config?.configured?'Terpasang dan dikonfigurasi':'Belum terpasang'}</strong></span>
   </div>
   <div className={'llm-live-status '+(test?.ok?'ok':'bad')}>
    <strong>{testing?'Menguji koneksi API...':test?.status||'Belum diuji'}</strong>
    <p>{testing?'Aplikasi sedang mengirim permintaan kecil ke Groq.':test?.ok?`Groq merespons dengan model ${test.model}.`:test?.error||'Klik Uji Koneksi API untuk memeriksa status langsung.'}</p>
    {test?.details&&<small>{test.details}</small>}
   </div>
  </Card>
  <Card>
   <h2>Fitur LLM yang sudah tersedia</h2>
   <div className="llm-feature-list">
    <article><Bot size={20}/><div><strong>Asisten Penulisan RPS</strong><p>Menyusun deskripsi mata kuliah, CPMK, Sub-CPMK, bahan kajian, metode pembelajaran, teknik penilaian, nilai keislaman, referensi, dan prasyarat berdasarkan data RPS, mata kuliah, kurikulum, dan CPL yang tersedia.</p></div></article>
    <article><Bot size={20}/><div><strong>Penulisan Akademik Terstruktur</strong><p>Prompt terpusat menggunakan Bahasa Indonesia formal, kata kerja terukur, hubungan CPL–CPMK–Sub-CPMK, serta larangan mengarang data kurikulum yang tidak tersedia.</p></div></article>
    <article><Bot size={20}/><div><strong>Pelaporan Evaluasi CPL</strong><p>Menyusun narasi laporan dari hasil perhitungan CPL/CPMK yang terverifikasi. LLM tidak menghitung ulang, mengubah angka, atau membuat data mahasiswa.</p></div></article>
    <article><Bot size={20}/><div><strong>Keamanan dan Pengendalian</strong><p>API key hanya berada pada server/.env. Hasil AI tetap dapat diedit dan tidak otomatis disimpan. Permintaan memiliki timeout, retry, penanganan rate limit, dan pesan error yang jelas.</p></div></article>
   </div>
  </Card>
  <Card>
   <h2>Cara mengubah konfigurasi</h2>
   <p>Konfigurasi utama dibaca dari variabel server <code>LLM_PROVIDER</code>, <code>LLM_BASE_URL</code>, <code>LLM_API_KEY</code>, dan <code>LLM_MODEL</code> pada file <code>.env</code>. Setelah mengubahnya, restart server.</p>
   <div className="alert">Untuk keamanan, kunci API tidak ditampilkan atau dikirim ke frontend. Status “Terpasang” menunjukkan bahwa kunci telah dikonfigurasi pada server; uji koneksi memastikan kunci benar-benar dapat digunakan.</div>
  </Card>
 </>
}

function AiRpsWizard({id,onDone}){
  const [stage,setStage]=useState(1);const [rpsDocument,setRpsDocument]=useState(null);const [draft,setDraft]=useState(emptyPayload);const [selectedCpls,setSelectedCpls]=useState([]);const [characteristics,setCharacteristics]=useState('');const [count,setCount]=useState(5);const [bloom,setBloom]=useState('C4 - Menganalisis');const [focus,setFocus]=useState('');const [notes,setNotes]=useState('');const [instruction,setInstruction]=useState('');const [fullPayload,setFullPayload]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [sectionOutputs,setSectionOutputs]=useState({});const [dialogOpen,setDialogOpen]=useState(false);const [dialogStage,setDialogStage]=useState(1);const [dialogPrompt,setDialogPrompt]=useState('');const [dialogBusy,setDialogBusy]=useState(false);
  useEffect(()=>{let cancelled=false;api.get(`/rps/${id}`).then(r=>{if(cancelled)return;setRpsDocument(r.data);setDraft({...emptyPayload(),...r.data.payload,weekly:r.data.payload?.weekly?.length?r.data.payload.weekly:emptyWeekly()});setSelectedCpls((r.data.cpls||[]).map(c=>c.code));setLoading(false)}).catch(e=>{if(!cancelled){setError(e.response?.data?.error||'Dokumen RPS gagal dimuat.');setLoading(false)}});return()=>{cancelled=true}},[id]);
  const persist=async(payload)=>{await api.put(`/rps/${id}`,{title:rpsDocument?.title||'RPS Baru',payload})};
  const updateDraft=(key,value)=>setDraft(current=>({...current,[key]:value}));
  const generateCpmk=async()=>{setBusy(true);setError('');try{const payload={...draft,cpls:selectedCpls.map(code=>rpsDocument.cpls.find(c=>c.code===code)).filter(Boolean),aiCharacteristics:characteristics};await persist(payload);const response=await api.post('/ai/generate-cpmk',{rpsId:id,count:Number(count),bloom,focus,notes});setDraft(current=>({...current,cpmk:Array.isArray(response.data.cpmk)?response.data.cpmk:[],subCpmk:[]}));}catch(e){setError(e.response?.data?.error||'Generate CPMK gagal. Coba lagi.')}finally{setBusy(false)}};
  const addCpmk=()=>setDraft(current=>({...current,cpmk:[...current.cpmk,{id:`CPMK-${current.cpmk.length+1}`,text:'',cpls:selectedCpls,weight:0,bloom:'',target:'',achievement:'',followUp:''}]}));
  const removeCpmk=index=>setDraft(current=>{const removed=current.cpmk[index];return {...current,cpmk:current.cpmk.filter((_,i)=>i!==index),subCpmk:current.subCpmk.filter(s=>s.parentId!==removed?.id)}});
  const updateCpmk=(index,key,value)=>setDraft(current=>({...current,cpmk:current.cpmk.map((item,i)=>i===index?{...item,[key]:value}:item)}));
  const generateSub=async(parentId)=>{setBusy(true);setError('');try{await persist({...draft,cpls:selectedCpls.map(code=>rpsDocument.cpls.find(c=>c.code===code)).filter(Boolean),cpmk:draft.cpmk,aiCharacteristics:characteristics});const response=await api.post('/ai/generate-subcpmk',{rpsId:id,parentId});const generated=Array.isArray(response.data.subCpmk)?response.data.subCpmk:[];setDraft(current=>({...current,subCpmk:[...current.subCpmk.filter(s=>s.parentId!==parentId),...generated]}));}catch(e){setError(e.response?.data?.error||'Generate Sub-CPMK gagal. Coba lagi.')}finally{setBusy(false)}};
  const addSub=parentId=>setDraft(current=>({...current,subCpmk:[...current.subCpmk,{id:`Sub-CPMK-${current.subCpmk.length+1}`,text:'',parentId,weight:0,bloom:'',week:''}]}));
  const removeSub=index=>setDraft(current=>({...current,subCpmk:current.subCpmk.filter((_,i)=>i!==index)}));
  const updateSub=(index,key,value)=>setDraft(current=>({...current,subCpmk:current.subCpmk.map((item,i)=>i===index?{...item,[key]:value}:item)}));
  const generateFull=async()=>{setBusy(true);setError('');try{const payload={...draft,cpls:selectedCpls.map(code=>rpsDocument.cpls.find(c=>c.code===code)).filter(Boolean),aiCharacteristics:characteristics};await persist(payload);const response=await api.post('/ai/generate-rps',{rpsId:id,instruction});const generated=response.data||{};const generatedWeekly=Array.isArray(generated.weekly)?generated.weekly:[];const weekly=Array.from({length:16},(_,i)=>({...emptyWeekly()[i],...(generatedWeekly.find(w=>Number(w.week)==i+1)||draft.weekly[i]||{})}));const normalized={...emptyPayload(),...generated,cpls:payload.cpls,cpmk:Array.isArray(generated.cpmk)&&generated.cpmk.length?generated.cpmk:draft.cpmk,subCpmk:Array.isArray(generated.subCpmk)&&generated.subCpmk.length?generated.subCpmk:draft.subCpmk,weekly,assessments:Array.isArray(generated.assessments)&&generated.assessments.length?generated.assessments:draft.assessments,rubric:Array.isArray(generated.rubric)&&generated.rubric.length?generated.rubric:draft.rubric,gradeConversions:emptyPayload().gradeConversions,integrityStatement:emptyPayload().integrityStatement};setFullPayload(normalized);}catch(e){setError(e.response?.data?.error||'Generate RPS lengkap gagal. Coba lagi.')}finally{setBusy(false)}};
  const stageTargets={1:'capaian',2:'deskripsi',3:'mingguan',4:'penilaian'};
  const stageNames={1:'Identitas & Capaian Pembelajaran',2:'Deskripsi, Bahan Kajian & Nilai Keislaman',3:'Rencana Pembelajaran Mingguan',4:'Penilaian, Karakteristik, Referensi, Rubrik & Evaluasi'};
  const openStageDialog=targetStage=>{setDialogStage(targetStage);setDialogPrompt('');setDialogOpen(true);setError('')};
  const runStageGenerate=async()=>{
   if(!dialogPrompt.trim())return setError('Tuliskan instruksi atau kata kunci untuk prompt AI.');
   setDialogBusy(true);setError('');
   try{
    const payload={...draft,cpls:selectedCpls.map(code=>rpsDocument.cpls.find(c=>c.code===code)).filter(Boolean),aiCharacteristics:characteristics};
    await persist(payload);
    const target=stageTargets[dialogStage];
    const response=await api.post('/ai/generate-rps',{rpsId:id,instruction:`TARGET=${target}. PROMPT=${dialogPrompt}. Generate bagian target. Jangan mengarang CPL resmi, nilai mahasiswa, atau pencapaian aktual.`});
    const generated=response.data||{};
    const next={...draft};
    const targetUpdates={};
    if(target==='capaian'){next.cpmk=Array.isArray(generated.cpmk)?generated.cpmk:next.cpmk;next.subCpmk=Array.isArray(generated.subCpmk)?generated.subCpmk:next.subCpmk;targetUpdates.cpmk=next.cpmk;targetUpdates.subCpmk=next.subCpmk}
    else if(target==='deskripsi'){next.description=generated.description||next.description;next.materials=Array.isArray(generated.materials)?generated.materials:next.materials;next.islamicValues=generated.islamicValues||next.islamicValues;targetUpdates.description=next.description;targetUpdates.materials=next.materials;targetUpdates.islamicValues=next.islamicValues}
    else if(target==='mingguan'){const rows=Array.isArray(generated.weekly)?generated.weekly:[];next.weekly=Array.from({length:16},(_,i)=>({...emptyWeekly()[i],...(rows.find(w=>Number(w.week)==i+1)||next.weekly[i]||{})}));targetUpdates.weekly=next.weekly}
    else if(target==='penilaian'){next.assessments=Array.isArray(generated.assessments)&&generated.assessments.length?generated.assessments:next.assessments;next.learningMethods=generated.learningMethods||next.learningMethods;next.modality=generated.modality||next.modality;next.assessmentMethods=generated.assessmentMethods||next.assessmentMethods;next.references=generated.references||next.references;next.prerequisites=generated.prerequisites||next.prerequisites;next.rubric=Array.isArray(generated.rubric)&&generated.rubric.length?generated.rubric:next.rubric;next.evaluationAnalysis=generated.evaluationAnalysis||next.evaluationAnalysis||'';next.evaluationFollowUp=generated.evaluationFollowUp||next.evaluationFollowUp||'';next.lecturerReflection=generated.lecturerReflection||next.lecturerReflection||'';Object.assign(targetUpdates,{assessments:next.assessments,learningMethods:next.learningMethods,modality:next.modality,assessmentMethods:next.assessmentMethods,references:next.references,prerequisites:next.prerequisites,rubric:next.rubric,evaluationAnalysis:next.evaluationAnalysis,evaluationFollowUp:next.evaluationFollowUp,lecturerReflection:next.lecturerReflection})}
    setDraft(next);
    setFullPayload(current=>({...emptyPayload(),...(current||{}),...targetUpdates}));
    setSectionOutputs(current=>({...current,[target]:`Bagian ${stageNames[dialogStage]} berhasil diisi AI`}));
    setDialogOpen(false);setDialogPrompt('');
   }catch(e){setError(e.response?.data?.error||'Generate bagian gagal. Coba lagi.')}
   finally{setDialogBusy(false)}
  };
  const assemble=async()=>{setBusy(true);setError('');try{
   const base=fullPayload||draft;
   const merged={...base,...draft};
   for(const key of ['description','islamicValues','learningMethods','modality','assessmentMethods','references','prerequisites','evaluationAnalysis','evaluationFollowUp','lecturerReflection']){
    if(!String(draft[key]||'').trim())merged[key]=base[key]||draft[key]||'';
   }
   for(const key of ['materials','cpmk','subCpmk','assessments','rubric']){
    if(!Array.isArray(draft[key])||!draft[key].length)merged[key]=base[key]||draft[key]||[];
   }
   if(base.weekly?.length){merged.weekly=base.weekly.map((week,i)=>({...week,...(draft.weekly?.[i]&&Object.entries(draft.weekly[i]).some(([key,v])=>key!=='week'&&String(v||'').trim())?draft.weekly[i]:{})}))}
   merged.cpls=selectedCpls.map(code=>rpsDocument.cpls.find(c=>c.code===code)).filter(Boolean);
   await api.put(`/rps/${id}`,{title:`RPS ${rpsDocument.course_name}`,payload:merged});onDone(id)
  }catch(e){setError(e.response?.data?.error||'Susun RPS lengkap gagal. Coba lagi.')}finally{setBusy(false)}};
  if(loading)return <div className="empty">Memuat proses Bantuan AI...</div>;
  if(!rpsDocument)return <div className="alert error">{error||'Dokumen RPS tidak ditemukan.'}</div>;
  const cpls=rpsDocument.cpls||[],cpms=draft.cpmk||[],subs=draft.subCpmk||[];
  const stages=[['A','Identitas & Capaian Pembelajaran'],['B','Deskripsi, Bahan & Nilai'],['C','Rencana Pembelajaran Mingguan'],['D','Penilaian, Karakteristik, Referensi, Rubrik & Evaluasi']];
  const sections=[['Identitas',true],['CPL',selectedCpls.length>0],['CPMK',cpms.length>0],['Sub-CPMK',subs.length>0],['Deskripsi',Boolean(draft.description||fullPayload?.description||sectionOutputs.description)],['Bahan Kajian',Boolean(draft.materials?.length||fullPayload?.materials?.length||sectionOutputs.materials)],['Nilai Keislaman',Boolean(draft.islamicValues||fullPayload?.islamicValues||sectionOutputs.islamicValues)],['Rencana Mingguan',Boolean(draft.weekly?.some(w=>w.topic||w.indicator)||fullPayload?.weekly?.length||sectionOutputs.weekly)],['Penilaian',Boolean(draft.assessments?.length||fullPayload?.assessments?.length||sectionOutputs.assessments)],['Karakteristik',Boolean(draft.learningMethods||draft.modality||fullPayload?.learningMethods||sectionOutputs.learningMethods)],['Referensi',Boolean(draft.references||fullPayload?.references||sectionOutputs.references)],['Rubrik',Boolean(draft.rubric?.length||fullPayload?.rubric?.length||sectionOutputs.rubric)],['Evaluasi',Boolean(draft.evaluationAnalysis||fullPayload?.evaluationAnalysis||sectionOutputs.evaluation)]];
  return <>
   <div className="page-title"><div><h1>Buat RPS Berbantuan AI</h1><p>{rpsDocument.course_name} · {rpsDocument.course_code||'Kode tidak tercatat'} · {rpsDocument.study_program_name}</p></div></div>
   <div className="ai-stage-nav">{stages.map(([letter,label],i)=><button type="button" key={letter} className={stage===i+1?'active':''} onClick={()=>setStage(i+1)}><span>{letter}</span>{label}</button>)}</div>
   {error&&<div className="alert error">{error}</div>}
    {stage===1&&<Card><h2>A. Identitas & Capaian Pembelajaran</h2><h3>Identitas Dokumen</h3><div className="identity-grid"><span>Program Studi<strong>{rpsDocument.study_program_name}</strong></span><span>Mata Kuliah<strong>{rpsDocument.course_name}</strong></span><span>Kode · SKS · Semester<strong>{rpsDocument.course_code||'—'} · {rpsDocument.sks??'—'} SKS · {rpsDocument.semester??'—'}</strong></span></div><label className="editor-field">Karakteristik dan fokus pembelajaran<textarea rows={4} value={characteristics} onChange={e=>setCharacteristics(e.target.value)} placeholder="Contoh: praktik, analisis kasus, proyek, kebutuhan mahasiswa..." /></label><h3>CPL Resmi</h3><p>Pilih CPL resmi dari database kurikulum. AI tidak boleh menulis ulang atau mengarang CPL.</p>{cpls.length?cpls.map(c=><label className="cpl-choice" key={c.code}><input type="checkbox" checked={selectedCpls.includes(c.code)} onChange={e=>setSelectedCpls(current=>e.target.checked?[...current,c.code]:current.filter(x=>x!==c.code))}/><strong>{c.code}</strong><span>{c.formulation}</span></label>):<div className="alert">CPL resmi untuk mata kuliah ini belum tersedia pada database kurikulum.</div>}<h3>CPMK & Sub-CPMK</h3><div className="form-grid"><label>Jumlah CPMK<input type="number" min="1" max="12" value={count} onChange={e=>setCount(e.target.value)}/></label><label>Level Bloom<select value={bloom} onChange={e=>setBloom(e.target.value)}><option>C2 - Memahami</option><option>C3 - Menerapkan</option><option>C4 - Menganalisis</option><option>C5 - Mengevaluasi</option><option>C6 - Mencipta</option></select></label></div><label className="editor-field">Fokus kompetensi<input value={focus} onChange={e=>setFocus(e.target.value)}/></label><label className="editor-field">Catatan tambahan<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)}/></label><button type="button" className="primary" disabled={busy} onClick={generateCpmk}>{busy?'Menghasilkan...':'Generate CPMK'}</button><div className="ai-component-list">{cpms.map((cpmk,index)=><article className="ai-component" key={cpmk.id||index}><header><strong>{cpmk.id||`CPMK ${index+1}`}</strong><button type="button" className="danger-button" onClick={()=>removeCpmk(index)}>Hapus</button></header><label>Kode<input value={cpmk.id||''} onChange={e=>updateCpmk(index,'id',e.target.value)}/></label><label>Rumusan CPMK<textarea rows={3} value={cpmk.text||''} onChange={e=>updateCpmk(index,'text',e.target.value)}/></label><div className="form-grid"><label>Level Bloom<input value={cpmk.bloom||''} onChange={e=>updateCpmk(index,'bloom',e.target.value)}/></label><label>CPL terkait<input value={Array.isArray(cpmk.cpls)?cpmk.cpls.join(', '):cpmk.cpls||''} onChange={e=>updateCpmk(index,'cpls',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))}/></label><label>Bobot<input type="number" value={cpmk.weight??0} onChange={e=>updateCpmk(index,'weight',Number(e.target.value))}/></label></div><button type="button" className="ai-button" disabled={busy} onClick={()=>generateSub(cpmk.id)}>Generate Sub-CPMK</button><button type="button" className="add-row" onClick={()=>addSub(cpmk.id)}>Tambah Sub-CPMK</button>{subs.filter(s=>s.parentId===cpmk.id).map(sub=>{const subIndex=subs.indexOf(sub);return <article className="ai-sub" key={sub.id||subIndex}><label>Kode<input value={sub.id||''} onChange={e=>updateSub(subIndex,'id',e.target.value)}/></label><label>Rumusan<textarea rows={2} value={sub.text||''} onChange={e=>updateSub(subIndex,'text',e.target.value)}/></label><div className="form-grid"><label>Level Bloom<input value={sub.bloom||''} onChange={e=>updateSub(subIndex,'bloom',e.target.value)}/></label><label>Minggu<input value={sub.week||''} onChange={e=>updateSub(subIndex,'week',e.target.value)}/></label><label>Bobot<input type="number" value={sub.weight??0} onChange={e=>updateSub(subIndex,'weight',Number(e.target.value))}/></label></div><button type="button" className="danger-button" onClick={()=>removeSub(subIndex)}>Hapus Sub-CPMK</button></article>})}</article>)}</div><button type="button" className="add-row" onClick={addCpmk}>Tambah CPMK</button><div className="ai-stage-actions"><button type="button" className="ai-button" disabled={dialogBusy} onClick={()=>openStageDialog(1)}>{sectionOutputs.capaian?'Generate Ulang':'Generate with AI'}</button><button type="button" className="primary" onClick={()=>setStage(2)}>Lanjut ke B</button></div></Card>}
    {stage===2&&<Card><h2>B. Deskripsi, Bahan Kajian & Nilai Keislaman</h2><label className="editor-field">Deskripsi Mata Kuliah<textarea rows={5} value={draft.description||''} onChange={e=>updateDraft('description',e.target.value)}/></label><h3>Bahan Kajian</h3>{(draft.materials||[]).map((material,index)=><div className="editor-inline-row" key={index}><textarea value={material} onChange={e=>setDraft(current=>({...current,materials:current.materials.map((x,i)=>i===index?e.target.value:x)}))}/><button type="button" className="remove-row" onClick={()=>setDraft(current=>({...current,materials:current.materials.filter((_,i)=>i!==index)}))}>×</button></div>)}<button type="button" className="add-row" onClick={()=>setDraft(current=>({...current,materials:[...current.materials,'']}))}>Tambah Bahan Kajian</button><label className="editor-field">Nilai Keislaman & Moderasi Beragama<textarea rows={4} value={draft.islamicValues||''} onChange={e=>updateDraft('islamicValues',e.target.value)}/></label><div className="ai-stage-actions"><button type="button" className="ai-button" disabled={dialogBusy} onClick={()=>openStageDialog(2)}>{sectionOutputs.deskripsi?'Generate Ulang':'Generate with AI'}</button><button type="button" className="primary" onClick={()=>setStage(3)}>Lanjut ke C</button></div></Card>}
    {stage===3&&<Card><h2>C. Rencana Pembelajaran Mingguan</h2><p>16 minggu. Minggu 8 adalah UTS dan minggu 16 adalah UAS.</p><div className="editor-table-wrap"><table className="editor-table weekly-table"><thead><tr><th>Minggu</th><th>Materi/Sub-CPMK</th><th>Indikator</th><th>Aktivitas</th><th>Penilaian</th><th>Bobot</th></tr></thead><tbody>{(draft.weekly||emptyWeekly()).map((week,index)=><tr key={week.week||index}><th>{week.week||index+1}</th>{['topic','indicator','activity','assessment','weight'].map(field=><td key={field}><textarea value={week[field]||''} onChange={e=>setDraft(current=>({...current,weekly:current.weekly.map((w,i)=>i===index?{...w,[field]:e.target.value}:w)}))}/></td>)}</tr>)}</tbody></table></div><div className="ai-stage-actions"><button type="button" className="ai-button" disabled={dialogBusy} onClick={()=>openStageDialog(3)}>{sectionOutputs.mingguan?'Generate Ulang':'Generate with AI'}</button><button type="button" className="primary" onClick={()=>setStage(4)}>Lanjut ke D</button></div></Card>}
    {stage===4&&<Card><h2>D. Penilaian, Karakteristik, Referensi, Rubrik & Evaluasi</h2><h3>Rencana Penilaian</h3>{(draft.assessments||[]).map((item,index)=><div className="form-grid" key={index}><label>Komponen<input value={item.name||''} onChange={e=>setDraft(current=>({...current,assessments:current.assessments.map((x,i)=>i===index?{...x,name:e.target.value}:x)}))}/></label><label>Bobot<input type="number" value={item.weight??''} onChange={e=>setDraft(current=>({...current,assessments:current.assessments.map((x,i)=>i===index?{...x,weight:Number(e.target.value)}:x)}))}/></label><label>CPMK<input value={item.cpmk||''} onChange={e=>setDraft(current=>({...current,assessments:current.assessments.map((x,i)=>i===index?{...x,cpmk:e.target.value}:x)}))}/></label></div>)}<button type="button" className="add-row" onClick={()=>setDraft(current=>({...current,assessments:[...current.assessments,{name:'',weight:0,cpmk:''}]}))}>Tambah Komponen Penilaian</button><h3>Karakteristik & Rujukan</h3><label className="editor-field">Metode Pembelajaran<textarea rows={3} value={draft.learningMethods||''} onChange={e=>updateDraft('learningMethods',e.target.value)}/></label><label className="editor-field">Modalitas<input value={draft.modality||''} onChange={e=>updateDraft('modality',e.target.value)}/></label><label className="editor-field">Teknik Penilaian<textarea rows={3} value={draft.assessmentMethods||''} onChange={e=>updateDraft('assessmentMethods',e.target.value)}/></label><label className="editor-field">Referensi<textarea rows={3} value={draft.references||''} onChange={e=>updateDraft('references',e.target.value)}/></label><label className="editor-field">Prasyarat<input value={draft.prerequisites||''} onChange={e=>updateDraft('prerequisites',e.target.value)}/></label><h3>Rubrik Penilaian</h3>{(draft.rubric||[]).map((item,index)=><div className="ai-component" key={index}><label>Aspek<input value={item.aspect||''} onChange={e=>setDraft(current=>({...current,rubric:current.rubric.map((x,i)=>i===index?{...x,aspect:e.target.value}:x)}))}/></label><label>Sangat Baik<textarea value={item.excellent||''} onChange={e=>setDraft(current=>({...current,rubric:current.rubric.map((x,i)=>i===index?{...x,excellent:e.target.value}:x)}))}/></label><label>Baik<textarea value={item.good||''} onChange={e=>setDraft(current=>({...current,rubric:current.rubric.map((x,i)=>i===index?{...x,good:e.target.value}:x)}))}/></label><label>Cukup<textarea value={item.adequate||''} onChange={e=>setDraft(current=>({...current,rubric:current.rubric.map((x,i)=>i===index?{...x,adequate:e.target.value}:x)}))}/></label><label>Kurang<textarea value={item.poor||''} onChange={e=>setDraft(current=>({...current,rubric:current.rubric.map((x,i)=>i===index?{...x,poor:e.target.value}:x)}))}/></label></div>)}<button type="button" className="add-row" onClick={()=>setDraft(current=>({...current,rubric:[...current.rubric,{aspect:'',excellent:'',good:'',adequate:'',poor:''}]}))}>Tambah Aspek Rubrik</button><h3>Evaluasi & Tindak Lanjut</h3><label className="editor-field">Analisis Ketercapaian<textarea rows={3} value={draft.evaluationAnalysis||''} onChange={e=>updateDraft('evaluationAnalysis',e.target.value)}/></label><label className="editor-field">Tindak Lanjut<textarea rows={3} value={draft.evaluationFollowUp||''} onChange={e=>updateDraft('evaluationFollowUp',e.target.value)}/></label><label className="editor-field">Refleksi Umum Dosen<textarea rows={3} value={draft.lecturerReflection||''} onChange={e=>updateDraft('lecturerReflection',e.target.value)}/></label><h3>Pemeriksaan Akhir</h3><div className="ai-review-list">{sections.map(([label,ok])=><span className={ok?'ok':'missing'} key={label}>{ok?'✓':'!'} {label}</span>)}</div><div className="ai-stage-actions"><button type="button" className="ai-button" disabled={dialogBusy} onClick={()=>openStageDialog(4)}>{sectionOutputs.penilaian?'Generate Ulang':'Generate with AI'}</button><button type="button" className="primary" disabled={busy} onClick={assemble}>{busy?'Menyiapkan RPS...':'Susun RPS Lengkap'}</button></div></Card>}
    {dialogOpen&&<div className="guide-backdrop" onClick={e=>{if(e.target===e.currentTarget)setDialogOpen(false)}}><section className="guide-dialog ai-prompt-dialog" role="dialog" aria-modal="true"><header className="guide-header"><div><span className="guide-eyebrow">PROMPT AI</span><h2>{stageNames[dialogStage]}</h2><p>Tuliskan kata kunci atau instruksi untuk bagian ini. AI akan mengisi bagian yang dipilih.</p></div><button type="button" className="guide-close" onClick={()=>setDialogOpen(false)}>×</button></header><div className="guide-content"><label className="editor-field">Prompt AI<textarea rows={6} value={dialogPrompt} onChange={e=>setDialogPrompt(e.target.value)} placeholder="Contoh: gunakan pembelajaran berbasis proyek, penilaian autentik, dan kaitkan dengan konteks lokal..." /></label></div><footer className="guide-footer"><span>API key tetap berada pada server. Hasil AI tetap dapat diedit.</span><button type="button" className="primary" disabled={dialogBusy} onClick={runStageGenerate}>{dialogBusy?'Menghasilkan...':'Generate with AI'}</button></footer></section></div>}
  </>
}
export default App
