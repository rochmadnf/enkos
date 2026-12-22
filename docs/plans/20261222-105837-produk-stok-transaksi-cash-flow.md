# Produk, Stok, Transaksi, dan Cash Flow

## Checkpoint

- Tanggal: 22 Desember 2026, WITA.
- Kelanjutan terakhir: 22 Desember 2026 sekitar 11.10 WITA; pengguna meminta melanjutkan sesi yang terhenti tanpa mengulang. Pemeriksaan akhir dilanjutkan dari artefak yang sudah tersimpan.
- Status: fitur Produk, harga, fondasi stok/batch, dan saldo awal dinyatakan selesai untuk saat ini oleh pengguna pada 22 Desember 2026, setelah koreksi toolbar dan empty state Batch.
- Wireframe tahap 1 disetujui pengguna. Pengguna mengizinkan mockup interaktif yang bisa dijalankan, memakai sidebar, ikon, dan komponen proyek saat ini.
- Tahap mockup tidak mengubah produksi. Tahap implementasi berikutnya menambahkan model, migration, route dan navigasi Produk; dependensi tetap.
- Perubahan lama `.codex/config.toml` milik sesi sebelumnya tetap dipertahankan dan tidak termasuk pekerjaan ini.
- Pengguna telah memeriksa daftar empat commit dan memberi perintah “commit”; konfigurasi FigCraft, mockup, implementasi produksi, dan checkpoint dokumentasi disimpan terpisah sesuai konteks.

## Kesepakatan kerja yang harus dibawa lintas sesi

- Lingkup hanya Produk, Stok, Transaksi, Cash Flow dan pendukung yang berkaitan langsung.
- Agent bertindak sebagai system analyst dan senior Laravel developer. Diskusikan aturan bisnis yang belum jelas; jangan menetapkannya sendiri.
- Baca AGENTS.md, AGENT_RULES.md, FEATURE_WORKFLOW.md dan aturan terkait pada awal tugas. DESIGN.md dan token aplikasi menjadi acuan visual.
- Pembahasan tampilan diakhiri wireframe. Sesudah disetujui, buat mockup FigCraft. Spesifikasi dan rencana implementasi harus disetujui eksplisit sebelum implementasi fitur produksi.
- Kerjakan per tahap, laporkan hasil, verifikasi dan langkah audit mandiri; berhenti menunggu instruksi sebelum tahap selanjutnya.
- Referensi berbayar hanya inspirasi; gunakan komponen proyek atau alternatif gratis berlisensi sesuai.
- Simpan plan/checkpoint di docs/plans/{datetime}-{feature}.md. Perbarui status, hasil, audit, koreksi, dan langkah selanjutnya.
- Perintah MVS: berikan prompt siap salin berisi konteks, seluruh kesepakatan, lokasi plan ini, checkpoint, hasil audit/koreksi, serta tugas berikutnya.
- Sebelum commit: periksa working tree, tampilkan daftar commit bernomor per konteks, tunggu perintah. `commit` semua poin; `commit 1,3` pilihan; `commit 1-3` rentang; `commit o-3` hanya poin 3; `commit x-3` semua kecuali 3.
- Sebelum tiap commit, baca versi melalui `php artisan config:show app.version`, baca/perbarui release note Indonesia yang cocok, dan sertakan dengan perubahan terkait. Jangan mengubah versi sendiri.

## Sumber yang sudah dipelajari

- Proyek awal: `/home/rochmadnf/Sites/laravel/stp-gas`; periksa isi working tree saat ini, termasuk perubahan yang belum di-commit.
- Dokumen usaha: `/home/rochmadnf/Downloads/STP/surat_jalan.pdf`.
- Workbook: `TRANSPORTASI BOOK 2024.xlsx` (8 sheet), `GUDANG BAHONSUAI 2024.xlsx` (7 sheet), `contoh_rekap_bulan.xlsx` (2 sheet: Maret dan Maret (2)).
- Gambar: `/home/rochmadnf/Downloads/STP/contoh_cf.jpeg`.
- File sumber dibaca tanpa disimpan ulang. Workbook tambahan memiliki metadata rentang validasi berformat titik koma yang ditolak openpyxl; berhasil dianalisis lewat XML dan penyesuaian hanya di memori, tanpa mengubah sumber.
- Workbook lama mencari harga/modal dengan VLOOKUP nama produk; bukan alokasi batch. Beberapa total MAINTANCE berhenti baris 950. Pivot/grafik tertentu tidak konsisten. Gudang sedang difilter ke refill 5,5 kg; subtotal hasil filter bukan total semua produk. Bukan sumber saldo awal yang otomatis dianggap sah.
- Workbook Maret 2026 memperlihatkan beberapa rincian muatan per nomor transaksi dan dokumen supplier (invoice/PO/SO/DO, material, harga dasar, PPN/PPH, total). Hubungan ini masih manual; jumlah per jenis produk perlu direkonsiliasi. Tidak dilakukan refresh/recalculate Excel.
- Rekap Maret: penjualan tersimpan Rp1.053.456.000, modal Rp964.021.971, selisih Rp89.434.029. Jangan anggap laba bersih terverifikasi. Gambar cash flow Maret memakai nilai penjualan berbeda; cakupan belum diklarifikasi.
- Gambar cash flow menamai sisa pemasukan termasuk saldo awal dikurangi pengeluaran dan prive sebagai Laba Bersih. Pengguna sudah diberi penjelasan perbedaan prive dan biaya usaha. Definisi laporan final masih perlu persetujuan.

## Aturan bisnis yang disepakati

### Produk dan harga

- Bright Gas dari Pertamina; ukuran yang saat ini dijual 5,5 kg, 12 kg, 50 kg. Ukuran produk diisi dinamis sebagai angka kg positif, mendukung ukuran lain tanpa perubahan kode.
- BG/LPG berarti tabung + gas; dibedakan dari refill.
- Pengeluaran stok FIFO. Simpan alokasi nomor batch dan jumlah; tidak membuat harga jual rata-rata.
- Modal tiap batch tetap. Owner memasukkan total modal barang per batch sesuai tagihan supplier; rincian pajak tidak dihitung aplikasi pada versi awal.
- Harga jual terpusat per produk, jenis penjualan (refill/tabung+gas), dan kelompok (pangkalan/ecer).
- Harga jual saat batch diterima menjadi histori; transaksi baru menggunakan harga aktif.
- Harga pengiriman dikunci saat disahkan owner. Perubahan harga aktif berikutnya berlaku untuk pengiriman baru. Transaksi lama tetap menyimpan harga yang benar-benar dipakai.
- Kasir melihat total tagihan serta nomor/jumlah batch; tanpa harga satuan rinci, modal, HPP, laba. Informasi keuangan sensitif hanya owner.

### Stok, pengadaan dan kebocoran

- Ringkasan detail tabung: Isi, Kosong, Bocor, Perjalanan; tidak menghitung tabung yang sama dua kali. Kondisi fisik tabung dalam perjalanan tetap disimpan terpisah dari keberadaannya.
- Owner memesan Pertamina. Supir menukar tabung kosong/bocor menggunakan surat jalan; barang kembali sebagai stok isi.
- Contoh 5,5 kg: 180 kosong + 1 bocor = 181 berangkat, target 181 isi kembali. Refill berbayar 180; penggantian bocor 1 tanpa biaya pembelian ulang, mempertahankan jejak modal sebelumnya.
- Tanda — pada surat jalan berarti kosong atau nol.
- Refill pembeli wajib menukar jumlah tabung berukuran sama; tidak diperbolehkan kekurangan pengembalian.
- Penggantian bocor pelanggan gratis, wajib terkait transaksi penjualan asal dan disetujui owner.
- Petugas/kasir mencatat surat jalan dan penerimaan; pengesahan owner.
- Selisih jumlah/kondisi dari Pertamina dicatat aktual. Owner menyetujui selisih dan tindak lanjut sebelum perjalanan ditutup.
- Biaya perjalanan/bonus supir dan biaya terkait dicatat sebagai pengeluaran terkait surat jalan, terpisah dari modal barang.
- Saat ini barang hanya untuk penjualan; pemakaian pribadi/internal bukan kebutuhan versi awal. Transfer penyimpanan ke gudang tetap diperlukan.

### Surat jalan

- Format `{klasifikasi}/{nomor}/STP/{bulan_romawi}/{tahun}`, contoh `001/01.01/STP/XII/2026`.
- Klasifikasi ditentukan owner. Urutan berjalan sendiri per klasifikasi, direset setiap bulan.
- Nomor `01.01` sampai `99.99`; urutan `01.99` dilanjutkan `02.01`, bukan `02.00`.
- Surat dipakai berangkat dan pulang; informasi harga hanya owner.
- Mekanisme saat rentang habis, pembatalan nomor, dan bentuk input klasifikasi masih perlu diselesaikan sebelum implementasi.

### Pengiriman, supir, offline

- Pangkalan menggunakan data Mitra di proyek. Pengiriman ke Mitra menjadi penjualan saat diterima/diserahkan. Pengiriman ke gudang merupakan penyimpanan, bukan penjualan.
- Saat keberangkatan disahkan owner, barang dipindah menjadi Perjalanan dan tidak tersedia dijual dari lokasi asal.
- Supir memakai akun pribadi terhubung Karyawan, terbatas pada tugas sendiri dan jumlah barang; tanpa harga/modal/laba.
- Penyerahan sesuai rencana langsung menjadi penjualan/tagihan setelah diterima server; tanggal penyerahan sebenarnya tetap dicatat.
- Penyerahan sebagian: jumlah diterima langsung menjadi penjualan/tagihan; sisa menunggu tindak lanjut owner.
- Sisa hanya kembali ke gudang, tidak dialihkan ke Mitra lain. Petugas mencatat kondisi/jumlah aktual, owner mengesahkan sebelum tersedia kembali.
- Pengiriman yang sudah berangkat tidak dapat diubah/dibatalkan sampai laporan supir diterima server.
- Supir tidak menerima/mencatat pembayaran Mitra; pembayaran oleh kasir/owner terpisah.
- Offline wajib sejak versi pertama untuk pencatatan tugas supir. Persiapan/pengesahan dan keuangan online.
- Catatan lokal bertahan dan antre sinkronisasi; server menangani duplikasi. Sebelum diproses server, stok pusat tetap Perjalanan.
- Sinkronisasi otomatis ketika aplikasi terbuka atau dibuka lagi setelah tersambung. Tidak menjanjikan sinkronisasi aplikasi tertutup pada seluruh perangkat/browser.
- Perangkat/browser sasaran, bukti penyerahan, serta pemulihan ketika perangkat hilang belum ditentukan.

### Penjualan dan pembayaran

- Kasir boleh langsung menyelesaikan penjualan biasa. Koreksi, pembatalan, penggantian bocor, koreksi stok memerlukan persetujuan owner.
- Ecer wajib lunas dan boleh tanpa identitas. Menjadi Mitra tidak membuat transaksi berharga ecer boleh dicicil.
- Piutang wajib terkait Mitra. Jatuh tempo wajib untuk belum lunas; pada pengiriman Mitra ditentukan owner sebelum keberangkatan dan tidak dapat diubah supir.
- Pembayaran penjualan hanya saat/setelah penyerahan; tanpa uang muka penjualan.
- Satu pembayaran boleh dialokasikan ke beberapa tagihan Mitra yang sama; kasir/owner memilih tagihan dan nominal alokasi.
- Metode (contoh tunai/transfer) terpisah dari status. Status penjualan dihitung dari jumlah dibayar: Belum Dibayar/Cicil/Lunas.
- Pembayaran pembelian hanya owner; nominal dan kas/rekening sumber dicatat, bukti bayar opsional.
- Status pembelian otomatis: Sudah Dibayar/Bayar Sebagian/Belum Dibayar.

### Kas, pinjaman, awal penggunaan

- Saldo per kas/rekening, ditambah total gabungan seluruh uang usaha. Utang/piutang ditampilkan terpisah; saldo uang berubah saat pembayaran aktual.
- Owner menentukan kas/rekening. Pemindahan antar kas/rekening tidak menambah pendapatan atau biaya; biaya transfer jika ada terpisah.
- Pinjaman antarperusahaan: perusahaan terkait, arah diberikan/diterima, pokok dan pembayaran kembali; tanpa bunga pada versi awal.
- Mulai pencatatan baru saat aplikasi selesai. Stok dan saldo awal direkonsiliasi dari data manual; tidak mengimpor seluruh transaksi historis secara otomatis.
- Definisi laporan laba rugi, perlakuan modal tabung vs gas, pembulatan modal, hak kasir per kas/rekening, saldo awal utang/piutang, dan kasus koreksi setelah pembayaran masih perlu disepakati pada tahap terkait.

## Tahap pengerjaan

1. Produk, harga terpusat, detail stok/batch, dan saldo awal: selesai untuk saat ini, diterima pengguna setelah koreksi terakhir.
2. Pembelian Pertamina, surat jalan, penerimaan: belum wireframe/mockup.
3. Pengiriman Mitra, supir/mobile/offline, pengembalian: belum wireframe/mockup.
4. Kasir, penggantian bocor, koreksi: belum wireframe/mockup.
5. Kas/rekening, pembayaran, utang/piutang, pinjaman, laporan: belum wireframe/mockup.

## Hasil tahap 1

- Fixture `resources/js/tests/fixtures/product-preview.html` dan `product-preview.tsx`.
- Menjalankan AppLayout, AppSidebar, AppHeader dan Hugeicons asli. Menu Produk hanya disisipkan pada modul fixture; navigasi produksi tidak diedit.
- Memakai komponen proyek Button, Card, Table, Tabs, Dialog, Select, FormField, pencarian serta Valibot/useValibotForm.
- Data contoh 3 produk. Interaksi pencarian, filter lokasi, detail, tab stok/batch/mutasi, tambah/ubah produk, ubah harga, histori harga, dan simulasi peran Owner/Kasir.
- Harga dan produk hanya berubah di memori browser dan direset saat reload. Tidak ada request penyimpanan aplikasi; kunjungan Inertia dibatalkan dalam fixture, termasuk aksi keluar.
- Harga modal contoh terpisah dari harga jual aktif. Histori harga penerimaan batch tetap memakai data awal.
- Hanya 3 ukuran yang sudah pasti dipakai pada formulir mockup; keputusan 3 kg tetap terbuka.
- File native `docs/mockups/produk-stok-tahap-1.figcraft`, 6 frame editable: Produk desktop, Stok desktop, Batch owner, Harga owner, Produk ponsel, Stok ponsel. Frame berasal dari geometri, teks dan vektor tampilan browser; bukan gambar raster. Font Figtree tersedia di FigCraft.
- Interaksi dijalankan melalui fixture browser; frame FigCraft digunakan untuk audit visual, bukan implementasi backend.

## Cara menjalankan

- Dari root proyek jalankan `pnpm run dev --host 127.0.0.1 --port 5173` bila server belum berjalan.
- Buka `http://127.0.0.1:5173/resources/js/tests/fixtures/product-preview.html`.
- Query contoh: `?detail`, `?detail&tab=batch`, `?detail&prices`, `?role=kasir&detail&tab=batch`, `?state=error`.
- Server Vite pada sesi pengerjaan ini menggunakan port 5173; jalankan ulang jika sesi berakhir.
- File HTML fixture dilayani dev server, bukan route produksi/build aplikasi.

## Verifikasi dan koreksi tahap 1

- TypeScript `pnpm run types:check`: lulus.
- Lint fixture: lulus.
- `pnpm exec vp check resources/js/tests/fixtures/product-preview.tsx resources/js/tests/fixtures/product-preview.html`: format dan lint lulus.
- Pemeriksaan umum `pnpm check`: berhenti pada masalah format yang sudah ada di `AGENTS.md` dan `.codex/hooks.json`. Tidak memperbaiki berkas di luar lingkup.
- Browser desktop 1440×1000 dan ponsel 390×844: tidak ada overflow horizontal; sidebar ponsel dapat dibuka/ditutup; dialog harga muat.
- Harga kosong: error dekat kolom dan fokus pertama lulus. Harga valid: tersimpan di memori dan histori harga sebelumnya tersedia.
- Modal batch sebelum/sesudah perubahan harga jual tetap sama.
- Kasir: tombol harga/tambah produk dan kolom/detail modal tidak ditampilkan.
- Pencarian tanpa hasil, penghapusan pencarian, filter Truk A, dan jumlah perjalanan sudah diperiksa.
- Pemeriksaan akhir setelah kelanjutan sesi: format/lint fixture dan TypeScript lulus kembali. Tambah produk kosong menampilkan error; produk baru tanpa stok menampilkan keadaan kosong perjalanan, batch, dan riwayat. Tombol coba lagi pulih dari keadaan gagal. Modal batch tetap setelah harga jual diganti; tidak ada pageerror JavaScript dalam alur pemeriksaan akhir.
- Arsip native FigCraft lulus pemeriksaan integritas ZIP, metadata nama dokumen terbaca, dan berisi 1 halaman dengan 1.420 node. Enam frame desain tetap tersimpan.
- Koreksi selama pengerjaan: modal contoh dipisahkan dari harga jual, menu fixture dibuat tidak ganda saat HMR, kunjungan Inertia fixture dibatalkan, transparansi overlay dialog FigCraft diperbaiki.
- Tidak ada pengujian database/fitur produksi pada tahap mockup. Simulasi peran browser bukan verifikasi otorisasi backend.

## Audit mandiri pengguna

1. Buka pratinjau: cocokkan sidebar, ikon, breadcrumb, tabel, tombol dengan aplikasi saat ini.
2. Cari `12`, lalu cari teks yang tidak ada, kemudian hapus pencarian.
3. Filter Truk A: semua angka stok di lokasi selain Perjalanan menjadi nol; bersihkan filter.
4. Buka Detail Bright Gas 12 kg: periksa empat ringkasan, total 160, lokasi dan rincian perjalanan. Pindah tab Batch/Riwayat.
5. Buka detail BST-001: periksa modal dan histori harga saat penerimaan. Tutup, ubah harga jual, lalu pastikan modal batch tetap.
6. Kosongkan harga lalu simpan: periksa error dan fokus. Isi nominal valid, simpan, buka histori harga.
7. Ganti peran menjadi Kasir: pastikan modal dan pengaturan harga tidak terlihat. Semua data contoh tetap bukan data usaha.
8. Ubah lebar ke ponsel, buka sidebar dan dialog; pastikan kartu dan kontrol terbaca tanpa geser horizontal.
9. Buka file FigCraft, audit keenam frame. Interaksi dicoba di pratinjau browser.
10. Laporkan koreksi sebelum masuk tahap 2. Sampai checkpoint ini pengguna belum memberikan hasil audit mockup.

## Langkah berikutnya

- Tunggu audit/koreksi pengguna terhadap implementasi tahap 1. Jangan otomatis mengerjakan tahap 2.
- Koreksi mockup, catat hasil audit dan persetujuan di plan ini.
- Setelah diminta, lanjut wireframe tahap berikutnya, kemudian FigCraft dan audit.
- Daftar commit telah disetujui: (1) konfigurasi FigCraft, (2) mockup interaktif + desain FigCraft, (3) implementasi Produk/harga/saldo awal, (4) checkpoint analisis/kesepakatan. Catatan rilis diperbarui terpisah sesuai cakupan setiap commit.

## Revisi audit mockup — 22 Desember 2026

- Merevisi fixture dan enam frame dalam file FigCraft yang sama, pada posisi semula. Tidak menambah desain alternatif atau frame di bawah desain final.
- Tombol Ubah produk memakai warning solid, teks dan ikon gelap.
- Empat kartu status memakai Hugeicons, label di atas, ikon di kiri terpusat terhadap angka besar/tebal dan satuan kecil muted. Desktop empat kolom, ponsel dua kolom.
- Footer statis diganti DataTableFooter asli untuk desktop dan ponsel. Data contoh diperluas menjadi 12 produk agar pergantian halaman dan jumlah data bisa diaudit; perubahan tetap hanya di memori fixture.
- Browser: halaman berikutnya 6–10, terakhir 11–12, pilihan 10 data menghasilkan 1–10; pencarian dari halaman terakhir kembali ke halaman pertama, pencarian kosong hasilnya 0–0, pencarian 12 menghasilkan empat produk. Filter Truk A mempertahankan halaman valid dan hanya menampilkan jumlah perjalanan. Detail dan daftar ponsel tidak overflow horizontal.
- Format/lint fixture serta TypeScript lulus. Enam frame FigCraft tetap editable, dengan geometri/teks/ikon dari mockup terbaru. Tidak ada perubahan database, dependensi atau fitur produksi.
- Status: menunggu audit pengguna pada desain yang sama; tahap 2 belum dimulai.


## Implementasi produksi tahap 1 — 22 Desember 2026

### Persetujuan dan batas desain

- Pengguna menyetujui mockup Produk/Stok, meminta implementasi produksi, lalu menyetujui rencana akhir dengan perintah “Implement the plan.”
- UI mengikuti mockup final dan tambahan wireframe Saldo awal desktop/ponsel. Tidak membuat versi desain alternatif di bawah frame lama.
- Tambahan yang disetujui: tombol Saldo awal di tab Batch, halaman khusus dengan beberapa batch per produk/lokasi, tanggal saldo awal dan tanggal penerimaan asal, kondisi Isi/Kosong/Bocor beserta total modal, ringkasan, simpan draf dan konfirmasi pengesahan.
- Owner/Super Admin mengelola produk/harga/modal/saldo awal. Kasir melihat produk/stok/batch tanpa harga/modal. Admin/Finance belum memperoleh akses Produk secara default; permission dapat diatur lewat Peran.
- Nama produk unik; ukuran berupa input angka kg positif, menerima koma atau titik desimal. Ukuran terkunci setelah ada draf saldo awal atau catatan stok. Produk baru belum memiliki harga aktif sampai empat harga diisi.

### Hasil implementasi

- Route dan menu Produk produksi; daftar desktop/kartu ponsel, pencarian nama, filter lokasi remote, pagination server, serta detail stok/lokasi/batch/mutasi.
- Dialog tambah/ubah produk dan empat harga jual. Harga tersimpan per versi dengan pencatat/waktu; snapshot batch tetap terpisah dari harga aktif.
- Saldo awal persisten satu dokumen per produk. Draf belum menambah stok, dapat diubah dan dibuka ulang beserta label lokasi tersimpan.
- Pengesahan satu request atomik: validasi payload terakhir, simpan draf dan buat batch/saldo/mutasi dalam transaksi dengan penguncian produk. Pengesahan ulang tidak menggandakan stok. Dokumen disahkan terkunci.
- Stok Perjalanan diawali nol. Kondisi fisik dan keberadaan disimpan terpisah dalam fondasi saldo/mutasi; pembelian, pengiriman, penjualan, alokasi FIFO pengeluaran, dan koreksi stok tetap tahap berikutnya.
- Harga aktif saat pengesahan menjadi snapshot saldo awal jika tersedia. Jika belum tersedia, histori menampilkan Tidak tersedia; harga historis lama tidak direkayasa.
- Valibot dan Fluent Validation, fokus error pertama, isian tetap tersedia saat gagal, status pemrosesan, dan pencegahan kirim ganda. Backend tidak mengirim harga/modal ke pengguna tanpa permission.
- Lokasi yang direferensikan saldo awal/stok dilindungi dari penghapusan dengan pesan validasi.
- Seeder permission bersifat menambah izin baru, mempertahankan perubahan izin yang sudah ada, dan menangani role baru walaupun permission sudah tersedia.
- Migration `2026_12_22_113310_create_product_inventory_tables` dan RolesAndPermissionsSeeder sudah dijalankan pada database lokal aplikasi. Tidak ada produk/harga/stok contoh dimasukkan ke database aplikasi. Data browser audit menggunakan SQLite terpisah di `/tmp/enkos-product-browser.sqlite`.

### Verifikasi dan audit pengguna

- Tes backend meliputi akses/default role, input invalid, ukuran terkunci, versi harga, snapshot, beberapa batch/lokasi, draf tanpa efek stok, pengesahan ulang, serta rollback seluruh pengesahan ketika penulisan mutasi gagal.
- Browser desktop 1440×1000 dan ponsel 390×844: daftar/detail, angka 123.456, pencarian, tambah produk, error dan fokus `name`, simpan empat harga, error dan fokus `refill_base`, histori harga, snapshot Tidak tersedia, simpan/buka ulang draf, pengesahan dan tampilan terkunci sudah diperiksa. Tidak ada overflow horizontal pada tampilan yang diperiksa.
- Kasir pada browser melihat stok tetapi tidak melihat tombol ubah/harga; akses langsung halaman saldo awal ditolak 403. Tes respons memeriksa modal/harga tidak terkirim.
- Audit desktop halaman saldo awal telah memperbaiki susunan Hapus dan kolom Kondisi/Jumlah/Total modal agar mengikuti wireframe. Header/status, kartu dan tindakan tetap memakai komponen/token proyek.
- Uji pengesahan ulang dan rollback sudah otomatis; simulasi dua proses MySQL paralel belum dijalankan. Suite backend memakai SQLite sesuai konfigurasi proyek.
- Build berhasil dengan peringatan ukuran chunk dan impor layout dinamis yang sudah ada. Tidak mengubah konfigurasi/dependensi untuk menghilangkan peringatan tersebut.
- Tidak ada commit; perubahan `.codex/config.toml` tetap di luar pekerjaan.
- Audit mandiri: buka menu Produk, tambah produk, isi harga, buka Detail → Batch → Saldo awal, simpan draf beberapa batch/lokasi, buka ulang, sahkan, lalu cocokkan ringkasan/lokasi/batch/mutasi. Periksa peran Kasir dan tampilan ponsel. Saldo awal disahkan hanya sekali; gunakan data usaha yang sudah direkonsiliasi.
- Tahap berikutnya tetap menunggu instruksi pengguna.


## Tambahan disetujui: ukuran dinamis dan hapus produk

- Pengguna mengganti ketentuan pilihan ukuran tetap menjadi input angka langsung dalam formulir Produk. Kontrol tetap pada posisi yang sama, dengan satuan kg, dukungan desimal koma/titik, nilai positif, dan batas representasi tersimpan 10 karakter. Tidak menambah master ukuran atau dependensi.
- Ukuran disimpan sebagai string desimal ternormalisasi tanpa perhitungan float: `6,75` menjadi `6.75`, `5.50` menjadi `5.5`. Ukuran lama `5,5` tetap kompatibel; penulisan ekuivalen tidak dianggap perubahan ukuran saat terkunci.
- Pengguna menyetujui definisi produk tanpa histori: belum memiliki histori stok/transaksi. Harga dan draf saldo awal boleh ikut dihapus. Histori tetap menghalangi penghapusan walaupun saldo stok sudah nol.
- Pengguna menyetujui urutan aksi detail `[Ubah produk] [Hapus produk] [Histori harga] [Harga jual]`; ponsel membungkus dengan urutan sama. Tombol destructive dan dialog konfirmasi memakai komponen aplikasi. Tombol hanya muncul jika permission dan kondisi penghapusan terpenuhi.
- Spesifikasi/rencana tambahan disetujui eksplisit lewat jawaban “Setuju, implementasikan”.
- Route DELETE produk memeriksa permission `products.delete` dan mengunci produk dalam transaksi sebelum memeriksa histori. Harga dan dokumen draf/entrinya dihapus bersama produk; dokumen disahkan dan batch tidak boleh dihapus melalui aksi ini.
- Permission delete ditambahkan untuk Owner/Super Admin, tetap dapat dikelola melalui Peran. Seeder permission sudah dijalankan pada database lokal aplikasi. Ukuran dinamis menggunakan kolom yang sudah ada, sehingga tidak memerlukan migration tambahan.
- Browser database terpisah: tambah produk ukuran `6,75`, buka ulang nilai `6.75`, simpan harga dan draf, periksa konfirmasi dengan fokus awal Batal, batalkan dan buka ulang, lalu hapus dan pastikan kembali ke daftar dengan hasil pencarian kosong. Header/konfirmasi ponsel tidak overflow horizontal.
- Verifikasi akhir seluruh fitur: **395 tes backend / 2.848 assertions lulus**, **339 tes frontend pada 50 berkas lulus**. Format/lint sumber terdampak, `pnpm lint`, TypeScript, build, Pint, dan `git diff --check` lulus. Build masih memberi peringatan ukuran chunk dan impor layout dinamis yang telah dicatat sebelumnya.
- Batas verifikasi tetap: pengesahan berulang dan rollback diuji otomatis, tetapi dua proses MySQL paralel belum disimulasikan. Tidak ada commit. Menunggu audit pengguna; tahap berikutnya belum dimulai.

## Koreksi toolbar dan empty state Batch

- Rencana koreksi disetujui pengguna melalui “Implement the plan.” Saldo awal dipindahkan ke kelompok yang sama dengan Filter lokasi, hanya pada tab Batch, dengan Hugeicons PackageAddIcon.
- Desktop: kedua tombol sejajar dengan tinggi 40. Ponsel: dua kolom sejajar dengan target minimal 44; label Disahkan boleh membungkus, kedua tombol tetap sama tinggi. Permission dan tautan tidak berubah.
- Pesan “Belum ada batch penerimaan untuk produk ini.” sekarang berada dalam satu sel tbody, memakai Empty/EmptyHeader/EmptyMedia/EmptyDescription dengan PackageOpenIcon. Sel mencakup enam kolom untuk Owner dan lima tanpa modal. Tidak ada lagi pesan kosong di luar tabel.
- Panel tabel kosong tampil pula di ponsel tanpa header kolom; ketika batch berisi, tabel desktop dan kartu ponsel tetap dipakai.
- Empty dipasang melalui CLI shadcn sesuai pola empty state ReUI, lalu disesuaikan dengan tipografi/radius/token proyek. Padding dan ukuran media mempertahankan bawaan komponen. Tidak ada perubahan dependensi, backend, database, atau aturan bisnis.
- Verifikasi: empat tes halaman Produk lulus; format sumber/komponen, pnpm lint, TypeScript, build, pemeriksaan UI proyek, dan pemeriksaan ReUI C1–C4 lulus. Build masih memiliki peringatan chunk besar dan impor layout yang sudah ada.
- Browser 1440×1000 dan 390×844: toolbar sejajar; versi Disahkan di ponsel sama tinggi 58 pada kedua tombol; kosong satu pesan dalam tbody; batch berisi tidak menampilkan Empty. Owner colspan 6, Kasir colspan 5 dan tanpa Saldo awal. Tidak ada overflow horizontal; tombol Filter dapat dibuka melalui keyboard. Log browser terbaru tidak menunjukkan error aplikasi.
- Tidak ada commit; menunggu audit pengguna.

## Penyimpanan commit — 22 Desember 2026

- Pengguna meminta pemeriksaan working tree dan daftar commit per konteks, kemudian menyetujui seluruh daftar dengan perintah “commit”.
- `995a4df`: konfigurasi MCP FigCraft headless, terpisah dari implementasi fitur.
- `99e367a`: mockup interaktif Produk/stok dan desain FigCraft.
- `6112abc`: implementasi Produk, harga, saldo awal, fondasi stok/batch/mutasi, permission, validasi, dan pengujian terkait.
- Checkpoint ini disimpan dalam commit dokumentasi tersendiri. Setiap commit menyertakan catatan rilis Indonesia untuk `app.version` 0.1.0 tanpa perubahan versi.
- Verifikasi ulang sebelum commit: 70 tes backend dengan 619 assertions dan 31 tes frontend pada dua berkas lulus; lint, TypeScript, Pint, format/lint frontend terdampak, lima pemeriksaan komponen UI, serta pemeriksaan whitespace staged lulus.
- Build dan audit browser tidak dijalankan ulang pada tahap commit; hasil sebelumnya tetap tercatat di atas. Simulasi dua proses MySQL paralel tetap belum dilakukan.
- Tahap berikutnya tetap menunggu audit atau instruksi pengguna; belum melakukan push.

## Penutupan tahap 1

- Pengguna menyatakan “kita anggap selesai fitur ini untuk saat ini.” Fitur Produk/Stok tahap 1 diterima untuk cakupan saat ini.
- Tidak ada perubahan kode atau pengujian ulang pada penutupan ini. Hasil verifikasi dan batasannya tetap tercatat di atas.
- Belum ada commit. Tahap 2 dan pekerjaan tambahan tetap menunggu instruksi pengguna.
