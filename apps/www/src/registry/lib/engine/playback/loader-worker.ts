/**
 * The loader of streamed recordings as it runs in a Worker: `createRecordingLoader`
 * over the origin private file system. It is not imported by the package:
 * `bun run worklet:build` bundles it into `RECORDING_LOADER_WORKER`, the
 * source a page starts the worker from.
 */
import { createRecordingLoader, type RecordingFile } from "./loader";
import type { RecordingLoaderMessage, RecordingLoaderReply } from "./protocol";

/** The file handle a worker can open for synchronous access, which the DOM library leaves out. */
interface SyncFileHandle extends FileSystemFileHandle {
  createSyncAccessHandle: (options: {
    mode: "read-only";
  }) => Promise<RecordingFile>;
}

const scope = globalThis as unknown as {
  FileReaderSync: new () => {
    readAsArrayBuffer: (blob: Blob) => ArrayBuffer;
  };
  onmessage: ((event: MessageEvent<RecordingLoaderMessage>) => void) | null;
  postMessage: (message: RecordingLoaderReply) => void;
};

/** A file read with no lock on it: silent from when another tab removes it. */
const unlocked = (file: File): RecordingFile => {
  const reader = new scope.FileReaderSync();
  return {
    close: () => undefined,
    read: (buffer, { at }) => {
      try {
        const bytes = reader.readAsArrayBuffer(
          file.slice(at, at + buffer.byteLength)
        );
        buffer.set(new Float32Array(bytes));
        return bytes.byteLength;
      } catch {
        return 0;
      }
    },
  };
};

const handle = createRecordingLoader({
  open: async (path) => {
    const folder = await path
      .slice(0, -1)
      .reduce<Promise<FileSystemDirectoryHandle>>(
        async (parent, name) => (await parent).getDirectoryHandle(name),
        navigator.storage.getDirectory()
      );
    const file = (await folder.getFileHandle(
      path.at(-1) ?? ""
    )) as SyncFileHandle;
    try {
      // Read-only, the file opens as many times as it is asked for: by an export beside the player, and by every tab on the project.
      return await file.createSyncAccessHandle({ mode: "read-only" });
    } catch {
      // A browser without modes opens a file once: it is read without a lock.
      return unlocked(await file.getFile());
    }
  },
  reply: (message) => scope.postMessage(message),
});

scope.onmessage = (event) => {
  handle(event.data);
};
