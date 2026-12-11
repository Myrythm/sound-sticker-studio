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

The studio has no login. Instead, it only answers the page it serves itself, on your own computer. Every request goes through the same checks before it reaches an API route:

```mermaid
flowchart TD
    R["Incoming request"] --> H{"Host header is this<br/>machine or ALLOWED_HOSTS?"}
    H -- no --> X1["403: stops DNS rebinding"]
    H -- yes --> N{"Studio open to the network<br/>and the request is from<br/>another device?"}
    N -- yes --> K{"Has the secret key<br/>from the startup link?"}
    K -- no --> X2["401"]
    K -- yes --> M
    N -- no --> M{"Changes something?<br/>(POST)"}
    M -- no --> OK["Handled"]
    M -- yes --> O{"Same-origin request?"}
    O -- no --> X3["403: another website<br/>tried to use the API"]
    O -- yes --> J{"JSON body, or the<br/>file-name header on uploads?"}
    J -- no --> X4["415 / 400: forces a CORS<br/>preflight that is never allowed"]
    J -- yes --> OK
```

What else protects you:

```mermaid
flowchart LR
    subgraph Page["In the browser"]
        P1["Strict Content Security Policy<br/>no inline scripts"]
        P2["No framing, no referrer,<br/>same-origin isolation"]
    end
    subgraph Files["Files you add"]
        F1["FFmpeg only opens real media formats,<br/>never playlists or scripts"]
        F2["Unsafe file names refused"]
        F3["Uploads up to 250 MB,<br/>downloads up to 200 MB"]
        F4["Temporary files deleted after 2 hours"]
    end
    subgraph Links["Link import"]
        L1["Only the five supported sites,<br/>plus the FxTwitter API for X"]
        L2["Every redirect checked<br/>against the same list"]
        L3["Timeouts on every download"]
    end
    subgraph Account["WhatsApp"]
        A1["Login stored outside the project folder,<br/>so sharing the code can't leak it"]
        A2["Network access needs a new<br/>secret link on every start"]
    end
```

Good to know:

- **Keep the WhatsApp login folder private.** Anyone with a copy of it can use your WhatsApp account. It lives in `%LOCALAPPDATA%\SoundStickerStudio\wa_auth` on Windows, `~/Library/Application Support/SoundStickerStudio/wa_auth` on macOS and `~/.local/share/sound-sticker-studio/wa_auth` on Linux.
- **The WhatsApp connection is unofficial.** Sending uses [Baileys](https://github.com/WhiskeySockets/Baileys), not an official API, and WhatsApp may limit accounts that use it. A spare number is the safer choice.
- **Use `npm ci`**, not `npm install`, so you get exactly the package versions in `package-lock.json`.
