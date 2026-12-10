import fs from 'node:fs/promises';
import crypto from 'node:crypto';

/**
 * Injects WhatsApp Sticker Pack EXIF metadata into an animated/extended WebP (VP8X) file.
 * Follows the official WhatsApp WebP sticker EXIF specification.
 */
export async function injectWhatsAppExif(webpPath, { packName = 'WA Sticker Audio', packAuthor = 'Sticker Studio', emojis = ['🎬', '🔊'] } = {}) {
  const buf = await fs.readFile(webpPath);

  if (buf.length < 30) return false;
  const riff = buf.toString('ascii', 0, 4);
  const webp = buf.toString('ascii', 8, 12);
  const firstChunk = buf.toString('ascii', 12, 16);

  // libwebp_anim always produces a VP8X extended WebP container
  if (riff !== 'RIFF' || webp !== 'WEBP' || firstChunk !== 'VP8X') {
    return false;
  }

  // Strip any existing EXIF chunk if present so we don't duplicate
  const chunks = [];
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const fourcc = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const paddedSize = size + (size % 2);
    const end = Math.min(buf.length, offset + 8 + paddedSize);
    if (fourcc !== 'EXIF') {
      chunks.push(buf.subarray(offset, end));
    }
    offset += 8 + paddedSize;
  }

  if (chunks.length === 0) return false;

  // Clone VP8X chunk and set the EXIF flag bit (bit 3 => 0x08) at byte index 8 of the chunk (offset 20 of file)
  const vp8x = Buffer.from(chunks[0]);
  vp8x[8] = vp8x[8] | 0x08;
  chunks[0] = vp8x;

  // Build WhatsApp Sticker EXIF payload
  const jsonPayload = JSON.stringify({
    'sticker-pack-id': `com.wasticker.studio.${crypto.randomBytes(6).toString('hex')}`,
    'sticker-pack-name': String(packName || 'WA Sticker Audio').slice(0, 64),
    'sticker-pack-publisher': String(packAuthor || 'Sticker Studio').slice(0, 64),
    emojis: Array.isArray(emojis) && emojis.length ? emojis : ['🎬']
  });
  const jsonBytes = Buffer.from(jsonPayload, 'utf8');

  // Little-endian TIFF header with custom WhatsApp tag 0x5741 ('AW')
  const exifHeader = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, // Little-endian TIFF
    0x08, 0x00, 0x00, 0x00, // Offset to first IFD
    0x01, 0x00,             // 1 directory entry
    0x41, 0x57,             // Tag 0x5741
    0x07, 0x00,             // Type: UNDEFINED
    0x00, 0x00, 0x00, 0x00, // Count (filled below)
    0x16, 0x00, 0x00, 0x00  // Offset to payload (22 bytes)
  ]);
  exifHeader.writeUInt32LE(jsonBytes.length, 14);

  const exifData = Buffer.concat([exifHeader, jsonBytes]);
  const exifChunkHeader = Buffer.alloc(8);
  exifChunkHeader.write('EXIF', 0, 4, 'ascii');
  exifChunkHeader.writeUInt32LE(exifData.length, 4);

  const padByte = exifData.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const exifChunk = Buffer.concat([exifChunkHeader, exifData, padByte]);

  const body = Buffer.concat([...chunks, exifChunk]);
  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(4 + body.length, 4);
  riffHeader.write('WEBP', 8, 4, 'ascii');

  const finalBuf = Buffer.concat([riffHeader, body]);
  await fs.writeFile(webpPath, finalBuf);
  return true;
}
