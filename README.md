# StikerWA Audio Studio

Aplikasi lokal berbasis web (Node.js + FFmpeg + yt-dlp) untuk membuat dan mengubah **Stiker WA Video beserta Audio** dari file lokal maupun link **YouTube, TikTok, Instagram, Threads, dan X (Twitter)** dalam dua mode:

1. **Mode Langsung (Video & Audio Sama)** — Unggah satu video (`.mp4`, `.mov`, `.webm`, `.mkv`) atau tempel link YouTube/TikTok/IG/Threads/X, potong klip dengan cepat, tambahkan teks opsional, lalu langsung ekspor.
2. **Mode Terpisah & Edit (Video + Audio Terpisah)** — Unggah atau ambil dari link untuk **Video / Stiker WA animasi** (`.mp4`, `.webp`, `.gif`, link sosmed) dan **Audio terpisah** (`.mp3`, `.ogg`, `.wav`, `.m4a`, atau ekstrak audio langsung dari link YouTube/TikTok/IG/Threads/X). Edit terlebih dahulu dengan preview tersinkronisasi:
   - Potong durasi video & atur kecepatan (`0.5×` – `2×`) + opsi loop otomatis sesuai panjang audio
   - Gelombang suara (*waveform*) interaktif untuk memotong audio, geser sinkronisasi (*offset*), volume, campur suara asli video, dan *fade in / fade out*
   - Rasio bingkai 1:1, 4:3, 3:4, 16:9, 9:16 atau custom (W:H, antara 1:4 dan 4:1), dengan *Crop Penuh* (titik fokus X/Y) atau *Fit Utuh* (latar transparan/hitam/putih), plus teks atas/bawah yang otomatis mengecil bila tidak muat

## Format Output
Karena spesifikasi stiker animasi WhatsApp (`.webp`) tidak mendukung track audio tertanam secara native, setiap render menghasilkan paket lengkap yang siap pakai:
- `stiker_wa.webp`: stiker animasi WA `512×512` (rasio selain 1:1 diletakkan di tengah dengan sisa area transparan), kompresi otomatis `≤ 500 KB`, lengkap dengan metadata EXIF Pack WhatsApp
- `audio_vn_wa.ogg` — Audio format Opus 48 kHz siap kirim sebagai Voice Note / Audio WA pendamping stiker
- `audio_stiker.mp3` — Audio universal MP3
- `stiker_video_audio.mp4`: video bersuara (H.264 + AAC) sesuai rasio pilihan, sisi terpanjang 512 px (misalnya 16:9 jadi `512×288`), langsung bisa diputar di chat/Status WA
- `stiker_wa_paket.zip` — Seluruh file di atas dalam satu arsip ZIP

## Menjalankan Aplikasi

Pastikan **Node.js ≥ 20** dan **FFmpeg** tersedia di `PATH`, lalu jalankan:

```powershell
npm ci
npm start
```

Buka di browser: `http://localhost:3456`

## Keamanan

- Studio hanya bisa dibuka dari komputer ini (`127.0.0.1`). Kalau `HOST` diubah (misalnya `HOST=0.0.0.0`) supaya bisa dibuka dari HP, perangkat lain harus membuka link rahasia yang dicetak di terminal saat studio dijalankan. Link itu berganti setiap kali studio dijalankan ulang.
- Nama host tambahan bisa diizinkan lewat `ALLOWED_HOSTS`, contoh: `ALLOWED_HOSTS=pc-saya.local`.
- Login WhatsApp disimpan di luar folder proyek: `%LOCALAPPDATA%\SoundStickerStudio\wa_auth` (Windows), `~/Library/Application Support/SoundStickerStudio/wa_auth` (macOS), atau `~/.local/share/sound-sticker-studio/wa_auth` (Linux). Lokasinya bisa diganti dengan `WA_AUTH_DIR`. Siapa pun yang punya salinan folder ini bisa memakai akun WhatsApp Anda, jadi jangan dibagikan.
- Pengiriman ke WhatsApp memakai koneksi WhatsApp Web tidak resmi (Baileys). WhatsApp bisa membatasi akun yang memakainya, jadi lebih aman memakai nomor cadangan.
- Untuk impor link YouTube, pasang [Deno](https://deno.com) (`winget install DenoLand.Deno`). yt-dlp otomatis memakainya karena lebih terisolasi daripada Node.
- Pakai `npm ci` (bukan `npm install`) supaya versi paket sama persis dengan `package-lock.json`.
