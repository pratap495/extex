// Move MP4 metadata ahead of media data for progressive playback, without re-encoding.
const fs = require('node:fs');
const path = require('node:path');
function boxes(buffer, start = 0, end = buffer.length) {
  const result = [];
  while (start < end) {
    const size = buffer.readUInt32BE(start);
    if (size < 8 || start + size > end) throw new Error('Unsupported MP4 box');
    result.push({ start, size, type: buffer.toString('ascii', start + 4, start + 8) });
    start += size;
  }
  return result;
}
for (const name of ['desktop', 'tablet', 'mobile']) {
  const file = path.join('assets', 'hero-videos', `${name}.mp4`);
  const input = fs.readFileSync(file);
  const top = boxes(input);
  const moov = top.find(box => box.type === 'moov');
  const mdat = top.find(box => box.type === 'mdat');
  if (!moov || !mdat) throw new Error(`Missing MP4 metadata: ${file}`);
  if (moov.start < mdat.start) { console.log(`${name}: already optimized`); continue; }
  const metadata = Buffer.from(input.subarray(moov.start, moov.start + moov.size));
  function update(start, end) {
    for (const box of boxes(metadata, start, end)) {
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(box.type)) {
        update(box.start + 8, box.start + box.size);
      } else if (['stco', 'co64'].includes(box.type)) {
        const count = metadata.readUInt32BE(box.start + 12);
        const width = box.type === 'stco' ? 4 : 8;
        if (16 + count * width > box.size) throw new Error('Invalid chunk table');
        for (let i = 0; i < count; i++) {
          const offset = box.start + 16 + i * width;
          const old = width === 4 ? metadata.readUInt32BE(offset) : Number(metadata.readBigUInt64BE(offset));
          if (old < mdat.start + 8 || old >= mdat.start + mdat.size) throw new Error('Unexpected media offset');
          if (width === 4) metadata.writeUInt32BE(old + moov.size, offset);
          else metadata.writeBigUInt64BE(BigInt(old + moov.size), offset);
        }
      }
    }
  }
  update(0, metadata.length);
  const output = Buffer.concat([input.subarray(0, mdat.start), metadata,
    input.subarray(mdat.start, moov.start), input.subarray(moov.start + moov.size)]);
  if (output.length !== input.length) throw new Error('MP4 size changed unexpectedly');
  fs.writeFileSync(file, output);
  console.log(`${name}: metadata moved to front; media quality unchanged`);
}
