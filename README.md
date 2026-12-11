# Sound Sticker Studio

A small web app that runs on your own computer and turns a video clip (or a TikTok, YouTube, Instagram, Threads or X link) into an animated WhatsApp sticker **with sound**. You trim the clip, frame it, add a caption, pick or mix the audio, and send the result straight to a WhatsApp chat.

> **Expiry date:** this app is valid until WhatsApp ships sound stickers to everyone. Right now they're still in beta, so for the moment we're living in the future. Once the feature reaches your grandma's phone, this repo becomes a museum piece. 🔊🦖

## What it makes

| File | What it is |
| --- | --- |
| `stiker_wa.webp` | Animated sticker, 512×512, kept under 500 KB, with WhatsApp pack metadata and a sound tag |
| `audio_vn_wa.ogg` | The sound as an Opus voice note |
| `audio_stiker.mp3` | The same sound as MP3 |
| `stiker_video_audio.mp4` | The clip as a video with sound, in the aspect ratio you chose (long side 512 px) |
| `stiker_wa_paket.zip` | Everything above in one file |

The framing supports 1:1, 4:3, 3:4, 16:9, 9:16 or a custom ratio. The sticker always stays 512×512 because WhatsApp requires it: a picture that isn't square sits in the middle with clear space around it.

## How to run

**You need**

- [Node.js](https://nodejs.org) 20 or newer
- [FFmpeg](https://ffmpeg.org) (`ffmpeg` and `ffprobe` on your `PATH`)
- Optional: [yt-dlp](https://github.com/yt-dlp/yt-dlp) to import from links, plus [Deno](https://deno.com) for YouTube links
- Optional: Python with [Pillow](https://pypi.org/project/pillow/) to use animated WebP stickers as input

**Start it**

```bash
git clone https://github.com/Myrythm/sound-sticker-studio.git
cd sound-sticker-studio
npm ci
npm start
```

Then open <http://localhost:3456>.

**Settings** (environment variables, all optional)

| Variable | Default | Use |
| --- | --- | --- |
| `PORT` | `3456` | Port to listen on |
| `HOST` | `127.0.0.1` | Set to `0.0.0.0` to open the studio from your phone on the same network |
| `ALLOWED_HOSTS` | | Extra host names to accept, for example `my-pc.local` |
| `WA_AUTH_DIR` | your app-data folder | Where the WhatsApp login is kept |

## Architecture

Everything runs on your machine. The browser only talks to the local server, and the server calls the command-line tools and WhatsApp.

```mermaid
flowchart LR
    subgraph Browser
        UI["Studio page<br/>public/index.html + app.js"]
    end

    subgraph Server["Local Node server (server.js)"]
        Gate["Request gate"]
        API["API routes<br/>upload, import, render, send"]
        Media["lib/media.js<br/>probe and render"]
        DL["lib/url-downloader.js<br/>link import"]
        WA["lib/whatsapp.js<br/>Baileys + wa-sound-sticker"]
    end

    subgraph Tools["Tools on this machine"]
        FF["FFmpeg / ffprobe"]
        YT["yt-dlp (+ Deno)"]
        PY["Python + Pillow"]
    end

    Temp[(".tmp_studio<br/>uploads and exports<br/>deleted after 2 h")]
    Auth[("WhatsApp login<br/>app-data folder")]
    Sites["TikTok, YouTube,<br/>Instagram, Threads, X"]
    WhatsApp["WhatsApp"]

    UI <-->|HTTP on localhost| Gate --> API
    API --> Media & DL & WA
    Media --> FF & PY
    DL --> YT --> Sites
    Media & DL --> Temp
    WA --> Auth
    WA -->|"WhatsApp Web protocol"| WhatsApp
```

**How one export is built**

```mermaid
flowchart LR
    Clip["Clip"] --> Frame["Trim, speed,<br/>frame and caption"] --> Master["Master video"]
    Audio["Clip sound or<br/>separate audio"] --> Mix["Trim, offset,<br/>volume and fades"] --> Sound["Master audio"]
    Sound --> OGG["Voice note .ogg"] & MP3[".mp3"]
    Master & Sound --> MP4[".mp4"]
    Master --> WebP["WebP sticker<br/>quality steps down<br/>until it fits 500 KB"]
    OGG -->|"sound hash"| WebP
    WebP --> Exif["Add WhatsApp<br/>sticker metadata"]
    Exif & OGG & MP3 & MP4 --> Zip[".zip"]
```

## Security

The studio has no login. Instead, it only answers the page it serves itself. Every request passes these checks before it reaches an API route:

```mermaid
flowchart LR
    R["Request"] --> H{"Known<br/>host?"}
    H -- yes --> K{"Network key?<br/>(other devices)"}
    K -- yes --> O{"Same origin?<br/>(POST)"}
    O -- yes --> J{"JSON or<br/>file header?"}
    J -- yes --> OK["API route"]
    H -- no --> X1["403"]
    K -- no --> X2["401"]
    O -- no --> X3["403"]
    J -- no --> X4["415 / 400"]
```

The host check stops DNS rebinding, the key keeps other devices out unless you open the secret startup link, and the last two stop other websites from using the API through your browser.

```mermaid
flowchart LR
    S(["Other<br/>protections"]) --> B["Browser<br/>strict CSP, no framing"]
    S --> F["Files<br/>real media formats only<br/>size limits, 2 h cleanup"]
    S --> L["Links<br/>five sites + FxTwitter<br/>every redirect checked"]
    S --> W["WhatsApp login<br/>kept outside the project"]
```

Good to know:

- **Keep the WhatsApp login folder private.** Anyone with a copy of it can use your WhatsApp account. It lives in `%LOCALAPPDATA%\SoundStickerStudio\wa_auth` on Windows, `~/Library/Application Support/SoundStickerStudio/wa_auth` on macOS and `~/.local/share/sound-sticker-studio/wa_auth` on Linux.
- **The WhatsApp connection is unofficial.** Sending uses [Baileys](https://github.com/WhiskeySockets/Baileys), not an official API, and WhatsApp may limit accounts that use it. A spare number is the safer choice.
- **Use `npm ci`**, not `npm install`, so you get exactly the package versions in `package-lock.json`.
