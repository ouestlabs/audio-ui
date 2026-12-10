import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_EXPORT,
  EXPORT_FORMATS,
  type ExportSettings,
} from "@/lib/daw/export";
import { useSavedState } from "./use-saved-view";

const formatOf = (settings: ExportSettings) =>
  EXPORT_FORMATS.find((each) => each.format === settings.format) ??
  EXPORT_FORMATS[0];

const known = (settings: ExportSettings) =>
  EXPORT_FORMATS.some((each) => each.format === settings.format);

/** What a quality reads as: bits a sample, or kbps. */
const qualityLabel = (value: number, bits: boolean) => {
  if (!bits) {
    return `${value} kbps`;
  }
  return value === 32 ? "32-bit float" : `${value}-bit`;
};

/**
 * The export's dialog (EXP-003): the format, and its bit depth or its
 * bitrate, kept for the next export. Export renders what `range` says.
 */
export function ExportDialog({
  onExport,
  onOpenChange,
  open,
  range,
}: {
  onExport: (settings: ExportSettings) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** What is rendered, said: the song, or the stretch selected. */
  range: string;
}) {
  const [settings, setSettings] = useSavedState(
    "exportSettings",
    DEFAULT_EXPORT,
    known
  );
  const format = formatOf(settings);
  const bits = format?.bitDepths !== undefined;
  const qualities = format?.bitDepths ?? format?.bitrates ?? [];
  const quality = bits ? settings.bitDepth : settings.bitrate;
  const pickFormat = useCallback(
    (value: unknown) => {
      const next = EXPORT_FORMATS.find((each) => each.format === value);
      if (next) {
        setSettings({
          format: next.format,
          ...(next.bitDepths
            ? { bitDepth: next.bitDepths.at(-2) ?? next.bitDepths[0] }
            : { bitrate: next.bitrates?.at(-1) }),
        });
      }
    },
    [setSettings]
  );
  const pickQuality = useCallback(
    (value: unknown) =>
      setSettings((current) =>
        bits
          ? {
              ...current,
              bitDepth: Number(value) as ExportSettings["bitDepth"],
            }
          : { ...current, bitrate: Number(value) }
      ),
    [bits, setSettings]
  );
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  const exportNow = useCallback(() => {
    onExport(settings);
    onOpenChange(false);
  }, [onExport, onOpenChange, settings]);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>
            {range}, from the main output: it plays through while it is
            recorded.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Select onValueChange={pickFormat} value={settings.format}>
            <SelectTrigger aria-label="Format" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {EXPORT_FORMATS.map((each) => (
                  <SelectItem key={each.format} value={each.format}>
                    {each.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select onValueChange={pickQuality} value={String(quality ?? "")}>
            <SelectTrigger
              aria-label={bits ? "Bit depth" : "Bitrate"}
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {qualities.map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {qualityLabel(value, bits)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Cancel
          </Button>
          <Button onClick={exportNow}>Export</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
