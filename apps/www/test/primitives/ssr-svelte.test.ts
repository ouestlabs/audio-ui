import { describe, expect, test } from "bun:test";
import { render } from "svelte/server";
import Transport from "@/registry/bases/audio-ui/elements/svelte/Transport.svelte";
import FaderFixture from "./fixtures/fader.svelte";
import Fixture from "./fixtures/knob.svelte";
import MeterFixture from "./fixtures/meter.svelte";
import XYPadFixture from "./fixtures/xypad.svelte";
import { EVERY_FEATURE, serverFeatures } from "./server-html.ts";

const BOTTOM_25 = /bottom:\s?25%/;
const LEFT_25 = /left:\s?25%/;
const METER_ROLE = /role="meter"/g;

// Components compiled for the server run apart: `bun run test:svelte-server`.
describe.skipIf(process.env.SVELTE_GENERATE !== "server")(
  "server rendering in Svelte",
  () => {
    test("the same knob.ts writes what the published React knob does", () => {
      const { body } = render(Fixture, {
        props: {
          options: {
            defaultValue: 40,
            format: { style: "unit", unit: "percent" },
            max: 100,
            min: 0,
          },
          thumbLabel: "Cutoff",
        },
      });
      expect(serverFeatures(body)).toEqual(EVERY_FEATURE);
    });

    test("the fader writes its input, the XY pad its slider, and both their places", () => {
      const fader = render(FaderFixture, {
        props: {
          options: { max: 100, min: 0, value: 25 },
          thumbLabel: "Level",
        },
      }).body;
      expect(fader).toContain('type="range"');
      expect(fader).toMatch(BOTTOM_25);
      const pad = render(XYPadFixture, {
        props: {
          options: { value: { x: 25, y: 75 } },
          thumbLabel: "Cursor",
        },
      }).body;
      expect(pad).toContain('role="slider"');
      expect(pad).toMatch(LEFT_25);
    });

    test("the meter writes its channels, levels and indicators", () => {
      const { body } = render(MeterFixture, {
        props: {
          decibels: (formatted: string) => `${formatted} dB`,
          options: { max: 0, min: -60, value: [-30, -60] },
        },
      });
      expect(body.match(METER_ROLE)).toHaveLength(2);
      expect(body).toContain("scaleY(0.5)");
      expect(body).toContain('aria-valuenow="-30"');
    });

    test("the styled transport writes its buttons with their glyphs", () => {
      const { body } = render(Transport, {
        props: { "aria-label": "Transport", metronomable: true },
      });
      expect(body).toContain('data-slot="transport-play"');
      expect(body).toContain('data-slot="transport-needle"');
      expect(body).toContain('stroke-linecap="round"');
    });
  }
);
