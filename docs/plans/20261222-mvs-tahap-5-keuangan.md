# Prompt MVS — serah terima tahap 5 Keuangan dan Cash Flow

Anda melanjutkan pengembangan proyek Laravel Enkos sebagai system analyst sekaligus senior Laravel developer. Ini prompt kelanjutan untuk agent baru. Jangan mengulang diskusi, desain, implementasi, atau pemeriksaan yang telah selesai. Baca fakta repositori dan checkpoint sebelum bertanya.

## Proyek dan sumber kebenaran

- Proyek: `/home/rochmadnf/Projects/laravel/enkos`.
- Plan/checkpoint utama: `docs/plans/20261222-105837-produk-stok-transaksi-cash-flow.md`. Baca bagian keputusan bisnis dan checkpoint terakhir; bagian lama bertanda belum selesai adalah histori dan dapat digantikan checkpoint yang lebih baru.
- Baca `AGENTS.md`, `AGENT_RULES.md`, `FEATURE_WORKFLOW.md` pada awal tugas. Baca `DESIGN.md` sebelum JSX/CSS/Tailwind. Periksa aturan scoped bila tersedia.
- `.codegraph` tersedia: gunakan CodeGraph lebih dahulu untuk mencari/memahami kode. `.ai/rules` terakhir tidak tersedia; periksa ulang.
- Cocokkan Git sebelum bekerja. Commit tahap 4 adalah commit yang menambahkan berkas MVS ini, berjudul `feat: add cashier payments customer replacements and stock corrections`. Hash tepatnya dapat dibaca tanpa menebak:
  `git log --diff-filter=A --format='%H %s' -- docs/plans/20261222-mvs-tahap-5-keuangan.md`
- Commit tahap 3: `34ba6b26332125d201e1d48f14f36be9bcd6041d` — `feat: add deliveries driver offline workflow and sales invoices`.
- Commit sebelumnya: `2b75f52` checkpoint pembelian/pengiriman; `96e4fa6` pembelian/penerimaan; `3dba90d` mockup pembelian; `1605539` checkpoint Produk; `6112abc` Produk/harga/saldo awal; `99e367a` mockup Produk; `995a4df` konfigurasi FigCraft. Jangan mengulang commit tersebut.

## Instruksi terbaru pengguna — mengatasi workflow visual lama

Pengguna memerintahkan:

> “commit dulu. audit semuanya akan kita mulai setelah tahap 5 selesai diimpolementasikan. MVS tanpa pembuatan figcraft dan wireframe, langsung implementasi koding dan MVS ini buat untuk agent lain karena saya akan pindah ke agent lain untuk melanjutkan, jadi buat prompt MVS nya lengkap agar agent baru tidak perlu dijelaskan dari awal lagi.”

Artinya:

1. Tahap 4 telah diotorisasi untuk commit; pekerjaan berikutnya adalah **tahap 5**. Konfirmasi hash/status dari Git, bukan mengulang implementasi atau commit tahap 4.
2. **TAHAP 5 LANGSUNG KE KODE PRODUKSI. JANGAN membuat FigCraft, wireframe, atau mockup terpisah.** Pengguna sudah meniadakan gerbang persetujuan visual/spesifikasi ulang. Tetap ikuti desain, token, layout dan komponen aplikasi.
3. **Audit pengguna seluruh tahap dimulai setelah tahap 5 selesai diimplementasikan.** Jangan menunggu audit pengguna tahap 2/3/4 untuk melanjutkan. Pengujian teknis dan pemeriksaan mandiri tetap diperlukan selama implementasi.
4. Tetap tanyakan keputusan bisnis penting yang belum disepakati sebelum mengerjakan bagian yang bergantung padanya. Ajukan kelompok kecil, terarah, dengan usulan yang dijelaskan. Lanjutkan pekerjaan independen yang sudah jelas saat menunggu. Diam atau waktu berlalu bukan persetujuan.
5. Jangan mengarang kebijakan modal, saldo awal, hak Finance, tagihan supplier, atau koreksi uang. Keputusan rutin teknis mengikuti konvensi; tidak memerlukan persetujuan ulang.
6. Izin melanjutkan bukan izin perubahan dependensi/token, tindakan destruktif, commit berikutnya, atau push. **Jangan commit/push tahap 5 otomatis.**
7. Serah terima ke agent lain ini bukan perintah menjalankan sub-agent. Jangan memakai sub-agent kecuali diminta eksplisit atau diwajibkan instruksi/skill yang berlaku.
8. Jangan berhenti untuk menawarkan kelanjutan yang sudah diizinkan. Jangan memotong implementasi yang disepakati karena perkiraan kuota pengguna. Laporkan bagian selesai, pemeriksaan aktual, batas dan hambatan dengan tepat.
9. Tidak ada daftar implementasi tahap 4 yang sengaja ditinggalkan karena limit 5 jam. Kalimat agent sebelumnya tentang “menghentikan perluasan pekerjaan tambahan” sudah dikoreksi sebagai kalimat tidak akurat. Jangan memperlakukannya sebagai backlog tersembunyi. Batas yang memang diketahui adalah audit pengguna, perangkat nyata dan konkurensi MySQL; tahap 5 memang belum dikerjakan.

## Urutan tahap — jangan tertukar

1. Produk, harga, stok/batch, saldo awal: selesai.
2. Pembelian Pertamina, surat jalan, penerimaan: selesai dan di-commit.
3. Pengiriman Mitra, supir/mobile/offline, pengembalian: terintegrasi dan di-commit.
4. Kasir, pembayaran minimum penjualan, penggantian Bocor pelanggan, retur/refund dan koreksi stok: selesai diimplementasikan/diperiksa dan di-commit pada penutupan ini.
5. **Tugas berikutnya: kas/rekening dan saldo terverifikasi, pembayaran umum, utang/piutang, pinjaman, laporan dan Cash Flow, serta penilaian/HPP sesuai keputusan bisnis yang masih terbuka.**

Audit akhir belum dilakukan pengguna. Jangan menyatakan pengguna telah menerima hasil audit. Jangan membuat ulang Produk, Pembelian, Pengiriman, offline supir, atau Kasir.

## Kesepakatan kerja dan konvensi wajib

- Aktifkan skill domain yang relevan dari katalog/`.agents/skills`: Laravel, Inertia React, Tailwind, Fluent Validation, permission, Wayfinder dan testing. Baca referensi skill yang relevan sebelum mengubah domain tersebut.
- Preferensikan Laravel Boost untuk schema, query read-only, dokumentasi versi paket, URL aplikasi dan browser logs. Jangan memakai tinker untuk menggantikan query read-only atau tes yang sudah memadai. Abaikan browser log lama.
- Periksa versi paket terpasang sebelum memakai API. Versi terakhir diperiksa: PHP 8.4; Laravel 13.45.0; Inertia Laravel 3.8.0; Wayfinder 0.1.23; Fluent Validation 1.49.1; Spatie Permission 8.5.2; Pest 5.4.0. Frontend: React 19, Inertia 3, Tailwind 4, Base UI 1, Valibot 1; baca `package.json`/versi aktual, jangan mengasumsikan API versi lain.
- Semua formulir input memakai Valibot dan shared `useValibotForm`; pencarian/filter termasuk request tertunda divalidasi sebelum dikirim. Server memakai FormRequest, `HasFluentRules`, dan `FluentRule`.
- Label, atribut validasi, placeholder, tooltip, notifikasi dan pesan pengguna dalam Bahasa Indonesia, termasuk wildcard/perbandingan lintas field. Field/rute/permission teknis tetap namanya.
- Pertahankan data saat gagal, error dekat field, fokus invalid pertama, `noValidate`, pencegahan submit ganda, akses keyboard dan target sentuh.
- Data master dari database memakai combobox remote dengan pencarian, paginasi, loading, empty, error/retry dan label tersimpan. Pilihan tetap sedikit memakai kontrol sederhana; pilihan tetap lebih banyak memakai pencarian lokal.
- Gunakan layout/sidebar/header, komponen lokal `@/components/ui`, Hugeicons, serta Wayfinder. Base UI memakai `render`/`nativeButton`, tidak `asChild`.
- Tidak ada dark mode. Tidak menambah warna hardcoded, default palette, token atau dependensi tanpa izin. Jangan menimpa komponen customized melalui shadcn overwrite/apply.
- Semua tes frontend dan fixture frontend berada di `resources/js/tests`. Jangan memindahkan atau melemahkan tes lama.
- Uji perilaku berubah dan kegagalan penting, akses langsung, idempotensi, rollback dan integritas uang/stok. Gunakan database audit terpisah untuk contoh/browser, bukan database usaha.
- Bila PHP berubah, jalankan `vendor/bin/pint --dirty --format agent`. Gunakan skrip lint/typecheck/build yang benar-benar ada di `package.json`.
- Jangan mengulang pemeriksaan yang sudah selesai tanpa perubahan, kegagalan atau ketidakpastian baru. Jangan mengklaim tes pernah dijalankan pada sesi baru hanya karena hasil sesi sebelumnya ada di MVS.
- Perbarui plan utama dengan keputusan, implementasi, verifikasi aktual, batas audit dan kelanjutan. Jangan reset, menghapus, menimpa, atau merapikan pekerjaan lain.
- Bila eksplisit berada dalam Plan Mode, hanya eksplorasi/perencanaan; prompt ini sendiri meminta implementasi, bukan Plan Mode.

## Aturan commit berikutnya

Jangan commit atau push otomatis. Jika diminta, periksa working tree dan tampilkan usulan bernomor bila relevan. Arti perintah:

- `commit`: seluruh poin yang diajukan.
- `commit 1,3`: poin 1 dan 3.
- `commit 1-3`: rentang 1 sampai 3.
- `commit o-3`: hanya poin 3.
- `commit x-3`: seluruhnya kecuali poin 3.

Sebelum SETIAP commit, termasuk dokumentasi: baca `php artisan config:show app.version`, lalu baca/perbarui `resources/releases/{versi}.md` dalam Bahasa Indonesia dan sertakan pada commit terkait. Versi terakhir saat commit tahap 4 adalah **0.1.0**, tetapi wajib dibaca ulang. Jangan menaikkan versi sendiri. Tidak ada push pada penutupan tahap 4.

## Konteks usaha dan sumber yang sudah dianalisis

Usaha jual beli Bright Gas dan refill, supplier Pertamina. Aplikasi dimulai dengan pencatatan baru; stok/saldo awal berasal dari rekonsiliasi manual, bukan impor seluruh histori.

Sumber yang telah dipelajari seluruh sheet/kolom/rumus/pivot/referensi grafiknya:

- `/home/rochmadnf/Sites/laravel/stp-gas`
- `/home/rochmadnf/Downloads/STP/surat_jalan.pdf`
- `TRANSPORTASI BOOK 2024.xlsx`
- `GUDANG BAHONSUAI 2024.xlsx`
- `contoh_rekap_bulan.xlsx`
- `contoh_cf.jpeg`

Temuan ada di plan. Jangan mengulang analisis semua sumber tanpa kebutuhan baru. Angka manual bukan otomatis saldo awal sah; ada masalah rentang rumus, pencarian modal berdasarkan nama produk dan perbedaan ringkasan. Rekap historis tidak boleh disebut laba bersih terverifikasi.

## Keputusan bisnis lintas tahap yang tetap berlaku

### Produk, harga, modal dan stok

- BG/LPG berarti tabung + gas; refill dibedakan. Ukuran dinamis, kg positif, menerima koma/titik desimal.
- FIFO untuk pengeluaran stok. Modal mengikuti sumber penerimaan/batch; satu surat jalan dapat bermodal berbeda.
- Owner memasukkan modal sesuai tagihan supplier; pajak rinci belum dihitung pada versi pertama. Biaya perjalanan/bonus supir terpisah dari modal barang.
- Modal barang Isi yang digunakan sudah mencakup tabung dan gas. Jangan menambahkan lagi modal tabung asal pada refill berbayar.
- Saran modal mengikuti barang Isi terakhir dan boleh diubah owner. Jumlah/modal Isi, Kosong, Bocor dipisahkan. Modal Bocor dari penerimaan dibakukan manual owner, tidak dibagi rata dari modal gabungan.
- Harga jual terpusat: `refill_base`, `refill_retail`, `full_base`, `full_retail`. Transaksi baru memakai harga aktif; harga penerimaan batch hanya histori. Harga/jatuh tempo Pengiriman dikunci saat keberangkatan disahkan; transaksi lama mempertahankan harga asal. Tidak membuat harga jual rata-rata.
- Ringkasan Isi, Kosong, Bocor, Perjalanan. Kondisi fisik dan keberadaan terpisah; Perjalanan tidak sekaligus tersedia di lokasi.
- Refill wajib menerima tabung kosong ukuran sama sebanyak barang yang diserahkan, tidak boleh kurang. Penggantian Bocor gratis satu banding satu.
- Contoh supplier: 180 Kosong + 1 Bocor = 181 target Isi; refill baru berbayar hanya 180. Satu penggantian gratis mempertahankan sumber/modal. Jangan menambahkan modal sumber itu sekali lagi sebagai pembayaran supplier baru.
- Petugas/kasir mencatat, owner mengesahkan operasi yang memerlukan pengesahan. Dokumen disahkan tidak dibuka lewat edit biasa. Transfer penyimpanan ke gudang tetap diperlukan; pemakaian pribadi/internal belum dibutuhkan.
- Alokasi ditampilkan sebagai `Batch Stok (nomor_batch): N pcs`. Kasir melihat total tagihan dan nomor/jumlah batch, tanpa harga satuan, modal, HPP, laba. Keuangan sensitif berdasarkan permission, default owner.
- Modal/HPP Kosong hasil tukar dan batch perubahan kondisi/tambahan tertentu tetap **NULL / belum dinilai**. NULL bukan modal nol. Jangan membawa seluruh modal Isi menjadi modal tabung Kosong atau mengklaim HPP/laba final sebelum dasar penilaian disepakati.
- Histori modal batch lama tidak ditimpa. Penggantian supplier gratis mempertahankan modal sumber termasuk pembulatan yang sudah dialokasikan ke rincian lain. Revisi penerimaan yang disepakati hanya stok belum terproses; kasus lain memakai alur khusus, bukan membuka dokumen lama.

### Pembelian, perjalanan dan dokumen

- Satu pesanan pembelian = satu perjalanan, tidak split. Bisa refill, penggantian Bocor gratis, tambahan tabung+gas.
- Nomor surat: klasifikasi/nomor/STP/bulan_romawi/tahun. Owner mengelola klasifikasi. Terbit saat keberangkatan disahkan, urutan per klasifikasi reset bulanan; 01.01–99.99 sebanyak 9.801 nomor, sesudah 01.99 menjadi 02.01. Nomor terbit/batal tidak digunakan ulang; habis berhenti sampai bulan berikutnya.
- Surat operasional/cetak tidak menserialisasikan harga/modal, termasuk respons owner. Surat digunakan berangkat/kembali.
- Aktual Pertamina dicatat sesuai kondisi sebenarnya. Stok aktual dapat disahkan walau tindak lanjut selisih belum selesai; owner menyelesaikan tindak lanjut sebelum perjalanan ditutup. Tidak ada penerimaan susulan pada surat sama. Satu kedatangan boleh beberapa lokasi internal.
- Pangkalan memakai master Mitra. Penyerahan Mitra membentuk penjualan/tagihan saat diproses server; penyerahan gudang adalah penyimpanan, bukan penjualan. Penyerahan sebagian hanya menagih jumlah diterima. Sisa hanya kembali ke gudang, tidak dialihkan ke Mitra lain.
- Supir akun pribadi terhubung Pegawai, hanya tugas sendiri/data operasional; **supir tidak menerima atau mencatat pembayaran**. Pengembalian dicatat petugas lalu disahkan owner sebelum tersedia.
- Perjalanan gabungan Pertamina → beberapa Mitra → sisa gudang menampung laporan sebelum penerimaan disahkan. Setelah pengesahan, server memproses laporan/tagihan otomatis tanpa double count dan mempertahankan waktu penyerahan sebenarnya.
- Jika aktual kurang dari laporan: penerimaan aktual tetap sah; laporan belum tercukupi menjadi konflik tanpa tagihan. Owner merekonsiliasi melalui koreksi khusus dengan alasan/audit. Revisi penerimaan menyimpan modal lama dan membuat batch revisi; hanya barang belum diproses.

### Offline supir yang sudah selesai

- Wajib sejak versi pertama, sasaran Android Chrome/iPhone Safari. Persiapan, pengesahan dan keuangan tetap online.
- IndexedDB per UUID akun menyimpan tugas/laporan. Sinkron ketika aplikasi terbuka/dibuka kembali dan terhubung. Tidak menjanjikan sinkron saat aplikasi tertutup pada semua browser.
- Deduplikasi perangkat/server/lintas perangkat, ID submission stabil, satu laporan per tugas/tujuan. Nama penerima dan catatan menjadi bukti; tanpa foto/tanda tangan.
- Owner boleh memulihkan laporan perangkat hilang berdasarkan konfirmasi dengan alasan/pelaku/waktu. Perangkat lama menjadi konflik, tidak membuat tagihan kedua atau menimpa pemulihan.
- Jangan menulis ulang modul offline. Cache service worker hanya shell generik/aset publik, tidak halaman keuangan/respons akun. Logout/pergantian akun mengunci akses lokal tanpa menghapus antrean pemilik.

### Penjualan, pembayaran minimum dan koreksi tahap 4

- Kasir menyelesaikan penjualan biasa langsung. Satu transaksi mengambil dari satu lokasi non-Truk.
- Harga pangkalan hanya Mitra aktif. Ecer wajib lunas, boleh tanpa identitas, termasuk ketika memilih Mitra. Piutang hanya Mitra. Tidak ada uang muka sebelum penyerahan; pembayaran saat/setelah penyerahan. Jatuh tempo wajib jika belum lunas.
- Split pembayaran disetujui: beberapa kas/rekening/metode pada satu penjualan; masing-masing nominal aktual dicatat, ecer tepat lunas. Metode terpisah dari status. Status otomatis Belum Dibayar/Cicil/Lunas; pembatalan penuh diberi label tersendiri.
- Owner mengelola kas/rekening aktif dan daftar kasir yang boleh mencatat penerimaan ke sumber itu. Ini pembatasan pilihan pencatatan, bukan akses login bank, transfer, atau saldo keseluruhan. Jangan menanyakan ulang kesepakatan ini.
- Penggantian Bocor pelanggan terkait rincian transaksi asal, bertahap tanpa batas waktu, kumulatif dibatasi jumlah dibeli dikurangi retur/hak terpakai. Owner mengesahkan setelah menerima Bocor ukuran sama tepat satu banding satu. Bocor diterima belum dinilai. Pengajuan saja tidak memengaruhi stok.
- Retur/pembatalan sebagian/penuh disahkan owner dengan alasan/audit. Harga asal tetap. Isi layak jual kembali menjadi Isi; Bocor kembali menjadi batch belum dinilai. Retur refill wajib menyerahkan Kosong ukuran/jumlah sama kepada pelanggan; jika Kosong tidak cukup seluruh aksi ditahan/rollback.
- Nilai retur mengurangi tagihan. Kelebihan penerimaan setelah pengurangan wajib direfund aktual. Owner boleh memakai kas/rekening pengembalian berbeda yang aktif; refund terhubung penerimaan asal. Contoh: tagihan Rp1 juta, diterima Rp600 ribu, retur Rp500 ribu → tagihan Rp500 ribu dan refund Rp100 ribu.
- Koreksi produk/jumlah/harga setelah selesai memakai retur/pembatalan sesuai aktual dan transaksi baru. Jangan menimpa transaksi lama. Penggantian lalu retur memakai sumber **batch barang pengganti**, bukan menghidupkan lagi batch asal yang sudah diganti.
- Koreksi stok fisik: owner mencatat aktual Isi/Kosong/Bocor per produk/lokasi dengan alasan, FIFO untuk selisih kurang, batch baru belum dinilai untuk selisih lebih. Menolak snapshot stok yang berubah sejak diperiksa. Stok Perjalanan tidak ikut hitung tersedia.

### Keuangan tahap 5 yang telah disepakati secara bisnis

- Saldo per kas/rekening serta total gabungan. Utang/piutang terpisah dari saldo tersedia. Saldo berubah saat pembayaran aktual, bukan hanya pesanan atau tagihan.
- Transfer antar kas/rekening bukan pendapatan/biaya; biaya transfer terpisah.
- Satu pembayaran boleh dialokasikan ke beberapa tagihan **Mitra yang sama**, nominal alokasi dipilih kasir/owner. Ini keputusan bisnis; alokasi lintas tagihan **belum diimplementasikan** tahap 4.
- Pembayaran pembelian hanya owner: nominal, tanggal, kas/rekening sumber; bukti opsional. Status otomatis Sudah Dibayar / Bayar Sebagian / Belum Dibayar. Pembayaran pembelian **belum dibuat**.
- Pinjaman antarperusahaan: perusahaan, arah diberikan/diterima, pokok dan pengembalian; tanpa bunga dahulu. Prive berbeda dari biaya operasional.
- Saldo/penilaian awal harus direkonsiliasi manual, bukan diambil begitu saja dari angka spreadsheet historis.

## Fakta arsitektur tahap 1–3 untuk dipertahankan

- Tahap 1: `ProductController`, `OpeningStockController`, Product/ProductPrice/OpeningStock/OpeningStockEntry, StockBatch/StockBalance/StockMovement, `SaveOpeningStock`; migrasi `2026_12_22_113310_create_product_inventory_tables.php`. Produk/harga/stok/saldo awal multi-batch, pengesahan atomik/idempoten, histori dan proteksi master sudah ada.
- Tahap 2: `PurchaseController`, Purchase/PurchaseLine/PurchaseAllocation/PurchaseReceiptEntry/LetterClassification, `SavePurchase`, `SavePurchaseReceipt`; migrasi `2026_12_22_131358_create_purchase_inventory_tables.php`. FIFO/transit/nomor surat/penerimaan modal per kondisi/tindak lanjut/penutupan, submission retry dan surat tanpa finansial sudah ada.
- Permission Pembelian: `purchases.view`, `create`, `update`, `receipts.update`, `approve`, `capital.view`, `close`, `classifications.manage` memakai prefix lengkap `purchases.`. Owner/Super Admin seluruhnya, Kasir empat operasi awal; Admin/Finance tidak otomatis mendapat izin fitur baru.
- Tahap 3: `DeliveryController`, `DeliveryOfflineController`; Delivery/DeliveryStop/DeliveryLine/DeliveryAllocation/DeliveryReport/DeliveryCorrection/Sale; `SaveDelivery`, `SaveDeliveryReport`, `SaveDeliveryReturn`, `CorrectDelivery`; migrasi `2026_12_22_172452_create_delivery_inventory_tables.php`.
- Route/menu `/deliveries`, `/driver/tasks`, `/driver/tasks/data`, `/driver/tasks/{delivery}/reports`, `/sales`, `/driver/offline`, `/delivery-worker.js`, serta aksi pengesahan/pengembalian/pemulihan/koreksi. Periksa `route:list` untuk parameter tepat.
- Permission Pengiriman: `deliveries.correct`, `view`, `create`, `update`, `approve`, `returns.update`, `recover`, `tasks`, `prices.view` dan `sales.view`. Supir hanya tugas sendiri; Kasir view/create/update/returns dan sales.view. Seeder menjaga izin/pencabutan lama.
- Frontend produksi `resources/js/pages/purchases/`, `deliveries/`, schemas purchase/delivery. Offline: `lib/delivery-offline.ts`, `delivery-session.ts`, `delivery-time.ts`, `delivery-transport.ts`, `delivery-offline-app.tsx`, `delivery-worker.js`, `views/delivery-offline.blade.php`.
- Modal kondisi StockBatch dan PurchaseAllocation.capital dapat NULL. `SavePurchase::portion` menjaga alokasi rupiah/pembulatan sumber; jangan menggantinya dengan pembagian float atau meratakan modal.
- Artefak FigCraft/fixture tahap 1–3 dipertahankan di `docs/mockups` dan `resources/js/tests/fixtures`; tahap 4 tidak memiliki artefak FigCraft/wireframe baru. Tidak perlu memodifikasi artefak lama untuk tahap 5.

## Fakta arsitektur tahap 4 — landasan langsung tahap 5

File utama:

- Controllers: `CashAccountController`, `SaleController`, `StockAdjustmentController`.
- Support: `SaleInventory`, `SaveCounterSale`, `SaveSalePayment`, `SaveSaleReturn`, `SaveCustomerReplacement`.
- Models di `app/Models/MasterData`: CashAccount, Sale, SaleLine, SaleAllocation, SalePayment, SaleReturn, CustomerReplacement, StockAdjustment.
- FormRequests: SaveCashAccountRequest, SaveCounterSaleRequest, SaveSalePaymentRequest, SaveSaleReturnRequest, SaveCustomerReplacementRequest, ApproveCustomerReplacementRequest, SaleOptionsRequest, SaveStockAdjustmentRequest, StockAdjustmentBalanceRequest.
- CashAccountResource dan factory CashAccount tersedia.
- Frontend: `resources/js/pages/cash-accounts/`, `counter-sales/` (index/form/show/components/types/payment-form/replacement-form/return-form), `stock-adjustments/`.
- Schemas: `cash-account.ts`, `counter-sale.ts`, `stock-adjustment.ts`.
- Tes: `CashAccountTest`, `CounterSaleTest`, `SaleMigrationTest`, `StockAdjustmentTest`; matriks `UserAccessTest` diperbarui. Frontend: `resources/js/tests/schemas/counter-sale.test.ts`.

Migrasi yang **sudah diterapkan ke MySQL lokal**, jangan diedit ulang setelah commit:

1. `2026_12_22_183650_create_cash_accounts_tables.php`
2. `2026_12_22_184437_extend_sales_for_cashier_and_customer_adjustments.php`
3. `2026_12_22_185732_create_stock_adjustments_table.php`

Kontrak data penting — telusuri CodeGraph/schema sebelum memilih perluasan:

- `cash_accounts`: uuid, name unik, type `cash`/`bank`, is_active, timestamps. Pivot `cash_account_user` menyimpan sumber yang boleh dipilih kasir. **Belum ada saldo awal terverifikasi atau saldo global pada UI ini.** Tidak ada integrasi bank langsung.
- `sales`: tetap identitas tagihan tunggal. `delivery_report_id` nullable tetapi unik; `partner_id` dan `due_date` nullable sesuai alur ecer. Ada channel `delivery`/`counter`, price_tier, submission_id unik, location_id, created_by, note, request_payload. Jangan membuat Sale kedua untuk laporan Pengiriman lama.
- `sale_lines`: snapshot nama/ukuran/jenis/jumlah/harga unit/product_price_id, relasi opsional delivery_line_id, returned/replaced kumulatif. `sale_allocations`: sumber batch, quantity, returned, replaced, purpose `sale`/`replacement`, customer_replacement_id. Retur hanya menggunakan alokasi aktif yang belum diretur/diganti.
- `sale_payments`: **masih satu sale_id wajib per pembayaran**, submission_id unik, paid_date, request_payload, created_by. `sale_payment_entries`: sale_payment_id, cash_account_id, method `cash`/`transfer`, amount positif. UI mendukung split beberapa sumber untuk satu tagihan; belum satu penerimaan ke beberapa tagihan.
- `cash_movements`: event_key unik, cash_account_id, **sale_id saat ini wajib**, sale_payment_entry_id opsional, sale_return_id opsional, method, amount bertanda, occurred_date, created_by/timestamps. Positif penerimaan, negatif refund. Refund tetap mereferensikan rincian pembayaran asal walaupun sumber uang keluar berbeda.
- **Jangan menyamarkan pembayaran supplier, saldo awal, transfer, pinjaman atau biaya umum sebagai Sale palsu untuk memenuhi FK `cash_movements.sale_id`.** Perluas sumber/identitas ledger secara tepat dengan migrasi baru, pertahankan histori dan idempotensi uang tahap 4.
- `Sale::netTotal()` = tagihan awal minus nilai retur. `received()` saat ini menjumlahkan mutasi uang Sale terkait; `paymentStatus()`/`syncPaymentStatus()` memakai nilai tersebut. `withFinancialTotals` menyediakan agregat untuk daftar. Perluasan ledger/alokasi tahap 5 wajib mempertahankan makna penerimaan/refund per tagihan; jangan sampai biaya/transfer atau alokasi lintas tagihan dihitung dua kali.
- `sale_returns`, `sale_return_lines`, `customer_replacements` menyimpan alasan/data permintaan/audit/pelaku/waktu serta sumber penggantian. Uang dikembalikan sesuai kelebihan penerimaan, bukan otomatis seluruh nilai retur jika masih ada piutang.
- `stock_adjustments` menyimpan before/after/request_payload, alasan/pelaku/waktu. StockMovement/StockBatch memiliki FK Sale, SaleReturn, CustomerReplacement dan StockAdjustment. Identitas sumber terpisah; tidak menyamar sebagai saldo awal/Pembelian/Pengiriman.
- ProductController menampilkan sumber batch/mutasi baru; UserController/DeleteMasterData melindungi pelaku/master yang memiliki histori. Penguncian lokasi pada mutasi Pembelian/Pengiriman mendukung koreksi stok. Tidak mengubah kontrak offline supir.
- `SaveDeliveryReport` membuat canonical SaleLine/SaleAllocation saat tagihan terbentuk. Migrasi tahap 4 menyalin tagihan lama tanpa mengubah harga, ID, alokasi, mutasi atau saldo. `SaleMigrationTest` memverifikasi upgrade schema tahap 3 meski harga aktif sudah berbeda.
- Route `/counter-sales` untuk Kasir, `/cash-accounts` untuk master sumber uang, `/stock-adjustments` untuk koreksi; `/sales` tetap Tagihan pengiriman dengan status aktual dan tautan detail/pembayaran. Gunakan `route:list` dan Wayfinder untuk nama/detail parameter.
- Delapan izin baru: `cash-accounts.manage`, `sales.payments.create`, `sales.create`, `sales.prices.view`, `sales.replacements.create`, `sales.replacements.approve`, `sales.returns.approve`, `stock.correct`. Default Owner/Super Admin semuanya; Kasir create/payments/replacements.create. Admin/Finance/Supir tidak otomatis mendapat izin baru. Kasir tetap memiliki sales.view dari tahap 3.

## Keputusan tahap 5 yang MASIH perlu diklarifikasi

Pelajari fakta/schema/plan terlebih dahulu, lalu tanyakan bagian yang belum jelas dalam kelompok kecil. Jangan mengulang keputusan yang telah disepakati di atas. Topik berikut belum boleh dijadikan asumsi implementasi:

1. **Saldo awal kas/rekening dan tanggal mulai/cutoff.** Siapa memasukkan/mengesahkan hasil rekonsiliasi, bagaimana memperlakukan mutasi penjualan yang sudah tercatat sebelum cutoff, apakah sumber boleh bersaldo negatif, dan bagaimana koreksi saldo awal dicatat. Nol neto ledger tahap 4 bukan bukti saldo bank/tunai benar-benar nol.
2. **Dasar tagihan/utang pembelian aktual.** Kapan nilai tagihan supplier ditetapkan, nilai rencana versus aktual, serta akibat selisih penerimaan. PurchaseLine.capital dan modal batch bukan otomatis grand total utang supplier. Penggantian gratis membawa modal sumber lama; menjumlahkan seluruh modal penerimaan dapat salah menagih penggantian gratis. Klarifikasi sebelum membuat hutang/pembayaran supplier; telusuri SavePurchase/SavePurchaseReceipt.
3. **Penilaian tabung/gas dan HPP.** Dasar membagi modal gabungan Isi, menilai Kosong/Bocor hasil tukar/retur/penggantian/surplus, penanganan modal NULL, tanggal berlaku dan batas revisi setelah barang diproses, serta pembulatan rupiah final. Jangan menganggap seluruh modal Isi menjadi modal Kosong, atau menambahkan lagi modal tabung asal untuk refill berbayar. Bagian Cash Flow aktual dapat dikerjakan independen dari HPP sambil menunggu keputusan penilaian.
4. **Saldo awal utang/piutang/pinjaman.** Identitas Mitra/perusahaan/supplier, tanggal, jatuh tempo dan bukti hasil rekonsiliasi; jangan mengimpor rekap historis sebagai saldo sah secara otomatis.
5. **Akses Finance dan operasi uang umum.** Tentukan siapa boleh melihat saldo/HPP/laba, mencatat biaya/prive/transfer/pinjaman dan mengesahkan/koreksinya. Pembayaran supplier tetap hanya owner sesuai keputusan sebelumnya. Hak kasir memilih sumber penerimaan sudah disepakati dan tidak perlu ditanyakan ulang.
6. **Koreksi pencatatan pembayaran/ledger umum.** Bedakan pembetulan salah akun/tanggal/metode/alokasi dari refund uang yang benar-benar keluar. Tahap 4 sudah mencakup retur/refund aktual; belum otomatis menyepakati semua pembalikan atau koreksi pembayaran umum. Usulkan alur owner dengan alasan dan audit yang mempertahankan histori serta tidak membuat pergerakan uang semu.
7. **Kategori dan laporan minimum.** Sepakati biaya operasional, perjalanan/bonus supir, prive, transfer/biaya transfer dan pinjaman; format/periodisasi laporan saldo, kas masuk/keluar, utang/piutang, pinjaman dan Cash Flow yang benar-benar dibutuhkan. Gunakan temuan contoh laporan pada plan; jangan menganalisis ulang seluruh spreadsheet tanpa alasan.

Poin yang sudah jelas boleh langsung diimplementasikan setelah penelusuran fakta. Jangan menjadikan seluruh daftar di atas sebagai gerbang berhenti total. Jangan meminta persetujuan FigCraft/wireframe/visual atau final specification ulang yang sudah ditiadakan pengguna.

## Verifikasi terakhir yang SUDAH dilakukan — jangan diklaim sebagai eksekusi baru

Sesudah seluruh kode tahap 4, termasuk regresi sumber batch pengganti dan agregat daftar:

- **Backend penuh: 471 tes / 3.593 assertions lulus.**
- **Frontend penuh: 406 tes / 57 berkas lulus.**
- `pnpm lint`, `pnpm run types:check`, format scoped, Pint, pemeriksaan token/ikon/fokus scoped, build, dan `git diff --check` lulus.
- Build memiliki peringatan lama deprecation pnpm, ukuran chunk, serta impor layout statis/dinamis. Jangan merapikan di luar lingkup hanya untuk menghilangkannya.
- Browser Chromium nyata: checkout ecer Rp480.000, split Rp100.000 tunai + Rp380.000 transfer, FIFO dua batch; Kasir tidak menerima harga satuan; sumber uang di luar izin tidak ditawarkan dan administrasi ditolak 403.
- Pengajuan Bocor menunggu owner; owner mengesahkan dari konteks akun terpisah. Retur satu refill Rp160.000 disertai satu Kosong dan refund dari sumber berbeda menghasilkan tagihan/penerimaan neto Rp320.000 dengan audit.
- Versi final: penggantian tiga tabung lalu retur seluruh barang pengganti menggunakan batch pengganti, menampilkan satu refund Rp480.000, tagihan/penerimaan menjadi nol. Tes regresi memastikan batch asal yang sudah diganti tidak hidup lagi.
- Hitung fisik Isi 100→99 dan Bocor 0→1 berhasil melalui UI; before/after/alasan/pelaku/waktu tampil. Master kas/rekening mempertahankan label pengguna setelah simpan/edit.
- Fokus invalid diperiksa pada `location_id`, `name`, `replacement-quantity`. Desktop dan viewport 390 px diperiksa tanpa overflow pada alur tersebut; tidak ada pageerror pada alur final yang dipantau.
- Fitur offline tahap 3 sebelumnya diuji reload offline nyata, tutup/buka tab, sinkron otomatis, deduplikasi, pemulihan dan konflik perangkat lama, logout/pergantian akun, perjalanan gabungan dan koreksi waktu. Jangan menjalankannya ulang seluruhnya tanpa perubahan terkait atau ketidakpastian baru.

Batas tetap terbuka dan dikumpulkan untuk audit setelah tahap 5:

- Audit menyeluruh oleh pengguna belum dilakukan.
- Belum Android Chrome/iPhone Safari pada perangkat nyata. Viewport Chromium bukan bukti kompatibilitas Safari.
- Belum simulasi dua proses MySQL nyata untuk transaksi Pengiriman/Kasir/uang; transaksi DB/unique index dan tes SQLite bukan penggantinya.
- HPP/laba final dan saldo uang terverifikasi belum tersedia sampai keputusan/implementasi tahap 5.

## Database dan lingkungan terakhir

- MySQL lokal aplikasi bernama `enkos_new` berdasarkan schema Boost. Jangan menganggap konfigurasinya tetap; baca konfigurasi bila perlu tanpa membocorkan rahasia.
- Seluruh migrasi tahap 1–4 sudah diterapkan; RolesAndPermissionsSeeder sudah dijalankan. **Jangan migrate:fresh/reset database usaha.** Gunakan migrasi baru yang menjaga data.
- Query read-only terakhir setelah penerapan tahap 4: sales=0, cash_accounts=0, cash_movements=0, stock_adjustments=0; sebelum penerapan purchases=0 dan deliveries=0. Itu hasil terakhir, bukan janji data tidak berubah sesudahnya. Tidak ada transaksi contoh dimasukkan ke database usaha.
- Delapan permission tahap 4 diverifikasi tersedia. Owner harus memasukkan sumber uang nyata dan memberi akses kasir sebelum ecer dapat selesai.
- Aplikasi utama terakhir dijalankan pada port **8082**, dengan aset build. URL Kasir dari Boost: `http://localhost:8082/counter-sales`; tanpa sesi diarahkan ke login. Gunakan Boost lagi sebelum membagikan URL pada sesi baru.
- Server audit final terakhir port **8097**, SQLite `/tmp/enkos-counter-browser-stage4-v2.sqlite`. Audit awal `/tmp/enkos-counter-browser-stage4.sqlite` tetap disimpan; server awal 8096 dihentikan. Fixture: `tests/Fixtures/counter-sales-browser.php`, dengan guard path database audit.
- Audit tahap 3: `/tmp/enkos-delivery-browser-stage3.sqlite`, fixture `delivery-browser.php` dan `delivery-combined-browser.php`, server lama 8095. Vite lama pernah port5173, tetapi tahap 4 terakhir menggunakan build; jangan menganggap proses Vite masih ada.
- Screenshot audit di `.playwright-mcp` diabaikan Git. Proses, database /tmp dan screenshot bisa tidak bertahan lintas sesi. Periksa sebelum dipakai; jangan merekayasa hasil verifikasi bila artefak tidak tersedia.
- Tidak mengubah dependensi, token desain atau app.version pada tahap 4. Catatan rilis 0.1.0 diperbarui pada commit penutupan. Tidak ada push.

## Tugas awal agent baru — langsung lanjut tahap 5

1. Baca aturan, MVS dan bagian terakhir plan; periksa Git/status/hash/versi paket serta schema melalui alat yang sesuai.
2. Telusuri CashAccount, ledger tahap 4, Sale/payment/refund/allocation, Purchase/receipt/capital dan proteksi izin sebelum memilih arsitektur Keuangan. Gunakan data/histori yang sudah ada; jangan membuat jalur uang atau tagihan paralel yang menggandakan efek.
3. Mulai klarifikasi kecil pada keputusan finansial yang belum ditentukan, terutama saldo awal/cutoff, dasar utang supplier, serta penilaian/HPP; kerjakan bagian independen yang jelas selama menunggu.
4. Implementasikan tahap 5 langsung pada kode produksi tanpa FigCraft/wireframe/mockup dan tanpa menunggu audit pengguna tahap sebelumnya. Integrasikan pembayaran umum, alokasi beberapa tagihan Mitra yang sama, pembayaran supplier owner, kas/rekening/transfer/biaya/prive, pinjaman dan laporan sesuai keputusan yang benar-benar disepakati.
5. Pertahankan total penjualan/harga historis, FIFO/asal batch, NULL belum dinilai, sumber modal penggantian dan pembulatan, serta dokumen/audit immutable. Jangan mengubah kontrak offline supir tanpa kebutuhan langsung.
6. Uji sesuai perubahan, termasuk akses, saldo/utang/piutang terpisah, idempotensi, rollback, alokasi tidak lebih dari pembayaran/tagihan, sumber/tujuan transfer dan biaya, refund/koreksi, serta laporan tanpa double count. Browser memakai database audit terpisah.
7. Perbarui checkpoint dengan hasil aktual dan batas. Setelah tahap 5 selesai, mulai audit menyeluruh sesuai instruksi pengguna; jangan mengklaim audit pengguna/perangkat sudah selesai hanya karena tes mandiri lulus.
8. Jangan commit atau push pekerjaan berikutnya otomatis.

**LANGSUNG LANJUTKAN TAHAP 5 DARI CHECKPOINT INI. TANPA FIGCRAFT ATAU WIREFRAME. TANYAKAN HANYA KEPUTUSAN BISNIS PENTING YANG BELUM DITENTUKAN.**
