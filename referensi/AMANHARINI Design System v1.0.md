# AMANHARINI Design System

**Version:** 1.0  
**Status:** Foundational Design Reference (Env A & Env B/C Visual Alignment)  
**Product:** amanharini  
**Visual Style:** Modern Organic Minimalism  
**Core Metaphor:** Human + Tree + Light  
**Tagline:** *A little good, every day.*  
**Ethos:** *Rooted in love. Built on trust. Growing through reflection.*

---

## 1. Tujuan & Ruang Lingkup

Dokumen ini adalah acuan resmi sistem desain dan identitas visual **amanharini** yang berlaku sebagai *Single Source of Truth* bagi:
1. **Tim Pengembang Aplikasi Konsumen (Env A)** — antarmuka web dan mobile (`Today`, `My Journal`, `Goodness Tree`, `Me`).
2. **AI Workforce & Tim Kreatif/Pemasaran (Env B/C)** — perancangan *production brief* (`AH-06`), naskah visual (`AH-05`), *campaign copy* (`AH-04`), dan tinjauan keselarasan konstitusional (`AH-01`).

> **Batas Lingkungan (Data Boundary)**: Tampilan prototipe interaktif Env A di dalam `amanharini Workforce OS` hanya menggunakan data simulasi/dummy. Tidak ada akses ke data jurnal personal konsumen (Env A) dari Env B/C.

---

## 2. Filosofi Visual: *Modern Organic Minimalism*

Mengacu pada **AMANHARINI Product Philosophy & Experience Constitution v1.0 (Pasal 23 & Adendum Pasal 23.2)**:
- *The interface should disappear; the experience should remain.*
- **Human**: Martabat dan pengalaman manusia yang utuh, tanpa penghakiman.
- **Tree**: Pertumbuhan alami tanpa tekanan (*Growth Without Pressure*).
- **Light**: Harapan dan kesadaran akan kebaikan sederhana sehari-hari.

---

## 3. Palet Warna Resmi (*Token System*)

Palet warna dirancang untuk kenyamanan membaca jangka panjang, kontras yang tenang, dan transisi alami antara mode terang (*Parchment Cream*) dan mode gelap (*Night Pine*).

### 3.1 Token Mode Terang (*Light Mode — Parchment Cream*)
| Nama Warna | Token CSS | Nilai HEX | Peruntukan |
| :--- | :--- | :--- | :--- |
| **Parchment Cream** | `--bg-canvas` | `#F4F0E8` | Kanvas latar utama |
| **Soft Linen** | `--bg-surface` | `#ECE7DD` | Kartu catatan, panel komposer, permukaan sekunder |
| **Off Paper** | `--bg-elevated` | `#FAF8F3` | Permukaan terangkat, modal, kartu pratinjau |
| **Slate Bark** | `--text-primary` | `#2C3330` | Teks utama & catatan asli pengguna |
| **Sage Slate** | `--text-muted` | `#5B6B64` | Metadata tanggal, label halus, teks sekunder |
| **Deep Pine** | `--accent-primary` | `#1E3A32` | Aksi utama, logo tinta gelap, tombol simpan |
| **Moss Mist** | `--accent-growth` | `#5B7A69` | Garis refleksi AI (`2px`), elemen tumbuh & daun |
| **Quiet Gold** | `--accent-light` | `#D4A84F` | Titik cahaya (*sun-dot*), penanda tab aktif, momen *Goodness Tree* |

### 3.2 Token Mode Gelap (*Dark Mode — Night Pine*)
| Nama Warna | Token CSS | Nilai HEX | Peruntukan |
| :--- | :--- | :--- | :--- |
| **Night Pine** | `--bg-canvas` | `#152822` | Kanvas latar utama mode gelap (khususnya layar *Goodness Tree* & *Me*) |
| **Deep Pine** | `--bg-surface` | `#1E3A32` | Permukaan kartu & panel mode gelap |
| **Elevated Pine** | `--bg-elevated` | `#1A312A` | Permukaan terangkat & modal mode gelap |
| **Parchment Cream** | `--text-primary` | `#F4F0E8` | Teks utama mode gelap & logo tinta terang |
| **Mist Leaf** | `--text-muted` | `#A7B8AF` | Teks sekunder mode gelap |
| **Quiet Gold** | `--accent-primary` | `#D4A84F` | Aksi utama mode gelap |
| **Calm Moss** | `--accent-growth` | `#7A9E8A` | Garis refleksi & aksen organik mode gelap |
| **Warm Dawn** | `--accent-light` | `#E2BD6B` | Cahaya lembut & *orb* pada mode gelap |

---

## 4. Tipografi & Aturan Pemisahan Data (Pasal 3.2 & 15.3)

Ketiga jenis data konseptual dalam **amanharini** **wajib** dibedakan secara visual agar pengguna selalu dapat memisahkan pengalaman aslinya dari interpretasi AI:

1. **Original User Entry**
   - **Font**: `Inter` (Regular, `15–16px`, `line-height: 1.65`)
   - **Perlakuan**: Polos, jujur, tanpa hiasan atau bingkai dramatis.
2. **AI Reflection**
   - **Font**: `Cormorant Garamond` (Italic, `18–20px`, `line-height: 1.35`)
   - **Perlakuan**: Garis vertikal kiri `2px` berwarna `Moss Mist` (`#5B7A69`) / `Calm Moss` (`#7A9E8A`), **bukan gelembung chat (*chat bubble*)**.
3. **Personal Insights & UI Labels**
   - **Font**: `Plus Jakarta Sans` (Regular/Medium, `12–14px`, `letter-spacing: 0.02em–0.06em`)
   - **Perlakuan**: Label navigasi, kategori kebaikan (`Diterima`, `Dilakukan`, `Disaksikan`, `Disadari`), dan pola wawasan opsional berlabel jelas.

---

## 5. Identitas Logo & Varian Aset Brand

Logo **amanharini** terdiri dari **Logomark (`amanharini-icon`)**—huruf `a` geometris yang menaungi tunas organik (*organic-sprout*) dan satu titik cahaya *Quiet Gold* (`sun-dot`)—serta **Wordmark (`amanharini`)** geometris murni.

### 5.1 Daftar Varian Resmi
| Varian | Dimensi Rasio / ViewBox | Varian Warna | Peruntukan |
| :--- | :--- | :--- | :--- |
| **Logomark (Icon Only)** | `1:1` (`240×240` / `288×288`) | On-Dark (`#1E3A32`), On-Light (`#F4F0E8`), Transparan (Gelap/Terang), Monochrome (`#2C3330` / `#FAF8F3`) | Favicon, App Icon (iOS/Android), Avatar sosial media, loading state, ruang sempit (`< 120px`) |
| **Stacked Lockup** | `650×467` (latar solid) / `530×347` (transparan) | On-Dark, On-Light, Transparan (Gelap/Terang) | Splash screen, cover dokumen, poster kampanye |
| **Horizontal Lockup** | `700×138` | On-Dark, On-Light, Transparan | Navbar website, header aplikasi, watermark video horizontal |
| **Wordmark Only** | `523×98` | Transparan (Gelap `#1E3A32` / Terang `#F4F0E8`) | Footer minimal & ruang horizontal terbatas |
| **Open Graph (OG) Banner** | `1200×630` | Night/Deep Pine gradient + Parchment + Quiet Gold | Pratinjau tautan web & banner publik (*Tagline* + *Ethos*) |

### 5.2 Aset Skala Web & Mobile
- **Web**: `favicon.svg`, `favicon.ico` (`16/32/48px`), `apple-touch-icon.png` (`180×180`), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (*safe zone* 80%).
- **Mobile**: App Store Icon (`1024×1024` tanpa transparansi, latar `#1E3A32`), Play Store (`512×512`), Android Adaptive Icon (`432×432` foreground + `#1E3A32` background).

### 5.3 Aturan Penggunaan (*Clear Space & Do's/Don'ts*)
- **Clear Space**: Jarak kosong minimum di sekeliling logo minimal **25% lebar ikon**.
- **Ukuran Minimum**: Untuk lebar di bawah `120px` pada layar, wajib beralih ke **Logomark** agar *wordmark* tidak kehilangan keterbacaan.
- **Larangan**: Tidak mengubah warna `sun-dot` di luar `#D4A84F` (kecuali varian monochrome), tidak mendistorsi rasio aspek, dan tidak menaruh logo tinta terang di atas latar terang.

---

## 6. Signature App Icons (`24×24`)

Keempat tab utama aplikasi konsumen (Pasal 17) beserta dua ikon aksi inti (*Thoughtful Companion* & *Natural Voice Input*) menggunakan ikon rancangan khusus (`viewBox="0 0 24 24"`, `stroke-width="1.65"`, `stroke-linecap="round"`, `stroke-linejoin="round"`) dengan **2 state**: *Default* (monoline tenang) dan *Active* (aksen titik cahaya *Quiet Gold* `#D4A84F` / `#E2BD6B`).

1. **Today**: Lengkungan horizon terbuka dengan titik fajar saat aktif (*A Space to Pause & Notice*).
2. **Journal**: Halaman terbuka organik dengan pita penanda kontinuitas (*Living Archive & Continuity*).
3. **Tree**: Miniatur *Goodness Tree* berakar melengkung dengan cahaya di pucuk kanopi (*Human + Tree + Light*).
4. **Me**: Lengkungan *sanctuary* (menggemakan `a-ring` logo utama) yang menaungi siluet manusia (*Private by Default*).
5. **Reflect (Companion)**: Dua kurva lembut yang saling mendengarkan tanpa gelembung chat, dengan titik cahaya *Quiet Gold* saat aktif (*Listen Before Responding & Reflect, Never Preach*).
6. **Voice**: Kapsul suara ramping yang membulat lembut di atas lengkungan penyangga organik (*Natural First*).

---

## 7. Arsitektur Pengalaman & Batasan Non-Negotiables

1. **4 Layar Utama**: `Today` (mencatat bebas + opsional refleksi lembut + voice input terpisah), `My Journal` (arsip + pencarian + `+ Lanjutkan`), `Goodness Tree` (peta simbolis momen kebaikan, aksesibel via keyboard & screen reader), dan `Me` (kendali privasi, konteks historis, ekspor & hapus data).
2. **Batasan Konstitusional Visual**:
   - Tanpa skor kebaikan, peringkat moral, atau persentase pencapaian.
   - Tanpa *streak* atau pengingat yang memicu rasa bersalah.
   - Pohon **tidak pernah layu** akibat pengguna tidak aktif.
   - **Diam itu valid**: AI tidak wajib merespons setiap catatan.
   - Menghormati `prefers-reduced-motion` dan standar kontras aksesibilitas (Pasal 23.4).
