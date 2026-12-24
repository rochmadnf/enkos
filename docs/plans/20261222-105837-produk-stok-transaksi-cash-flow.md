# Produk, Stok, Transaksi, dan Cash Flow

## Checkpoint

- Tanggal: 22 Desember 2026, WITA.
- Checkpoint terkini: tahap 4 tersimpan pada `4189f03`. Implementasi produksi tahap 5 Keuangan/Cash Flow aktual selesai pada working tree, tanpa commit/push. Keputusan bisnis dan hasil pemeriksaan sesi tahap 5 ada pada bagian terakhir. HPP/laba ditunda atas keputusan pengguna; NULL tetap belum dinilai. Audit lintas tahap mulai diperiksa sesudah implementasi tahap 5, sedangkan audit pengguna/perangkat nyata/konkurensi MySQL belum dinyatakan selesai.
- Riwayat: pengguna menerima mockup tahap 2, meminta implementasi kode, lalu menyetujui spesifikasi final dengan “Setuju, implementasikan”. Keputusan modal per kondisi sudah diterapkan; tidak perlu mengulang pertanyaan tahap 2.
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
- Artefak tahap 1–3 tetap dipertahankan. Untuk tahap 4, instruksi terbaru pengguna menggantikan gerbang visual: langsung kode produksi tanpa FigCraft maupun wireframe, tanpa mengulang tahap mockup terpisah atau menunggu persetujuan desain. Keputusan bisnis penting yang belum jelas tetap ditanyakan; DESIGN.md dan komponen proyek tetap wajib diikuti.
- Kerjakan per tahap, laporkan hasil, verifikasi dan langkah audit mandiri. Sesuai instruksi terbaru, audit pengguna ditunda ke tahap akhir dan tidak menjadi gerbang kelanjutan setiap tahap.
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
2. Pembelian Pertamina, surat jalan, penerimaan: implementasi produksi dan verifikasi selesai, sudah di-commit; audit pengguna ditunda ke akhir sesuai instruksi terbaru. Pembayaran tetap tahap Keuangan, distribusi langsung ke Mitra tetap tahap 3.
3. Pengiriman Mitra, supir/mobile/offline, pengembalian: implementasi produksi terintegrasi, termasuk tagihan, perjalanan gabungan, pemulihan dan koreksi khusus. Siap audit akhir; batas perangkat nyata/konkurensi MySQL tetap tercatat.
4. Kasir, penggantian bocor, koreksi: tahap berikutnya. Langsung kode produksi tanpa FigCraft maupun wireframe sesuai instruksi terbaru; klarifikasi keputusan bisnis yang belum ditentukan sebelum mengerjakan bagian yang bergantung padanya.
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

## Perencanaan tahap 2 — Pembelian Pertamina, surat jalan, penerimaan

- Tahap 1 tetap diterima dan tidak dibuka ulang. Pemeriksaan Git pada sesi lanjutan menemukan working tree bersih dan empat commit terakhir `995a4df`, `99e367a`, `6112abc`, `1605539`. Keterangan belum di-commit pada checkpoint sebelumnya sudah tidak menggambarkan kondisi Git saat ini.
- Keputusan baru pengguna: pembayaran pembelian ditunda ke tahap Keuangan, termasuk fondasi kas/rekening yang dibutuhkan pembayaran. Tahap 2 tidak mencatat pembayaran atau mengubah saldo uang.
- Keputusan baru pengguna: satu pesanan Pertamina sama dengan satu perjalanan; tidak ada pemecahan pesanan ke beberapa perjalanan atau penggabungan beberapa pesanan dalam satu perjalanan.
- Pemeriksaan kode menggunakan CodeGraph dan pembacaan sumber: `StockBalance` sudah memisahkan kondisi fisik dan keberadaan; `StockBatch` menyimpan tanggal penerimaan, modal dan snapshot harga. Operasi tulis stok yang tersedia masih khusus saldo awal melalui `SaveOpeningStock`.
- Kebutuhan teknis tahap 2 yang teridentifikasi: alokasi FIFO keluar, hubungan dokumen/perjalanan dengan batch dan mutasi, jejak modal penggantian bocor, serta pengesahan keberangkatan/penerimaan yang atomik dan idempoten. Tidak menggunakan dokumen saldo awal untuk pembelian baru.
- Constraint `stock_opening_movement_unique` saat ini unik per batch/jenis/kondisi, sehingga perlu diperluas melalui migration baru untuk mendukung mutasi berulang dengan identitas kejadian yang tepat, sambil mempertahankan pencegahan duplikasi saldo awal.
- Tampilan sumber batch dan judul mutasi pada `ProductController` masih tetap “Saldo awal”; integrasi tahap 2 harus menggunakan asal dokumen sebenarnya dan menangani kuantitas keluar tanpa awalan positif yang keliru.
- Master Lokasi sudah mengenal Truk, Gudang dan Kantor. Karyawan memiliki relasi akun dan lokasi. Belum ada modul pembelian, surat jalan/perjalanan, penerimaan atau kas/rekening dalam model/controller/migration yang diperiksa.
- Klarifikasi berikutnya: lokasi penerimaan setelah pulang, perlakuan barang aktual ketika ada selisih yang belum selesai, lalu mekanisme klasifikasi/penomoran dan pembatalan surat jalan. Jangan menetapkan jawaban sebagai aturan bisnis tanpa persetujuan.
- Status UI: belum ada wireframe tahap 2 yang diajukan/disetujui, belum membuat FigCraft atau fixture tahap 2. Setelah alur penting jelas, ajukan wireframe desktop/ponsel; setelah disetujui, buat mockup FigCraft dan pratinjau yang dapat dijalankan.
- Verifikasi sesi ini hanya inspeksi kode/riwayat Git, bukan pengujian ulang aplikasi. Tidak ada perubahan kode produksi, dependensi atau database, dan tidak ada commit otomatis.
- Audit pengguna tahap klarifikasi: cocokkan batas pembayaran dan relasi pesanan/perjalanan di atas dengan keputusan sesi; jawab alur penerimaan sebelum wireframe. Audit UI/UX menunggu wireframe/mockup tersedia.
- Persetujuan dua keputusan bisnis ini belum merupakan persetujuan spesifikasi/rencana implementasi akhir. Hentikan sebelum implementasi produksi sampai persetujuan akhir diperoleh.

### Klarifikasi lanjutan: distribusi pulang dan selisih

- Pengguna menyatakan satu perjalanan dapat menurunkan barang pada beberapa pangkalan/Mitra, lalu sisanya diturunkan di gudang. Ini bukan pemecahan pesanan menjadi beberapa perjalanan; keputusan satu pesanan = satu perjalanan tetap berlaku.
- Pengguna menyetujui stok aktual tersedia setelah pengesahan owner meskipun tindak lanjut selisih masih terbuka. Ketersediaan stok dan penutupan perjalanan harus dipisahkan; perjalanan tetap memerlukan persetujuan selisih/tindak lanjut sebelum ditutup.
- Penurunan pada Mitra mengikuti keputusan sebelumnya: menjadi penjualan saat diterima/diserahkan. Jangan memperlakukan Mitra sebagai lokasi stok internal atau menambahkan barang yang sama ke stok gudang.
- Dampak cakupan: perjalanan pengambilan Pertamina dapat sekaligus mencakup distribusi ke Mitra yang sebelumnya ditempatkan di tahap 3. Perlu keputusan apakah alur gabungan harus berfungsi dalam tahap 2 atau pengoperasiannya menunggu tahap 3; belum ada persetujuan perluasan implementasi. Jika pencatatan oleh supir masuk cakupan, kewajiban offline sejak versi pertama tetap berlaku.
- Belum membahas susunan tampilan, membuat wireframe/mockup, mengubah kode produksi/database, atau menjalankan tes aplikasi. Langkah berikutnya mengunci batas tahap 2 terhadap distribusi Mitra, lalu memperjelas titik penerimaan Pertamina/pengesahan sebelum merancang layar.

### Batas tahap 2 dikonfirmasi

- Pengguna memilih tahap 2 hanya menyelesaikan pembelian/penerimaan. Distribusi langsung ke Mitra pada perjalanan pengambilan baru dapat digunakan setelah tahap 3; jangan membentuk penjualan atau menyamarkan penyerahan Mitra sebagai stok lokasi internal pada tahap 2.
- Alur gabungan Pertamina → beberapa Mitra → sisa gudang tetap kebutuhan tahap 3, dengan satu pesanan = satu perjalanan. Pembayaran pembelian tetap ditunda ke tahap Keuangan.
- Keputusan stok aktual tersedia setelah disahkan owner walau tindak lanjut selisih masih terbuka tetap berlaku untuk penerimaan tahap 2.
- Langkah klarifikasi berikutnya: sumber klasifikasi surat, saat nomor resmi diterbitkan/perlakuan nomor batal, dan penanganan urutan habis. Setelahnya selesaikan aturan penerimaan/selisih yang memengaruhi alur, lalu ajukan wireframe desktop/ponsel. Belum ada persetujuan spesifikasi/rencana akhir atau perubahan kode produksi/database.

### Penomoran surat jalan dikonfirmasi

- Owner mengelola daftar kode klasifikasi; petugas memilih klasifikasi dari daftar tersebut.
- Nomor resmi diterbitkan saat owner mengesahkan keberangkatan. Draf belum mengambil nomor. Nomor yang sudah terbit tetap disimpan bila dibatalkan dan tidak digunakan ulang.
- Jika urutan klasifikasi mencapai `99.99`, penerbitan berikutnya untuk klasifikasi tersebut dihentikan sampai periode bulan berikutnya. Jangan memperluas rentang atau mengganti klasifikasi otomatis.
- Format, urutan per klasifikasi/per bulan, pergantian `01.99` ke `02.01`, dan penggunaan surat yang sama saat berangkat/pulang tetap mengikuti kesepakatan sebelumnya.
- Klarifikasi modal yang masih diperlukan sebelum rancangan penerimaan: perlakuan nilai tabung kosong asal saat menjadi isi setelah refill. Angka tagihan refill supplier tidak boleh diasumsikan sudah mencakup modal tabung asal. Jejak modal batch asal dan penggantian bocor gratis tetap wajib dipertahankan. Belum menetapkan rumus atau pembulatan baru.
- Perubahan sesi ini hanya checkpoint; belum ada wireframe yang disetujui, implementasi produksi, perubahan database, atau pengujian ulang aplikasi.

### Tambahan cakupan: tabung + gas baru dan acuan modal

- Pengguna meminta surat jalan juga mendukung penambahan tabung + gas baru, bukan hanya refill. Satu dokumen/perjalanan dapat mencatat kebutuhan refill, penggantian bocor gratis dan pembelian tabung + gas baru; bedakan jenisnya agar barang baru tidak disyaratkan memiliki tabung kosong/bocor keluar.
- Refill dan penggantian bocor menukar tabung asal; pembelian tabung + gas baru menambah jumlah tabung usaha saat penerimaan aktual disahkan. Tetap catat kondisi/jumlah aktual dan tindak lanjut selisih, bukan otomatis menganggap semua target sudah diterima.
- Pengguna menyatakan modal dapat berbeda pada setiap surat jalan; isian otomatis menggunakan “harga modal akhir”, dan owner tetap boleh mengisi modal secara mandiri. Modal transaksi/batch lama tidak boleh ditimpa oleh perubahan pada dokumen baru.
- Arti acuan “harga modal akhir” belum terkonfirmasi: harga refill supplier terakhir yang masih perlu ditambah modal tabung asal, atau modal akhir barang isi yang sudah mencakup tabung dan gas. Pertanyaan ini tetap terbuka; tambahan tabung + gas baru tidak menggantikan klarifikasi modal tersebut.
- Pemeriksaan CodeGraph mengonfirmasi harga terpusat Produk saat ini adalah harga jual refill/tabung+gas untuk pangkalan/ecer, bukan master harga modal supplier. Jangan menggunakan harga jual itu sebagai acuan modal pembelian.
- Status tetap klarifikasi sebelum wireframe; hanya checkpoint diubah, tidak ada implementasi produksi/database atau commit.

### Modal akhir dikonfirmasi dan usulan wireframe tahap 2

- Pengguna mengonfirmasi pilihan 2: harga modal akhir barang isi terakhir sudah mencakup tabung dan gas; aplikasi tidak menambahkan modal tabung asal lagi. Konfirmasi ini menyelesaikan pertanyaan arti “modal akhir” pada bagian sebelumnya.
- Setiap surat jalan dapat memakai modal berbeda. Modal akhir terakhir hanya acuan isian otomatis yang boleh diubah owner. Nilai dokumen/batch lama tetap; harga jual terpusat bukan acuan modal pembelian. Penggantian bocor gratis tetap mempertahankan jejak modal asal tanpa tagihan ulang.
- Usulan UI berikut belum disetujui: menu Pembelian dalam kelompok Transaksi, ikon Hugeicons; satu daftar/detail menggabungkan konteks pembelian dan surat jalan karena relasinya 1:1. Tidak membuat tiga daftar terpisah untuk pembelian, surat jalan dan penerimaan.
- Daftar: judul Pembelian, tombol Tambah pembelian dan Klasifikasi surat (owner), pencarian nomor surat/referensi pesanan, filter status/periode, tabel desktop dan kartu ponsel, serta DataTableFooter aplikasi. Kolom utama tanggal, nomor surat/referensi, supir/truk, status perjalanan, penanda selisih, aksi Detail. Awal semua status/periode dengan urutan terbaru.
- Draf/ubah memakai halaman khusus berpola Saldo awal: identitas pesanan Pertamina, klasifikasi, tanggal rencana berangkat, supir/truk, kemudian rincian produk. Tiap baris memuat produk/lokasi asal tabung yang ditukar, kosong untuk refill, bocor untuk penggantian, tambahan tabung+gas baru, dan target isi pulang. Tambahan baru tidak memerlukan tabung keluar. Owner melihat isian total modal barang dengan acuan modal akhir terakhir; petugas tidak melihat modal. Simpan draf dan pengesahan keberangkatan terpisah; nomor resmi belum tersedia pada draf.
- Detail: identitas/status dan nomor resmi, tab Surat jalan / Penerimaan / Tindak lanjut. Surat jalan menampilkan rencana dan alokasi batch asal FIFO tanpa modal bagi petugas. Cetak operasional tidak membocorkan modal. Rincian identitas/referensi supplier dan ketentuan cetak masih perlu dikonsolidasikan dalam spesifikasi final.
- Penerimaan memakai halaman khusus, berisi tanggal aktual dan rincian per produk/jenis penerimaan/lokasi internal dengan kondisi Isi/Kosong/Bocor; beberapa lokasi dapat dicatat tanpa memakai Mitra sebagai lokasi stok. Tampilkan perbandingan rencana–aktual dan catatan selisih, isian modal hanya owner, Simpan penerimaan serta Sahkan penerimaan. Pengesahan stok aktual dan Tutup perjalanan menjadi tindakan berbeda bila tindak lanjut selisih masih terbuka.
- Ponsel: sidebar menjadi sheet aplikasi; daftar menjadi kartu; formulir satu kolom dengan kartu rincian per produk/lokasi dan tombol tambah baris; urutan kolom desktop dipertahankan sebagai urutan isian, tombol membungkus dengan target minimal 44. Tidak memaksa tabel isian lebar ke layar ponsel.
- Gunakan AppLayout/sidebar/header, Button, Card, Table, Tabs, Badge, Empty, FormField, DatePickerInput, combobox remote, ConfirmAction dan DataTableFooter lokal. Loading memakai skeleton, hasil kosong memakai Empty, error isian di dekat kolom dan fokus pertama, error koneksi mempertahankan isian dan menawarkan ulang, aksi pengesahan dinonaktifkan selama request.
- Wireframe teks desktop/ponsel diajukan dalam percakapan; belum merupakan mockup yang dijalankan atau persetujuan implementasi. Setelah pengguna mengoreksi/menyetujui wireframe, buat FigCraft dan fixture mockup, lalu konsolidasikan spesifikasi serta minta persetujuan implementasi akhir.
- Audit wireframe: periksa kemudahan menemukan pembelian/surat yang sama, pemisahan refill/bocor/barang baru, kerahasiaan modal, pencatatan penerimaan per lokasi/kondisi, dan pemisahan pengesahan stok dari penutupan selisih. Belum ada pengujian UI/browser baru. Perubahan hanya file plan; tidak ada kode produksi/database/dependensi atau commit.

## Mockup tahap 2 — hasil dan checkpoint audit

### Persetujuan dan artefak

- Pengguna meminta “lanjutkan” sesudah wireframe desktop/ponsel tahap 2 diajukan. Ini diperlakukan sebagai persetujuan melanjutkan ke mockup FigCraft dan pratinjau interaktif, bukan persetujuan implementasi produksi.
- Fixture baru: `resources/js/tests/fixtures/purchase-preview.html` dan `purchase-preview.tsx`. Memakai AppLayout/sidebar/header aplikasi, Hugeicons dan komponen lokal. Menu Pembelian hanya ditambahkan ke data navigasi dalam modul fixture; file navigasi/route produksi tidak diubah.
- File native `docs/mockups/pembelian-surat-jalan-tahap-2.figcraft`: sembilan frame editable, 2.952 node. Enam frame desktop (daftar, draf, detail surat, penerimaan, tindak lanjut, klasifikasi) dan tiga ponsel (daftar, draf, penerimaan). Teks, geometri, nilai input dan ikon berasal dari tampilan browser; bukan sembilan gambar raster. Terdapat 34 komponen tombol dan 82 instance untuk kontrol berulang.
- FigCraft diperiksa melalui render native, termasuk overlay dialog. Konversi warna CSS campuran dinormalisasi untuk mempertahankan warna semantik, dan teks pembaca layar/input tersembunyi dikeluarkan dari konversi. Arsip ZIP dan JSON desain dapat dibaca.
- Tidak membuat ulang mockup Produk, tidak menambah dependensi/token, tidak mengubah backend/database, dan tidak membuat commit.

### Cakupan interaksi mockup

- Daftar dengan 12 pesanan contoh: pencarian surat/referensi, filter status/periode, tabel desktop/kartu ponsel, DataTableFooter, detail dan pratinjau surat operasional tanpa modal.
- Formulir beberapa rincian produk/lokasi asal: kosong untuk refill, bocor untuk penggantian gratis, serta tabung+gas baru; ringkasan jumlah berangkat dan target pulang. Pembelian tabung baru saja dapat disimpan tanpa tabung asal yang ditukar.
- Owner dapat mengubah total modal akhir setelah diisi dari nilai acuan contoh; nilai tidak ditambah modal tabung asal. Draf bisa disimpan, dibuka ulang dan disahkan. Nomor resmi terbit saat pengesahan menggunakan klasifikasi dan periode yang dipilih; counter hanya berada di memori fixture.
- Klasifikasi contoh dapat ditambah dan namanya diubah oleh owner. Bentuk/batas kode, kebijakan perubahan kode yang telah digunakan, dan ketentuan cetak produksi tetap akan dikonsolidasikan dalam spesifikasi final; validasi contoh tidak otomatis menjadi keputusan bisnis baru.
- Penerimaan memiliki rincian per produk/jenis dan lokasi internal, kondisi Isi/Kosong/Bocor, catatan selisih dan isian modal owner. Simpan penerimaan tidak mengesahkan stok; pengesahan aktual terpisah dari penutupan perjalanan. Penutupan contoh tertahan selama selisih belum ditindaklanjuti owner.
- Simulasi tindak lanjut hanya menyimpan catatan hasil, tanpa mutasi penggantian/uang tambahan. Mekanisme tindak lanjut nyata (barang pengganti, kekurangan/kelebihan, koreksi setelah penerimaan) dan alokasi modal akhir ketika beberapa jenis/lokasi/kondisi bercampur belum diimplementasikan; harus dipastikan dalam spesifikasi produksi setelah audit mockup.
- Semua data/perubahan ada di memori dan direset saat reload. Pilihan dari master disimulasikan dengan SearchableCombobox lokal agar tidak mengirim request ke aplikasi. Integrasi remote berizin/paginasi tetap kebutuhan implementasi produksi. Kasir/Owner hanya simulasi tampilan, bukan bukti otorisasi backend.
- Form memakai Valibot/useValibotForm, error dekat isian, fokus invalid pertama, isian tetap setelah simulasi kegagalan, dan konfirmasi pengesahan dengan pencegahan klik ganda. Confirmation fixture mengomposisi AlertDialog lokal karena ConfirmAction aplikasi mengirim request nyata.

### Menjalankan dan membuka layar

- Server sesi ini: `pnpm run dev --host 127.0.0.1 --port 5174`. Port 5173 terpakai ketika server dimulai; gunakan port yang benar pada output Vite bila menjalankan ulang. URL pratinjau diverifikasi dengan Boost get-absolute-url dan browser.
- Pratinjau: `http://127.0.0.1:5174/resources/js/tests/fixtures/purchase-preview.html`.
- Draf terisi: `?view=create&id=3&edit=1`; draf baru: `?view=create`.
- Detail surat: `?view=detail`; form penerimaan: `?view=receive`.
- Penerimaan disahkan berselisih: `?view=detail&id=2&tab=penerimaan`; tindak lanjut: `?view=detail&id=2&tab=tindak`.
- Simulasi peran: tambahkan `role=kasir`. Tombol Ganti pada banner memuat ulang dan mereset data contoh.
- Keadaan khusus: `?state=empty`, `?state=loading`, `?state=error`, serta `?view=create&id=3&edit=1&state=save-error`. Kegagalan simpan hanya terjadi sekali agar tombol simpan dapat dipakai mencoba ulang dengan data yang sama.

### Verifikasi baru pada tahap mockup

- Format/lint kedua fixture melalui `pnpm exec vp check --fix ...`: lulus. `pnpm lint` dan `pnpm run types:check`: lulus. Lima pemeriksaan komponen UI dari AGENTS.md tidak menghasilkan temuan; `git diff --check` lulus. pnpm mencetak peringatan deprecation `peerDependencyRules` yang sudah ada, tanpa mengubah konfigurasi.
- Browser desktop 1440×1000 serta ponsel 390×844/1000: tidak ada overflow horizontal pada daftar, draf, detail dan penerimaan yang diperiksa. Sidebar ponsel dapat dibuka. Frame desain panjang juga diperiksa tanpa overflow.
- Pagination berpindah 6–10 dari 12; pencarian tanpa hasil menunjukkan satu empty state; menghapus pencarian kembali ke halaman pertama; filter Draf menghasilkan satu pesanan. Keadaan loading/error dapat dipulihkan.
- Simpan kosong menampilkan error dengan fokus klasifikasi; tambah klasifikasi kosong fokus kode; catatan selisih wajib ketika jumlah/kondisi berbeda; catatan tindak lanjut kosong fokus isian tindak lanjut.
- Contoh 180 kosong + 1 bocor + 10 baru: acuan modal barang otomatis 59.100.000 pada fixture; owner dapat mengubah menjadi 59.000.000, menyimpan draf dan membuka ulang nilai yang sama. Pengesahan menghasilkan nomor `001/01.13/STP/XII/2026` pada sesi contoh.
- Penerimaan 179 isi + 1 bocor untuk refill 180 memunculkan selisih. Pengesahan penerimaan contoh berhasil; Tutup perjalanan tetap disabled sampai tindak lanjut dicatat, kemudian perjalanan dapat ditutup. Pengujian ini hanya memeriksa state UI lokal, bukan transaksi stok/database.
- Simulasi gagal simpan mempertahankan modal 58.000.000; retry dan buka ulang berhasil. Kasir tidak melihat isian/rincian modal atau tombol pengesahan. Pratinjau surat operasional tidak memuat nominal rupiah.
- Tidak ada request non-GET/HEAD selama alur audit simpan/retry/pratinjau yang diamati. Log browser terbaru tidak memiliki error. Tes backend dan build produksi tidak dijalankan karena tidak ada implementasi produksi; tidak mengklaim hasil tes lama sebagai verifikasi baru.

### Audit mandiri pengguna dan tahap selanjutnya

1. Buka pratinjau; cocokkan sidebar/header, ikon, tombol, tabel dan pagination dengan aplikasi. Coba cari, kosongkan hasil, pindah halaman dan filter status/periode.
2. Buka Draf terisi. Periksa pemisahan refill/bocor/barang baru dan ringkasan 181 berangkat/191 target isi. Ubah modal, simpan draf dan buka ulang; sahkan untuk memeriksa konfirmasi dan nomor surat.
3. Pada tab Penerimaan, catat aktual per jenis/lokasi; coba pecah jumlah satu jenis ke dua lokasi. Buat satu barang bocor/kurang, isi catatan, lalu sahkan aktual. Periksa penutupan tetap menunggu tindak lanjut.
4. Buka tab Tindak lanjut, simpan catatan hasil, lalu kembali ke Penerimaan dan tutup perjalanan. Ini simulasi alur, bukan penyelesaian klaim Pertamina sungguhan.
5. Buka pratinjau surat dan pastikan tidak ada modal. Ganti peran Kasir, periksa modal dan pengesahan tersembunyi. Uji formulir kosong, gagal simpan/retry, ponsel, sidebar, fokus keyboard dan label yang membungkus.
6. Buka file FigCraft dan audit sembilan frame pada desain yang sama. Interaksi lengkap dijalankan pada fixture browser; file FigCraft digunakan untuk audit visual.
- Status: mockup siap diaudit. Tunggu koreksi/persetujuan pengguna. Sesudah audit, konsolidasikan sisa keputusan penerimaan/modal/tindak lanjut serta spesifikasi dan rencana final; dapatkan persetujuan eksplisit sebelum mengubah kode produksi/database.
- Usulan pengelompokan commit yang belum dijalankan: (1) mockup Pembelian/Surat Jalan/Penerimaan (dua fixture dan desain FigCraft); (2) checkpoint keputusan/perencanaan/audit. Saat diminta commit, baca ulang working tree, app.version dan release note lalu sertakan catatan rilis sesuai konteks setiap commit. Tidak ada commit otomatis.

## Audit mockup diterima — persiapan implementasi tahap 2

- Pengguna menyatakan “mockup sudah sesuai, sekarang lanjutkan ke implementasi kode”. Tampilan dan alur mockup diterima. Jangan membuat ulang desain Produk atau mengulang keputusan modal akhir mencakup tabung dan gas.
- Aturan kerja dan checkpoint dibaca ulang; CodeGraph dipakai menelusuri operasi saldo awal, saldo/batch/mutasi, pembatasan penghapusan master dan permission. Tidak menimpa pekerjaan yang belum di-commit.
- Dua aturan yang memang dicatat terbuka pada tahap mockup masih harus dikunci sebelum produksi: (1) pembagian total modal barang ketika penerimaan satu jenis/produk mencakup kondisi Isi dan Bocor/Kosong; (2) apakah barang pengganti/kekurangan yang datang setelah pengesahan penerimaan pertama dicatat sebagai penerimaan tindak lanjut pada dokumen yang sama, atau tahap 2 hanya mencatat keputusan owner tanpa menambah stok lanjutan.
- Jangan menganggap catatan tindak lanjut mockup yang menutup penanda selisih sebagai implementasi penyelesaian klaim/penambahan stok nyata. Jangan membagi modal per kondisi secara diam-diam. Semua keputusan modal harus tetap mempertahankan modal akhir tanpa penambahan modal tabung asal, serta jejak modal asal untuk penggantian bocor gratis.
- Sesudah jawaban diterima, konsolidasikan spesifikasi dan rencana implementasi akhir menurut FEATURE_WORKFLOW.md bagian 4–5, mencakup desain yang telah disetujui, skema/operasi stok, nomor, permission, aturan selisih dan verifikasi. Minta persetujuan atas konsolidasi tersebut sebelum implementasi produksi; jangan meminta ulang persetujuan mockup yang sudah diberikan.
- Sesi pra-implementasi ini hanya memperbarui checkpoint; belum menjalankan migration, mengubah kode produksi atau melakukan commit.

## Konsolidasi final tahap 2 — menunggu persetujuan implementasi

### Jawaban terakhir pengguna

- Modal Bocor tetap diisi manual oleh owner dan dapat berbeda dari modal Isi. Jangan membagi satu total modal rata ke kondisi Isi/Bocor. Total per kondisi disimpan terpisah; modal akhir tetap mencakup tabung dan gas tanpa menambah modal tabung asal.
- Pengguna menyatakan barang harus datang bersamaan. Tidak ada penerimaan tambahan untuk barang pengganti yang datang belakangan pada surat jalan yang sama. Ini tidak membatalkan pencatatan lokasi internal yang berbeda untuk barang dalam kedatangan yang sama.
- Selisih aktual tetap dicatat. Setelah pengesahan owner, stok aktual tersedia; tindak lanjut keputusan owner dapat tetap terbuka sebelum perjalanan ditutup. Catatan tindak lanjut tidak otomatis menambah stok atau menciptakan penerimaan susulan.

### Spesifikasi yang dikonsolidasikan untuk persetujuan

- Tetap mengikuti sembilan frame mockup yang disetujui: menu Pembelian, daftar/detail terpadu dengan surat jalan, halaman draf dan penerimaan, tab Surat jalan/Penerimaan/Tindak lanjut, pengelolaan klasifikasi oleh owner, serta pratinjau surat operasional tanpa modal. Tambahan koreksi modal hanya pada kartu penerimaan owner: jumlah dan total modal dipisahkan per kondisi Isi/Kosong/Bocor, tanpa pembagian otomatis ke kondisi yang berbeda. Isian modal untuk kondisi tanpa barang dinonaktifkan/nol; nilai Bocor wajib ditentukan owner ketika ada barang Bocor.
- Data surat/draf: referensi pesanan opsional, tanggal pesanan/berangkat, klasifikasi, supir, truk, rincian produk/lokasi asal dan jumlah refill, penggantian bocor, tabung+gas baru, modal akhir dan catatan. Satu pesanan = satu perjalanan. Draf belum memengaruhi stok/nomor.
- Refill, penggantian bocor dan tabung baru dibedakan pada penyimpanan/alokasi meskipun dapat berada pada kartu produk yang sama. Modal akhir terakhir menjadi acuan yang dapat diubah owner, bukan harga jual. Penerimaan mencatat total modal aktual per jenis/produk/lokasi/kondisi; penggantian bocor gratis mempertahankan sumber dan modal asal, bukan menggunakan harga pembelian baru.
- Keberangkatan: owner mengesahkan dalam transaksi; validasi stok terkini dan alokasikan batch FIFO yang memenuhi produk/lokasi/kondisi; pindahkan tabung keluar ke keberadaan Perjalanan dan kurangi ketersediaan di lokasi asal. Pembelian baru tidak membutuhkan tabung keluar. Dokumen berangkat terkunci, dan tidak ada pembalikan stok/koreksi pascapengesahan melalui edit biasa.
- Nomor surat: daftar klasifikasi dikelola owner; urutan per klasifikasi/per bulan; nomor baru pada pengesahan, `01.99` dilanjutkan `02.01`, batas `99.99` lalu berhenti sampai bulan berikutnya. Nomor terbit tidak didaur ulang. Gunakan penguncian dan constraint database untuk mencegah nomor ganda. Tidak membuat alur pembatalan perjalanan berangkat/koreksi stok otomatis di tahap ini.
- Penerimaan: satu kedatangan dengan beberapa rincian jenis/produk/lokasi internal/kondisi. Draf penerimaan dapat diubah sebelum disahkan. Owner mengesahkan aktual sekali; buat/ubah posisi batch sesuai asalnya, catat mutasi dan snapshot harga jual saat penerimaan, simpan jejak modal gratis dan pisahkan dokumen asal pembelian dari saldo awal. Request berulang tidak menggandakan stok. Selisih per jenis/produk/jumlah/kondisi wajib memiliki catatan; stok aktual dan status tindak lanjut terpisah.
- Setelah pengesahan penerimaan, jumlah dan modal yang sudah membentuk stok tidak dapat diedit melalui formulir biasa. Owner mencatat keputusan tindak lanjut selisih, kemudian menutup perjalanan; tidak menambahkan barang/uang secara tersembunyi dari catatan. Penerimaan susulan, koreksi pascapengesahan, pembayaran dan distribusi ke Mitra tidak masuk tahap 2.
- Hak akses mengikuti pola permission aplikasi: default Owner/Super Admin untuk seluruh operasi; Kasir dapat melihat informasi operasional serta membuat/mengubah draf dan mencatat penerimaan, tanpa modal, pengesahan, penutupan dan pengelolaan klasifikasi. Role lain tidak otomatis mendapat akses. Permission dapat dikelola melalui Peran, dan seeder tidak menimpa pengaturan izin lama.
- Daftar mencari nomor surat/referensi, filter status/periode, urut terbaru dan pagination server. Pilihan master memakai combobox remote dengan pencarian/paginasi/loading/error/retry dan label pilihan tersimpan. Form dan pencarian memakai Valibot; FormRequest menggunakan Fluent Validation dengan label/error Bahasa Indonesia. Semua data sensitif disaring di respons backend.

### Rencana implementasi

1. Tambahkan migration/model pembelian, rincian, klasifikasi/urutan surat, alokasi batch asal, penerimaan dan tindak lanjut. Hubungkan batch/mutasi ke dokumen asal. Perluas identitas kejadian mutasi untuk mendukung mutasi berulang sambil mempertahankan idempotensi saldo awal. Lindungi penghapusan master yang sudah direferensikan.
2. Implementasikan operasi draf, pengesahan keberangkatan, penerimaan dan penutupan dengan transaksi, penguncian, pemeriksaan permission, validasi ulang stok dan idempotensi. Pertahankan fondasi stok/Produk yang sudah ada; hanya sesuaikan integrasi sumber batch, judul/tanda mutasi dan perlindungan histori yang diperlukan.
3. Hubungkan halaman produksi ke Inertia/Wayfinder dan komponen lokal sesuai mockup, dengan tambahan isian modal per kondisi untuk owner. Hindari impor fixture ke modul produksi; fixture dan FigCraft tetap artefak desain. Tambahkan view cetak operasional yang tidak mengirim/menampilkan modal.
4. Uji backend: permission/kerahasiaan modal, validasi Indonesia, draf tanpa stok, FIFO lintas batch, stok kurang, barang baru tanpa tabung keluar, nomor per klasifikasi/periode/batas/duplikasi, kondisi aktual dan beberapa lokasi dalam satu penerimaan, modal Bocor berbeda, penggantian gratis dengan jejak modal, rollback dan idempotensi, penguncian setelah disahkan serta penutupan berselisih. Jalankan regresi Produk/Saldo awal yang terdampak.
5. Uji frontend yang memberi cakupan bermakna pada validasi/pembatasan isian modal dan alur penting; jalankan format/lint, TypeScript, build, Pint untuk PHP dan pemeriksaan UI proyek. Audit browser desktop/ponsel terhadap mockup, kondisi kosong/loading/gagal, isian/fokus, modal Kasir dan surat operasional. Catat hasil baru beserta batasannya; jangan memakai klaim tes sesi lama.
6. Perbarui checkpoint hasil implementasi dan audit pengguna; tampilkan pengelompokan commit berdasarkan working tree saat itu. Tidak ada commit/push otomatis, perubahan versi, dependensi atau token desain. Pembayaran tetap tahap Keuangan; distribusi dan tugas/offline supir tetap tahap 3.

- Konsolidasi ini diajukan untuk persetujuan eksplisit menurut FEATURE_WORKFLOW.md bagian 4–5. Belum ada perubahan kode produksi/database tahap 2. Wireframe kecil koreksi modal owner diajukan di percakapan; bukan permintaan membuat ulang seluruh mockup.

## Implementasi produksi tahap 2 — selesai, menunggu audit pengguna

### Persetujuan dan kelanjutan sesi

- Pengguna menyetujui konsolidasi spesifikasi/rencana beserta koreksi wireframe modal per kondisi melalui “Setuju, implementasikan”. Implementasi berikut sudah mendapat persetujuan; jangan meminta ulang persetujuan tersebut atau mengulang pembuatan Produk/mockup dari awal.
- Sesi terputus karena limit 5 jam ketika pemeriksaan terakhir masih berjalan. Pengguna meminta melanjutkan tanpa mengulang. Kode yang sudah ditulis dipertahankan; kelanjutan hanya menyelesaikan verifikasi, koreksi alignment kecil, serta checkpoint ini.
- Fixture/FigCraft adalah mockup awal yang telah disetujui. Isian modal owner per kondisi pada implementasi mengikuti koreksi wireframe konsolidasi final; jangan mengembalikannya menjadi satu modal gabungan seperti fixture sebelum klarifikasi terakhir.

### Hasil backend dan integrasi stok

- `PurchaseController`, lima FormRequest dan operasi `SavePurchase`/`SavePurchaseReceipt` mengelola daftar, draf, keberangkatan, penerimaan satu kedatangan, tindak lanjut owner, penutupan, klasifikasi serta surat operasional.
- Model/factory pendukung berada dalam struktur MasterData yang sudah ada. Migration baru `2026_12_22_131358_create_purchase_inventory_tables.php` membuat pembelian/rincian/alokasi/penerimaan, klasifikasi dan urutan surat. Migration saldo awal yang sudah digunakan tidak diubah.
- Batch dan mutasi terhubung dokumen pembelian; mutasi mendapat identitas kejadian unik yang menggantikan batas unik khusus saldo awal. Identitas mutasi saldo awal lama dibackfill dan pengesahan saldo awal tetap idempoten. Rollback migration pembelian yang sudah memiliki dokumen ditolak agar histori tidak dihapus diam-diam.
- Draf menyimpan token pengiriman formulir unik untuk mencegah duplikasi create akibat retry. Belum ada nomor, reservasi atau perubahan stok. Kasir tidak dapat mengirim nilai modal; modal yang sudah ada dipertahankan pada penyimpanan operasional yang berhak.
- Owner mengesahkan keberangkatan dalam transaksi dengan penguncian dan pemeriksaan stok terbaru. FIFO berdasarkan tanggal batch lalu ID; alokasi per batch/kondisi tersimpan. Tabung keluar beralih ke Perjalanan pada truk dan tidak tersedia di lokasi asal. Penambahan tabung+gas baru tidak membutuhkan stok keluar.
- Nomor diterbitkan saat pengesahan, berjalan per klasifikasi/per bulan, `01.99` ke `02.01`, maksimal `99.99` (9.801 nomor) kemudian berhenti untuk periode tersebut. Urutan/nomor dilindungi penguncian dan constraint; nomor terbit tidak didaur ulang. Kode klasifikasi yang sudah digunakan tidak dapat diganti, namanya dapat diperbarui.
- Penerimaan draf dapat dibuka ulang; pengesahan aktual hanya sekali. Setiap rincian terhubung jenis refill/penggantian/tabung baru, lokasi internal serta jumlah/modal Isi/Kosong/Bocor. Modal Bocor berbayar diisi manual owner, bukan diratakan dengan Isi. Nilai akhir tidak ditambah lagi modal tabung asal.
- Penggantian bocor gratis tetap satu banding satu, memakai alokasi batch bocor asal dan membuat batch penerimaan dengan hubungan `source_batch_id`; modal asal dipertahankan, termasuk ketika sumbernya beberapa batch dan tujuan beberapa lokasi. Alokasi nominal rupiah tetap menjumlah tepat ke modal sumber, tanpa mencampur modal antar kondisi pembelian berbayar.
- Pengesahan penerimaan mengonsumsi posisi Perjalanan dan membuat stok lokasi aktual, batch/modal dan mutasi secara atomik. Snapshot harga jual diambil setelah produk dikunci, sehingga mengikuti harga aktif saat pengesahan dan tidak berubah saat harga berikutnya diperbarui.
- Selisih per jenis/jumlah/kondisi wajib dicatat. Stok aktual tersedia setelah disahkan walaupun keputusan tindak lanjut belum selesai. Owner menyimpan keputusan lalu menutup perjalanan; catatan tidak menambahkan stok atau uang. Penerimaan susulan serta edit jumlah/modal setelah pengesahan ditolak.
- Halaman Produk tetap memakai desain yang sudah diterima, dengan integrasi sumber surat jalan/batch asal dan tanda positif/negatif mutasi yang benar. Produk/lokasi/supir yang direferensikan dokumen dilindungi dari penghapusan; ukuran produk yang sudah memiliki rincian pembelian terkunci.
- Delapan permission Pembelian ditambahkan. Owner/Super Admin mendapat operasi lengkap; Kasir mendapat lihat, tambah/ubah draf dan pencatatan penerimaan tanpa modal/pengesahan/penutupan/klasifikasi. Admin/Finance tidak mendapat akses otomatis. Seeder mempertahankan konfigurasi izin lama dan halaman Peran menampilkan label Indonesia untuk izin baru.

### Hasil frontend

- Menu produksi Pembelian pada kelompok Transaksi dan 15 route bernama. Halaman berada di `resources/js/pages/purchases`: daftar, tambah/ubah, detail, penerimaan dan surat operasional. Route dipanggil melalui Wayfinder; fixture tidak diimpor ke produksi.
- Daftar mencari nomor surat/referensi, filter status/periode, urut terbaru, pagination server, tabel desktop dan kartu ponsel. Loading memakai Skeleton; request pencarian tertunda dibatalkan saat filter berubah agar tidak menimpa filter terbaru.
- Pilihan master memakai SearchableCombobox remote berizin, pencarian/paginasi, loading, kosong, gagal/retry dan label tersimpan. Pilihan jenis penerimaan berasal dari rincian dokumen yang sudah dimuat, bukan daftar master tanpa batas.
- Valibot/useValibotForm memvalidasi formulir/pencarian sebelum request; server memakai FormRequest dan Fluent Validation. Isian dipertahankan saat gagal, fokus invalid pertama, konfirmasi pengesahan, pending dan pencegahan kirim ganda.
- Kartu penerimaan owner mengikuti koreksi wireframe: baris per kondisi, isian jumlah dan modal sejajar di desktop, satu kolom pada ponsel. Modal kondisi tanpa barang dinonaktifkan/nol; ketika jumlah Bocor berubah dari nol ke positif, modal dikosongkan agar owner mengisinya secara eksplisit.
- Surat operasional menyaring properti modal/harga dari respons backend termasuk untuk owner. Tampilan cetak menyembunyikan sidebar/header aplikasi; ekspor PDF A4 sudah dicoba. Tidak menambah dependensi, komponen UI bersama, token atau dark mode.

### Database lokal dan data audit

- Migration pembelian telah dijalankan pada database MySQL lokal aplikasi pada sesi implementasi, kemudian `RolesAndPermissionsSeeder` dijalankan untuk menambah permission baru. Bukan hanya migration pada database tes.
- Query read-only Boost pada akhir kelanjutan sesi: `purchases=0`, `classifications=0`, `purchase_permissions=8` pada database aplikasi. Tidak memasukkan transaksi, klasifikasi atau stok contoh ke database usaha.
- Audit browser sebelum terputus memakai SQLite terpisah `/tmp/enkos-purchase-browser-20261222.sqlite`. Lingkungan sementara itu hilang saat sesi terputus; kelanjutan membuat ulang hanya data audit pada `/tmp/enkos-purchase-browser-resume.sqlite`, bukan mengulang implementasi atau mengubah data usaha.
- Server audit sementara memakai port 8094. Alamat aplikasi pengguna diverifikasi lewat Boost: `http://localhost:8082/purchases`. Data audit/akun contoh dan screenshot/PDF berada di area sementara/`.playwright-mcp` yang diabaikan Git, bukan bagian commit.

### Verifikasi yang sudah dijalankan

- Sebelum sesi terputus: suite backend pernah lulus 412 tes; kemudian ditambahkan tes snapshot harga penerimaan. Hasil lama ini bukan hasil final yang dipakai untuk menutup tahap.
- Pada kelanjutan sesi: `php artisan test --compact` **413 tes / 3.070 assertions lulus**. Selanjutnya pemeriksaan positif create klasifikasi dan independensi urutan antar klasifikasi ditambahkan pada dua tes yang sudah ada; pengujian terakhir `PurchaseTest.php` **18 tes / 188 assertions lulus**. Jumlah tes keseluruhan tetap 413. Tidak menjalankan ulang seluruh suite hanya untuk tambahan assertions tersebut.
- `pnpm exec vp test run`: **349 tes pada 51 berkas lulus**. Sepuluh tes baru menguji kontrak validasi pembelian/penerimaan: jenis barang campuran, barang baru tanpa tabung asal, tanggal, modal per kondisi, input invalid dan data operasional tanpa modal.
- `pnpm lint`, `pnpm run types:check`, format/lint seluruh 11 berkas frontend produksi/tes terkait, `vendor/bin/pint --dirty --format agent`, lima pemeriksaan komponen UI dan `git diff --check`: lulus. Sesudah koreksi alignment, format/lint berkas penerimaan, TypeScript dan build diperiksa kembali dan lulus.
- `pnpm run build`: lulus. Peringatan chunk besar dan impor layout dinamis tetap seperti yang sudah ada; pnpm juga mencetak deprecation `peerDependencyRules`. Tidak mengubah dependensi/konfigurasi untuk menyembunyikannya.
- Backend mencakup permission/default role/custom grant, UUID, draf tanpa efek stok, retry create, FIFO lintas batch, persaingan stok dengan perjalanan lain, stok kurang dan rollback, nomor klasifikasi/periode/batas, beberapa lokasi/kondisi, modal Bocor manual, sumber/modal penggantian gratis, rollback seluruh penerimaan saat penulisan mutasi gagal, idempotensi, dokumen terkunci, tindak lanjut sebelum tutup, snapshot harga, kerahasiaan lookup/detail/cetak dan perlindungan master.
- Matriks tes izin lama diperluas agar menguji hak Pembelian yang disepakati. Ekspektasi izin fitur lama tetap dipertahankan, bukan melemahkan tes untuk membuat suite lulus.
- Browser sebelum terputus menjalankan alur produksi lengkap: draf 180 kosong + 1 bocor + 10 baru, simpan/buka ulang modal 59.100.000, pengesahan nomor `001/01.01/STP/XII/2026`, penerimaan 179 isi + 1 bocor refill pada gudang pertama, penggantian gratis bermodal asal 300.000, sepuluh tabung baru pada gudang kedua, pengesahan aktual, penutupan tertahan, tindak lanjut owner dan penutupan. Kasir tidak melihat nominal/isian modal/tombol pengesahan. Simulasi koneksi terputus mempertahankan isian dan retry berhasil. Acuan modal refill pada draf berikutnya berasal dari penerimaan terakhir.
- Browser akhir setelah kelanjutan memeriksa desktop 1440×1000 dan ponsel 390×844: input jumlah/modal sejajar (selisih posisi vertikal 0), tidak overflow horizontal, loading Skeleton muncul, filter status tetap bertahan saat pencarian debounced, hasil kosong tunggal, create klasifikasi berhasil dan tidak ada error JavaScript pada log browser baru.
- Surat cetak akhir diperiksa dengan media print: sidebar dan header `display:none`, tanpa kolom/nominal modal pada data audit, PDF A4 berhasil dibuat (58.883 byte). Screenshot akhir dan PDF adalah artefak pemeriksaan, bukan data usaha atau dokumen operasional nyata.
- Batas verifikasi: suite backend memakai SQLite; migration MySQL lokal sudah berhasil. Idempotensi, rollback dan validasi stok terbaru diuji, tetapi dua proses MySQL yang benar-benar berjalan paralel belum disimulasikan. Tidak mengklaim pengujian konkurensi MySQL paralel sudah dilakukan.

### Audit mandiri pengguna

1. Masuk sebagai Owner dan buka Pembelian. Buat kode/nama pada Klasifikasi surat, lalu periksa pencarian, filter status/periode dan pagination. Daftar awal kosong karena tidak ada transaksi contoh pada database aplikasi.
2. Tambah pembelian menggunakan produk, lokasi, pegawai aktif dan Truk yang sesuai. Bedakan jumlah kosong untuk refill, bocor untuk diganti dan tabung+gas baru. Cek ringkasan, acuan/ubah modal akhir, simpan draf, lalu buka ulang. Draf belum menambah/mengurangi stok atau mengambil nomor.
3. Setelah data usaha benar, sahkan keberangkatan. Periksa nomor surat, alokasi batch FIFO, berkurangnya stok lokasi asal serta bertambahnya Perjalanan pada Produk. Pastikan draf yang sama tidak dapat diubah lagi.
4. Catat seluruh barang pada kedatangan yang sama. Coba rincian beberapa lokasi internal dan kondisi aktual. Owner mengisi modal tiap kondisi, khusus Bocor secara manual; penggantian gratis membawa modal sumber. Simpan/buka ulang draf penerimaan sebelum pengesahan.
5. Sahkan aktual, lalu cocokkan batch, sumber surat, jejak batch asal, mutasi dan stok lokasi. Jika ada selisih, pastikan stok aktual tersedia tetapi perjalanan belum dapat ditutup sampai keputusan owner dicatat. Pastikan tidak ada opsi penerimaan susulan atau edit jumlah/modal yang sudah disahkan.
6. Buka Pratinjau surat dan Cetak surat: periksa nomor, supir/truk, muatan dan aktual tanpa modal. Periksa pada ponsel dan gunakan keyboard untuk pilihan/fokus error. Masuk sebagai Kasir untuk memastikan modal/pengesahan/klasifikasi/penutupan tidak tersedia, termasuk akses langsung yang tidak diizinkan.
- Status awal checkpoint: implementasi siap diaudit. Instruksi pengguna berikutnya menunda audit ke tahap akhir dan meminta melanjutkan tahap 3; status menunggu audit ini tidak lagi menjadi penghalang.

### Working tree dan usulan commit

- Semua perubahan produksi, tes, mockup dan checkpoint masih belum di-commit. Tidak ada reset, penghapusan pekerjaan pengguna, commit atau push otomatis.
1. Mockup Pembelian/Surat Jalan/Penerimaan: dua fixture interaktif dan file FigCraft tahap 2.
2. Implementasi produksi tahap 2: backend/schema, halaman produksi/navigasi/Wayfinder, permission, integrasi Produk/stok dan pengujian terkait termasuk pembaruan matriks izin.
3. Checkpoint: keputusan bisnis, spesifikasi yang disetujui, hasil implementasi/verifikasi, batas dan langkah audit lintas sesi.
- Tunggu perintah commit sesuai nomor/konteks. Sebelum setiap commit baca ulang `app.version` lewat Artisan, baca/perbarui release file yang sesuai dan sertakan bersama perubahan terkait. Belum memperbarui release note pada tahap ini karena belum ada perintah commit; jangan mengubah versi sendiri.

## Kelanjutan 22 Desember 2026 — commit tahap 2 dan persiapan tahap 3

### Instruksi terbaru yang menggantikan gerbang audit/persetujuan sebelumnya

- Pengguna: **"commit dan lanjut dulu, saya akan audit di tahap akhir."** Tiga kelompok commit tahap 2 yang diajukan di atas diizinkan. Jangan meminta persetujuan commit yang sama lagi. Tidak ada instruksi push.
- Pengguna: **"tetap buat figcraft dan wireframe tapi tidak perlu menunggu persetujuan saya, langsung lanjut saja. saya akan audit semua diakhir."** Wireframe, FigCraft dan mockup runnable tetap wajib, tetapi tidak menunggu persetujuan visual/spesifikasi tiap tahap. Lanjut pekerjaan yang lingkup dan aturan bisnisnya sudah jelas; keputusan bisnis penting yang belum ditentukan tetap diklarifikasi, bukan dikarang.
- Audit manual pengguna untuk tahap 2 dan tahap berikutnya dikumpulkan di akhir. Daftar audit di atas tetap berlaku dan belum diklaim lulus oleh pengguna.

### Commit yang sudah dibuat

1. `3dba90d` — `design: add purchase and delivery note mockups`: fixture Pembelian/Surat Jalan/Penerimaan, FigCraft tahap 2, catatan rilis terkait.
2. `96e4fa6` — `feat: add Pertamina purchases and inventory receipts`: implementasi produksi tahap 2, integrasi stok/Produk/permission, tes, catatan rilis terkait.
3. Checkpoint tahap 2 dan keputusan persiapan tahap 3 disimpan dalam commit dokumentasi berikut beserta catatan rilisnya. Hash commit dokumentasi ini tidak ditulis ke dirinya sendiri.
- Sebelum setiap commit `app.version` dibaca melalui Artisan: **0.1.0**. Catatan rilis diperbarui terpisah sesuai lingkup masing-masing commit. Versi tidak diubah. Tidak ada push.

### Fakta kesiapan tahap 3

- CodeGraph memeriksa `Purchase`, `SavePurchase`, `SavePurchaseReceipt`, `StockBalance`, `StockMovement`, `Partner`, `Employee`, `User` dan `Access::landingRoute` sebelum penelusuran tambahan.
- Kondisi stok dan keberadaan sudah terpisah. Saldo/mutasi memiliki event unik dan penguncian, tetapi `SavePurchase::move()` masih khusus dokumen pembelian dan wajib menerima `Purchase`. Pergerakan pengiriman perlu identitas dokumen sendiri; jangan menyamarkan pengiriman sebagai pembelian atau saldo awal.
- Penerimaan pembelian saat ini langsung membuat stok lokasi. Perjalanan gabungan memerlukan alur penerimaan yang tetap Perjalanan, kemudian mengonsumsi alokasi penyerahan dan menempatkan sisa ke gudang tanpa menghitung barang dua kali. Alur pembelian biasa tahap 2 tetap harus berfungsi.
- Pegawai sudah terhubung akun pribadi. Belum ada default Peran Supir, permission tugas sendiri, atau landing tugas supir. Mitra tersedia sebagai master aktif, belum memiliki relasi tagihan penjualan.
- Belum ditemukan IndexedDB, service worker atau manifest/offline shell pada kode aplikasi. Tidak mengklaim offline tersedia hanya karena mockup memiliki tombol simulasi.
- Versi frontend diperiksa di `package.json`: React 19, Inertia 3, Tailwind 4, Base UI 1, Valibot 1; tidak menambah dependensi. Dokumentasi Inertia/Tailwind diperiksa melalui Boost untuk pola terkait.

### Jawaban bisnis baru pengguna — sudah diputuskan

- Perangkat sasaran **Android Chrome dan iPhone Safari**. Tugas yang telah dipersiapkan harus dapat dicatat offline; sinkronisasi ketika aplikasi terbuka/dibuka kembali. Jangan menjanjikan sinkronisasi aplikasi tertutup atau jaminan penyimpanan browser yang tidak dapat hilang.
- Bukti penyerahan: **nama penerima dan catatan, tanpa foto/tanda tangan**.
- Pada perjalanan gabungan Pertamina → Mitra → gudang, owner mengesahkan penerimaan Pertamina **setelah supir selesai berkeliling atau kembali**.
- Laporan yang telah tersinkron sebelum pengesahan itu **disimpan dahulu; setelah penerimaan disahkan owner, server otomatis membentuk penjualan/tagihan**. Bedakan tersimpan di perangkat, diterima server tetapi menunggu penerimaan, dan sudah diproses. Harga/jatuh tempo tetap dikunci sebelum berangkat dan tanggal penyerahan sebenarnya dipertahankan.
- Jika perangkat hilang sebelum sinkron, **owner boleh mencatat ulang berdasarkan konfirmasi supir/penerima dengan alasan pemulihan**, jejak pelaku dan pemeriksaan laporan ganda. Laporan lama dari perangkat yang ditemukan kembali tidak boleh membentuk penjualan kedua atau menimpa pemulihan diam-diam.
- Tabung kosong hasil tukar refill: **catat jumlah dahulu; penilaian modal/HPP menunggu tahap Keuangan**. Belum dinilai bukan modal nol, bukan seluruh modal asal otomatis, dan bukan laba/HPP final. Modal batch penerimaan Pertamina yang disahkan tetap dipertahankan.

### Wireframe dan mockup awal tahap 3

- Wireframe desktop dan ponsel telah disajikan dalam percakapan tanpa meminta persetujuan: daftar Pengiriman, detail muatan/penyerahan/pengembalian; Tugas saya untuk supir, jumlah diterima/kosong kembali, waktu penyerahan, catatan dan antrean laporan. Setelah jawaban bukti penyerahan, nama penerima ditambahkan pada mockup.
- Komposisi mengikuti `AppLayout` produksi, sidebar/header, Hugeicons, FormField, Card, Button semantik, Badge, Table, Empty dan Skeleton lokal. Tidak ada dependensi/token/UI primitive baru.
- Fixture runnable baru: `resources/js/tests/fixtures/delivery-preview.html` dan `delivery-preview.tsx`. Parameter `role=supir` memperlihatkan tugas tanpa nilai keuangan; `source=purchase` memperlihatkan perjalanan gabungan yang menunggu penerimaan. Ini fixture simulasi **di memori**, reload menghapusnya, bukan implementasi IndexedDB/service worker/API stok/penjualan.
- FigCraft: `docs/mockups/pengiriman-supir-tahap-3.figcraft`, delapan frame yang dapat diedit, komponen tombol dan Hugeicons yang dipakai ulang, mengikuti hasil render mockup. Font Figtree dimuat ke sesi desain, tanpa mengubah dependensi aplikasi.
- Frame: daftar desktop; detail/pengembalian desktop; penyerahan desktop; tugas supir ponsel; penyerahan ponsel; laporan offline ponsel; perjalanan gabungan; laporan menunggu pengesahan penerimaan.
- Mockup awal ini belum meliputi seluruh form persiapan pengiriman, rincian tabung+gas/transfer gudang, halaman pemulihan atau daftar tagihan. Lengkapi bukti visual tersebut sebelum menganggap desain tahap 3 lengkap.

### Verifikasi kelanjutan dan langkah berikutnya

- Hasil tes produksi tahap 2 pada checkpoint sebelumnya tetap hasil terbaru yang relevan; tidak menjalankan ulang seluruh suite hanya untuk commit/dokumentasi/mockup ini.
- Mockup tahap 3: TypeScript lulus, format/lint scoped lulus; browser memeriksa validasi pertukaran kurang, penyerahan sebagian 45/50, antrean saat simulasi offline, sinkronisasi saat koneksi simulasi dipulihkan, tidak ada informasi keuangan pada tugas supir, serta tidak ada overflow horizontal pada 390 px.
- Browser memeriksa perjalanan gabungan: setelah laporan tersimpan server, jumlah penjualan simulasi masih 0; setelah simulasi owner mengesahkan penerimaan menjadi 50; pengembalian contoh belum tersedia sebelum disahkan. Ini membuktikan interaksi mockup, bukan backend/sinkronisasi offline produksi.
- Artefak tahap 3 baru tetap terpisah dari tiga kelompok commit tahap 2 yang diotorisasi. Tampilkan usulan commit sesuai konteks bila nanti diminta; jangan otomatis memasukkan fitur berikutnya ke commit tahap 2.
- Berikutnya: konsolidasikan spesifikasi tahap 3 sesuai keputusan di atas, lengkapi form persiapan/pemulihan dan wireframe/FigCraftnya, implementasikan identitas pengiriman/alokasi/tagihan serta antrean IndexedDB dan offline shell; uji deduplikasi, akses tugas sendiri, pemulihan, pemrosesan tertunda penerimaan Pertamina dan pengembalian owner. Lanjut tanpa gerbang persetujuan desain baru; jangan memindahkan pembayaran atau penilaian HPP ke tahap ini.

## Checkpoint lanjutan — fondasi antrean offline tahap 3

- Tiga commit yang diotorisasi sudah tersimpan: `3dba90d`, `96e4fa6`, `2b75f52`. Seluruhnya menyertakan pembaruan `resources/releases/0.1.0.md` sesuai lingkup; tidak ada push atau perubahan versi.
- Pekerjaan tahap 3 sesudah commit tersebut **belum di-commit**: FigCraft delapan frame, dua fixture, modul `resources/js/lib/delivery-offline.ts`, tes `resources/js/tests/lib/delivery-offline.test.ts`, dan pembaruan checkpoint ini. Jangan memasukkan otomatis ke commit tahap 2 yang sudah selesai.
- FigCraft akhir diverifikasi: 8 frame, 42 komponen (tombol/Hugeicons), 164 instance; berkas native berhasil disimpan dan dibaca ulang sebagai arsip valid, 127.295 byte. Frame ponsel ditinjau dari render FigCraft setelah font Figtree dan ikon dimuat.

### Modul kode yang sudah tersedia

- `IndexedDeliveryOutbox` memakai IndexedDB bawaan browser, database per UUID akun, tanpa paket baru. Cache tugas dibatasi skema operasional sehingga properti harga/modal tambahan tidak ikut disimpan, termasuk pada rincian produk.
- Validasi laporan mencakup versi tugas, tujuan/rincian yang benar, waktu penyerahan ISO, nama penerima, jumlah bulat, batas rencana, pengembalian kosong sesuai refill, dan alasan penyerahan sebagian. Pesan yang dapat ditampilkan kepada pengguna memakai Bahasa Indonesia.
- Penulisan dinyatakan berhasil setelah transaksi IndexedDB selesai, bukan hanya request penulisannya berhasil. Jika penyimpanan tidak tersedia/gagal, modul menolak operasi; tidak beralih diam-diam ke memori lalu menampilkan klaim tersimpan.
- Satu laporan lokal per tugas/tujuan memiliki `submission_id` tetap untuk retry. Penulisan bersamaan tidak menghasilkan dua laporan. Laporan tersimpan tidak ditimpa data berbeda. Pembaruan versi tugas tidak menimpa laporan versi lama yang belum tersinkron.
- `DeliverySynchronizer` menahan pemanggilan ulang saat masih berjalan, memakai transport yang nantinya diikat ke API, berhenti saat akun berubah/sesi perlu login/retry, mempertahankan laporan saat jaringan gagal, serta memisahkan pending/accepted/waiting_receipt/conflict/invalid. Balasan server divalidasi; balasan lama tidak menurunkan accepted menjadi waiting_receipt.
- Laporan accepted/waiting_receipt/conflict tidak dihapus otomatis atau dikirim ulang sebagai penyerahan baru. Penanganan pemulihan owner dan deduplikasi server tetap harus dibuat; identitas lokal saja belum cukup mencegah duplikasi lintas perangkat.
- Acuan perilaku transaksi: [MDN — IndexedDB transaction complete](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event) dan [Using IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB).

### Hasil pemeriksaan baru

- Tes modul baru **22 lulus**: kontrak laporan, data tidak sesuai, refill/tabung baru, retry identitas/waktu asli, single-flight, sesi/retry, laporan menunggu penerimaan, konflik, perubahan akun, penyimpanan tidak tersedia dan respons server tidak valid.
- Suite frontend keseluruhan: **371 tes / 52 berkas lulus**. Setelah koreksi kecil bahasa validasi dan lifecycle fixture, tes modul 22 kasus diperiksa kembali dan lulus; tidak mengulang seluruh suite untuk koreksi tersebut.
- `pnpm lint`, `pnpm run types:check`, format/lint scoped empat berkas, dan `git diff --check` lulus. Tidak mengubah PHP, route, permission atau database aplikasi pada pekerjaan tahap 3 ini; tidak mengklaim suite PHP dijalankan ulang.
- Browser Chromium memeriksa IndexedDB nyata, bukan mock: properti finansial dibuang, retry identitas tetap, laporan berbeda ditolak, pergantian versi tertahan, penyimpanan saat `navigator.onLine=false`, dua penulisan bersamaan idempoten, laporan tetap ada sesudah close/reopen dan reload, akun lain kosong, ACK identitas salah ditolak, accepted tidak turun oleh balasan lama.
- Pemeriksaan terakhir mockup: nama penerima kosong memunculkan pesan Indonesia dan fokus ke isian penerima; tidak ada error console/page baru pada pemuatan bersih. Peringatan duplicate root/key akibat hot reload fixture ditemukan dan lifecycle root/listener/navigasi diperbaiki. Tidak mengubah komponen aplikasi bersama.
- Batas: browser uji Chromium desktop dengan viewport ponsel; belum pengujian perangkat Android Chrome atau iPhone Safari nyata. Belum ada offline shell/service worker, API pengiriman, default peran Supir, tagihan otomatis, atau integrasi stok tahap 3. Modul belum diimpor ke halaman produksi; fixture tetap simulasi memori dan tidak memakai database usaha.

### Audit mandiri yang dikumpulkan untuk tahap akhir

1. Mockup desktop/ponsel: bandingkan daftar, kartu tujuan, nama penerima, jumlah/waktu, error/fokus dan antrean dengan FigCraft. Uji penyerahan 45/50 dengan 45 kosong, lalu coba 44 kosong untuk memastikan ditolak.
2. Perjalanan gabungan: laporan dapat sampai server sebelum pengesahan penerimaan, tetapi tagihan menunggu pengesahan; tanggal penyerahan asli tetap digunakan. Bedakan label tersimpan di perangkat dan tersimpan server.
3. Setelah integrasi produksi tersedia: siapkan tugas online di Android Chrome dan iPhone Safari, putus jaringan, simpan laporan, tutup/buka ulang aplikasi, sambungkan kembali, pastikan satu laporan/satu tagihan. Jangan menyamakan uji antrean IndexedDB saat ini dengan kelulusan alur aplikasi offline tersebut.
4. Setelah pemulihan owner tersedia: pulihkan dengan alasan, lalu sinkronkan perangkat lama; pastikan konflik terlihat dan tidak ada stok/tagihan ganda. Periksa pemisahan akun, larangan harga/modal supir dan label modal tabung kosong belum dinilai.

### Kelanjutan konkret

- Lengkapi spesifikasi/visual form persiapan pengiriman dan pemulihan, lalu backend dokumen/alokasi FIFO/tagihan dan kaitan pembelian gabungan. Tidak perlu menunggu persetujuan desain baru.
- Integrasikan modul antrean yang sudah ada; jangan menulis ulang IndexedDB/synchronizer dari awal. Transport harus menyaring data finansial dan menegakkan pemilik tugas, versi serta deduplikasi di server.
- Tambahkan offline shell/service worker yang tidak mencache halaman keuangan atau respons akun lain, kemudian hubungkan lifecycle online/visibility/open dan UI status/retry. Verifikasi offline reload nyata serta pembatasan sesi pada dua browser sasaran.
- Pertahankan aturan: sisa hanya gudang, pengembalian tersedia setelah owner mengesahkan, pembayaran tetap tahap Keuangan, modal/HPP tabung kosong belum dinilai. Tahap 3 belum selesai dan belum siap audit fungsional produksi penuh.

## Kelanjutan tahap 3 — integrasi produksi dan rekonsiliasi owner

### Keputusan tambahan pengguna

- Jika penerimaan Isi aktual lebih sedikit dari laporan penyerahan: owner merekonsiliasi, lalu memakai **koreksi khusus laporan/penerimaan dengan alasan dan jejak audit**, sebelum tagihan konflik diproses. Dokumen disahkan tetap tidak dibuka melalui edit biasa.
- Koreksi penerimaan: owner mengisi **jumlah aktual dan total modal terkoreksi per kondisi**. Histori/modal batch lama tetap tersimpan. Sistem hanya merevisi stok yang belum diproses; koreksi yang menyentuh barang terjual/terproses ditahan ke tahap Keuangan.
- Penggantian bocor gratis tetap mempertahankan asal dan modal sumber; koreksi tidak boleh memperbesar penggantian melewati tabung bocor asal.

### Hasil implementasi pada working tree (belum di-commit)

- Dokumen Pengiriman, tujuan/rincian, alokasi FIFO dan mutasi beridentitas `delivery_id`, laporan, konflik lintas perangkat, tagihan terkait, pengembalian, serta catatan koreksi terpisah dari Pembelian dan Saldo awal.
- Harga aktif Mitra/jatuh tempo dikunci pada pengesahan keberangkatan; supir hanya menerima DTO operasional. Default Supir hanya tugas sendiri, Kasir operasi persiapan/pengembalian/tagihan total, owner pengesahan/pemulihan/koreksi. Pengaturan izin lama dipertahankan saat seeder diulang.
- Penerimaan gabungan tetap di Perjalanan; laporan dapat ditampung server sebelumnya. Setelah pengesahan, server mengalokasikan **jumlah benar-benar diserahkan**, memproses stok/tagihan dan mempertahankan waktu asli. Sisa tidak dialihkan ke Mitra lain. Pembelian biasa tetap langsung menempatkan stok lokasi seperti tahap 2.
- Penerimaan aktual yang tidak cukup tidak dibatalkan hanya karena laporan: stok aktual disimpan, laporan menjadi konflik tanpa tagihan parsial tersembunyi. Owner dapat mengoreksi laporan yang belum diproses, atau merevisi penerimaan yang belum dikonsumsi.
- Revisi penerimaan membalik posisi batch yang belum diproses dan membuat batch revisi bersumber pada histori. Nilai batch lama tidak ditimpa. Jumlah/modal efektif dan saran modal Pembelian membaca revisi; surat operasional tetap menyaring keuangan.
- Tabung kosong hasil refill membuat batch dengan modal **NULL / belum dinilai**, bukan nol. Pengembalian yang berubah kondisi juga belum dinilai. Nilai belum dinilai dipertahankan pada alokasi pembelian berikutnya; penggantian gratis dari bocor yang belum dinilai ditahan agar tidak mengarang modal sumber.
- Halaman produksi: daftar/form/detail Pengiriman, Tugas saya, penyerahan, pengembalian, pemulihan owner, rekonsiliasi/koreksi dan jejak audit, serta Tagihan pengiriman. Data master menggunakan combobox remote; semua form memakai Valibot dan FormRequest Fluent Validation.
- IndexedDeliveryOutbox/DeliverySynchronizer checkpoint dipakai langsung, ditambah transport API, pengecekan akun/CSRF, pembaruan ACK, dan lifecycle buka/online/visibility. DTO cache memuat kondisi dan status operasional, tanpa harga/modal.
- Shell offline generik + service worker mencache hanya shell/aset publik dari manifest build. Halaman/respons akun dan keuangan tidak masuk Cache Storage. IndexedDB tetap per UUID akun. Logout/perubahan akun mengunci tampilan lokal; penyimpanan laporan lama dipertahankan untuk akun yang benar.
- FigCraft ditambah empat frame wireframe editable untuk persiapan, pemulihan, tagihan dan pelengkap ponsel (total 12 frame). Fixture runnable dilengkapi simulasi ketiga alur tersebut. Empat frame tambahan masih wireframe; bukan klaim kesetaraan visual penuh produksi.

### Verifikasi sementara yang sudah dijalankan

- Sebelum penambahan koreksi: 54 tes backend terkait Produk/Pembelian/Pengiriman, 476 assertions lulus. Suite frontend 371 tes / 52 berkas lulus.
- Suite backend luas sempat menghasilkan 420/422 lulus; dua kegagalan berasal dari matriks izin lama yang belum memuat kelompok Pengiriman. Matriks diperbarui secara eksplisit, tidak mengurangi pemeriksaan izin. Tes terkait berikutnya 56 tes / 658 assertions lulus.
- Tambahan pengujian koreksi laporan/penerimaan, histori modal, deduplikasi koreksi, larangan Kasir, dan pemeliharaan izin: tes Pengiriman terakhir pada titik ini 12 tes / 139 assertions lulus. Pemeriksaan akhir masih berjalan; angka ini bukan klaim seluruh suite terakhir.
- Tes frontend antrean/transport/service worker 39 lulus, mencakup sesi, perbedaan akun, ACK setelah penerimaan, laporan yang dikoreksi owner, serta larangan mengintersep halaman keuangan/API akun. Build pernah lulus; peringatan lama ukuran chunk/impor layout/pnpm tetap dicatat, tidak disembunyikan.
- Browser Chromium nyata pada SQLite audit `/tmp/enkos-delivery-browser-stage3.sqlite`, server audit port 8095: login Supir mengarah ke Tugas saya; tidak ada data finansial dalam tugas; persiapan service worker berhasil; **reload offline benar-benar memakai shell**; nama penerima kosong memunculkan error di kolom dan fokus; laporan tersimpan ketika jaringan diputus, bertahan setelah tab ditutup/dibuka, otomatis tersinkron ketika tersambung. Retry tidak menambah tagihan.
- Browser menguji pemulihan owner melalui konteks akun terpisah, kemudian menyambungkan perangkat lama: konflik terlihat pada perangkat dan detail owner, tidak membentuk tagihan kedua. Pengembalian dapat disimpan dahulu, label gudang bertahan setelah reload, lalu tersedia setelah owner mengesahkan. Layout ponsel 390 px tidak overflow pada alur yang diperiksa.
- Query audit setelah dua penyerahan dan satu pengembalian: 2 laporan, 2 tagihan, 1 konflik; stok lokasi 80, Perjalanan 20 dari awal 100 tabung. Modal batch kosong hasil tukar tetap NULL. Ini data audit, bukan database usaha.
- Batas yang tetap berlaku: belum perangkat Android Chrome/iPhone Safari nyata; belum simulasi konkurensi dua proses MySQL. Pemeriksaan browser perjalanan gabungan/koreksi/persiapan lengkap dan pemeriksaan akhir masih dilanjutkan. Jangan menyatakan seluruh tahap selesai hanya berdasarkan checkpoint sementara ini.

## Checkpoint akhir sesi — tahap 3 terintegrasi, menunggu audit pengguna/perangkat

### Status dan batas lingkup

- Tahap 3 kini terhubung dari halaman persiapan → pengesahan/FIFO → tugas supir/IndexedDB → API → penyerahan/tagihan → pengembalian yang disahkan owner, termasuk sumber pembelian gabungan, pemulihan perangkat dan koreksi khusus yang disepakati.
- Ini kesiapan implementasi untuk audit akhir, **bukan klaim audit pengguna atau pengujian perangkat sasaran sudah selesai**. Pembayaran, alokasi pembayaran, HPP/laba final, penilaian tabung kosong dan koreksi yang menyentuh barang/tagihan terproses tetap tahap Keuangan.
- Tidak mengubah dependensi, token desain, `app.version`, konfigurasi MCP, atau pekerjaan di luar lingkup. Tidak ada commit/push tahap 3. Release note belum diperbarui karena belum ada perintah commit baru.

### Pemeriksaan akhir dan koreksi yang sudah ditangani

- Suite backend penuh sesudah integrasi dan perbaikan migrasi: **427 tes / 3.270 assertions lulus**. Sesudah itu ditambah regresi pembulatan koreksi penggantian gratis: total modal sumber dibatasi oleh modal yang tersisa sesudah alokasi rincian lain, sehingga koreksi tidak menambah selisih rupiah. Pemeriksaan paling akhir yang mencakup perubahan ini: **Pengiriman + Pembelian 33 tes / 338 assertions lulus** (Pengiriman sendiri 15 tes / 150 assertions).
- Suite frontend penuh: **391 tes / 55 berkas lulus**. Tambahan berikutnya menguji penahanan form pengembalian sebelum laporan diproses dan pesan jaringan Indonesia. Pemeriksaan akhir transport/waktu/tampilan terkait: **15 tes / 3 berkas lulus**. Tidak menyamakan jumlah suite penuh sebelumnya dengan suite yang belum dijalankan ulang setelah dua tambahan tersebut.
- `pnpm lint`, `pnpm run types:check`, `vendor/bin/pint --dirty --format agent`, format scoped, pemeriksaan token/ikon/fokus halaman baru, `git diff --check` dan build terakhir lulus. Build masih menampilkan peringatan lama ukuran chunk, impor layout statis/dinamis, dan deprecation pnpm; tidak mengubah hal lain untuk menyembunyikannya.
- Format waktu koreksi mempertahankan instant asli, termasuk detik/milidetik, ketika owner hanya mengubah kolom lain. Ada tiga tes regresi waktu. Browser membuktikan waktu `18:00:05` tetap `18:00:05` setelah koreksi jumlah dan pemrosesan tagihan belakangan.
- Pada draft, label jatuh tempo menyatakan rencana; setelah berangkat menyatakan terkunci. Owner melihat harga aktif/terkunci; kasir dan DTO tugas tidak memuat harga satuan. Form pengembalian tidak ditawarkan sebelum semua laporan berstatus diproses server.
- Pesan gagal jaringan/persiapan offline diterjemahkan ke Indonesia; kegagalan penyimpanan tetap tidak boleh dinyatakan berhasil atau dialihkan diam-diam ke memori.

### Hasil MySQL lokal aplikasi

- Percobaan pertama akses MySQL dibatasi sandbox; perintah diulang dengan izin eksekusi yang sesuai.
- Migrasi sempat berhenti karena nama indeks unik konflik bawaan terlalu panjang untuk MySQL. Diperbaiki menjadi `delivery_conflict_submission_unique`. Migrasi dibuat dapat dilanjutkan dari tabel yang sudah terbentuk, melengkapi indeks/foreign key dan melewati perubahan nullable yang sudah diterapkan. **Tidak menghapus tabel/data untuk mengulangnya.** Regresi kelanjutan migrasi dengan dokumen/stok yang sudah ada lulus.
- Migrasi `2026_12_22_172452_create_delivery_inventory_tables.php` dan `RolesAndPermissionsSeeder` kemudian berhasil diterapkan pada MySQL lokal aplikasi. Boost memverifikasi indeks unik dan kedua foreign key tabel konflik.
- Query read-only Boost setelah migrasi/seeder: **purchases=0, deliveries=0, reports=0, sales=0, permission Pengiriman/Tagihan=10**. Tidak ada transaksi contoh dimasukkan ke database usaha.

### Bukti browser tambahan

- Form persiapan produksi menyimpan draft, mempertahankan label lokasi/supir/truk/Mitra/produk saat dibuka untuk edit, memfokuskan `origin_id` pada pengiriman kosong, dan tidak overflow pada 390 px.
- Pemulihan owner dilakukan melalui konteks browser terpisah dari perangkat supir. Sinkronisasi laporan lama menghasilkan satu konflik yang dapat diperiksa owner, tanpa tagihan kedua.
- Pengembalian disimpan sebagai catatan dahulu; label gudang tersimpan tetap tampil sesudah reload. Setelah pengesahan owner, mutasi lokasi/Perjalanan sesuai jumlah, dan aksi pengembalian dikunci.
- Koreksi penerimaan lewat halaman produksi: catatan empat Isi direvisi menjadi lima dengan modal Rp525.000; batch lama Rp400.000 tetap histori, batch revisi menjadi sumber alokasi dan satu tagihan. UI jejak audit menampilkan pelaku/waktu/alasan serta nilai sebelum/sesudah.
- Perjalanan gabungan kedua diuji melalui halaman produksi: laporan diterima server sebelum penerimaan, owner mengoreksi penyerahan menjadi empat, lalu mengesahkan penerimaan lima melalui halaman Pembelian. Server otomatis membentuk tagihan **Rp600.000**, menyisakan **1 Isi + 4 Kosong** di Perjalanan; waktu penyerahan asli tidak berubah.
- Logout melalui menu aplikasi menghapus penanda akun aktif. Membuka shell secara offline setelah logout tidak memperlihatkan tugas akun sebelumnya; antrean per akun tetap tersimpan untuk pemiliknya.
- Mockup rekonsiliasi tambahan diuji pada ponsel: validasi/fokus, simulasi revisi dan label bahwa transaksi hanya simulasi, tanpa error JavaScript atau overflow pada pemuatan yang diperiksa.
- Artefak tangkapan layar audit berada di `.playwright-mcp` yang diabaikan Git. Database audit tetap `/tmp/enkos-delivery-browser-stage3.sqlite`, terpisah dari MySQL usaha.

### Artefak dan lingkungan kelanjutan

- FigCraft final tahap 3: **14 frame**, arsip native valid **134.330 byte**. Delapan frame awal dan enam wireframe pelengkap (persiapan, pemulihan, tagihan, ponsel, koreksi laporan dan revisi penerimaan). Frame pelengkap berupa wireframe editable; tidak diklaim sebagai pembandingan piksel seluruh halaman produksi.
- Fixture runnable tetap `resources/js/tests/fixtures/delivery-preview.html` + `.tsx`; ada persiapan, tabung+gas/penyimpanan, pemulihan, tagihan dan rekonsiliasi. Fixture tetap simulasi memori, bukan database usaha atau antrean produksi.
- Aplikasi lokal dan Vite dijalankan kembali pada port **8082** dan **5173**; halaman login aplikasi telah diperiksa. URL Pengiriman sudah diperoleh melalui Boost: `http://localhost:8082/deliveries`.
- Server audit sementara memakai port **8095** dan database SQLite di atas. Proses bisa berhenti lintas sesi; periksa sebelum menggunakannya. Fixture PHP audit memiliki pemeriksaan pembatas database `/tmp/enkos-delivery-browser-*` agar tidak berjalan pada database usaha.

### Audit akhir yang masih harus dilakukan

1. Pengguna mengaudit Owner/Kasir/Supir serta akses langsung terlarang, harga/jatuh tempo historis, FIFO, kondisi/keberadaan dan tidak ada double count.
2. **Android Chrome dan iPhone Safari nyata**: siapkan tugas dan halaman offline saat terhubung, putus jaringan, catat, tutup/buka aplikasi, sambungkan kembali; pastikan satu laporan/satu tagihan dan waktu sebenarnya tetap. Uji Chromium dengan viewport ponsel belum menggantikan audit ini. Sinkronisasi aplikasi tertutup tidak dijanjikan.
3. Audit perjalanan gabungan, penyerahan sebagian, pertukaran refill ukuran sama, pengembalian sebelum/sesudah pengesahan, pemulihan lalu sinkron perangkat lama, dan koreksi laporan/penerimaan yang belum diproses.
4. Audit modal kosong/batch perubahan kondisi berlabel belum dinilai, alokasi pembelian berikutnya mempertahankan NULL, modal batch asli tidak ditimpa dan modal penggantian gratis tetap sesuai sumber.
5. Simulasi konkurensi dua proses MySQL nyata belum dilakukan; jangan mengklaim telah diuji hanya karena penguncian transaksi dan indeks unik tersedia.
6. Sesudah audit pengguna, perbaiki temuan di lingkup tahap 3. Jika pengguna memerintahkan commit, baca ulang `app.version`, perbarui catatan rilis sesuai kelompok commit, dan ikuti arti nomor commit yang sudah disepakati. Jangan commit/push otomatis.


## Instruksi penutupan — commit tahap 3 dan MVS tahap 4

- Pengguna: **“commit dulu, audit akan saya lakukan diakhir. setelah commit lakukan MVS tanpa membuat desain di figcraft untuk tahap 4.”** Seluruh working tree tahap 3 diotorisasi untuk disimpan; tidak ada instruksi push atau perubahan versi. Audit tahap 2/3 tetap dikumpulkan di akhir, tidak menjadi gerbang kelanjutan.
- Klarifikasi terbaru: **“tahap 4 tanpa wireframe juga, langsung eksekusi ke kode tapi tetap bertanya dulu jika ada yang harus diputuskan.”** Tahap 4 langsung implementasi produksi, tanpa proses FigCraft/wireframe/mockup terpisah dan tanpa gerbang persetujuan visual baru. Tetap baca fakta repositori dan tanyakan keputusan bisnis penting yang belum jelas; jangan mengarang aturan.
- Satu kelompok commit tahap 3: dokumen/halaman Pengiriman, FIFO, tugas supir offline, transport/API, perjalanan gabungan, tagihan, pengembalian, pemulihan/koreksi dan jejak audit; integrasi Produk/Pembelian/izin; pengujian; artefak tahap 3 yang sudah dibuat; checkpoint dan catatan rilis. Ini tidak mencakup implementasi tahap 4.
- `app.version` dibaca ulang melalui Artisan sebelum commit: **0.1.0**. Catatan rilis versi tersebut diperbarui sesuai perubahan yang disimpan. Hash commit dicantumkan pada MVS setelah commit berhasil; gunakan `git log` untuk mencocokkan, jangan menuliskan hash rekaan pada commit yang sedang dibuat.
- Jangan mengulang pemeriksaan yang sudah selesai hanya untuk commit dokumentasi/catatan rilis. Hasil dan batas verifikasi tahap 3 pada checkpoint sebelumnya tetap berlaku; pemeriksaan staged diff dan whitespace dilakukan sebelum penyimpanan.

### Awal tahap 4 yang harus dibawa ke MVS

1. **Tahap 4 adalah Kasir, penggantian bocor pelanggan, dan koreksi**, bukan seluruh Keuangan/Cash Flow. Kas/rekening, pembayaran umum, utang/piutang, pinjaman dan laporan tetap tahap 5, kecuali dukungan minimum yang benar-benar diperlukan dan sudah disepakati.
2. Gunakan kembali dokumen/Tagihan tahap 3; jangan membuat tagihan kedua untuk penyerahan Pengiriman yang sudah diproses. Penjualan langsung harus mempunyai sumber/identitas sendiri; jangan menyamarkannya menjadi Pengiriman, Pembelian atau Saldo awal.
3. Aturan tetap: refill wajib menukar tabung ukuran sama sebanyak barang diterima; FIFO; harga aktif untuk transaksi baru dan harga historis tetap; ecer wajib lunas tanpa uang muka, boleh tanpa identitas; piutang hanya Mitra dengan jatuh tempo; status pembayaran dihitung otomatis; kasir tanpa harga satuan/modal/HPP/laba.
4. Penggantian bocor pelanggan gratis satu banding satu, wajib terkait transaksi asal dan pengesahan owner. Jumlah, kondisi, asal batch dan keberadaan stok harus tetap terpisah; jangan mengarang nilai modal/HPP yang belum dinilai.
5. Koreksi/pembatalan penjualan dan koreksi stok memerlukan owner dan jejak audit; dokumen disahkan tidak diedit biasa. Koreksi yang menyentuh barang/tagihan/pembayaran terproses belum otomatis tersedia dari tahap 3. Perjelas kasus bisnis tersebut pada tahap terkait.
6. Sebelum menulis bagian yang bergantung padanya, klarifikasi dukungan pembayaran minimum untuk ecer lunas, sumber kas/rekening serta hak kasir, batas transaksi/pengajuan penggantian bocor, dan akibat koreksi/pembatalan terhadap uang, tagihan dan stok. Jangan menganggap keputusan penilaian tabung/gas, HPP/laba final, saldo awal utang/piutang atau koreksi setelah pembayaran sudah selesai.
7. **Tidak membuat FigCraft maupun wireframe untuk tahap 4.** Langsung implementasi untuk aturan yang sudah jelas; pertanyaan hanya untuk keputusan yang memang belum ditentukan setelah menelusuri kode/plan. Pengguna belum meminta kode tahap 4 pada turn penutupan ini; keluaran setelah commit adalah MVS siap salin.

## Awal tahap 4 — pemeriksaan fakta dan klarifikasi bisnis

- Kelanjutan dari MVS: pengguna telah memerintahkan implementasi produksi tahap 4 tanpa FigCraft, wireframe, mockup terpisah, atau gerbang persetujuan visual/spesifikasi ulang. Keputusan bisnis yang belum ditentukan tetap wajib ditanyakan. Tidak ada izin commit/push tahap 4.
- Working tree pada awal pemeriksaan bersih; HEAD cocok dengan `34ba6b2`. Aturan utama dibaca ulang; `.codegraph` tersedia dan dipakai sebelum penelusuran kode, sedangkan `.ai/rules` tidak tersedia.
- Versi aktual diperiksa: Laravel 13.45.0, Inertia Laravel 3.8.0, Wayfinder 0.1.23, Fluent Validation 1.49.1, Spatie Permission 8.5.2 dan Pest 5.4.0. Versi frontend dirujuk dari `package.json` sebelum memilih API.
- CodeGraph dan schema read-only Boost mengonfirmasi bahwa `sales.delivery_report_id`, `partner_id`, dan `due_date` masih wajib; laporan memiliki indeks unik. `SaveDeliveryReport::process` membuat satu Sale ketika laporan diproses. Identitas ini harus dipertahankan untuk mencegah tagihan Pengiriman ganda.
- `DeliveryController::sales` membaca relasi laporan/Mitra/jatuh tempo tanpa kemungkinan NULL dan menampilkan status literal Belum Dibayar. Perluasan Sale untuk kasir harus sekaligus menjaga kompatibilitas query/serialisasi tersebut; perubahan nullable saja tidak cukup.
- Mutasi/alokasi `SaveDelivery` dan `SavePurchase` mengikat sumber dokumen masing-masing. Penjualan langsung, penggantian pelanggan, dan koreksi memerlukan identitas sumber sendiri; tidak boleh memakai dokumen palsu. FIFO yang ada berurutan tanggal penerimaan lalu ID batch, dan modal kosong hasil tukar tetap NULL.
- Komponen remote combobox, field, konfirmasi, layout, `useValibotForm`, dan pola kegagalan jaringan telah ditelusuri sebagai kandidat pemakaian ulang. Tidak perlu dependensi atau token baru. Seeder mempertahankan izin lama dan hanya memberikan izin baru sesuai default kelompok; tahap 4 harus mengikuti pola tersebut.
- Klarifikasi pertama diajukan: (1) dukungan minimum master kas/rekening dan pembayaran aktual saat penjualan ecer selesai, (2) pembatasan sumber uang per kasir atau akses seluruh sumber aktif, (3) satu atau beberapa lokasi stok per transaksi. Semua masih usulan, belum keputusan pengguna.
- Klarifikasi berikutnya tetap diperlukan sebelum bagian terkait: kelayakan harga pangkalan pada kasir dan identitas Mitra; batas kumulatif/frekuensi penggantian, kondisi fisik dan nilai sumber belum dinilai; akibat koreksi/pembatalan pada barang, tabung kosong, tagihan dan pembayaran.
- Belum mengubah kode produksi, schema, data usaha, dependensi atau artefak visual. Tidak menjalankan ulang tes tahap 1–3 karena belum ada perubahan perilaku. Implementasi yang bergantung pada keputusan pembayaran/lokasi menunggu jawaban; tidak menganggap waktu tunggu sebagai persetujuan.

## Tahap 4 — keputusan pengguna dan implementasi produksi

### Keputusan yang telah disetujui

- Dukungan minimum pembayaran masuk pada tahap 4: master kas/rekening dan pencatatan penerimaan uang aktual. Owner mengatur sumber yang boleh dipakai setiap kasir. Hak ini adalah memilih tempat pencatatan penerimaan, bukan login bank, transfer, atau melihat saldo keseluruhan.
- **Split pembayaran disetujui**: satu penjualan dapat dibayar melalui beberapa kas/rekening/metode secara bersamaan. Ecer wajib tepat lunas; split tersebut bukan cicilan. Satu penjualan langsung mengambil stok dari **satu lokasi**.
- Harga pangkalan pada kasir hanya untuk **Mitra aktif**. Harga ecer boleh tanpa identitas; memilih Mitra tidak memberi hak berutang pada harga ecer. Jatuh tempo wajib untuk penjualan Mitra yang belum lunas.
- Penggantian Bocor pelanggan boleh bertahap tanpa batas waktu; kumulatif tidak melebihi barang yang dibeli, dikurangi jumlah yang sudah diretur dan hak penggantian yang sudah dipakai. Wajib terkait rincian transaksi asal, gratis satu banding satu, tabung Bocor ukuran sama harus diterima, dan owner mengesahkan. Nilai tabung Bocor yang diterima tetap **NULL / belum dinilai** sampai tahap Keuangan.
- Enam aturan retur/koreksi disetujui: hanya owner dengan alasan/audit; retur sebagian atau seluruh sisa barang; harga transaksi asal tetap; stok mengikuti barang fisik yang diterima; retur refill wajib menyerahkan Kosong ukuran/jumlah sama kepada pelanggan; tagihan berkurang dan kelebihan pembayaran harus dikembalikan aktual. Owner boleh memilih kas/rekening pengembalian berbeda dari penerimaan asal, tetapi refund tetap terkait pembayaran asal. Kekurangan Kosong menahan seluruh pengesahan, bukan menghasilkan retur parsial tersembunyi.
- Kesalahan produk/jumlah/harga transaksi selesai ditangani dengan retur/pembatalan sesuai aktual lalu transaksi baru. Tidak membuka edit biasa untuk menimpa histori harga, tagihan, stok, atau uang.
- Koreksi stok hasil hitung fisik disetujui: owner mencatat aktual Isi/Kosong/Bocor per produk dan satu lokasi dengan alasan. Pengurangan memakai FIFO; tambahan menjadi batch baru **belum dinilai**. Histori lama tetap utuh dan Perjalanan tidak dihitung sebagai stok tersedia.

### Hasil produksi pada working tree — belum di-commit

- `CashAccountController`, CashAccount, FormRequest/Resource dan halaman `cash-accounts`: master kas/rekening aktif/nonaktif, pilihan pengguna melalui combobox remote, label tersimpan, serta pembatasan sumber penerimaan per akun kasir. Tidak memasukkan kas/rekening contoh ke database usaha.
- `SaleController`, `SaveCounterSale`, `SaveSalePayment`, `SaveSaleReturn`, `SaveCustomerReplacement`, `SaleInventory`: penjualan langsung terpisah dari Pengiriman, pemeriksaan total server, harga aktif/histori, FIFO, penerimaan Kosong belum dinilai, pembayaran aktual/split, penggantian dengan persetujuan, dan retur/refund dengan audit.
- Sale tetap menjadi identitas tagihan tunggal. `delivery_report_id` unik dipertahankan dan dibuat nullable untuk sumber kasir; Mitra/jatuh tempo boleh kosong hanya sesuai aturan alur baru. SaleLine/SaleAllocation menyimpan rincian serta sumber batch. Migrasi menyalin rincian tagihan Pengiriman lama tanpa membuat tagihan kedua, mengubah harga asal atau menggerakkan stok. Laporan Pengiriman baru langsung membuat snapshot tersebut.
- SalePayment dan rincian split terhubung mutasi uang bertanda positif/negatif. Status Belum Dibayar/Cicil/Lunas dihitung dari penerimaan aktual, refund, dan nilai tagihan setelah retur. Refund dialokasikan ke penerimaan asal; tampilan menggabungkan pecahan alokasi menjadi satu pengembalian aktual per sumber/metode. Penjualan dibatalkan seluruhnya diberi label tersendiri.
- **Asal batch setelah penggantian lalu retur dipertahankan**: alokasi barang asal ditandai sudah diganti; alokasi barang pengganti menjadi sumber aktif untuk retur berikutnya. Tidak menghidupkan kembali modal/batch barang asal yang sudah diganti. Bocor yang diterima tetap punya jejak sumber dan nilai NULL.
- `StockAdjustmentController` dan StockAdjustment: baca catatan stok, isi aktual, pengesahan owner dan histori sebelum/sesudah dengan pelaku/waktu/alasan. Pengesahan menolak catatan yang berubah sejak diperiksa dan retry identik tidak menggandakan mutasi. Koreksi berlaku untuk hitung fisik hari ini, terpisah dari dokumen Saldo awal/Pembelian/Pengiriman.
- Form produksi berada di `pages/counter-sales`, `pages/cash-accounts`, dan `pages/stock-adjustments`, dengan Valibot/useValibotForm, Inertia/Wayfinder, komponen lokal, token desain dan bahasa Indonesia. Tidak membuat FigCraft, wireframe, mockup terpisah, dependensi, token, atau dark mode baru.
- Menu Kasir dan Koreksi stok ditambahkan; Kas & rekening merupakan dukungan minimum di kelompok Keuangan. Tagihan pengiriman lama tetap tersedia, statusnya kini aktual dan memiliki tautan detail/pembayaran/penggantian/retur. Kasir tidak menerima harga satuan, modal, HPP atau laba pada DTO detail.
- Izin baru: `cash-accounts.manage`, `sales.payments.create`, `sales.create`, `sales.prices.view`, `sales.replacements.create`, `sales.replacements.approve`, `sales.returns.approve`, `stock.correct`. Default Owner/Super Admin seluruhnya; Kasir hanya penjualan, penerimaan pembayaran dan pengajuan penggantian; Admin/Finance/Supir tidak otomatis mendapat izin baru. Seeder mempertahankan konfigurasi/pencabutan lama. Matriks izin dan label Indonesia diperbarui secara eksplisit.
- Perlindungan master terkait penjualan/koreksi ditambahkan, termasuk larangan menghapus akun pelaku histori keuangan. Penguncian lokasi pada mutasi Pembelian/Pengiriman mendukung rekonsiliasi hitung fisik tanpa mengubah kontrak API/antrean offline supir. Ringkasan Produk membedakan sumber mutasi/batch baru dari Saldo awal.

### Penerapan lokal dan bukti pemeriksaan

- Ketiga migrasi tahap 4 dan RolesAndPermissionsSeeder berhasil diterapkan ke **MySQL lokal aplikasi**. Boost memverifikasi kolom/foreign key alokasi barang pengganti. Query read-only setelah penerapan: `sales=0`, `cash_accounts=0`, `cash_movements=0`, `stock_adjustments=0`. Tidak ada contoh transaksi usaha disisipkan.
- Migrasi tahap 4 belum pernah dibagikan/deploy sebelum pemeriksaan ini; perbaikan alokasi penggantian diselesaikan sebelum penerapan MySQL. Audit pertama tetap tersimpan terpisah di `/tmp/enkos-counter-browser-stage4.sqlite`; pemeriksaan versi final memakai database baru `/tmp/enkos-counter-browser-stage4-v2.sqlite`, tanpa menghapus database audit lama. Fixture `tests/Fixtures/counter-sales-browser.php` menolak database di luar pola `/tmp/enkos-counter-browser-*`.
- Tes migrasi membangun schema tahap 3 terpisah, membentuk tagihan Pengiriman lama, memperbarui harga aktif, lalu menjalankan migrasi tahap 4. Harga/identitas/alokasi tagihan asal tetap, jumlah mutasi dan saldo stok tidak berubah.
- Browser Chromium produksi: kasir menyelesaikan ecer Rp480.000 dengan split Rp100.000 tunai + Rp380.000 transfer; alokasi FIFO dua batch; hanya sumber uang yang diizinkan tersedia dan endpoint administrasi ditolak 403. DTO tidak memuat harga satuan. Pengajuan Bocor tidak langsung mengubah stok; owner mengesahkan dari konteks akun terpisah.
- Browser owner memproses retur satu refill Rp160.000 ke kas/rekening berbeda dari penerimaan, dengan satu Kosong diserahkan. Tagihan dan penerimaan neto menjadi Rp320.000, dan audit sebelum/sesudah terlihat. Pada versi final, penggantian tiga tabung lalu retur seluruh barang pengganti mengembalikan **batch pengganti**, menampilkan satu refund Rp480.000, serta mengubah tagihan/penerimaan menjadi nol.
- Browser juga mengesahkan hitung fisik Isi 100 → 99 dan Bocor 0 → 1; daftar audit menampilkan jumlah sebelum/sesudah, alasan, pelaku dan waktu. Form kas/rekening berhasil menyimpan pengguna yang diizinkan dan mempertahankan label setelah dibuka kembali.
- Validasi/fokus invalid diperiksa pada penjualan (`location_id`), master kas/rekening (`name`) dan penggantian (`replacement-quantity`). Pemeriksaan viewport 390 px menghasilkan `scrollWidth=innerWidth`; tata letak desktop juga diperiksa. Tidak ada `pageerror` pada alur final yang dipantau. Screenshot tersimpan di `.playwright-mcp` yang diabaikan Git.
- Aplikasi utama dijalankan di port 8082; URL Kasir diperoleh melalui Boost: `http://localhost:8082/counter-sales`. Smoke tanpa sesi diarahkan ke login. Server audit awal port 8096 dihentikan; server audit versi final memakai 8097. Proses bersifat sementara dan bisa berhenti lintas sesi.

### Batas dan kelanjutan

- Ini implementasi tahap 4 untuk audit akhir pengguna, bukan klaim audit pengguna sudah dilakukan. Android Chrome/iPhone Safari nyata dan konkurensi dua proses MySQL tetap belum diuji. Pemeriksaan browser Chromium tidak menggantikan keduanya.
- Dukungan uang tahap 4 terbatas pada penerimaan penjualan dan refund terkait. Saldo awal/rekonsiliasi kas-rekening, transfer, pembayaran umum dan alokasi lintas tagihan, utang/pembelian, pinjaman, prive, penilaian tabung/gas dan HPP/laba final, laporan serta Cash Flow tetap tahap 5. NULL tidak dianggap modal nol; mutasi uang tahap 4 tidak diklaim sebagai saldo awal atau saldo akhir terverifikasi.
- Tidak mengubah `app.version`, tidak memperbarui catatan rilis untuk commit yang belum diotorisasi, dan tidak commit/push. Tahap berikutnya adalah Keuangan setelah penutupan tahap 4; jangan mengulang desain atau tahap 1–3.

### Verifikasi penutupan tahap 4

- Suite backend final, sesudah seluruh perubahan produksi dan tes terakhir: **471 tes / 3.593 assertions lulus**. Mencakup tahap sebelumnya, izin baru, migrasi tagihan lama, rollback/idempotensi, redaksi data kasir, nominal split negatif, retur barang pengganti, perlindungan akun pelaku, dan landing izin koreksi stok mandiri.
- Suite frontend final: **406 tes / 57 berkas lulus**. `pnpm lint`, `pnpm run types:check`, format scoped, `vendor/bin/pint --dirty --format agent`, pemeriksaan token/ikon/fokus scoped, build, dan `git diff --check` lulus. Peringatan lama deprecation pnpm, ukuran chunk dan impor layout statis/dinamis tetap ada; tidak melakukan perapian di luar lingkup.
- Daftar Kasir/Tagihan memakai agregat tagihan dan penerimaan dalam query, bukan query tambahan per baris. Histori retur memuat pelaku melalui eager loading. Perubahan terakhir ini tercakup pada suite backend final tersebut.
- Boost memastikan delapan izin tahap 4 tersedia. Seluruh migrasi lokal berstatus Ran. Browser aplikasi utama tanpa sesi mengarah ke login; data audit hanya ada pada SQLite terpisah.
- **Implementasi dan pemeriksaan tahap 4 selesai untuk diserahkan ke audit akhir pengguna**, dengan batas perangkat nyata/konkurensi yang telah disebutkan. Tidak ada commit/push. Owner perlu membuat kas/rekening nyata dan menentukan kasir yang diizinkan sebelum ecer dapat dilunasi melalui aplikasi. Tahap 5 belum dikerjakan.

## Instruksi penutupan — commit tahap 4 dan MVS untuk agent baru

- Pengguna memerintahkan **commit tahap 4**, kemudian MVS lengkap untuk pindah ke agent lain. Seluruh perubahan terkait tahap 4, pengujian, fixture audit terisolasi, catatan rilis dan checkpoint diotorisasi sebagai satu commit. Tidak ada instruksi push atau perubahan versi.
- Instruksi terbaru: **audit seluruh tahap dimulai setelah tahap 5 selesai diimplementasikan**. Audit pengguna tahap sebelumnya tidak menjadi gerbang kelanjutan. Pengujian teknis tetap dilakukan selama implementasi.
- Tahap 5 juga **langsung ke kode produksi tanpa FigCraft, wireframe atau mockup terpisah**, mengikuti komponen/token aplikasi. Tidak meminta ulang persetujuan visual/spesifikasi yang telah ditiadakan. Keputusan bisnis finansial penting yang masih terbuka tetap ditanyakan sebelum bagian yang bergantung padanya; pekerjaan independen yang jelas dilanjutkan.
- Prompt MVS lengkap tersedia di `docs/plans/20261222-mvs-tahap-5-keuangan.md`. Agent baru harus mulai dari fakta ledger/kasir tahap 4, mempertahankan kontrak Pengiriman/offline, dan menghindari pembayaran/tagihan atau saldo yang dihitung ganda.
- Topik tahap 5 yang belum diputuskan mencakup saldo awal/cutoff dan saldo negatif; dasar tagihan supplier aktual versus modal batch/penggantian gratis; penilaian tabung/gas/NULL dan pembulatan HPP; saldo awal utang/piutang/pinjaman; akses Finance/operasi uang umum; koreksi pencatatan uang yang berbeda dari refund aktual; serta kategori/laporan minimum. Jangan menebak jawabannya atau mengulang pertanyaan yang sudah disepakati.
- Pernyataan sebelumnya tentang menghentikan perluasan pekerjaan karena limit pengguna telah dikoreksi: tidak ada daftar implementasi tahap 4 konkret yang sengaja dibatalkan karena limit. Verifikasi final yang berjalan tetap ditunggu hingga lulus, kemudian dicatat. Jangan menciptakan backlog tersembunyi dari kalimat yang sudah dikoreksi tersebut.
- `app.version` dibaca ulang melalui Artisan: **0.1.0**. Catatan rilis versi tersebut dibaca dan diperbarui dalam Bahasa Indonesia. Tidak mengubah versi atau menjalankan ulang suite yang sudah lulus untuk perubahan dokumentasi/catatan rilis ini; staged diff/whitespace diperiksa sebelum commit.
- Commit yang menambahkan MVS tersebut adalah commit tahap 4; hash tepat dicantumkan pada pesan penutupan dan dapat ditemukan melalui Git. Jangan commit/push tahap 5 otomatis.


## Tahap 5 — keputusan bisnis dan implementasi Keuangan/Cash Flow aktual

### Otorisasi dan batas

- Kelanjutan dari `docs/plans/20261222-mvs-tahap-5-keuangan.md` dan HEAD `4189f034c1d94db1d324e36c2b04b3b6e51e03c3`; working tree awal bersih. Aturan utama/skill terkait, versi paket, schema dan sumber kode ditelusuri. `.ai/rules` tidak tersedia. Tidak membuat FigCraft, wireframe, mockup, dependensi atau token baru, tidak mengulang implementasi tahap 1–4.
- Pengguna mengotorisasi implementasi langsung; gerbang visual/spesifikasi ulang tidak diterapkan. Semua keputusan finansial berikut diperoleh dari jawaban pengguna sesi ini. Tidak ada izin commit/push.
- **HPP/laba ditunda secara eksplisit oleh pengguna.** Prioritas tahap ini Cash Flow aktual; modal tabung/gas serta sumber NULL tetap dipertahankan. Laporan tidak mengklaim laba bersih atau penilaian stok final.

### Keputusan pengguna sesi tahap 5

- Owner memasukkan/mengesahkan hasil rekonsiliasi saldo nyata per kas/rekening pada **awal tanggal cutoff yang dipilih saat mulai penggunaan**. Mutasi sebelum cutoff tetap histori, tetapi tidak ditambahkan lagi ke saldo hasil rekonsiliasi tersebut. Koreksi saldo awal wajib alasan dan histori. **Saldo negatif diizinkan dengan peringatan**.
- Tagihan Pertamina **manual oleh owner**, terpisah dari modal batch dan tanpa integrasi langsung ke Pertamina. Nomor/tanggal/jatuh tempo, nominal aktual, pembelian terkait dan bukti opsional dicatat manual. Tidak menghitung utang dengan menjumlahkan modal penggantian gratis. Selisih penerimaan tidak diam-diam mengubah nominal tagihan.
- Izin baru default **Owner/Super Admin saja**. Finance tidak otomatis mendapat akses; owner dapat memberi izin terpisah melalui peran. Pembayaran supplier tetap memakai izin owner khusus; akses sumber penerimaan kasir dari tahap 4 dipertahankan.
- Kategori awal: Operasional, Perjalanan, Bonus supir, Biaya transfer; owner dapat menambah kategori biaya. Prive terpisah dari biaya. Transfer internal tidak termasuk arus uang eksternal gabungan, biaya transfer tetap keluar. Pinjaman tanpa bunga dipisah pokok diberikan/diterima dan pengembaliannya.
- Laporan minimum disepakati: saldo per sumber/gabungan, buku kas masuk-keluar, piutang Mitra, utang supplier, pinjaman dan Cash Flow aktual; rentang tanggal dan pilihan bulan.
- Saldo awal utang/piutang/pinjaman diisi manual owner dengan pihak, tanggal cutoff, nominal, jatuh tempo bila ada, catatan/bukti rekonsiliasi opsional. Tidak mengimpor angka rekap historis sebagai saldo sah.
- Koreksi akun/tanggal/metode/alokasi/nominal wajib alasan, pengendalian versi dan audit sebelum/sesudah. Tidak membuat refund fiktif. Pembayaran terkait retur/refund ditahan dari koreksi umum. Koreksi/pembatalan tidak boleh merusak pengembalian pinjaman yang sudah bergantung pada pokok atau kewajiban ecer tetap lunas.
- Klarifikasi tambahan disetujui: owner boleh **membatalkan pencatatan uang yang ternyata tidak pernah bergerak**, dengan alasan/audit dan syarat ketergantungan di atas. Pembatalan pencatatan berbeda dari refund aktual; dokumen tetap dapat ditemukan sebagai Dibatalkan.

### Hasil kode produksi

- `SaveSalePayment` diperluas untuk satu penerimaan/split beberapa sumber ke beberapa Sale Mitra yang sama. Total alokasi wajib tepat sama dengan uang diterima, tiap tagihan unik dan tidak berlebih; tanggal sejak penyerahan dan akses sumber kasir diperiksa. Header penerimaan tetap satu, pecahan ledger adalah alokasi, bukan uang tambahan.
- `Sale::received`, agregat daftar, detail dan refund menggunakan mutasi aktif saja. Refund mengambil penerimaan asal per **rincian pembayaran dan Sale**, sehingga pengembalian satu tagihan tidak mengambil hak penerimaan tagihan lain dalam pembayaran bersama. Histori/sumber stok/FIFO/harga/offline supir tidak ditulis ulang.
- `FinanceObligation`, `FinanceTransaction`, `SaveFinance`, `CorrectSalePayment`, `VoidFinance` dan `FinanceReport` menangani tagihan manual, saldo awal utang/piutang/pinjaman, pembayaran/pencairan/pengembalian, biaya/prive/transfer, koreksi dan laporan. Tagihan atau perjanjian sendiri tidak memengaruhi uang; pinjaman baru memengaruhi uang saat pokok aktual dicatat. Pembayaran/pengembalian dibatasi sisa dan tanggal; kronologi pinjaman tidak boleh menghasilkan pokok tersedia negatif.
- Rekonsiliasi kas berada di `cash_openings` dengan revisi immutable dan pemeriksaan versi terbaru. Sumber yang belum direkonsiliasi menampilkan Belum direkonsiliasi; saldo gabungan tidak diklaim lengkap sebelum seluruh sumber memiliki dasar saldo pada akhir periode. Saldo negatif diberi badge.
- Identitas ledger umum memakai FK transaksi keuangan sendiri dengan `sale_id` nullable, bukan Sale palsu. Transfer membuat dua sisi seimbang dan biaya tersendiri. Koreksi/pembatalan menandai mutasi lama `superseded_at`, menyimpan dokumen/audit dan menghitung hanya versi aktif; tidak menambahkan refund semu.
- Bukti PDF/JPG/PNG maksimal 10 MB disimpan privat, diakses dengan izin Keuangan, dan identitas isi bukti ikut pemeriksaan idempotensi. Pengguna/master yang mempunyai histori keuangan dilindungi dari penghapusan.
- Halaman produksi: **Pembayaran Mitra**, **Keuangan & Cash Flow**, pencatatan/detail/koreksi serta **Dokumen aktif dan dibatalkan**. Input memakai Valibot/useValibotForm dan FormRequest Fluent Validation, combobox remote berpaginasi/retry, Wayfinder, token dan komponen aplikasi. Periode laporan tetap dipertahankan saat buku kas dicari/dipaginasi. Pesan kegagalan koneksi combobox dinormalisasi ke Bahasa Indonesia.
- Sembilan izin: `finance.view`, `finance.openings.manage`, `finance.master.manage`, `finance.expenses.create`, `finance.private.create`, `finance.transfers.create`, `finance.obligations.manage`, `finance.suppliers.pay`, `finance.correct`. Seeder memperluas hanya izin baru/default yang sesuai dan menjaga pencabutan lama.

### Migrasi dan data usaha

Tiga migrasi baru sudah diterapkan ke MySQL lokal; migrasi tahap 1–4 tidak diedit:

1. `2026_12_22_195536_extend_sale_payments_for_partner_allocations.php`
2. `2026_12_22_195754_create_finance_records_tables.php`
3. `2026_12_22_202918_add_voided_at_to_financial_documents.php`

- RolesAndPermissionsSeeder sudah dijalankan. Boost memverifikasi Owner/Super Admin masing-masing memiliki sembilan izin keuangan; Admin/Finance/Kasir/Supir masing-masing nol izin baru secara default.
- Query read-only setelah penerapan: sales=0, cash_accounts=0, cash_movements=0, finance_transactions=0, finance_obligations=0, cash_openings=0. Tidak memasukkan transaksi contoh ke database usaha dan tidak menjalankan reset/fresh database usaha.
- Semua contoh browser berada di SQLite `/tmp/enkos-finance-browser-stage5.sqlite`, fixture `tests/Fixtures/finance-browser.php` dengan guard koneksi/path. Server audit port 8099; proses sementara dapat berhenti. Fixture ini tidak boleh digunakan pada koneksi usaha.

### Verifikasi aktual sesi ini

- Suite backend penuh final: **497 tes / 3.841 assertions lulus**. Tes terarah setelah penambahan tampilan rincian audit: **13 tes / 125 assertions lulus**. Pengujian mencakup upgrade schema tahap 4 tanpa mengganti identitas/nominal penerimaan, alokasi lintas tagihan, akses, deduplikasi, rollback, refund per tagihan, cutoff/revisi/saldo negatif, utang terpisah dari uang, pokok/pengembalian pinjaman, bukti privat, koreksi dan pembatalan tanpa refund fiktif serta penolakan ketergantungan.
- Suite frontend penuh: **416 tes / 58 berkas lulus**, laporan `/tmp/enkos-stage5-frontend-final.json`. Tidak melemahkan atau menghapus tes lama. Matriks izin lama diperbarui untuk default baru yang disepakati.
- Typecheck, lint, format scoped, Pint, pemeriksaan token/ikon/fokus scoped dan whitespace lulus. Build produksi lulus dengan peringatan lama ukuran chunk/impor layout statis-dinamis dan deprecation konfigurasi pnpm; tidak melakukan perapian di luar lingkup untuk peringatan tersebut.
- Browser Chromium produksi: saldo awal Rp1.000.000 tunai + Rp500.000 bank; transfer Rp200.000 + biaya Rp2.500 menghasilkan saldo gabungan Rp1.497.500 dan Cash Flow hanya biaya Rp2.500. Tagihan supplier Rp400.000 tidak mengubah uang; pembayaran Rp100.000 menyisakan utang Rp300.000 dan mengurangi uang Rp100.000.
- Browser menerima Rp250.000 ke dua tagihan Mitra (Rp100.000 + Rp150.000), kemudian mengoreksi menjadi Rp240.000 ke rekening berbeda (Rp100.000 + Rp140.000) dengan audit sebelum/sesudah, tanpa refund baru. Pembatalan pencatatan penerimaan memulihkan piutang, tidak membuat refund, dan dokumen tetap tampil Dibatalkan.
- Kasir: halaman pembayaran Mitra 200, halaman keuangan 403. Finance tanpa izin tambahan: halaman keuangan 403. Pemilihan sumber menggunakan izin penerimaan yang sudah ada.
- Fokus invalid saldo awal berada pada `account_id`; pengujian putus koneksi combobox menampilkan kegagalan/retry dan pilihan dapat dimuat kembali. Tampilan desktop 1440 px dan mobile 390 px diperiksa; laporan/form keuangan/pembayaran Mitra tidak menghasilkan overflow dokumen. Screenshot di `.playwright-mcp/finance-stage5-*` (diabaikan Git).
- Kegagalan halaman buku kas berisi data yang ditemukan saat browser diperbaiki melalui normalisasi Resource dan ditambahkan tes regresi. Percobaan validasi gagal/simulasi jaringan bukan bukti kegagalan yang masih terbuka pada alur final.

### Awal audit lintas tahap dan batas yang tetap terbuka

- Implementasi tahap 5 sesuai cakupan Cash Flow aktual selesai; audit lintas tahap mulai diperiksa **sesudah** implementasi. Pemeriksaan awal memastikan Sale/tagihan tetap tunggal, uang umum tidak menyamar sebagai penjualan, versi lama tidak dihitung ulang, refund tetap terkait alokasi asal, transfer tidak menjadi pendapatan, dan default izin Finance tidak bertambah diam-diam. Suite penuh menguji regresi integrasi; tidak mengulang seluruh demo/offline tahap 1–4 yang tidak berubah.
- **Audit pengguna belum dilakukan/dinyatakan diterima.** Dua panduan demo yang muncul sebagai file untracked di `docs/scenario/` dipertahankan sebagai pekerjaan lain, tidak diubah atau diklaim sudah dipraktikkan.
- Android Chrome/iPhone Safari pada perangkat nyata dan simulasi dua proses MySQL nyata untuk stok/uang masih terbuka. Viewport Chromium/tes SQLite bukan pengganti kedua pemeriksaan tersebut.
- Saldo awal usaha nyata, utang/piutang/pinjaman hasil rekonsiliasi dan bukti dari owner belum diisi pada database usaha. Nol transaksi bukan bukti saldo fisik/bank nol. HPP/laba final tetap menunggu kebijakan penilaian yang disepakati, bukan dihitung nol.
- Tidak mengubah dependensi, token desain, `app.version`, atau catatan rilis untuk commit yang belum diotorisasi. **Tidak commit atau push.** Checkpoint ini menjadi dasar audit/kelanjutan; hasil di atas adalah eksekusi sesi tahap 5, terpisah dari hasil tahap 4 di histori sebelumnya.


## Jeda atas instruksi pengguna — lanjut hanya setelah “LTS”

- Pengguna meminta seluruh pekerjaan dihentikan karena laptop akan dimatikan. **Jangan melanjutkan pekerjaan sampai pengguna memberikan prompt `LTS`.**
- Implementasi tahap 5 Cash Flow aktual dan verifikasi yang dicatat di atas sudah selesai; tidak ada commit/push. Build produksi terakhir lulus. Browser versi akhir memverifikasi pesan kegagalan koneksi combobox dalam Bahasa Indonesia, retry berhasil, dan detail keuangan pada 390 px tidak overflow.
- Pekerjaan berikut saat `LTS`: baca ulang aturan wajib dan checkpoint terakhir, periksa working tree/proses aktual tanpa mengulang implementasi, kemudian lanjutkan audit lintas tahap yang baru dimulai. Audit pengguna, perangkat Android Chrome/iPhone Safari nyata, serta konkurensi dua proses MySQL masih terbuka. HPP/laba tetap ditunda sesuai keputusan pengguna, bukan otomatis menjadi pekerjaan berizin untuk dinilai sendiri.
- Database contoh `/tmp/enkos-finance-browser-stage5.sqlite` dan screenshot `.playwright-mcp/finance-stage5-*` adalah artefak sementara; periksa keberadaannya sesudah laptop hidup kembali. Jangan menganggap server audit 8099 tetap berjalan atau memasukkan fixture ke database usaha.
- Pertahankan seluruh perubahan working tree, termasuk file lain di `docs/scenario/`. Tidak ada perintah reset/fresh, commit, push atau pembersihan file.

## Kelanjutan LTS — audit teknis 24 Desember 2026

- Pengguna memberikan `LTS`; jeda di atas berakhir. Aturan wajib, status Git, versi paket dan checkpoint dibaca ulang. Implementasi tahap 5 dipertahankan; kelanjutan ini berfokus pada audit dan perbaikan integritas, bukan mengulang tahap 1–4. Tidak ada perubahan kebijakan bisnis, dependensi, token desain atau kontrak offline.
- Audit menggunakan **dua proses PHP dengan koneksi MySQL terpisah**, isolasi `REPEATABLE READ` seperti database usaha. Proses pertama menahan transaksi nyata; proses kedua mencapai penguncian terkait sebelum transaksi pertama di-commit. Tes memakai database baru bernama acak `enkos_audit_*`, bukan `enkos_new`. Database audit dipertahankan; tidak menjalankan drop/reset/fresh pada database usaha.
- Empat cacat berhasil direproduksi dengan tes gagal sebelum perbaikan: pembayaran supplier bersamaan melewati sisa utang; koreksi alokasi memakai saldo penerimaan lama; pembatalan penerimaan menghapus efek refund aktual yang baru selesai; serta rekonsiliasi saldo awal dengan versi lama menimpa saldo awal yang baru disahkan.
- Penyebabnya pembacaan snapshot sebelum menunggu kunci induk. Keputusan saldo/utang/refund kini membaca baris terbaru dengan penguncian setelah kunci induk diperoleh. Agregat read-only pada daftar tetap tersedia. Pemeriksaan revisi menjaga koreksi yang sudah kehilangan versi asal; dokumen dan mutasi lama tetap tersimpan.
- Dua cacat harga juga direproduksi: checkout menerima total lama dan keberangkatan Pengiriman membekukan harga lama setelah perubahan harga bersamaan selesai. Membatasi eager load `latestOfMany` dengan kunci saja tidak menyelesaikan masalah snapshot pada subquery agregat MySQL. Pemilihan harga terbaru kini memakai query tanpa agregat turunan, dibaca berkelompok dengan kunci setelah produk dikunci. Harga historis transaksi tetap tidak berubah.
- Ditemukan pula koreksi pembayaran dengan nominal string angka yang sah dapat membuat potongan nol dan benturan `event_key`. Perbandingan batas alokasi dinormalisasi menjadi integer; tes HTTP regresi ditambahkan.
- Tes MySQL berada di `tests/FinanceMysqlTest.php`, dijalankan eksplisit melalui `php artisan test --compact tests/FinanceMysqlTest.php`. Berkas ini terpisah dari suite Feature SQLite bawaan agar pemeriksaan biasa tidak mensyaratkan hak membuat database MySQL. Worker `tests/Fixtures/finance-concurrency-worker.php` membatasi nama database pada pola audit. Tes lama tidak dihapus, dilemahkan atau dilewati.
- Hasil MySQL final: **7 tes / 24 assertions lulus**. Tujuh skenario mencakup empat konflik uang di atas, perebutan tabung terakhir oleh dua Kasir (hanya satu Sale dan satu penerimaan), serta dua konflik harga. Tes harga terarah sebelumnya juga lulus **2 tes / 9 assertions** setelah perbaikan query. Pint dan `git diff --check` lulus.
- Hasil suite backend penuh sesi 24 Desember: **498 tes / 3.845 assertions lulus** melalui `php artisan test --compact`, sesudah seluruh perbaikan. Tes terarah sebelumnya untuk Keuangan/Pembayaran/Kasir lulus **46 tes / 371 assertions**. Suite MySQL di atas dijalankan terpisah dan tidak termasuk angka 498. Frontend/build/browser tidak dijalankan ulang karena kelanjutan ini hanya mengubah backend, tes dan checkpoint; angka frontend/browser di bagian sebelumnya adalah hasil sesi 22 Desember, bukan eksekusi baru.
- Query read-only database usaha setelah pengujian: `enkos_new`, sales=0, cash_movements=0, finance_transactions=0, cash_openings=0. Tidak memasukkan contoh transaksi atau saldo fisik perkiraan.
- **Batas audit tetap eksplisit:** penerimaan pengguna dan Android Chrome/iPhone Safari pada perangkat nyata belum dilakukan. Tes konkurensi ini mencakup tujuh skenario uang/stok/harga yang disebutkan, bukan klaim semua kemungkinan jadwal transaksi MySQL telah diuji. HPP/laba tetap menunggu keputusan penilaian; saldo usaha nyata tetap memerlukan rekonsiliasi owner. File pengguna di `docs/scenario/` tidak diubah. Tidak commit/push.

## Otorisasi commit dan urutan audit pengguna — 24 Desember 2026

- Pengguna kemudian memerintahkan **commit terlebih dahulu**, dilanjutkan daftar langkah audit tahap 1–5, dengan praktik dimulai dari **tahap 1**. Otorisasi ini menggantikan larangan commit otomatis untuk perubahan tahap 5 yang sudah diselesaikan; tidak mengotorisasi push. Dua panduan untracked di `docs/scenario/` tetap di luar commit ini.
- `app.version` dibaca ulang: **0.1.0**. Catatan rilis versi tersebut dibaca dan diperbarui untuk fitur Keuangan, perbaikan konkurensi dan pengujian yang benar-benar disertakan. Tidak mengubah versi atau mengulang tes yang sudah lulus hanya untuk perubahan catatan rilis/checkpoint.
- Urutan audit manual: **(1)** Produk/empat harga/saldo awal/batch/akses; **(2)** Pembelian/FIFO/surat jalan/penerimaan/selisih; **(3)** Pengiriman/harga terkunci/penyerahan/tagihan/pengembalian/offline; **(4)** Kasir/split pembayaran/penggantian Bocor/retur/refund/koreksi stok; **(5)** Rekonsiliasi uang/cutoff/utang/piutang/pinjaman/biaya/prive/transfer/koreksi/laporan/akses Finance.
- Praktik tahap 1 memakai lingkungan audit terpisah dan identitas contoh unik; tidak menghapus atau mereset data usaha. Tanggal mengikuti tanggal aplikasi. Mulai dengan Owner dan pembanding Kasir, satu gudang audit, empat harga, serta stok awal contoh 5 Isi, 20 Kosong dan 1 Bocor; modal total masing-masing Rp2.000.000, Rp6.000.000 dan Rp300.000. Simpan draf sebelum pengesahan untuk membuktikan draf belum mengubah stok; sesudah pengesahan periksa stok/batch/mutasi, penguncian dokumen dan tidak ada penggandaan saat refresh.
- Periksa validasi, pencarian/filter, tampilan ponsel, kerahasiaan harga/modal Kasir, serta histori harga pada tahap 1. Catat nomor langkah, isian, hasil aktual/harapan dan bukti setiap temuan; tahap 2 menunggu hasil praktik tahap 1. Checklist ini adalah instruksi praktik, **bukan klaim audit pengguna sudah dijalankan atau diterima**.
