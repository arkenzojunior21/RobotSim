@echo off
setlocal
title RobotSim Offline
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js tidak ditemukan. Pasang Node.js LTS untuk menjalankan RobotSim.
  goto gagal
)
if not exist "node_modules\vite\bin\vite.js" (
  echo Buka terminal di folder ini dan jalankan npm ci sekali saat online.
  goto gagal
)
if not exist "dist\index.html" (
  echo Menyiapkan RobotSim dari berkas lokal...
  call npm.cmd run build
  if errorlevel 1 goto gagal
)
echo RobotSim Offline - biarkan jendela ini terbuka selama bermain.
echo Tutup jendela ini setelah selesai. Jika browser tidak terbuka, gunakan alamat Local.
node.exe "node_modules\vite\bin\vite.js" preview --host 127.0.0.1 --port 4173 --open
if not errorlevel 1 exit /b 0
:gagal
echo RobotSim belum bisa dibuka. Periksa pesan di atas.
pause
exit /b 1
