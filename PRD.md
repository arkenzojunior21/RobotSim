# RobotSim

## Tujuan produk

RobotSim adalah simulator robot 3D berbasis web untuk Sumo dan Soccer. Pengguna dapat bermain secara lokal, mencoba strategi melawan bot dan membandingkan setelan motor Sumo. Geometri mengikuti acuan yang tersedia. Gerak dan tendangan masih berupa perkiraan simulasi.

## Fase 2 — Soccer RC

- Beranda menyediakan pilihan Sumo dan Soccer. Pertahankan jalur Sumo, profil lokal, akses online dan kontrol yang sudah digunakan. Soccer dimainkan lokal atau online selama satu periode tiga menit.
- Arena Lintas berukuran 3 × 1,75 m dengan permukaan hijau polos. Kontak dimodelkan sebagai banner di atas tripleks 8 mm. Gawang tengah selebar 35 cm, tinggi 20 cm dan kedalaman 15 cm. Bola berdiameter 65 mm. Pertahankan garis, zona sudut dan zona putih 30 × 30 cm tanpa ornamen atau logo pihak lain.
- Model orisinal berukuran sekitar 18 × 19,1 × 15,4 cm, massa 1,2 kg, nominal 12 V, dua motor roda dan satu aktuator penendang. Ceruk depan sedalam 24 mm. Gerak dan putaran dihitung pada bidang lapangan. Tidak ada penguncian bola, lintasan udara, simulasi baterai atau klaim pengukuran motor.
- Dua atau empat robot memulai pertandingan di sudut masing-masing dengan punggung menghadap bola. Tendang hanya saat bola berada dekat bagian depan. Bola memantul di batas dan tiang. Gol memerlukan seluruh bola melintasi garis di dalam mulut gawang. Setelah gol, kembalikan semua robot ke sudut dan bola ke tengah lalu lakukan hitung mundur.
- Perebutan buntu kedua tim lebih dari lima detik memicu restart dari zona putih dengan waktu tetap berjalan. Simulator juga memulihkan bola yang macet di dinding selama enam detik. Skor tertinggi menang dan skor sama berakhir seri. Turnamen multi-babak, penalti serta wasit manual di luar cakupan pertandingan lokal ini.
- Kontrol mendukung keyboard, hingga empat gamepad, layar sentuh, kamera Orbit dan Atas. Tes meliputi posisi awal, tendangan, tiang, garis gol, perebutan, pengulangan, timer, hasil, dan regresi Sumo.
- Acuan berupa [panduan Harpastum Arena](https://drive.google.com/file/d/1Xbo9-ok1FDju9UriERNBfJHt2232KesQ/view) halaman 6–10 dan 14–18, [gambar teknis](https://drive.google.com/file/d/1Y64VaCI5aZrgKosoNni-AhkeNvNoE-NR/view), serta foto dan video yang diberikan pengguna. Robot bukan replika produk.

## Fase 1 — Sumo

## Alur bermain

1. Pilih **Pemain vs Pemain** atau **Pemain vs Bot**. Untuk lawan bot, pilih Easy, Medium, atau Hard.
2. Pilih kelas robot dan setelan penggerak. Pada duel lokal, masing-masing pemain memakai input dan setelannya sendiri.
3. Pilih diameter dan permukaan arena. Kombinasi bisa diubah sebelum pertandingan dimulai.
4. Pilih kamera, mulai hitung mundur, lalu mainkan ronde. Setelah ronde, tampilkan hasil, alasan ronde selesai, dan skor sebelum ronde berikutnya dimulai.

Satu ronde berlangsung hingga 60 detik. Robot mendapat poin ketika lawannya menyentuh lantai di luar ring. Ronde seri jika kedua robot keluar pada langkah fisika yang sama atau waktu habis tanpa pemenang. Pemain yang lebih dulu mendapat dua poin memenangkan pertandingan.

## Robot dan arena

| Kelas | Acuan visual | Dimensi model awal | Preset arena |
|---|---|---|---|
| 500 g | RS Kila | 10 × 9,7 × 5 cm | Ring Karsa · 77 cm · HPL hitam |
| 1 kg | RS Gada | 14,8 × 15 × 7,5 cm | Ring Loka · 120 cm · akrilik |
| 3 kg | RS Baja, RS Saga, RS Arang, RS Nila | Tapak 18 × 18 cm | Ring Nusa · 150 cm · melamin kayu |

Satuan dimensi acuan diasumsikan sentimeter berdasarkan kartu produk. Tinggi RS Baja dan geometri roda tiap model adalah estimasi sampai ada hasil ukur. Model 3 kg memakai bentuk bodi RS Baja dengan kedua tiang pegangan belakang sesuai foto terbaru. Roda kiri dan kanan adalah objek bergerak yang putarannya mengikuti simulasi.

Pengaturan diameter dan permukaan berdiri sendiri, sehingga ada sembilan kombinasi. Diameter menentukan ruang gerak dan letak tepi. Permukaan memengaruhi traksi, selip, dan daya dorong yang dapat disalurkan ban. Tiga preset lomba menyediakan kombinasi awal.

## Kontrol

Duel lokal mendukung dua pemain melalui keyboard atau gamepad. Target gamepad adalah DualShock 4 dan DualShock 3 melalui Gamepad API. Pengujian harus mencakup pilihan perangkat per pemain, pemetaan tombol dan stik, serta putus sambung kontroler. Perintah motor harus kembali netral saat input perangkat hilang.

| Mode | Perilaku |
|---|---|
| Analog | Stik kiri mengatur maju dan mundur. Stik kanan memutar robot. |
| Motor individual | D-pad atas dan bawah mengatur motor kiri. Segitiga dan silang mengatur motor kanan. |
| Tombol | R2 dan L2 mengatur maju dan mundur. R1 dan L1 memutar robot. |
| Custom | Gas dan belok proporsional, dengan setelan respons stik yang bisa diubah. |

Tiga preset mengikuti logika firmware PS4 yang diberikan untuk proyek ini, dengan fungsi boost sesuai mode. Pada kontrol gabungan Sumo dan Soccer, gas dan belok mengikuti besar input masing-masing. Pada Soccer, belok penuh saat maju atau mundur meminta respons putar setara belok di tempat. Gesekan, beban dan kontak tetap memengaruhi hasil. Motor individual tetap dikendalikan per roda. Keyboard tetap menyediakan kendali dasar maju, mundur, belok, dan boost.

Pada Sumo, robot langsung bergerak serong saat gas dan belok ditekan bersamaan. Belok tajam saat maju atau mundur membentuk lintasan lebih lebar. Dalam 200 ms di melamin tanpa kontak, robot standar pada daya 80% dan boost ditargetkan mencapai 60–90% sudut belok di tempat saat sudah melaju, atau 60–90% sudut belok setelah gas dilepas jika kedua analog ditekan dari diam. Latihan bot diam menampilkan persentase gas dan arah belok P1 untuk stik Analog dan Custom setelah kalibrasi, sebelum pembatas daya. Input stik mulai 95% dianggap penuh.

## Lawan bot

Bot mengendalikan robot kedua melalui perintah motor yang sama dengan pemain. Profil motor, traksi, benturan, dan aturan ring-out berlaku untuk kedua pihak.

| Tingkat | Taktik |
|---|---|
| Easy | Mendekat dari depan, mengoreksi arah lebih lambat, dan menekan setelah sejajar. |
| Medium | Mengombinasikan dorongan lurus dengan pendekatan menyudut. Bot bisa mundur dan mengarah kembali ke tengah saat dekat tepi. |
| Hard | Membaca arah gerak lawan, melakukan tipuan dari posisi berhadapan, memotong ke kiri atau kanan, lalu memilih momen untuk mendorong dari samping. Bot memprioritaskan pemulihan saat berisiko keluar. |

Kesulitan berasal dari kecepatan mengambil keputusan, pilihan jalur, dan timing. Bot tetap tunduk pada RPM, torsi, dan traksi profilnya.

## Setelan motor dan kalibrasi

| Kelas | RPM awal | Torsi stall per motor | Diameter roda awal | Dasar |
|---|---:|---:|---:|---|
| 500 g | 500 | 2 kgf·cm | 34 mm | Kartu produk acuan. Diameter roda diperkirakan. |
| 1 kg | 500 | 30 kgf·cm | 48 mm | Kartu produk acuan. Diameter roda diperkirakan. |
| 3 kg | 500 | 7,4 kgf·cm | 40 mm | Motor pembanding 20,4:1 sebagai motor pembanding. Diameter roda diperkirakan. |

RPM awal diperlakukan sebagai RPM keluaran gearbox tanpa beban dalam model. Nilai 3 kg adalah estimasi dan perlu dikalibrasi untuk RS Baja. Setelan tambahan meliputi diameter roda, rasio reduksi setelah gearbox, pengali traksi, waktu respons motor, dan daya normal.

Pengguna dapat membuat setelan bernama per kelas dengan menyalin nilai awal, lalu menyimpan, mengedit, dan memilihnya lagi setelah memuat ulang browser. Setelan standar tetap tersedia. Setelan terpilih harus mengubah perilaku robot di arena.

Simulasi menggunakan satuan SI dan langkah waktu tetap. Perkiraan gaya penggerak berasal dari kurva RPM dan torsi, dengan batas traksi ban pada permukaan. Tiga skenario awal adalah dorongan lurus, kontak menyudut, dan kehilangan pijakan di tepi. Untuk memvalidasi kesetaraan dengan robot nyata, ukur kecepatan lurus, akselerasi, waktu putar, jarak berhenti, dan gaya dorong sebelum selip pada permukaan yang sama. Video lomba memberi referensi arah gerak dan durasi perkiraan. Torsi dan gesekan membutuhkan pengukuran terpisah.

## Tampilan dan kamera

- **3D** dengan sudut putar dan zoom yang dapat diatur. Kunci kamera menahan sudut dan zoom saat bermain. Pemain dapat membuka kunci untuk mengatur kembali sudutnya.
- **Tampak atas** dengan kamera ortografis tetap. Pergantian kamera mempertahankan posisi robot, skor, dan waktu ronde.
- Arena menjadi fokus layar. HUD menampilkan skor, waktu, keadaan ronde, dan kontrol kamera. Material ring, logam bodi, serta ban mudah dibedakan dengan pencahayaan dan bayangan.
- Transisi digunakan saat masuk ronde, berpindah mode kamera, dan menampilkan hasil. Kontrol robot tetap responsif selama pertandingan. Hormati preferensi pengurangan gerak perangkat dan sediakan indikator fokus yang terlihat.

## Kriteria penerimaan versi pertama

- Dua pemain dapat menyelesaikan duel lokal dari pemilihan arena sampai hasil dan rematch. Masukan kedua pemain tidak saling memengaruhi.
- Bot bergerak, mendorong, dapat keluar ring, dan menampilkan perbedaan perilaku yang terlihat antara Easy, Medium, dan Hard.
- Kesembilan kombinasi arena dapat dipilih. Perubahan material memengaruhi traksi. Dorongan lurus, kontak menyudut, dan ring-out dapat diperagakan.
- Pengguna dapat menyimpan setelan motor, memilihnya, memuat ulang halaman, dan menggunakannya kembali. Setelan standar tetap tersedia untuk ketiga kelas.
- Kamera 3D dapat dikunci dan dibuka selama duel. Tampak atas stabil. Roda berputar sesuai gerak masing-masing sisi.
- Build produksi lulus. Uji browser mencakup duel keyboard, kedua mode pertandingan, setelan motor, dan kamera. Status uji DualShock 3 dan DualShock 4 pada perangkat fisik dicatat terpisah.

## Revisi simulator dan pengalaman turnamen

### Sudut blade dan profil

- Sebelum laga, tiap pemain dapat mengatur pelat depan dari 2° sampai 14° terhadap lantai arena. Sudut awal 7° mendekati kemiringan referensi. Pengaturan di Kendali berlaku untuk robot yang dipilih, termasuk bot.
- Sudut dapat disimpan melalui editor profil, dimuat kembali, dicadangkan dan dipakai saat duel online. Profil lama memakai sudut awal. Garasi dan arena menampilkan bentuk blade sesuai profil.
- Ujung, lipatan dan lereng blade memakai dimensi kelas yang sama untuk model visual dan bidang tumbukan. Tinggi ujung, orientasi relatif, sudut kontak, massa, traksi dan tenaga motor menentukan apakah robot menyusup, terangkat atau tertahan.

### Keadilan kontak

- Perlakuan terhadap kedua robot harus simetris. Pertemuan lurus dua robot setara dengan kendali serentak harus mempertahankan keseimbangan. Perubahan gas, arah atau geometri dapat memecah keseimbangan.
- Uji ketiga kelas di diameter bawaannya pada HPL, akrilik dan melamin dengan daya 70% sampai waktu habis. Balik posisi, tukar urutan objek fisika dan uji juga tumbukan miring, sudut berbeda, serta lawan diam. Periksa gerak robot dan hasil ronde.

### Lingkungan arena

- Ring dan kedua robot tetap menjadi fokus. Tribun, meja petugas, lampu dan struktur acara mengisi sekeliling arena. Kamera Orbit, Free Roam dan Atas harus tetap dapat digunakan tanpa terhalang dekorasi di sisi dekat.
- Papan skor 3D mengikuti skor, ronde, hitung mundur dan sisa waktu simulasi. Latihan bot diam memiliki penanda khusus tanpa skor atau batas waktu.

### Navigasi dan gerak antarmuka

- Menu dapat dilipat dan dibuka kembali dengan tombol, sentuhan atau keyboard. Status terbuka terbaca oleh pembaca layar. Di layar kecil, menu mengambil ruang sendiri di luar arena.
- Panel persiapan menampilkan mode, diameter, permukaan dan hitung mundur dari simulasi. Panel menghilang saat laga berjalan dan tidak mengambil fokus atau menahan input.
- Beranda, persiapan, panel, dialog, kontrol dan hasil ronde memakai transisi singkat. Hormati preferensi pengurangan gerak. Navigasi kembali, penutupan dialog dengan Escape dan perpindahan ronde tetap berfungsi.

## Cakupan rilis

Versi pertama berjalan secara lokal di browser dengan TypeScript, React, Vite, Three.js, dan Rapier 3D. Duel melalui internet, akun pengguna, dan sinkronisasi setelan antarperangkat berada di luar versi pertama.

## Referensi

- [Aitumega Robot Sumo 3 kg](https://www.tokopedia.com/aitumegabot/robot-sumo-3kg-aitumega-sewa-stick-ps-75a87)
- [Ichibot Sumo 1 kg](https://robotics.ichibot.id/produk/sumo-1kg) dan [Ichibot Sumo 500 g](https://robotics.ichibot.id/produk/sumo-500g)
- [Motor pembanding Pololu 25D HP 20,4:1](https://www.pololu.com/product/3203)
- [Panduan Technocorner UGM 2026](https://drive.google.com/file/d/1pOryJATt_KN2CzsNrEdwie28dFrn4tIW/view), [panduan BARONAS ITS 2025](https://id.scribd.com/document/846563105/GUIDEBOOK-SUMO-docx), dan [panduan JRC XIV](https://drive.google.com/file/d/1WOPTvLWW1MCFt1cAV5vNsR5leVR9AjMX/view)
- Cuplikan JRC XIV yang ditinjau [50:05](https://www.youtube.com/watch?v=o1cloDU0iBA&t=3005s), [3:50:13](https://www.youtube.com/watch?v=o1cloDU0iBA&t=13813s), dan [4:20:03](https://www.youtube.com/watch?v=o1cloDU0iBA&t=15603s).

## Soccer multipemain
- Format 1 vs 1 menggunakan dua robot aktif. Format 2 vs 2 mendukung empat pemain lokal atau empat perangkat online. P1 dan P3 biru di kiri, P2 dan P4 ungu di kanan.
- Host menjalankan fisika, skor, jeda dan waktu. Tamu mengirim kendali sendiri melalui WebRTC. Slot kosong diisi bot, termasuk ketika tamu terputus. Kode berlaku selama host membuka room. Jaringan yang memblokir WebRTC dapat menggagalkan koneksi.
- Layar sentuh lokal mendukung dua pemain. Gunakan stik atau keyboard untuk pemain tambahan. Model Soccer mengacu pada foto rangka terbuka dengan dua roda, tiang, pemandu depan dan elektronik terbuka. Dimensi visual merupakan perkiraan.

## Suara pertandingan dan aula Soccer
- Sumo dan Soccer memakai enam efek orisinal dari Sound. Hitung mundur, peluit, putaran motor, benturan, tendangan dan sorakan mengikuti peristiwa pertandingan. Audio aktif setelah interaksi. Pilihan senyap tersimpan per browser.
- Host mengirim penghitung benturan serta tendangan Soccer bersama data pertandingan agar pengiriman ulang status tidak mengulang bunyi. Audio dihentikan saat keluar dari simulator. Demo beranda tetap senyap.
- Kamera Orbit Soccer memperlihatkan tribun modular, penonton, lampu, meja petugas serta papan skor dengan waktu, fase dan skor kedua tim. Sisi terdekat disembunyikan. Kamera Atas dan inspeksi robot menyembunyikan tribun agar pandangan tetap jelas.


## Pengalaman bermain

1. **Perangkat dan pengenalan.** Panduan tiga langkah per game. Kendali menyimpan mode, zona mati, inversi dan respons maju-serong serta putar per pemain. Ukuran, jarak dan opasitas stik, volume dan kualitas grafis berlaku pada perangkat. Batas render 30/60 FPS terpisah dari langkah fisika 120 Hz. Rapier dimuat saat arena dibutuhkan.
2. **Robot dan bot.** Gaya Sumo meliputi Adaptif, Agresif, Bertahan, Serang sisi dan Balas serang. Bot pendamping Soccer memperkirakan titik bola melintasi area gawang. Simulasi Sumo mempertahankan massa kelas, membagi ulang massa pelat dan bodi serta mengalikan torsi dan kecepatan bebas dengan rasio tegangan. Penurunan tegangan selama ronde merupakan pendekatan sederhana untuk eksperimen.
3. **Garasi.** Cat bodi dan ban, pratinjau, duplikat, tautan konfigurasi dan perbandingan dua profil. Uji melamin 150 cm selama maksimal 1,5 detik memakai mesin fisika yang sama dengan pertandingan. Lawan standar sekelas dalam kondisi netral. Simpan salinan untuk menerima konfigurasi dari tautan.
4. **Pemain.** Tanpa login, data tetap lokal. Profil dan respons kendali dapat dicadangkan secara manual menggunakan Supabase Auth. Profil motor memakai tabel privat lama. Tidak ada perubahan skema. Riwayat dan statistik untuk perangkat ini.
5. **Online.** Bawaan privat. Kode sembilan karakter, undangan, lobi publik opsional melalui Supabase Presence, pilihan tim tamu Soccer, penonton peta atas maksimum empat per room. Host tetap otoritatif. Kirim perubahan input segera, ulangi input konstan tiap 80 ms saat aktif, batasi antrean frame dan hentikan gerak tamu jika paket tidak diterima selama 350 ms. Sesi tamu dapat dipulihkan setelah refresh singkat pada tab yang sama. Sumo dapat beralih host ketika pemilik awal memuat ulang. Soccer menunjuk penerus saat pertandingan aktif dan mengganti posisi yang kosong dengan bot. Ping adalah RTT pesan aplikasi, bukan waktu dari input ke layar. Tidak ada jaminan batas ping atau ketersediaan layanan pihak ketiga.
6. **Evaluasi.** Tayangan ulang radar dan orbit 3D, hingga 4.000 sampel terbaru sekitar 20 Hz, laju 0,25× sampai 1×. Rekaman sementara hilang ketika sesi diganti. Statistik jarak dan puncak kecepatan teramati dari posisi layar simulasi, dapat dipengaruhi jeda koneksi. Riwayat menyimpan 100 hasil lokal terakhir dan menampilkan 20 terbaru. P1 sebagai acuan lokal. Untuk Sumo, jarak dan puncak akhir adalah akumulasi pertandingan, sedangkan replay berasal dari ronde terakhir.
7. **Piala.** Bagan empat peserta lokal atau online. Untuk piala online, penyelenggara menonton room tiap pasangan lalu mengesahkan hasilnya. Penyelenggara mengesahkan pertandingan lokal terakhir untuk dua semifinal lalu final. Belum ada peringkat lintas akun yang diverifikasi server.

## Pilihan model dan kendali

- Di Sumo, tiap pemain atau bot memilih bodi 3 kg sendiri. Profil lama memakai RS Baja. RS Saga memakai panel perunggu berlubang, RS Arang memakai panel baja gelap, dan RS Nila memakai penutup biru rendah. Keempat bodi berbagi massa, penggerak dan bidang kontak kelas 3 kg. Model visual tidak memberi bonus traksi atau torsi.
- Di Kendali & motor, geser sudut pelat atau gunakan panah keyboard per 1°. Pratinjau menggunakan model, sisi pemain dan geometri pelat yang sama dengan pertandingan. Perubahan sudut bersifat sementara hingga disimpan ke profil. Model ikut dalam profil, undangan konfigurasi, data pertandingan online dan tayangan ulang. Tulisan pada pelat robot berbunyi ROBOT SIM.
- Di Soccer, RS Arus memakai dua roda dengan rangka terbuka. RS Laju memakai empat roda dan penyangga berbentuk T. Pilihan model terpisah dari tim. Catatan jarak, kontak dan penyelamatan adalah estimasi dari simulasi.
- Pencarian lawan bersifat opsional. Jitter dan respons terlambat dihitung dari pesan uji. Prediksi gerak tamu dibatasi 45 ms. Hasil fisika dan skor tetap berasal dari host.
- Sinkronisasi otomatis profil motor bersifat opsional. Riwayat tetap pada perangkat. Mode offline hanya menyimpan aset publik aplikasi dan tidak menyediakan layanan akun atau pertandingan jaringan.

## Operasi

Vercel menjadi tujuan produksi. Pages hanya dijalankan manual. GitHub Actions menjalankan pengujian fisika, build dan pemeriksaan Chromium pada tiga ukuran layar. Pemeriksaan ini berjalan terpisah dari deploy otomatis Vercel. Untuk menjaga biaya, tidak ada server laga baru atau pengiriman data gerak ke database. Jika Supabase tidak tersedia, gunakan kode privat atau permainan lokal. Penemuan room via PeerJS dan koneksi WebRTC tetap membutuhkan jaringan yang sesuai.

## Keandalan dan pengembangan

- Berlaku untuk Sumo dan Soccer. Navigasi saat tanding meminta konfirmasi. Sesi lokal punya titik pemulihan di tab yang sama selama satu jam. Posisi, skor dan waktu dipulihkan, tanpa riwayat input atau jaminan momentum identik. Sumo mengulang hitung mundur dan Soccer dipulihkan dalam keadaan jeda.
- Mode HP memisahkan tombol mulai dari panel gulir. Bar kamera otomatis mengecil. Di desktop dan HP, tekan Kamera untuk memunculkan kontrol. Kelas, nama ring, RPM, torsi dan istilah teknis tetap dipakai.
- Host dipilih dalam antrean menggunakan waktu sambung lobi dan indikasi kapasitas perangkat. RTT WebRTC dan jitter langsung tersedia setelah terhubung. Angka ini tidak mengukur input ke layar. Prediksi dikurangi saat jitter tinggi. Sumo memerlukan kedua pemain kembali dalam jendela sambung ulang. Pada Soccer, host cadangan memakai kode baru dan melanjutkan dari frame terakhir. Penonton lama perlu undangan baru. Laga kasual tidak menyediakan otoritas server kompetitif.
- Grafik otomatis membatasi beban piksel. Penghitung performa dan error hanya ada di sesi lokal. Untuk audit periksa Profil lalu Diagnostik sesi. Pengujian otomatis mengukur panel persiapan, perubahan sudut, gerak, penjagaan navigasi dan pergantian mode.
- Parameter eksperimen meliputi stall current per motor, motor braking, kompon ban, beban per poros, slip dan voltage sag. Model termal menghitung respons orde pertama dari suhu awal 25 °C dengan tegangan nominal 12 V, kapasitas panas 30 J/K dan konstanta waktu 45 s. Hasil membutuhkan pengukuran fisik untuk kalibrasi. Bot Sumo menilai pola potong lintasan, kelas dan skor. Bot Soccer memperkirakan pantulan, peran, jalur operan dan jarak rekan.
- Profil motor dapat difavoritkan dan dihapus. Sinkronisasi meminta konfirmasi saat berpindah akun. Penanda penghapusan mencegah salinan lama kembali otomatis. Cadangan skor opsional mencakup 16 hasil tanpa rekaman atau identitas lawan. Kartu pemain menyertakan kode kontak perangkat, nama, tim serta jumlah main dan menang yang dilaporkan sendiri. Peringkat teman merupakan perbandingan kartu tersimpan. Kiriman undangan memerlukan penerima yang mengaktifkan penerimaan dan menyimpan kartu pengirim. Jangan gunakan nama sensitif untuk kartu atau piala. Tautan piala adalah salinan statis berisi nama peserta dan skor, tanpa kode room.

## Audit beta lintas perangkat

1. Navigasi cepat dapat membatalkan transisi visual tanpa membatalkan rute. Data riwayat rusak disaring sebelum statistik ditampilkan.
2. Kalibrasi stik memakai titik tengah, noise dan rentang per slot. Pemetaan stik standar dan layar sentuh tetap identik tanpa trim.
3. Batas FPS berlaku selama persiapan. Indikator gas dan belok HP menunjukkan sumbu masing-masing.
4. Input tendang Soccer menunggu paling lama 120 ms ketika saluran penuh. Skor, fase dan jam diperiksa juga di penonton.
5. Perpindahan data menggunakan JSON privat, dengan pustaka Supabase opsional dan pembatasan akses per pemilik.
6. Target latihan Sumo dimulai dari input pertama. Bot Soccer mengecek jalur operan. Audio motor memperhitungkan putaran roda dan beban Sumo.
7. Penanda replay mengacu ke waktu aktif. Akurasi arah Soccer dilaporkan terpisah dari gol.
8. Undangan aktif lintas menu selama tab terbuka setelah persetujuan pemain. Peringkat komunitas bersifat opsional dan hanya untuk dua laporan yang cocok.
9. Piala menolak skor Sumo yang belum final dan hasil dari impor arsip. WebRTC tetap memakai simulasi host.
10. Pengujian rilis mencakup fisika, validasi paket, backup JSON, perpindahan halaman cepat, smoke test tiga viewport dan pemeriksaan produksi. Pengukuran hardware, jaringan lintas ISP dan persetujuan migrasi produksi tetap terpisah.

### Soccer empat pemain dan pemulihan tab

- Kendali P1–P4 independen, pemetaan tendang bebas konflik, L1 dan R1, serta pilihan slot saat bergabung. Semua tamu aktif harus siap. Lobi menampilkan ping ke host per pemain.
- Saat menerima pemberitahuan tab tersembunyi, Sumo dan Soccer menjeda hingga 60 detik. Tamu Soccer dapat memulihkan slot setelah reload singkat. Jika host terputus saat laga, tamu terpilih mengambil alih. Prediksi input lokal dan interpolasi hanya diterapkan pada tampilan.
- Peringkat 2v2 terpisah memerlukan empat laporan yang cocok dari akun berbeda. Laporan mentah privat dengan RLS.

## Bengkel dan latihan Sumo

- Per sisi, simpan nama robot, warna bodi, ban dan velg, referensi GLB lokal, orientasi, ketinggian visual, sudut blade, ketebalan dan offset. Parameter fisika wajib tervalidasi saat transfer dan profil lama memakai nilai bawaan.
- Gunakan garis penampang yang sama pada pratinjau 3D, gambar samping dan geometri kontak. Ketebalan mengubah tepi serta pendekatan respons lentur terbatas pada impuls ramp. Hasil merupakan simulasi, tanpa klaim pengukuran material atau beban.
- Mode lokal mencakup bot, dua pemain, latihan target diam dan latihan tanpa lawan. Izinkan posisi melintang ±30% radius dan arah ±30° per sisi. Duel online tetap memakai posisi standar.
- Catat hingga 24 kontak terakhir per ronde di simulasi lokal/host. Indikator per sisi memakai nilai terendah dari puncak masuk dan angkat. Ambang 0,5 mm dan selisih di bawah 0,4 mm membedakan keunggulan dari seimbang. Jika P2 berpindah lebih dari 5 mm tanpa angkat terukur, tandai dorongan tanpa angkat. Sisanya belum jelas. Pertahankan replay dan skor yang ada.
- GLB adalah aset visual lokal. Batasi ukuran dan geometri, tolak sumber eksternal, gunakan bodi bawaan saat berkas tidak tersedia. Prosedur konversi Fusion dan batasan tercantum di README.
