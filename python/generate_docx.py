import sys, json
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

if len(sys.argv)<4:
    raise SystemExit('Argumen tidak lengkap')
input_path,output_path,export_type=sys.argv[1],sys.argv[2],sys.argv[3]
with open(input_path,'r',encoding='utf-8') as f: data=json.load(f)
identity=data.get('identity',{})

doc=Document()
sec=doc.sections[0]; sec.top_margin=Cm(2);sec.bottom_margin=Cm(2);sec.left_margin=Cm(2);sec.right_margin=Cm(2)
styles=doc.styles
styles['Normal'].font.name='Arial';styles['Normal'].font.size=Pt(10)

def shade(cell,color):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd');shd.set(qn('w:fill'),color);tcPr.append(shd)
def set_repeat_table_header(row):
    trPr=row._tr.get_or_add_trPr(); el=OxmlElement('w:tblHeader');el.set(qn('w:val'),'true');trPr.append(el)
def add_heading(text,level=1):
    p=doc.add_heading(text,level=level);p.alignment=WD_ALIGN_PARAGRAPH.LEFT
def add_table(headers,rows,widths=None):
    table=doc.add_table(rows=1,cols=len(headers));table.style='Table Grid';table.alignment=WD_TABLE_ALIGNMENT.CENTER
    for i,h in enumerate(headers):
        table.rows[0].cells[i].text=str(h);shade(table.rows[0].cells[i],'D9EAF7');table.rows[0].cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
    set_repeat_table_header(table.rows[0])
    for row in rows:
        cells=table.add_row().cells
        for i,v in enumerate(row): cells[i].text='' if v is None else str(v)
    if widths:
        for row in table.rows:
            for i,w in enumerate(widths): row.cells[i].width=Cm(w)
    return table

p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=p.add_run('KEMENTERIAN AGAMA REPUBLIK INDONESIA\nINSTITUT AGAMA ISLAM NEGERI CURUP');r.bold=True;r.font.size=Pt(13)
p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=p.add_run('RENCANA PEMBELAJARAN SEMESTER (RPS) BERBASIS OBE');r.bold=True;r.font.size=Pt(14)
if export_type=='draft':
    b=doc.add_paragraph('DRAF — BELUM DIVERIFIKASI');b.alignment=WD_ALIGN_PARAGRAPH.CENTER;b.runs[0].bold=True

add_table(['Identitas','Informasi'],[
 ['Judul Dokumen',identity.get('title','RPS')],
 ['Program Studi',identity.get('studyProgram','[BELUM DIISI]')],['Jenjang',identity.get('degree','[BELUM DIISI]')],
 ['Mata Kuliah',identity.get('courseName','[BELUM DIISI]')],['Kode MK',identity.get('courseCode','[BELUM DIISI]')],
 ['Klasifikasi / SKS / Semester',f"{identity.get('classification','[BELUM DIISI]')} / {identity.get('sks','[BELUM DIISI]')} / {identity.get('semester','[BELUM DIISI]')}"],
 ['Versi Kurikulum',identity.get('version','[BELUM DIISI]')]
],[5,11])

add_heading('A. Capaian Pembelajaran',1)
add_heading('Capaian Pembelajaran Lulusan (CPL)',2)
cpls=data.get('cpls',[])
add_table(['Kode CPL','Rumusan CPL'],[[x.get('code',''),x.get('formulation','')] for x in cpls] or [['[BELUM DIISI]','[BELUM DIISI]']],[3,13])
add_heading('CPMK dan Sub-CPMK',2)
cpms=data.get('cpmk',[]);subs=data.get('subCpmk',[])
add_table(['Kode','CPMK','CPL','Bobot (%)'],[[x.get('id',''),x.get('text','[BELUM DIISI]'),', '.join(x.get('cpls',[])) if isinstance(x.get('cpls'),list) else x.get('cpls',''),x.get('weight','') ] for x in cpms],[2,8,3,2])
add_table(['Kode','Sub-CPMK','Induk CPMK','Bobot (%)'],[[x.get('id',''),x.get('text','[BELUM DIISI]'),x.get('parentId',''),x.get('weight','') ] for x in subs],[2,9,3,2])

add_heading('B. Deskripsi Mata Kuliah dan Bahan Kajian',1)
doc.add_paragraph(data.get('description','[BELUM DIISI]'))
add_heading('Bahan Kajian',2)
materials=data.get('materials',[]) or [['[BELUM DIISI]']]
add_table(['Bahan Kajian'],[[m] for m in materials],[16])

add_heading('C. Nilai Keislaman dan Moderasi Beragama',1)
doc.add_paragraph(data.get('islamicValues','Komitmen kebangsaan, toleransi, anti kekerasan, dan penerimaan terhadap tradisi akan diintegrasikan secara relevan.'))

add_heading('D. Rencana Pembelajaran Mingguan',1)
headers=['Minggu','Capaian / Materi','Indikator','Metode & Aktivitas','Penilaian','Bobot (%)']
weekly=data.get('weekly',[])
weekly_map={int(w.get('week',0)):w for w in weekly if w.get('week')}
rows=[]
for i in range(1,17):
    w=weekly_map.get(i,{})
    if i==8: topic=w.get('topic') or 'UJIAN TENGAH SEMESTER (UTS)'
    elif i==16: topic=w.get('topic') or 'UJIAN AKHIR SEMESTER (UAS)'
    else: topic=w.get('topic','[BELUM DIISI]')
    rows.append([i,topic,w.get('indicator','[BELUM DIISI]'),w.get('activity','[BELUM DIISI]'),w.get('assessment','[BELUM DIISI]'),w.get('weight','')])
add_table(headers,rows,[2,5,4,5,4,2])

add_heading('E. Tabel 2: Rencana Penilaian',1)
assessments=data.get('assessments',[])
add_table(['Komponen','Bobot (%)','Alokasi CPMK'],[[x.get('name','[BELUM DIISI]'),x.get('weight',''),x.get('cpmk','')] for x in assessments],[5,3,8])

add_heading('F. Karakteristik Pembelajaran dan Rujukan',1)
add_table(['Aspek','Informasi'],[
 ['Metode pembelajaran',data.get('learningMethods','[BELUM DIISI]')],['Modalitas',data.get('modality','[BELUM DIISI]')],
 ['Teknik penilaian',data.get('assessmentMethods','[BELUM DIISI]')],['Referensi',data.get('references','[BELUM DIISI]')],
 ['Prasyarat',data.get('prerequisites','Tidak ada / [BELUM DIISI]')]
],[5,11])

add_heading('Lampiran A: Rubrik Penilaian',1)
rubric=data.get('rubric',[])
add_table(
    ['Aspek','Sangat Baik','Baik','Cukup','Kurang'],
    [[x.get('aspect','[BELUM DIISI]'),x.get('excellent','[BELUM DIISI]'),x.get('good','[BELUM DIISI]'),x.get('adequate','[BELUM DIISI]'),x.get('poor','[BELUM DIISI]')] for x in rubric]
    or [['[BELUM DIISI]','[BELUM DIISI]','[BELUM DIISI]','[BELUM DIISI]','[BELUM DIISI]']],
    [4,3,3,3,3],
)

add_heading('Lampiran C: Evaluasi Ketercapaian CPMK dan Tindak Lanjut',1)
add_table(['CPMK','Target','Capaian','Tindak Lanjut'],[[x.get('id',''),x.get('target',''),x.get('achievement',''),x.get('followUp','')] for x in cpms] or [['[BELUM DIISI]','','','']],[3,4,4,5])

add_heading('Konversi Nilai',1)
grade_conversions=data.get('gradeConversions',[])
add_table(
    ['Nilai','Rentang S1','Rentang S2','Rentang S3'],
    [[x.get('grade',''),x.get('s1',''),x.get('s2',''),x.get('s3','')] for x in grade_conversions]
    or [['A','≥ 80','≥ 85','≥ 85'],['B','70–79','75–84','75–84'],['C','60–69','65–74','65–74'],['D','50–59','55–64','55–64'],['E','< 50','< 55','< 55']],
    [3,4,4,4],
)

doc.add_paragraph(data.get('integrityStatement','Penggunaan kecerdasan buatan dalam tugas mahasiswa wajib dijelaskan secara transparan, mematuhi integritas akademik, dan tidak menggantikan proses berpikir serta tanggung jawab akademik mahasiswa.'))

# Keep draft guidance visible only in draft documents.
if export_type=='draft':
    for p in doc.paragraphs:
        if '[BELUM DIISI]' in p.text:
            for r in p.runs:
                r.font.color.rgb=RGBColor(128,128,128)

doc.save(output_path)
print(json.dumps({"output":output_path,"exportType":export_type}))
