# Migrately: Concept Plan v2 (Local-first, Claude Code-driven)

## 1. Scope MVP

| # | Fitur | Status |
|---|---|---|
| 1 | **Job Outlook Forecast**: prospek role beberapa tahun ke depan, khusus dari laporan resmi | ✅ MVP |
| 2 | **Salary vs Biaya Hidup**: gaji (di bawah median / median / di atas median), nett setelah pajak, biaya hidup sebagai % dari gaji nett | ✅ MVP |
| 3 | **Skill Gap Analysis**: dari CV, GitHub, portofolio | ✅ MVP |
| 4 | **Opportunity List**: beasiswa/program pemerintah & swasta, disimpan sebagai list lokal | ✅ MVP |
| – | Visa/PR mindmap, Language mindmap, Master checklist | ⏭ Fase 2 |

**Negara:** 🇸🇬 Singapore · 🇹🇼 Taiwan · 🇭🇰 Hong Kong · 🇦🇺 Australia

---

## 2. Arsitektur

```
┌─────────── Claude Code (login kamu + plugin Firecrawl) ───────────┐
│  /migrately-forecast  /migrately-salary  /migrately-profile        │
│  /migrately-gap       /migrately-opportunities                     │
│        │  pakai: Firecrawl search/scrape/extract, Read, gh          │
│        ▼                                                            │
│  tulis JSON ──► npm run validate (Zod) ──► gagal? perbaiki & ulang  │
└────────┬───────────────────────────────────────────────────────────┘
         ▼
     data/*.json  (sumber kebenaran, bisa di-diff & di-commit)
         ▼
┌──── Next.js localhost:3000 ────┐
│ baca data/ via fs (read-only)  │
│ + 1 API route kecil untuk      │
│   state user (status/checkbox) │
│ + tombol "copy refresh command"│
└────────────────────────────────┘
```

### Mode jalan: local-first
- **Semua jalan di laptop kamu.** Engine riset adalah **Claude Code dengan login pribadi kamu + plugin Firecrawl (free tier)**. Tidak ada server, database, atau API key Anthropic.
- **Website hanya membaca `data/`.** Next.js tidak pernah memanggil Firecrawl atau Claude, jadi membuka website tidak memakai kredit apa pun. Biaya hanya muncul saat kamu menjalankan `/migrately-*`.
- **Refresh dilakukan manual** dari terminal Claude Code. Website hanya menyediakan tombol *copy refresh command*.
- **Kredit Firecrawl terbatas** (free tier). Setiap command mengecek umur data dulu dan tidak riset ulang file yang masih segar. Aturan hemat kredit dan jadwal refresh ada di [`docs/data-rules.md`](docs/data-rules.md#firecrawl-credit-budget).
- **Bukan untuk dipakai orang lain.** Kalau suatu saat di-deploy, cukup sebagai build read-only dari `data/`. Menjalankan command dari website untuk user lain butuh API key Anthropic dengan billing sendiri, dan itu di luar scope.

**Aturan wajib di setiap command:**
- Setiap angka/klaim punya `source: { url, title, publisher, publishedAt, retrievedAt }`
- Sumber diprioritaskan dari **whitelist resmi** (`sources/<country>.json`). Sumber di luar whitelist ditandai `official: false`
- Agent **tidak boleh mengarang angka**. Kalau data tidak ditemukan, isi `null` + `note`
- Agent selalu menjalankan validasi schema sebelum selesai

### Struktur folder
```
migrately/
├─ .claude/skills/
│   ├─ migrately-forecast/SKILL.md
│   ├─ migrately-salary/SKILL.md
│   ├─ migrately-profile/SKILL.md
│   ├─ migrately-gap/SKILL.md
│   └─ migrately-opportunities/SKILL.md
├─ sources/            # whitelist sumber resmi per negara (dikurasi manual)
│   ├─ global.json  sg.json  tw.json  hk.json  au.json
├─ schemas/            # Zod schema (dipakai validator & website)
├─ scripts/validate.ts
├─ data/
│   ├─ forecast/<country>/<role-slug>.json
│   ├─ salary/<country>/<role-slug>.json
│   ├─ cost-of-living/<country>/<city>.json
│   ├─ tax-rules/<country>-<year>.json
│   ├─ fx.json
│   ├─ profile/me.json          (+ data/profile/files/ → CV.pdf, portfolio.pdf)
│   ├─ gap/<country>/<role-slug>.json
│   ├─ opportunities.json
│   └─ state/user.json          (status opportunity, checkbox action, preferensi)
└─ app/  (Next.js)
```

---

## 3. Modul 1: Job Outlook Forecast

**Command:** `/migrately-forecast "Data Engineer" sg` (atau `all` untuk 4 negara)

**Prinsip:** website **tidak membuat model prediksi sendiri**. Isinya **agregasi proyeksi resmi** yang disajikan transparan per sumber, lalu disimpulkan menjadi outlook.

### Sumber resmi (draft whitelist)
| Level | Sumber |
|---|---|
| Global | WEF *Future of Jobs Report*, **Upwork Research Institute**, LinkedIn Economic Graph / *Jobs on the Rise*, McKinsey Global Institute, OECD Employment Outlook, ILO |
| 🇸🇬 | MOM *Labour Market Report*, SkillsFuture *Skills Demand for the Future Economy*, WSG *Jobs Transformation Maps*, daftar shortage COMPASS |
| 🇹🇼 | National Development Council (國發會) manpower projections, Ministry of Labor, DGBAS |
| 🇭🇰 | Labour and Welfare Bureau *Manpower Projection*, **Talent List** Hong Kong, C&SD |
| 🇦🇺 | **Jobs and Skills Australia**: Employment Projections (10 tahun), Occupation Shortage List, Core Skills Occupation List |
| Sinyal industri | Salary guide Hays / Michael Page / Robert Walters, **laporan tahunan/finansial** perusahaan besar di sektor terkait (rencana ekspansi, capex, headcount) |

### Output JSON (ringkas)
```ts
Forecast {
  role, country, generatedAt,
  outlook: 'strong' | 'growing' | 'stable' | 'declining',
  confidence: 'high' | 'medium' | 'low',        // dari jumlah & kualitas sumber
  onShortageList: boolean | null,
  projections: [{ metric, value, unit, horizonYear, source }],  // mis. "+12% employment 2024–2034"
  signals: [{ type: 'skill_demand'|'industry_investment'|'ai_disruption'|..., summary, direction: +1|0|-1, source }],
  risingSkills: [{ skill, evidence, source }],   // dipakai Modul 3
  summary
}
```

### Tampilan
Outlook badge + confidence, timeline proyeksi per tahun dengan titik per sumber (hover menampilkan sumbernya), daftar sinyal positif/negatif, **perbandingan 4 negara** berdampingan untuk satu role.

---

## 4. Modul 2: Salary, Pajak, dan Biaya Hidup

**Command:** `/migrately-salary "Data Engineer" sg`. Command ini juga mengisi/memperbarui `cost-of-living`, `tax-rules`, dan `fx` bila sudah lewat 30 hari.

**Prinsip penting:** LLM hanya **mengumpulkan aturan & angka** (dengan sumber). **Perhitungan pajak dan persentase dilakukan oleh kode TypeScript** yang deterministik, jadi hasil hitungnya tidak bergantung pada LLM.

### a) Gaji
- P25 / **Median** / P75 per level (junior, mid, senior)
- Sumber: data statistik resmi (MOM Occupational Wage Survey, ABS, C&SD, DGBAS) + salary guide (Hays, Michael Page, Robert Walters)
- Input user: ekspektasi gaji/offer, lalu badge **di bawah median / median / di atas median**

### b) Pajak dan potongan (`tax-rules/<country>-<year>.json`, dengan sumber resmi)
| Negara | Hal yang dimodelkan | Sumber |
|---|---|---|
| 🇸🇬 | Pajak progresif resident. **Foreigner (EP/S Pass) tidak kena CPF**. Status non-resident di tahun pertama jika < 183 hari | IRAS |
| 🇹🇼 | Non-resident (< 183 hari) flat 18% vs resident progresif. Labor & health insurance. Insentif pajak *Foreign Professionals* / Gold Card | National Taxation Bureau, MOF |
| 🇭🇰 | Salaries tax progresif vs standard rate (diambil yang lebih rendah). **MPF 5% (dengan cap)** | IRD, MPFA |
| 🇦🇺 | Pajak resident + Medicare levy. Status residency for tax. Super dibayar employer di atas gaji (ditampilkan terpisah) | ATO |

Output: **gross → potongan per item → nett bulanan/tahunan**, dalam mata uang lokal + **IDR**.

### c) Biaya hidup (`cost-of-living/<country>/<city>.json`)
- Komponen: sewa (studio / 1BR / shared room), makan, transport, utilitas + internet, asuransi kesehatan, lain-lain
- **3 profil gaya hidup:** hemat / moderat / nyaman (opsi single / pasangan)
- Sumber: survei pengeluaran resmi (SingStat HES, C&SD, DGBAS, ABS), portal properti untuk sewa (PropertyGuru, 591.com.tw, 28Hse, Domain), tarif transport resmi
- ⚠️ Numbeo/Expatistan hanya sebagai pembanding (`official: false`) karena ToS-nya membatasi scraping

### d) Perbandingan (dihitung di website, interaktif)
```
Gaji gross        SGD 7,500 /bln     (Median ✅)
Pajak (estimasi)  − SGD   520
Nett              SGD 6,980 /bln     ≈ Rp 85,2 jt
─────────────────────────────────────────────
Biaya hidup (moderat, single)  SGD 3,900  → 56% dari nett
  ├ Sewa (shared/studio)  2,400  34%
  ├ Makan                   700  10%
  ├ Transport               150   2%
  └ ...
Sisa / potensi tabungan       SGD 3,080 → 44%  ≈ Rp 37,6 jt
```
Ada slider gaji & dropdown profil gaya hidup, dan view **4 negara berdampingan** (nett, % biaya hidup, sisa dalam IDR). *(Angka di atas hanya ilustrasi layout.)*

---

## 5. Modul 3: Skill Gap Analysis

**Command 1:** `/migrately-profile`
- Membaca `data/profile/files/*.pdf|docx` (CV, portofolio) dengan tool `Read`
- GitHub via `gh` (repo, bahasa, stars, kontribusi, README)
- URL tambahan (website portofolio, blog, Scholar) via Firecrawl scrape
- Output `profile/me.json`: skills (dengan **evidence**: CV saja vs terbukti di repo), pengalaman, pendidikan, sertifikat, paper, kontribusi OSS

**Command 2:** `/migrately-gap "Data Engineer" sg`
- Membandingkan `profile/me.json` × kebutuhan role (dari `forecast.risingSkills` + skill dari lowongan/salary guide + syarat pass kerja, misal skor COMPASS SG)
- Output per kategori:

| Kategori | Isi |
|---|---|
| Skill teknis | ✅ kuat / ⚠️ klaim tanpa bukti / ❌ belum ada, beserta frekuensi kemunculan di sumber |
| Sertifikasi | Rekomendasi + biaya + durasi + link resmi penyelenggara |
| Bukti nyata | Project, kontribusi OSS, publikasi yang disarankan, dibuat spesifik |
| Paper/riset | Hanya jika role-nya menuntut |
| Pengalaman & pendidikan | vs syarat level & syarat pass kerja |

- **Readiness score** per level (Junior/Mid/Senior)
- Setiap gap punya **action item** dengan checkbox (status disimpan di `state/user.json`). Ini embrio checklist Fase 2

---

## 6. Modul 4: Opportunity List

**Command:** `/migrately-opportunities [sg|tw|hk|au|all] [scholarship|fellowship|talent-program|all]`

- Agent mencari via Firecrawl, mengekstrak, lalu **merge & dedupe by URL** ke `data/opportunities.json`. Entri lama yang sudah lewat deadline ditandai `expired`, tidak dihapus

### Cakupan awal (contoh sumber)
| Negara | Pemerintah | Kampus/Swasta/Lain |
|---|---|---|
| 🇮🇩 (asal) | **LPDP**, beasiswa Kemendikbud | – |
| 🇸🇬 | MOE ASEAN Scholarship, **SINGA** (A*STAR) | NUS/NTU/SMU research scholarship |
| 🇹🇼 | **Taiwan Scholarship (MOE)**, ICDF, Huayu Enrichment Scholarship | beasiswa universitas |
| 🇭🇰 | **HK PhD Fellowship Scheme**, HKSAR Government Scholarship Fund | HKU/HKUST/CUHK |
| 🇦🇺 | **Australia Awards Indonesia**, Research Training Program, Destination Australia | beasiswa universitas |
| Talent programs | SG ONE Pass, TW Employment Gold Card, HK Top Talent Pass, AU National Innovation visa | – |

### Schema
```ts
Opportunity {
  id, title, provider, providerType: 'government'|'university'|'private'|'ngo',
  country, type, level: 'bachelor'|'master'|'phd'|'postdoc'|'professional',
  funding: { coverage[], amount?, currency? },
  eligibility: string[], indonesiansEligible: boolean | null,
  deadline: date | 'rolling' | null, intake?,
  url, source, retrievedAt, status: 'open'|'upcoming'|'expired'|'unknown'
}
```

### Tampilan
Tabel dengan filter (negara, tipe, jenjang, open/upcoming), urut deadline terdekat, badge "≤ 30 hari". Status pribadi: ⭐ saved / ✍️ preparing / 📨 applied / ✅ result.

---

## 7. Halaman Website

1. **Overview**: matrix role × 4 negara (outlook, median gaji, % biaya hidup, readiness), plus umur data dan tombol *copy refresh command*
2. **Forecast** per role, termasuk compare negara
3. **Salary & Cost of Living**: kalkulator interaktif + compare 4 negara
4. **Skill Gap**: report + action checklist
5. **Opportunities**: tabel + status
6. **Sources**: semua sumber yang dipakai, tanggal ambil, label official/non-official
7. **Mind Maps** *(Fase 2)*: dua sub-halaman, **Visa & PR** dan **Language**, berupa peta root negara → kategori → opsi, dengan rute yang paling cocok di-highlight, panel detail (syarat, durasi, sumber), dan strip rute di bawah. Desain: frame `06a` dan `06b` di file Figma Migrately

---

## 8. Milestone

| Fase | Scope |
|---|---|
| **M0** | Next.js + Tailwind/shadcn, Zod schemas, `validate` script, whitelist `sources/*.json`, satu skill dummy end-to-end (command → JSON → tampil) |
| **M1** | `/migrately-salary` + tax engine TS (4 negara) + cost of living + kalkulator & compare |
| **M2** | `/migrately-forecast` + halaman forecast & overview matrix |
| **M3** | `/migrately-profile` + `/migrately-gap` + action checklist |
| **M4** | `/migrately-opportunities` + tabel & status |
| Fase 2 | Visa/PR mindmap, language mindmap (masing-masing dengan skill riset sendiri, tetap local-first lewat Firecrawl), master checklist |

Salary saya taruh di M1 karena tax engine-nya kode murni, bisa dites, dan menjadi fondasi overview. Kalau kamu lebih ingin forecast duluan, urutan M1 dan M2 bisa ditukar.

---

## 9. Asumsi dan Pertanyaan Terbuka

**Asumsi (koreksi kalau salah):**
- Kamu bekerja sebagai **WNI pemegang pass kerja**, bukan citizen/PR. Ini mempengaruhi pajak SG (tanpa CPF) dan residency pajak TW/AU.
- Kota default: Singapore, **Taipei**, Hong Kong, **Sydney + Melbourne**.
- Untuk bagian gaji, "median" yang terakhir di poin 1 maksudnya **di atas median**.

**Pertanyaan:**
1. **Role awal** apa saja yang mau dianalisis dulu? (misal Data Engineer, Software Engineer, ...)
2. **Bahasa UI**: Indonesia, Inggris, atau campur?
3. ~~**Plugin Firecrawl** sudah ter-install di Claude Code?~~ Sudah. Dipakai dengan free tier sebagai engine riset lokal.
4. Beasiswa juga dicari untuk **jenjang tertentu saja** (misal S2/S3), atau semua jenjang?
