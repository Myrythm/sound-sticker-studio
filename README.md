# StikerWA Audio Studio

Aplikasi lokal berbasis web (Node.js + FFmpeg + yt-dlp) untuk membuat dan mengubah **Stiker WA Video beserta Audio** dari file lokal maupun link **YouTube, TikTok, Instagram, Threads, dan X (Twitter)** dalam dua mode:

1. **Mode Langsung (Video & Audio Sama)** — Unggah satu video (`.mp4`, `.mov`, `.webm`, `.mkv`) atau tempel link YouTube/TikTok/IG/Threads/X, potong klip dengan cepat, tambahkan teks opsional, lalu langsung ekspor.
2. **Mode Terpisah & Edit (Video + Audio Terpisah)** — Unggah atau ambil dari link untuk **Video / Stiker WA animasi** (`.mp4`, `.webp`, `.gif`, link sosmed) dan **Audio terpisah** (`.mp3`, `.ogg`, `.wav`, `.m4a`, atau ekstrak audio langsung dari link YouTube/TikTok/IG/Threads/X). Edit terlebih dahulu dengan preview tersinkronisasi:
   - Potong durasi video & atur kecepatan (`0.5×` – `2×`) + opsi loop otomatis sesuai panjang audio
   - Gelombang suara (*waveform*) interaktif untuk memotong audio, geser sinkronisasi (*offset*), volume, campur suara asli video, dan *fade in / fade out*
   - Bingkai `512×512` (*Crop Penuh* dengan titik fokus X/Y atau *Fit Utuh* dengan latar transparan/hitam/putih) + teks atas/bawah

## Format Output
Karena spesifikasi stiker animasi WhatsApp (`.webp`) tidak mendukung track audio tertanam secara native, setiap render menghasilkan paket lengkap yang siap pakai:
- `stiker_wa.webp` — Stiker animasi WA `512×512`, kompresi otomatis `≤ 500 KB`, lengkap dengan metadata EXIF Pack WhatsApp
- `audio_vn_wa.ogg` — Audio format Opus 48 kHz siap kirim sebagai Voice Note / Audio WA pendamping stiker
- `audio_stiker.mp3` — Audio universal MP3
- `stiker_video_audio.mp4` — Video kotak `512×512` (H.264 + AAC) bersuara yang langsung bisa diputar di chat/Status WA
- `stiker_wa_paket.zip` — Seluruh file di atas dalam satu arsip ZIP

## Menjalankan Aplikasi

Pastikan **Node.js ≥ 20** dan **FFmpeg** tersedia di `PATH`, lalu jalankan:

```powershell
npm start
```

Buka di browser: `http://localhost:3456`
