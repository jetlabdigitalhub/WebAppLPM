const weeklyTopics = [
  'Orientasi mata kuliah, ruang lingkup, dan keterkaitan bahan kajian',
  'Konsep dasar dan istilah kunci',
  'Landasan teori dan perkembangan kajian',
  'Prinsip, pendekatan, atau kerangka utama',
  'Sumber, data, atau bukti dalam kajian',
  'Metode analisis dan penerapan konsep',
  'Latihan analisis kasus kontekstual',
  'Ujian Tengah Semester',
  'Pendalaman konsep dan isu lanjutan',
  'Penerapan konsep pada permasalahan nyata',
  'Analisis kasus atau sumber secara berkelompok',
  'Praktik, simulasi, atau penyelesaian masalah',
  'Penyusunan produk, laporan, atau rancangan',
  'Presentasi hasil dan umpan balik',
  'Sintesis materi dan refleksi capaian pembelajaran',
  'Ujian Akhir Semester',
];

const isBlank = value => {
  if (value == null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0 || value.every(isBlank);
  if (typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => key !== 'week')
      .every(([, item]) => isBlank(item));
  }
  return false;
};

const clone = value => JSON.parse(JSON.stringify(value));

function mergeValue(current, suggested) {
  if (isBlank(current)) return clone(suggested);
  if (Array.isArray(current) && Array.isArray(suggested)) {
    return [
      ...current.map((item, index) => index < suggested.length
        ? mergeValue(item, suggested[index])
        : item),
      ...suggested.slice(current.length).map(clone),
    ];
  }
  if (
    current && suggested
    && typeof current === 'object' && typeof suggested === 'object'
    && !Array.isArray(current) && !Array.isArray(suggested)
  ) {
    return Object.fromEntries(Object.entries({ ...current }).map(([key, value]) => [
      key,
      Object.hasOwn(suggested, key) ? mergeValue(value, suggested[key]) : value,
    ]).concat(
      Object.entries(suggested)
        .filter(([key]) => !Object.hasOwn(current, key))
        .map(([key, value]) => [key, clone(value)]),
    ));
  }
  return current;
}

export function mergeRpsTemplate(payload, template) {
  return Object.fromEntries(Object.entries({ ...payload }).map(([key, value]) => [
    key,
    Object.hasOwn(template, key) ? mergeValue(value, template[key]) : value,
  ]).concat(
    Object.entries(template)
      .filter(([key]) => !Object.hasOwn(payload, key))
      .map(([key, value]) => [key, clone(value)]),
  ));
}

export function hasRpsContent(payload, defaults) {
  const areEqual = (value, defaultValue) => {
    if (Array.isArray(value) || Array.isArray(defaultValue)) {
      return Array.isArray(value)
        && Array.isArray(defaultValue)
        && value.length === defaultValue.length
        && value.every((item, index) => areEqual(item, defaultValue[index]));
    }
    if (value && defaultValue && typeof value === 'object' && typeof defaultValue === 'object') {
      const keys = new Set([...Object.keys(value), ...Object.keys(defaultValue)]);
      return [...keys].every(key => areEqual(value[key], defaultValue[key]));
    }
    return value === defaultValue;
  };

  return Object.keys({ ...defaults, ...payload }).some(key => (
    !areEqual(payload[key] ?? defaults[key], defaults[key])
  ));
}

export function createRpsTemplate(course) {
  const courseName = course.course_name || course.name || 'Mata Kuliah';
  const knowledgeArea = course.body_of_knowledge?.trim() || courseName;
  const description = course.description?.trim()
    || `Draf deskripsi ${courseName} disusun berdasarkan bahan kajian ${knowledgeArea}. Lengkapi dan sesuaikan dengan dokumen kurikulum resmi.`;
  const cpls = (course.cpls || []).map(item => ({
    code: item.code,
    formulation: item.formulation,
  }));
  const cplCodes = cpls.map(item => item.code);
  const outcomes = [
    `Menjelaskan konsep, ruang lingkup, dan istilah utama ${courseName} dalam bidang ${knowledgeArea}.`,
    `Menganalisis teori, prinsip, atau sumber yang relevan dengan kajian ${courseName}.`,
    `Menerapkan konsep dan metode ${courseName} untuk mengkaji kasus atau permasalahan kontekstual.`,
    `Mengevaluasi argumen, data, atau praktik terkait ${courseName} dengan kriteria akademik yang tepat.`,
    `Menyusun hasil kajian atau solusi sederhana yang berlandaskan bahan kajian ${knowledgeArea}.`,
  ];
  const weekly = weeklyTopics.map((topic, index) => {
    const week = index + 1;
    const cpmkNumber = Math.min(Math.ceil(week / 3), 5);
    const isExam = week === 8 || week === 16;
    return {
      week,
      topic: `${courseName}: ${topic}${isExam ? '' : ` (${knowledgeArea})`}`,
      indicator: isExam
        ? `Menunjukkan ketercapaian CPMK melalui ${week === 8 ? 'evaluasi tengah semester' : 'evaluasi akhir semester'}.`
        : `Mahasiswa mampu ${['mengidentifikasi', 'menjelaskan', 'menganalisis', 'menerapkan', 'mengevaluasi'][cpmkNumber - 1]} ${knowledgeArea} sesuai materi minggu ke-${week}.`,
      activity: isExam
        ? 'Ujian individual dan refleksi hasil belajar.'
        : 'Pengantar dosen, diskusi terarah, telaah sumber, dan latihan atau studi kasus sesuai materi.',
      assessment: isExam
        ? (week === 8 ? 'Ujian Tengah Semester' : 'Ujian Akhir Semester')
        : 'Partisipasi, lembar kerja, atau umpan balik formatif.',
      weight: isExam ? 20 : 0,
    };
  });

  return {
    cpls,
    cpmk: outcomes.map((text, index) => ({
      id: `CPMK-${index + 1}`,
      text,
      cpls: cplCodes,
      weight: 20,
      target: 'Minimal 75% mahasiswa mencapai nilai sekurang-kurangnya 70 pada asesmen CPMK.',
      achievement: '',
      followUp: 'Tinjau hasil asesmen, berikan umpan balik, dan rencanakan penguatan materi bagi mahasiswa yang belum mencapai target.',
    })),
    subCpmk: outcomes.flatMap((outcome, index) => [
      {
        id: `Sub-CPMK-${index * 2 + 1}`,
        text: `Mengidentifikasi unsur dan istilah penting pada ${knowledgeArea} sebagai dasar untuk ${outcome.charAt(0).toLowerCase()}${outcome.slice(1)}`,
        parentId: `CPMK-${index + 1}`,
        weight: 10,
      },
      {
        id: `Sub-CPMK-${index * 2 + 2}`,
        text: `Menjelaskan contoh atau kasus ${courseName} dengan menggunakan konsep yang relevan.`,
        parentId: `CPMK-${index + 1}`,
        weight: 10,
      },
    ]),
    description,
    materials: [
      `Konsep dasar dan ruang lingkup ${courseName}.`,
      `Teori, prinsip, dan istilah kunci dalam ${knowledgeArea}.`,
      `Sumber, metode, dan pendekatan analisis yang relevan dengan ${courseName}.`,
      `Penerapan bahan kajian ${knowledgeArea} pada kasus kontekstual.`,
      `Sintesis hasil kajian dan komunikasi akademik.`,
    ],
    islamicValues: `Integrasikan nilai kejujuran, tanggung jawab, sikap adil, dan kemaslahatan dalam mengkaji ${courseName}; kaitkan dengan perspektif keislaman dan moderasi beragama sejauh relevan dengan bahan kajian.`,
    weekly,
    assessments: [
      { name: 'Partisipasi dan keaktifan', weight: 20, cpmk: 'CPMK-1, CPMK-2' },
      { name: 'Tugas individu/kelompok', weight: 20, cpmk: 'CPMK-2, CPMK-3' },
      { name: 'Kuis atau lembar kerja', weight: 10, cpmk: 'CPMK-1, CPMK-3' },
      { name: 'Presentasi atau produk kajian', weight: 10, cpmk: 'CPMK-4, CPMK-5' },
      { name: 'Ujian Tengah Semester', weight: 20, cpmk: 'CPMK-1, CPMK-2, CPMK-3' },
      { name: 'Ujian Akhir Semester', weight: 20, cpmk: 'CPMK-3, CPMK-4, CPMK-5' },
    ],
    learningMethods: 'Ceramah interaktif, diskusi terarah, pembelajaran berbasis kasus, telaah sumber, dan penugasan yang disesuaikan dengan karakter bahan kajian.',
    modality: 'Tatap muka; dapat dilengkapi aktivitas daring sesuai kebijakan program studi.',
    assessmentMethods: 'Penilaian formatif dan sumatif menggunakan tes tertulis, tugas, presentasi/produk, partisipasi, serta rubrik yang diinformasikan kepada mahasiswa.',
    references: `Lengkapi dengan buku ajar, artikel ilmiah, dan sumber primer yang benar-benar digunakan untuk bahan kajian ${knowledgeArea}.`,
    prerequisites: 'Belum tercantum dalam data kurikulum yang tersedia; konfirmasikan prasyarat resmi kepada program studi.',
    rubric: [
      {
        aspect: `Penguasaan konsep ${courseName}`,
        excellent: 'Konsep akurat, lengkap, dan digunakan secara konsisten.',
        good: 'Konsep utama akurat dengan sedikit kekurangan.',
        adequate: 'Memahami sebagian konsep tetapi masih terdapat kekeliruan.',
        poor: 'Belum menunjukkan pemahaman konsep utama.',
      },
      {
        aspect: `Analisis bahan kajian ${knowledgeArea}`,
        excellent: 'Analisis mendalam, logis, dan didukung sumber yang relevan.',
        good: 'Analisis logis dengan dukungan sumber yang memadai.',
        adequate: 'Analisis terbatas dan dukungan sumber kurang kuat.',
        poor: 'Analisis tidak tepat atau tidak didukung bukti.',
      },
      {
        aspect: 'Komunikasi dan integritas akademik',
        excellent: 'Penyajian runtut, santun, dan seluruh sumber dirujuk dengan benar.',
        good: 'Penyajian jelas dengan kekurangan kecil dalam sitasi.',
        adequate: 'Penyajian kurang runtut atau sitasi belum konsisten.',
        poor: 'Penyajian tidak jelas atau mengabaikan etika akademik.',
      },
    ],
  };
}
