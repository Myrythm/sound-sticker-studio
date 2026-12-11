import fs from 'node:fs/promises';
import path from 'node:path';
import pino from 'pino';
import QRCode from 'qrcode';
import * as baileys from '@whiskeysockets/baileys';
import { installSoundStickerCodec, sendSoundSticker } from 'wa-sound-sticker';

const {
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  proto,
  useMultiFileAuthState
} = baileys;
const makeWASocket = typeof baileys.default === 'function' ? baileys.default : baileys.makeWASocket;

// Hook WhatsApp Sound Sticker protobuf codec (field 134 -> FutureProofMessage -> StickerMessage + field 26 AudioMessage)
installSoundStickerCodec(proto);

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function summarizeSelection(items) {
  const list = [];
  if (items?.sticker) {
    list.push(items.includeAudioInSticker ? 'Sticker with sound' : 'Sticker');
  }
  if (items?.voiceNote) list.push('Voice note');
  if (items?.video) list.push('Square video');
  return list;
}

function resolveTargetJid(sock, targetPhone) {
  const cleaned = String(targetPhone || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'self') {
    const selfJid = jidNormalizedUser(sock.user?.id || '');
    if (!selfJid) {
      throw new Error('Couldn\'t read the linked WhatsApp account. Unlink it and link again.');
    }
    return { jid: selfJid, label: 'your own chat' };
  }

  let digits = cleaned.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  if (digits.length < 8 || digits.length > 15) {
    throw new Error('Enter a phone number with 8 to 15 digits, for example 081234567890 or 6281234567890.');
  }
  return { jid: `${digits}@s.whatsapp.net`, label: `+${digits}` };
}

class WhatsAppSender {
  constructor(authDir) {
    this.authDir = authDir;
    this.sock = null;
    this.state = 'idle'; // idle | connecting | qr | connected | sending | sent | error
    this.connected = false;
    this.qrDataUrl = null;
    this.user = null;
    this.pendingDelivery = null;
    this.lastResult = null;
    this.error = null;
    this.reconnectAttempts = 0;
    this.manualCancel = false;
    this.startingPromise = null;
    this.waiters = new Set();
    this.authReady = Promise.resolve();
  }

  /**
   * Moves a login saved by older versions inside the project folder (.tmp_studio)
   * to authDir, so zipping, sharing or syncing the project can't leak it.
   */
  moveLegacyAuth(legacyDir) {
    this.authReady = (async () => {
      if (path.resolve(legacyDir) === path.resolve(this.authDir) || !(await pathExists(legacyDir))) return;
      if (!(await pathExists(path.join(legacyDir, 'creds.json')))) {
        // An unfinished link attempt: nothing worth keeping.
        await fs.rm(legacyDir, { recursive: true, force: true }).catch(() => {});
        return;
      }
      if (await pathExists(this.authDir)) {
        console.warn(`An older WhatsApp login is still in ${legacyDir}. Delete that folder if you no longer need it.`);
        return;
      }
      try {
        await fs.mkdir(path.dirname(this.authDir), { recursive: true, mode: 0o700 });
        await fs.cp(legacyDir, this.authDir, { recursive: true, errorOnExist: true, force: false });
        await fs.access(path.join(this.authDir, 'creds.json'));
        await fs.rm(legacyDir, { recursive: true, force: true });
        console.log(`Moved the WhatsApp login out of the project folder, to ${this.authDir}`);
      } catch (err) {
        await fs.rm(this.authDir, { recursive: true, force: true }).catch(() => {});
        this.authDir = legacyDir;
        console.warn(`Couldn't move the WhatsApp login (${err.message}). It stays in ${legacyDir} for now.`);
      }
    })();
    return this.authReady;
  }

  notifyWaiters() {
    for (const fn of this.waiters) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }

  getStatus() {
    return {
      state: this.state,
      connected: this.connected,
      qrDataUrl: this.qrDataUrl,
      user: this.user,
      pendingSummary: this.pendingDelivery ? summarizeSelection(this.pendingDelivery.items) : null,
      lastResult: this.lastResult,
      error: this.error
    };
  }

  async ensureConnecting() {
    if (this.connected && this.sock) return;
    if (this.startingPromise) return this.startingPromise;

    this.manualCancel = false;
    this.state = 'connecting';
    this.error = null;
    this.qrDataUrl = null;
    this.notifyWaiters();

    this.startingPromise = (async () => {
      try {
        await this.authReady;
        await fs.mkdir(this.authDir, { recursive: true, mode: 0o700 });
        const { state: authState, saveCreds } = await useMultiFileAuthState(this.authDir);

        let version;
        try {
          const v = await fetchLatestBaileysVersion();
          version = v.version;
        } catch {
          version = undefined;
        }

        const sock = makeWASocket({
          ...(version ? { version } : {}),
          auth: authState,
          logger: pino({ level: 'silent' }),
          browser: ['StikerWA Studio', 'Chrome', '1.0.0'],
          printQRInTerminal: false,
          syncFullHistory: false,
          markOnlineOnConnect: false,
          generateHighQualityLinkPreview: false
        });

        this.sock = sock;
        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', async (update) => {
          // Ignore stale sockets
          if (this.sock !== sock) return;

          const { connection, lastDisconnect, qr } = update;

          if (qr) {
            try {
              this.qrDataUrl = await QRCode.toDataURL(qr, {
                width: 260,
                margin: 2,
                color: { dark: '#141412', light: '#FFFFFF' }
              });
              this.state = 'qr';
              this.error = null;
              this.notifyWaiters();
            } catch (err) {
              this.error = `Couldn't create the QR code: ${err.message}`;
              this.state = 'error';
              this.notifyWaiters();
            }
          }

          if (connection === 'open') {
            this.connected = true;
            this.qrDataUrl = null;
            this.reconnectAttempts = 0;
            this.error = null;
            const normId = jidNormalizedUser(sock.user?.id || '');
            this.user = {
              id: normId,
              phone: normId.split('@')[0] || '',
              name: sock.user?.name || ''
            };
            this.state = 'connected';
            this.notifyWaiters();

            if (this.pendingDelivery) {
              const job = this.pendingDelivery;
              this.pendingDelivery = null;
              await this.executeDelivery(job);
            }
          }

          if (connection === 'close') {
            this.connected = false;
            this.sock = null;
            this.qrDataUrl = null;

            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const isLoggedOut = statusCode === DisconnectReason.loggedOut;
            const isRestartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;

            if (isLoggedOut) {
              await fs.rm(this.authDir, { recursive: true, force: true }).catch(() => {});
              this.user = null;
              if (this.pendingDelivery && !this.manualCancel) {
                // Re-start once cleanly to issue a fresh QR code
                this.reconnectAttempts += 1;
                if (this.reconnectAttempts <= 2) {
                  this.startingPromise = null;
                  setTimeout(() => this.ensureConnecting(), 500);
                  return;
                }
                this.pendingDelivery = null;
                this.state = 'error';
                this.error = 'WhatsApp was unlinked. Send again to get a new QR code.';
              } else {
                this.state = 'idle';
              }
              this.notifyWaiters();
              return;
            }

            if (this.manualCancel) {
              this.state = 'idle';
              this.notifyWaiters();
              return;
            }

            if (isRestartRequired || (this.pendingDelivery && this.reconnectAttempts < 4)) {
              this.reconnectAttempts += 1;
              this.state = 'connecting';
              this.notifyWaiters();
              this.startingPromise = null;
              setTimeout(() => this.ensureConnecting(), isRestartRequired ? 400 : 1200);
              return;
            }

            if (this.pendingDelivery) {
              this.pendingDelivery = null;
              this.state = 'error';
              this.error = 'WhatsApp disconnected before sending. Try again.';
            } else {
              this.state = 'idle';
            }
            this.notifyWaiters();
          }
        });
      } catch (err) {
        this.state = 'error';
        this.error = `Couldn't connect to WhatsApp: ${err.message}`;
        this.pendingDelivery = null;
        this.notifyWaiters();
      } finally {
        this.startingPromise = null;
      }
    })();

    return this.startingPromise;
  }

  async executeDelivery(delivery) {
    if (!this.sock || !this.connected) {
      throw new Error('WhatsApp isn\'t linked yet.');
    }

    this.state = 'sending';
    this.error = null;
    this.lastResult = null;
    this.notifyWaiters();

    try {
      const { jid, label } = resolveTargetJid(this.sock, delivery.targetPhone);
      const sentItems = [];

      if (delivery.items.sticker && delivery.files.webpPath) {
        const webpBuf = await fs.readFile(delivery.files.webpPath);
        const attachAudio = Boolean(delivery.items.includeAudioInSticker && delivery.files.oggPath);
        const audioBuf = attachAudio ? await fs.readFile(delivery.files.oggPath) : null;

        await sendSoundSticker(this.sock, jid, {
          webpBuffer: webpBuf,
          width: 512,
          height: 512,
          isAnimated: true,
          emojis: [attachAudio ? '🔊' : '✨'],
          audioBuffer: audioBuf,
          audioSeconds: attachAudio ? Math.max(1, Math.round(delivery.webpDuration || delivery.duration || 3)) : null,
          audioMimetype: attachAudio ? 'audio/ogg; codecs=opus' : null,
          soundSha256: attachAudio ? (delivery.soundSha256 || null) : null,
          baileys
        });

        sentItems.push(attachAudio ? 'Sticker with sound' : 'Animated sticker');
      }

      if (delivery.items.voiceNote && delivery.files.oggPath) {
        if (sentItems.length > 0) await delay(350);
        const oggBuf = await fs.readFile(delivery.files.oggPath);
        await this.sock.sendMessage(jid, {
          audio: oggBuf,
          mimetype: 'audio/ogg; codecs=opus',
          ptt: true,
          seconds: Math.max(1, Math.round(delivery.duration || 3))
        });
        sentItems.push('Voice note');
      }

      if (delivery.items.video && delivery.files.mp4Path) {
        if (sentItems.length > 0) await delay(350);
        const mp4Buf = await fs.readFile(delivery.files.mp4Path);
        await this.sock.sendMessage(jid, {
          video: mp4Buf,
          mimetype: 'video/mp4'
        });
        sentItems.push('Square video');
      }

      if (sentItems.length === 0) {
        throw new Error('None of the chosen files are available. Export the sticker again.');
      }

      this.lastResult = {
        sentItems,
        targetLabel: label,
        at: Date.now()
      };
      this.state = 'sent';
      this.notifyWaiters();
      return this.lastResult;
    } catch (err) {
      this.state = 'error';
      this.error = err.message || 'Couldn\'t send to WhatsApp.';
      this.notifyWaiters();
      throw err;
    }
  }

  async queueAndSend(delivery) {
    const selected = summarizeSelection(delivery.items);
    if (selected.length === 0) {
      throw new Error('Choose at least one item to send.');
    }

    this.error = null;
    this.lastResult = null;

    if (this.connected && this.sock) {
      await this.executeDelivery(delivery);
      return this.getStatus();
    }

    this.pendingDelivery = delivery;
    this.reconnectAttempts = 0;
    await this.ensureConnecting();

    // Wait briefly so the initial response already carries the QR Data URL (or connected/sent status)
    await new Promise((resolve) => {
      if (this.qrDataUrl || this.state === 'sent' || this.state === 'error') {
        resolve();
        return;
      }
      const onUpdate = () => {
        if (this.qrDataUrl || this.state === 'sent' || this.state === 'error') {
          clearTimeout(timer);
          this.waiters.delete(onUpdate);
          resolve();
        }
      };
      const timer = setTimeout(() => {
        this.waiters.delete(onUpdate);
        resolve();
      }, 4500);
      this.waiters.add(onUpdate);
    });

    return this.getStatus();
  }

  async cancelPending() {
    this.pendingDelivery = null;
    if (!this.connected) {
      this.manualCancel = true;
      try {
        this.sock?.end(undefined);
      } catch {
        // ignore
      }
      this.sock = null;
      this.qrDataUrl = null;
      this.state = 'idle';
      this.error = null;
    } else {
      this.state = 'connected';
      this.error = null;
    }
    this.notifyWaiters();
    return this.getStatus();
  }

  async logout() {
    await this.authReady;
    this.manualCancel = true;
    this.pendingDelivery = null;
    try {
      if (this.sock) {
        await this.sock.logout().catch(() => {});
        this.sock.end(undefined);
      }
    } catch {
      // ignore
    }
    this.sock = null;
    this.connected = false;
    this.qrDataUrl = null;
    this.user = null;
    this.lastResult = null;
    this.error = null;
    this.state = 'idle';
    await fs.rm(this.authDir, { recursive: true, force: true }).catch(() => {});
    this.notifyWaiters();
    return this.getStatus();
  }
}

let instance = null;

export function getWhatsAppSender(authDir) {
  if (!instance) {
    instance = new WhatsAppSender(authDir);
  }
  return instance;
}
