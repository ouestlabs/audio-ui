import type { Settings } from "@/lab/types";

/** The arrangement, its transport and its views, as an app would write them. */
export function arrangementCode(settings: Settings) {
  const confirm = settings.confirm
    ? ', { confirm: "Edits the arrangement" }'
    : "";
  const view = settings.offscreen
    ? "  return null;"
    : `  const { timeline, tracks: rows } = useSequence(arrangement, tracks);
  const play = useTransport(transport);
  return (
    <Timeline {...timeline} {...play.timeline}>
      <TimelineViewport>
        <TimelineRuler aria-label="Position">
          <TimelineRegion aria-label="Loop" value={[play.state.loop.start, play.state.loop.end]} />
          <TimelinePlayhead />
        </TimelineRuler>
        {rows.map((track) => (
          <TimelineTrack key={track.id} track={track.id}>
            <TimelineTrackHeader>{track.label}</TimelineTrackHeader>
            <TimelineLane data-track={track.id}>
              <TimelinePlayhead />
              {track.clips.map((clip) => (
                <TimelineClip clip={clip.id} key={clip.id} value={clip.value}>
                  <TimelineClipHeader>{clip.name}</TimelineClipHeader>
                  <TimelineClipHandle edge="start" />
                  <TimelineClipHandle edge="end" />
                </TimelineClip>
              ))}
            </TimelineLane>
          </TimelineTrack>
        ))}
      </TimelineViewport>
    </Timeline>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { createModelAgent } from "@/lib/models/agent";
import { useSequence, useTransport } from "@/lib/models/react";
import { createSequence } from "@/lib/models/sequence";
import { createTracks } from "@/lib/models/tracks";
import { createTransport } from "@/lib/models/transport";

const arrangement = createSequence(
  {
    id: "arrangement",
    kind: "clips",
    label: "Arrangement",
    lanes: [
      { id: "drums", label: "Drums" },
      { id: "bass", label: "Bass" },
      { id: "keys", label: "Keys" },
    ],
    length: 32,
    step: 1,
  }${confirm}
);
const tracks = createTracks({ sequence: arrangement });
const transport = createTransport({ clock: () => context.currentTime });

const agent = createModelAgent({ page: createAgent() });
agent.register(arrangement);
agent.register(tracks);
agent.register(transport);

export function Arrangement() {
${view}
}
`;
}
