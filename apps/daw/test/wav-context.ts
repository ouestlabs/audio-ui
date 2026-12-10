/** A context that decodes the WAV files of 32-bit floats the encoder writes, as a browser's would. */
export const wavContext = {
  decodeAudioData: (bytes: ArrayBuffer) => {
    const view = new DataView(bytes);
    let at = 12;
    let channels = 1;
    while (at < bytes.byteLength) {
      const id = String.fromCharCode(
        ...new Uint8Array(bytes.slice(at, at + 4))
      );
      const size = view.getUint32(at + 4, true);
      if (id === "fmt ") {
        channels = view.getUint16(at + 10, true);
      }
      if (id === "data") {
        const all = new Float32Array(bytes.slice(at + 8, at + 8 + size));
        const frames = all.length / channels;
        const data = Array.from({ length: channels }, (_, channel) =>
          Float32Array.from(
            { length: frames },
            (_empty, frame) => all[frame * channels + channel] ?? 0
          )
        );
        return Promise.resolve({
          getChannelData: (channel: number) => data[channel],
          numberOfChannels: channels,
        });
      }
      at += 8 + size;
    }
    return Promise.reject(new Error("No data in this file."));
  },
  sampleRate: 48_000,
} as unknown as BaseAudioContext;
