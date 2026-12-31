# RobotSim

Simulator robot Sumo dan Soccer 1 vs 1 dan 2 vs 2 di browser. Gunakan Node.js 22.12+ dan browser dengan WebGL 2.

Pilih Sumo (`#tanding`) atau Soccer (`#soccer`). Soccer memakai satu periode tiga menit, dengan 1–4 pemain lokal atau online. Buka [Soccer](https://robotsim-arena.vercel.app/#soccer), pilih format, buat room dan bagikan kode sebelum mulai. Slot kosong diisi bot. P1 memakai WASD dan Spasi, P2 memakai panah dan Enter, P3 IJKL dan U, P4 TFGH dan R. Pemain online memakai kendali P1 di perangkat masing-masing. Gunakan kotak pada stik atau Tendang di HP. Robot membelakangi bola saat mulai, jadi putar lebih dulu. Lihat [PRD](PRD.md) untuk aturan dan batas model fisika.

```sh
npm ci
npm run dev
```

Buka alamat localhost dari Vite. Jalankan `npm test` untuk menguji fisika, bot dan kontrol. Gunakan `npm run build` lalu `npm run preview` untuk memeriksa versi produksi.

## Mulai cepat

- [Main di RobotSim](https://robotsim-arena.vercel.app/) tanpa akun. Buka **Panduan** untuk kendali dasar, **Kendali → Respons belok & tampilan** untuk kalibrasi, dan **Profil** untuk riwayat atau cadangan.
- Menu Piala menyediakan turnamen lokal Sumo atau Soccer untuk empat peserta.
- Di Garasi, buka **Bandingkan & uji dorong**. Tautan berbagi menyertakan nama dan spesifikasi robot. Jangan masukkan informasi pribadi.
- **Online** menggunakan undangan privat secara default. Pilih tampilkan di lobi publik hanya jika bersedia menerima pemain lain. Lobi memakai Supabase Presence dan menampilkan kode hingga tiga menit. Tamu bisa memilih Tonton untuk peta 2D. Gunakan host dengan koneksi stabil, pertahankan tab aktif, dan cek ping sebelum pertandingan. Jika host Soccer putus saat laga, tamu terpilih mencoba melanjutkan simulasi dengan kode baru. Di lobi, host yang menutup room perlu membuat ulang room.
- Untuk uji browser sesudah build, jalankan `npx playwright install chromium` lalu `npm run smoke`. Variabel `CHROME_CHANNEL=chrome` bisa dipakai untuk Chrome terpasang. CI otomatis menguji main dan pull request. Deployment Pages bersifat manual.
- Detail model, waktu sampling, batas akurasi serta penyimpanan ada di bagian akhir [PRD](PRD.md).

## Bermain

Buka Beranda untuk memutar model 3D dan menjalankan demo dorongan. Pilih **Masuk simulator** atau buka langsung `/#tanding`. Kelas robot bisa dipilih terpisah untuk setiap pemain, termasuk bot. Setelah satu ronde, pilih **Mulai ronde selanjutnya** untuk tetap di arena.

Untuk bermain dengan satu stik dan satu keyboard, buka **Kendali**, pilih pemain lalu tetapkan stik di **Perangkat**. Pemain lain dapat menggunakan WASD atau tombol panah. Jika keduanya memakai keyboard, gunakan pembagian berikut.

- Di HP, mode awal adalah melawan bot Easy. Saat hitung mundur, geser stik dan tahan Pelan atau Boost dengan jari lain. Duel lokal menyediakan dua stik. Gunakan posisi mendatar agar lebih leluasa.
- P1 memakai W/S untuk maju/mundur, A/D untuk berputar dan Shift kiri untuk boost. P2 memakai tombol panah dan Shift kanan.
- Tekan tombol gamepad agar browser mengenalinya, lalu pilih perangkat dan mode di panel pemain. Tahan L1 untuk pelan (30% daya normal) atau R1 untuk boost. Dalam mode Tombol, gunakan D-pad kiri/kanan untuk berputar. Menu Gamepad menyimpan pemetaan tombol, sumbu dan daya pelan per pemain dan mode. Pemetaan mengasumsikan Gamepad API standar. Dukungan DualShock 3 bergantung pada driver.
- Pilih kelas untuk memuat preset awal. Diameter dan permukaan dapat diganti secara terpisah. Ikon setelan di kanan profil membuka editor motor. Profil tersimpan di browser pada alamat dan port yang sama.
- Gunakan mode bot untuk berlatih. Easy memperbarui arah setiap 300 ms, Medium setiap 125 ms dan Hard setiap 50 ms. Semua bot mengamati lawan saat mulai, mengubah tempo dan bisa mundur saat dorongan buntu. Easy memberi jeda panjang dan tidak memakai boost. Hard memperkirakan arah lawan. Ketiganya memakai penggerak yang sama dengan pemain.
- Sentuhan lantai luar mengakhiri ronde. Pertandingan selesai saat salah satu pihak meraih dua poin.

## Duel online

Di dua perangkat, pilih **Tanding** dan atur robot serta kendali **Pemain 1** masing-masing. Pilih **Duel online**. Host memilih **Buat room** lalu mengirim kode sembilan karakter secara pribadi. Teman memasukkan kode dan memilih **Gabung**. Host memakai arena pilihannya, menjalankan simulasi dan memulai setiap ronde. Tamu mengendalikan P2 menggunakan pengaturan P1 di perangkatnya. Kedua tab harus tetap aktif.

Kode berlaku hingga lima menit saat menunggu. Setelah satu tamu masuk, koneksi lain ditolak. Tutup room dengan tombol silang untuk kembali ke setelan lokal. Jika gagal terhubung, buat room baru atau ganti jaringan. Ping di layar mengukur perjalanan pesan bolak-balik. Jaringan, lokasi relay dan kecepatan perangkat memengaruhi respons.

PeerJS Cloud mempertemukan kedua browser. WebRTC memakai konfigurasi ICE bawaan PeerJS. Koneksi langsung bisa memperlihatkan IP kepada lawan. Bagikan kode hanya dengan teman tepercaya. Lawan menerima spesifikasi robot yang dipilih, bukan nama profil atau koleksi profil. Host menentukan hasil sehingga duel ditujukan untuk latihan. Tidak ada server pertandingan independen.

## Cadangan profil

Gunakan **Garasi → Cadangan profil** untuk memindahkan profil kustom melalui JSON. Impor mempertahankan data lokal. Cadangan akun bersifat manual agar pemain dapat memilih kapan mengunggah profil dari komputer bersama.

Untuk login Google, aktifkan provider Google di Supabase Auth dan tambahkan URL situs lengkap dengan garis miring akhir ke daftar redirect. Daftarkan URL callback Auth dari Supabase pada klien OAuth Google. Simpan client secret hanya di Supabase. Workflow Pages membaca variabel repository `SUMO_SUPABASE_PUBLIC` untuk kunci publishable. Untuk pengembangan lokal gunakan `VITE_SUPABASE_PUBLIC` dalam `.env.local`. Tanpa kunci atau provider aktif, duel dan transfer berkas tetap berfungsi. Migrasi di `supabase/migrations` sudah diterapkan ke proyek Supabase lama.

## Batas model

Lihat [PRD](PRD.md) untuk ukuran, asumsi, sumber spesifikasi dan rencana kalibrasi. Nilai RPM dan torsi mengikuti keluaran gearbox. Motor 3 kg memakai [Pololu 25D HP 20,4:1](https://www.pololu.com/product/3203) sebagai pembanding dengan torsi stall hasil ekstrapolasi. Diameter roda, tinggi Aitumega, respons dan traksi masih estimasi. Model visual dibuat secara prosedural.

Referensi gerak tambahan meliputi [Robotex 2016 sekitar 23 detik](https://www.youtube.com/watch?v=4OaQzGKByq0&t=23s) untuk kontak di dekat tepi, [demo 1 kg sekitar 17 detik](https://www.youtube.com/watch?v=5bFRpwEI1N4&t=17s) untuk perubahan arah dan [Technocorner 2020](https://www.youtube.com/watch?v=xJx9WAv5xzg&t=45s) untuk bentuk robot dan arena RC. Rekaman memberi acuan kualitatif. Validasi dinamika memerlukan pengukuran fisik.

## Acuan bentuk robot

[Ichibot 500 g](https://robotics.ichibot.id/produk/sumo-500g) dan [Ichibot 1 kg](https://robotics.ichibot.id/produk/sumo-1kg) masing-masing memiliki dua roda belakang. Diameter awal yang diperkirakan dari foto kini 34 dan 48 mm. Profil kustom lama tetap mempertahankan nilainya. Layar tegangan hanya detail visual. [Aitumega 3 kg](https://www.tokopedia.com/aitumegabot/robot-sumo-3kg-aitumega-sewa-stick-ps-75a87) memakai empat roda 40 mm, bodi terbuka dan tiga bukaan di pelat depan. Dua tiang belakang, kisi samping dan lipatan pelat depan mengikuti foto terbaru. Buka Garasi untuk memutar model dan melihatnya dari dekat. Komponen tersembunyi, distribusi massa dan detail konstruksi diperkirakan dari foto.

## Dorongan dan traksi

Profil awal Torsi tinggi menggunakan 4, 30 dan 15 kgf·cm per motor untuk kelas 500 g, 1 kg dan 3 kg. Daya normal 80% dan waktu respons 0,09 detik. Ini setelan permainan. Pilih Acuan untuk memakai nilai awal dari kartu produk atau motor pembanding. Saat motor netral, model mengurangi hambatan gulir dan hambatan selip menyamping. Traksi tetap membatasi gaya dorong. Uji dorongan memakai arena HPL 150 cm, celah awal sekitar 1 cm dan waktu dorong 0,6 detik.

### Bodi 1 kg dan traksi

Di Garasi, pilih kelas 1 kg lalu P1 atau P2 untuk melihat kedua bodi. P1 memakai model putih terbuka, sedangkan P2 dan bot memakai model hitam bertali. Tali hanya detail visual. Keduanya berbagi dimensi fisika dan dua roda penggerak. Susunan elektronik dan lipatan pelat diperkirakan dari [foto putih](references/1kg-putih.png) dan [foto hitam](references/1kg-hitam.png).

Saat gas dilepas, efek pengereman mereda seiring turunnya daya motor. Saat berbelok, simulasi menyisihkan sebagian traksi ban untuk menahan gerakan menyamping. Jalankan `npm test` untuk mengukur jarak luncur dan selip lateral di poros pertama dalam milimeter selama 0,5 detik setelah melaju 0,3 detik pada daya 80% di arena 150 cm. Angka ini hasil simulasi.

## Memilih robot dan mencoba setelan

Pilih **Sumo → Garasi**. Gunakan **Pakai** untuk menerapkan setelan ke pemain yang dituju. Untuk kelas 3 kg, pilih RS Baja, Saga, Arang atau Nila. Geser sudut blade dari 2° hingga 14° sambil memutar model untuk memeriksa ujung pelat. Gunakan **Motor & warna** untuk menyimpan sudut bersama profil. Di Garasi, buka bagian teknik untuk membandingkan akselerasi dan pengereman. Di Soccer, pilih RS Arus atau RS Laju lewat **Model robot**.

Gunakan **Simpan offline** saat terhubung untuk menyiapkan permainan lokal. Setelah pembaruan, buka ulang aplikasi saat online untuk memuat versi terbaru. Pencarian lawan, ruang online, sinkronisasi akun dan Piala Online membutuhkan internet. Jaga koneksi host selama pertandingan. Saat koneksi terputus, pemulihan bergantung pada peserta yang tersisa dan waktu sambung ulang.

## Pemeriksaan rilis dan akun

Jalankan `npm test`, `npm run build`, lalu `npm run smoke` dengan Chromium Playwright. Untuk Chrome terpasang gunakan `CHROME_CHANNEL=chrome`. Uji WebRTC di perangkat berbeda sebelum menyelenggarakan piala. Kualitas sambungan bergantung pada perangkat, rute dan ketersediaan layanan.

Untuk mengaktifkan penghapusan akun mandiri pada proyek Supabase khusus RobotSim, tinjau dan terapkan migrasi `20261230000100_robotsim_self_service.sql` di proyek khusus tersebut. Tombol muncul setelah RPC mengonfirmasi dukungan. Gunakan `VITE_SELF_DELETE_ENABLED=false` saat build untuk menonaktifkan tombol. Fungsi hanya menghapus akun pemanggil jika sesi yang digunakan dibuat kurang dari 10 menit lalu. Uji dengan akun percobaan. Jangan aktifkan pada proyek yang menyimpan identitas untuk aplikasi lain.

Gunakan Profil untuk mengelola teman, mencadangkan skor dan menyalin diagnostik sesi. Kartu teman dan bagan publik memuat informasi yang sengaja dibagikan dalam tautan. Profil lokal tetap di browser setelah keluar akun. Gunakan profil browser terpisah pada perangkat bersama.

## Latihan, replay dan data pemain

- Di Kendali, buka Respons belok & tampilan dengan stik Analog atau Custom. Pilih Kalibrasi stik, diamkan analog selama 1,2 detik lalu gerakkan kedua sumbu sampai batas positif dan negatif selama 5 detik. Kalibrasi disimpan lokal berdasarkan model, slot dan sumbu. Gunakan Reset kalibrasi setelah menukar dua stik identik.
- Di Latihan bot diam, target 5 detik dihitung sejak input pertama. Rekor dibedakan menurut kelas kedua robot, diameter dan permukaan. Replay menyediakan langkah satu frame, puncak kecepatan dan pintasan sebelum kontak atau gol. Akurasi Soccer memakai arah awal sesudah tendangan menuju mulut gawang dengan memperhitungkan radius bola. Pantulan, penghadangan dan gol sesudahnya bisa berbeda.
- Aktifkan Terima undangan di Profil untuk menerima undangan dari kartu tersimpan sepanjang sesi tab. Undangan kedaluwarsa setelah 90 detik. Saat bertanding, notifikasi ditunda agar tidak menutup kendali. Kode kartu merupakan alamat kontak, bukan bukti identitas. Konfirmasi pengirim sendiri.
- Profil → Akun & cadangan → Teman & riwayat lintas perangkat menyediakan JSON privat hingga 50 teman dan 100 skor. Kode kontak milik perangkat sendiri tetap lokal. Tukar kartu lagi setelah pindah perangkat. Berkas ini tidak berisi bukti laga untuk peringkat.
- Migrasi opsional `20261230000200_robotsim_library.sql` menambah penyimpanan privat dan peringkat komunitas untuk pengguna yang masuk. UI menguji ketersediaannya setelah login. Untuk Sumo dan Soccer 1 vs 1, gunakan ID pertandingan online baru. Kedua pihak secara eksplisit melaporkan hasil. Nama dan agregat ditampilkan setelah dua akun berbeda mengirim skor identik dari sisi berlawanan. Gunakan Tarik laporan untuk membatalkan. Peringkat ini tidak mencegah kolusi atau pengaturan skor oleh host.

### Soccer bersama teman

- Lokal mendukung empat stik. Di Kendali pilih P1–P4 untuk mengatur perangkat, kalibrasi, Pelan, Boost dan Tendang. Online memakai pengaturan P1 masing-masing. Host menempati P1. Tamu bisa memilih tim atau slot P2–P4, lalu menekan Siap. Lobi menampilkan ping tiap tamu ke host.
- Gunakan tab yang sama saat kembali. Ketika tab mengirim pemberitahuan sebelum dibekukan, pertandingan menunggu hingga 60 detik. Di lobi, tekan Siap lagi. Browser yang menutup proses, koneksi yang diblokir, atau host yang hilang sebelum pertandingan bisa mengharuskan pembuatan room baru.
- Migrasi `20261230000300_robotsim_teams.sql` menyediakan peringkat Soccer 2v2 terpisah. Empat akun harus melaporkan skor yang sama untuk empat slot berbeda. Tarik satu laporan untuk membatalkan hasil. Ini konfirmasi komunitas.
- Setelah build, jalankan `node soccer-online.mjs` dengan Playwright Chromium untuk uji empat sesi WebRTC, pemulihan tab, reload tamu dan pergantian host. Uji ini membutuhkan koneksi internet.

## Bengkel Sumo

Buka **Sumo → Garasi**, lalu pilih kelas dan profil. Geser sudut dudukan (2–14°), buka **Penampang & dudukan** untuk tebal pelat (0,2–0,8 mm) dan offset (−4 hingga +8 mm). Tampilan samping menghadap kiri. Pilih **Pakai** pada sisi yang diinginkan. Gunakan **Motor & warna** untuk memilih warna bodi, ban, dan velg lalu simpan sebagai profil. Profil lama memakai 0,3 mm dan offset 0.

**Nama & bodi lokal** menerima GLB 2.0 statis berisi mesh segitiga dengan posisi float32. Maksimal 60.000 segitiga, 128 node, 1 MiB per berkas dan tiga bodi per browser. Gunakan hanya bodi tanpa roda dan blade. Untuk Fusion, buka F3D di Fusion, ekspor bodi sebagai mesh STL, impor ke Blender, sederhanakan mesh lalu ekspor sebagai glTF Binary (.glb) tanpa material, tekstur, skin, animasi atau kompresi. F3D tidak dibaca langsung.

Setel arah depan ke blade, pitch, roll, cermin dan jarak dasar. Bodi dipaskan per sumbu ke ruang kelas robot sehingga proporsi dapat berubah. Mesh hanya untuk tampilan. Roda, blade, massa dan collider mengikuti konfigurasi simulator. Profil membawa ID bodi dan orientasi. File GLB tidak diunggah. Browser tanpa file itu menampilkan bodi bawaan, termasuk lawan online. Menghapus file lokal juga mengembalikan tampilan profil terkait ke bawaan.

**Latihan** menyediakan target diam dan mode tanpa lawan. Atur pergeseran melintang dan rotasi tiap sisi lewat **Posisi awal lokal**. Saat jeda atau selesai, buka **Analisis kontak** untuk membandingkan kedua blade. Angka adalah puncak jarak masuk ujung tengah dan tinggi angkat lawan selama kontak, dalam mm simulasi. Kontak samping bisa tidak terukur. Label membantu membaca replay dan tidak menentukan pemenang.

### Main tanpa internet di Windows

Klik dua kali **Main RobotSim Offline.cmd** di folder proyek. Biarkan jendela terminal terbuka selama bermain. Browser membuka server lokal yang hanya menerima koneksi dari laptop ini. Pilih Sumo atau Soccer lokal. Profil di alamat lokal terpisah dari profil di situs publik.

Untuk laptop baru, siapkan Node.js LTS dan jalankan `npm ci` sekali saat online. Jika build belum ada, peluncur membuatnya dari berkas lokal. Setelah menarik perubahan kode, jalankan `npm run build` untuk memperbarui versi offline.
