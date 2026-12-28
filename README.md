# Sumo Sim

Simulator duel robot sumo lokal di browser. Gunakan Node.js 22.12+ dan browser dengan WebGL 2.

```sh
npm ci
npm run dev
```

Buka alamat localhost dari Vite. Jalankan `npm test` untuk menguji fisika, bot dan kontrol. Gunakan `npm run build` lalu `npm run preview` untuk memeriksa versi produksi.

## Bermain

- P1 memakai W/S untuk maju/mundur, A/D untuk berputar dan Shift kiri untuk boost. P2 memakai tombol panah dan Shift kanan.
- Tekan tombol gamepad agar browser mengenalinya, lalu pilih perangkat dan mode di panel pemain. Tahan L1 untuk pelan (30% daya normal) atau R1 untuk boost. Dalam mode Tombol, gunakan D-pad kiri/kanan untuk berputar. Menu Gamepad menyimpan pemetaan tombol, sumbu dan daya pelan per pemain dan mode. Pemetaan mengasumsikan Gamepad API standar. Dukungan DualShock 3 bergantung pada driver.
- Pilih kelas untuk memuat preset awal. Diameter dan permukaan dapat diganti secara terpisah. Ikon setelan di kanan profil membuka editor motor. Profil tersimpan di browser pada alamat dan port yang sama.
- Gunakan mode bot untuk berlatih. Easy memperbarui arah setiap 300 ms, Medium setiap 125 ms dan Hard setiap 50 ms. Hard memperkirakan arah lawan dan mengganti sisi pendekatan antar-ronde. Ketiganya memakai penggerak yang sama dengan pemain.
- Sentuhan lantai luar mengakhiri ronde. Pertandingan selesai saat salah satu pihak meraih dua poin.

## Batas model

Lihat [PRD](PRD.md) untuk ukuran, asumsi, sumber spesifikasi dan rencana kalibrasi. Nilai RPM dan torsi mengikuti keluaran gearbox. Motor 3 kg memakai [Pololu 25D HP 20,4:1](https://www.pololu.com/product/3203) sebagai pembanding dengan torsi stall hasil ekstrapolasi. Diameter roda, tinggi Aitumega, respons dan traksi masih estimasi. Model visual dibuat secara prosedural.

Referensi gerak tambahan meliputi [Robotex 2016 sekitar 23 detik](https://www.youtube.com/watch?v=4OaQzGKByq0&t=23s) untuk kontak di dekat tepi, [demo 1 kg sekitar 17 detik](https://www.youtube.com/watch?v=5bFRpwEI1N4&t=17s) untuk perubahan arah dan [Technocorner 2020](https://www.youtube.com/watch?v=xJx9WAv5xzg&t=45s) untuk bentuk robot dan arena RC. Rekaman memberi acuan kualitatif. Validasi dinamika memerlukan pengukuran fisik.
