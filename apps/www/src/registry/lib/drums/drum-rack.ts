/**
 * Drum racks: an instrument whose chains are pads. A note plays the pads that
 * answer it, each into its chain's devices: the instrument at the head of the
 * chain, such as a Drum Synth, or else the pad's own sound (a voice of the
 * drum synthesis, or a recording). The rack sums them as any rack does, with
 * its macros over the devices inside, and a pad of a choke group cuts the
 * others of its group short. A pad's chain is built the first time it plays,
 * and the others an idle moment after, so a first hit builds no room it does
 * not play through.
 */
import type { DeviceContext } from "@/engine/device";
import type {
  DrumSound,
  Rack,
  RackChain,
  TrackDevice,
} from "@/models/chain/rack";
import { chainInstrument } from "@/registry/lib/devices/instrument-rack";
import {
  createRackEngine,
  type FindDevice,
  type MacroPositions,
  macroPositions,
  playedState,
} from "@/registry/lib/devices/rack";
import {
  createVoicePool,
  type NotePlayer,
  type VoicePool,
} from "@/registry/lib/devices/voice-pool";
import {
  triggerHihat,
  triggerKick,
  triggerSnare,
} from "@/registry/lib/drums/drum-synthesis";

/** A recording a pad plays: an `AudioBuffer`, or its channels decoded. */
export type PadRecording =
  | AudioBuffer
  | { channels: readonly Float32Array[]; sampleRate: number };

/** The level a recording fades from at the end of its decay, so it stops without a click. */
const FADE_SECONDS = 0.005;

const VOICES = { hat: triggerHihat, kick: triggerKick, snare: triggerSnare };

/** The pads of a drum rack that a note plays: the chains that answer it. */
export function padsOf(rack: Rack, note: number): RackChain[] {
  return rack.chains.filter((chain) => chain.pad?.note === note);
}

/**
 * A drum rack playing on a context: a note player whose note on plays the
 * pads of its pitch, as loud as its velocity, and rings for their decay; a
 * note off lets nothing go, and `release` takes back the hits that start after
 * its time, as a stop does, those sounding ringing out. Its sound comes out at
 * `output`.
 */
export interface DrumRackEngine extends NotePlayer {
  /** What the pad `id`'s chain gives the rack's sum, after its devices and its mix: what a meter of the pad reads. Asked for, the chain is built if it was not yet. */
  chainOutput: (id: string) => AudioNode | undefined;
  /** How long it delays the sound, in seconds: its slowest chain. */
  latency: () => number;
  readonly output: AudioNode;
  /** Brings the pads, their chains and the macros in step with `rack`, the recordings the pads name in `recordings`. */
  update: (
    rack: Rack,
    context?: DeviceContext,
    recordings?: ReadonlyMap<string, PadRecording>,
    outer?: MacroPositions
  ) => void;
}

/** How fast a choked pad falls silent, as a time constant in seconds. */
const CHOKE_SECONDS = 0.01;
/** The pitch a pad's instrument is played at, whatever note the pad answers: middle C, so a melodic instrument on a pad plays in its own key. */
const PAD_PITCH = 60;
/** How many voices a pad's instrument has, when it is not one engine for every note. */
const PAD_VOICES = 4;

/** Runs `run` once the page is idle, or soon where the browser cannot tell. */
function whenIdle(run: () => void) {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run);
  } else {
    setTimeout(run, 1);
  }
}

/** A pad's instrument: the device it is, played by a pool of voices into the pad. */
interface PadPlayer {
  device: TrackDevice;
  pool: VoicePool;
}

/**
 * Plays drum racks on `ctx`. A hit plays each pad of its note once: the
 * instrument at the head of the pad's chain, given the note's velocity and
 * let go with its note off, or else the pad's sound, through a gain as loud as
 * the velocity, ringing for its decay whatever the note's length. Every pad
 * sounds through a gain of its own, which a hit on another pad of its choke
 * group closes, and which a stop closes as each hit told after it comes. A
 * pad's chain is built when it is first played or metered, a soloed one at
 * once, and the others one an idle moment after an update; `ready` builds
 * them all. Devices are made with `find`.
 */
export function createDrumRackEngine(
  ctx: BaseAudioContext,
  find: FindDevice
): DrumRackEngine {
  const rack = createRackEngine(ctx, find, { fed: false });
  let current: Rack = { chains: [], macros: [] };
  let context: DeviceContext | undefined;
  let outer: MacroPositions | undefined;
  /** The pads whose chains are built: the others are built as they are first played, or an idle moment after an update. */
  const awake = new Set<string>();
  let idling = false;
  let disposed = false;
  /** The times of the hits told to each pad's instrument and not heard yet, which a stop silences as they come. */
  const told = new Map<string, number[]>();
  let recordings: ReadonlyMap<string, PadRecording> = new Map();
  const buffers = new WeakMap<object, AudioBuffer>();
  let pending: { gain: GainNode; time: number }[] = [];
  /** Each pad's own gain, between what it plays and its chain: what a choke closes. */
  const padGains = new Map<string, GainNode>();
  const players = new Map<string, PadPlayer>();

  const bufferOf = (id: string): AudioBuffer | undefined => {
    const source = recordings.get(id);
    if (!source) {
      return;
    }
    if ("getChannelData" in source) {
      return source;
    }
    const made = buffers.get(source);
    if (made) {
      return made;
    }
    const channels = source.channels.slice(0, 2);
    const buffer = ctx.createBuffer(
      Math.max(1, channels.length),
      channels[0]?.length || 1,
      source.sampleRate
    );
    for (const [index, channel] of channels.entries()) {
      buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, index);
    }
    buffers.set(source, buffer);
    return buffer;
  };

  const play = (sound: DrumSound, into: AudioNode, time: number) => {
    if (sound.kind === "synth") {
      VOICES[sound.voice](ctx, into, time, {
        decay: sound.decay,
        tune: sound.tune,
      });
      return;
    }
    const buffer = bufferOf(sound.recording);
    if (!buffer) {
      return;
    }
    const source = ctx.createBufferSource();
    const fade = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** (sound.tune / 12);
    const end = time + sound.decay;
    fade.gain.setValueAtTime(1, Math.max(time, end - FADE_SECONDS));
    fade.gain.linearRampToValueAtTime(0, end);
    source.connect(fade).connect(into);
    source.start(time);
    source.stop(end);
  };

  /** The pad's own gain into its chain, made the first time it is needed. */
  const padGainOf = (chain: string): GainNode | undefined => {
    const kept = padGains.get(chain);
    if (kept) {
      return kept;
    }
    const input = rack.chainInput(chain);
    if (!input) {
      return;
    }
    const gain = ctx.createGain();
    gain.connect(input);
    padGains.set(chain, gain);
    return gain;
  };

  const dropPad = (chain: string) => {
    players.get(chain)?.pool.dispose();
    players.delete(chain);
    padGains.get(chain)?.disconnect();
    padGains.delete(chain);
  };

  /** Brings the instrument at the head of a pad's chain in step: made, updated, or let go when the pad has none. */
  const syncPlayer = (
    chain: RackChain,
    positions: ReturnType<typeof macroPositions>
  ) => {
    const played = chain.pad ? chainInstrument(chain.devices, find) : undefined;
    const player = players.get(chain.id);
    if (!played) {
      player?.pool.dispose();
      players.delete(chain.id);
      return;
    }
    const values = playedState(played.device, played.entry, positions);
    if (
      player?.device.id === played.device.id &&
      player.pool.entry === played.entry
    ) {
      player.pool.update(values, context);
      player.device = played.device;
      return;
    }
    const into = padGainOf(chain.id);
    if (!into) {
      return;
    }
    player?.pool.dispose();
    players.set(chain.id, {
      device: played.device,
      pool: createVoicePool(
        ctx,
        played.entry,
        values,
        context,
        PAD_VOICES,
        into
      ),
    });
  };

  /** Builds and brings in step the chains of the pads that are awake, their instruments too, the pads gone let go. */
  const apply = () => {
    const kept = new Set(current.chains.map((chain) => chain.id));
    for (const id of [...awake]) {
      if (!kept.has(id)) {
        awake.delete(id);
      }
    }
    rack.update(
      {
        ...current,
        chains: current.chains.filter((chain) => awake.has(chain.id)),
      },
      context,
      outer
    );
    const positions = macroPositions(current, outer);
    for (const chain of [...padGains.keys(), ...players.keys()]) {
      if (!awake.has(chain)) {
        dropPad(chain);
      }
    }
    for (const chain of current.chains) {
      if (awake.has(chain.id)) {
        syncPlayer(chain, positions);
      }
    }
  };

  /** Builds the chains of the pads `ids` that are not built yet. */
  const wake = (ids: readonly string[]) => {
    const fresh = ids.filter(
      (id) => !awake.has(id) && current.chains.some((chain) => chain.id === id)
    );
    if (fresh.length === 0) {
      return;
    }
    for (const id of fresh) {
      awake.add(id);
    }
    apply();
  };

  /** Builds the chains still asleep, one an idle moment. */
  const wakeIdle = () => {
    if (idling || disposed) {
      return;
    }
    const next = current.chains.find((chain) => !awake.has(chain.id));
    if (!next) {
      return;
    }
    idling = true;
    whenIdle(() => {
      idling = false;
      if (!disposed) {
        wake([next.id]);
        wakeIdle();
      }
    });
  };

  const cancel = (time: number) => {
    for (const hit of pending) {
      if (hit.time > time) {
        hit.gain.disconnect();
      }
    }
    pending = [];
    for (const player of players.values()) {
      player.pool.release(time);
    }
    // A choke still ahead does not cut what plays after the stop.
    for (const gain of padGains.values()) {
      gain.gain.cancelScheduledValues(time);
    }
    // An instrument's hit told for after the stop is silenced as it comes: the pad closes then, and its next hit opens it.
    for (const [chain, times] of told) {
      const next = Math.min(...times.filter((at) => at > time));
      if (Number.isFinite(next)) {
        padGains.get(chain)?.gain.setValueAtTime(0, next);
      }
    }
    told.clear();
  };

  /** Cuts short the other pads of `chain`'s choke group at `time`. */
  const choke = (chain: RackChain, time: number) => {
    const group = chain.pad?.choke;
    if (group === undefined) {
      return;
    }
    for (const other of current.chains) {
      if (other.id !== chain.id && other.pad?.choke === group) {
        padGains.get(other.id)?.gain.setTargetAtTime(0, time, CHOKE_SECONDS);
      }
    }
  };

  const hit = (note: number, velocity: number, time: number, id: string) => {
    if (velocity <= 0) {
      return;
    }
    pending = pending.filter((item) => item.time > ctx.currentTime);
    const pads = padsOf(current, note);
    wake(pads.map((chain) => chain.id));
    for (const chain of pads) {
      const into = padGainOf(chain.id);
      if (!(into && chain.pad)) {
        continue;
      }
      choke(chain, time);
      into.gain.cancelScheduledValues(time);
      into.gain.setValueAtTime(1, time);
      const player = players.get(chain.id);
      if (player) {
        player.pool.noteOn(
          { pitch: PAD_PITCH, velocity },
          time,
          `${id}:${chain.id}`
        );
        told.set(chain.id, [
          ...(told.get(chain.id) ?? []).filter((at) => at > ctx.currentTime),
          time,
        ]);
      } else if (chain.pad.sound) {
        const gain = ctx.createGain();
        gain.gain.value = Math.min(1, velocity);
        gain.connect(into);
        play(chain.pad.sound, gain, time);
        pending.push({ gain, time });
      }
    }
  };

  return {
    chainOutput: (id) => {
      wake([id]);
      return rack.chainOutput(id);
    },
    dispose: () => {
      disposed = true;
      for (const item of pending) {
        item.gain.disconnect();
      }
      pending = [];
      for (const chain of [...padGains.keys(), ...players.keys()]) {
        dropPad(chain);
      }
      rack.dispose();
    },
    latency: rack.latency,
    // A pad's instrument is let go; a pad's own sound rings for its decay, whatever the note's length.
    noteOff: (time, id) => {
      for (const [chain, player] of players) {
        player.pool.noteOff(time, `${id}:${chain}`);
      }
    },
    noteOn: (note, time, id) => hit(note.pitch, note.velocity, time, id),
    output: rack.output,
    ready: async () => {
      wake(current.chains.map((chain) => chain.id));
      await Promise.all([
        rack.ready(),
        ...[...players.values()].map((player) => player.pool.ready()),
      ]);
    },
    release: cancel,
    update: (next, nextContext, sources, macros) => {
      current = next;
      context = nextContext;
      outer = macros;
      if (sources) {
        recordings = sources;
      }
      // A solo leaves the other pads silent: the soloed ones are built at once, so none sounds that should not.
      for (const chain of next.chains) {
        if (chain.mix?.soloed) {
          awake.add(chain.id);
        }
      }
      apply();
      wakeIdle();
    },
  };
}
