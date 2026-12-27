import { describe, expect, it } from "bun:test";
import type { ModelChange } from "../model";
import { createParameter } from "../parameter";
import { createSelection } from "../selection";
import { createSequence } from "../sequence";
import { placesOf } from "../time";
import { createTracks } from "../tracks";
import { createTransport, loopOf } from "../transport";
import { createHold, createRelay, dragStep, type Gestured, viewStep } from ".";

const DRAG = { reason: "drag", source: "mouse" } as const;
const KEY = { reason: "keyboard", source: "keyboard" } as const;

const LEVEL = { default: 0, id: "level", label: "Level", max: 10, min: 0 };

/** A level its guard keeps at 5 or under, and what its listeners heard. */
const level = () => {
  const parameter = createParameter(LEVEL);
  parameter.guard((value, details) => {
    if ((value as number) > 5) {
      details.cancel();
    }
  });
  const heard: string[] = [];
  parameter.subscribe((change) =>
    heard.push(
      change.type === "commit"
        ? `commit ${String(change.previous)} to ${String(change.value)}`
        : `${change.reason} ${String(change.value)}`
    )
  );
  return { heard, parameter };
};

const twoTracks = () =>
  createSequence({
    id: "song",
    kind: "clips",
    label: "Song",
    lanes: [
      { id: "drums", label: "Drums" },
      { id: "bass", label: "Bass" },
    ],
    length: 32,
    step: 1,
  });

type Subject = Gestured & {
  end: () => void;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
};

/** Each model a drag holds in one gesture: a change made inside it, and what it reads. */
const MODELS: [
  string,
  () => { change: () => void; model: Subject; read: () => unknown },
][] = [
  [
    "a parameter",
    () => {
      const model = createParameter(LEVEL);
      return {
        change: () => model.set(3, DRAG),
        model,
        read: () => model.get(),
      };
    },
  ],
  [
    "a sequence",
    () => {
      const model = twoTracks();
      return {
        change: () =>
          model.edit(
            [{ item: { lane: "drums", length: 4, start: 0 }, type: "add" }],
            DRAG
          ),
        model,
        read: () => model.get(),
      };
    },
  ],
  [
    "the tracks",
    () => {
      const model = createTracks({ sequence: twoTracks() });
      return {
        change: () => model.resize("Bass", 96, DRAG),
        model,
        read: () => model.get(),
      };
    },
  ],
  [
    "the selection",
    () => {
      const model = createSelection({
        places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
        sequence: twoTracks(),
      });
      return {
        change: () => model.select(4, 8, ["drums"], DRAG),
        model,
        read: () => model.get(),
      };
    },
  ],
  [
    "the loop",
    () => {
      const transport = createTransport();
      const model = loopOf(transport);
      return {
        change: () => transport.loop(4, 8, DRAG),
        model,
        // Its edges: switching the loop on or off is no step of it.
        read: () => model.get(),
      };
    },
  ],
];

describe.each(MODELS)("the gesture of %s", (_, make) => {
  const told = (model: Subject) => {
    const heard: string[] = [];
    model.subscribe((change) =>
      heard.push(
        change.type === "commit"
          ? "commit"
          : `change ${change.reason} ${change.gesture}`
      )
    );
    return heard;
  };

  it("opens once: begin says it opened one, and not again while it is open", () => {
    const { model } = make();
    expect(model.begin(DRAG)).toBe(true);
    expect(model.begin(DRAG)).toBe(false);
    model.end();
    expect(model.begin(DRAG)).toBe(true);
  });

  it("ends in one commit of what it changed", () => {
    const { change, model } = make();
    const heard = told(model);
    model.begin(DRAG);
    change();
    expect(heard).toEqual(["change drag true"]);
    model.end();
    expect(heard).toEqual(["change drag true", "commit"]);
  });

  it("dropped, puts back what it changed, told as a change and never committed", () => {
    const { change, model, read } = make();
    const before = read();
    const heard = told(model);
    model.begin(DRAG);
    change();
    model.cancel();
    expect(read()).toEqual(before);
    expect(heard).toEqual(["change drag true", "change cancel false"]);
    // Closed: the end that follows commits nothing, and the next change is its own commit.
    model.end();
    expect(heard).toHaveLength(2);
    change();
    expect(heard.at(-1)).toBe("commit");
  });

  it("dropped with nothing changed, tells nothing", () => {
    const { model } = make();
    const heard = told(model);
    model.begin(DRAG);
    model.cancel();
    expect(heard).toEqual([]);
  });
});

describe("dragStep, a step of a drag", () => {
  it("opens the gesture with the first step taken: the steps until the commit are one", () => {
    const { heard, parameter } = level();
    expect(dragStep(parameter, DRAG, () => parameter.set(2, DRAG)).ok).toBe(
      true
    );
    expect(dragStep(parameter, DRAG, () => parameter.set(4, DRAG)).ok).toBe(
      true
    );
    parameter.end();
    expect(heard).toEqual(["drag 2", "drag 4", "commit 0 to 4"]);
  });

  it("refused from the first step, leaves no gesture open: the next change is its own commit", () => {
    const { heard, parameter } = level();
    expect(dragStep(parameter, DRAG, () => parameter.set(8, DRAG)).ok).toBe(
      false
    );
    parameter.set(3, KEY);
    expect(heard).toEqual(["keyboard 3", "commit 0 to 3"]);
    // The commit a primitive skips for a drag it never moved has nothing to end.
    parameter.end();
    expect(heard).toHaveLength(2);
  });

  it("refused once a step was taken, leaves the gesture to the commit", () => {
    const { heard, parameter } = level();
    dragStep(parameter, DRAG, () => parameter.set(2, DRAG));
    expect(dragStep(parameter, DRAG, () => parameter.set(8, DRAG)).ok).toBe(
      false
    );
    expect(dragStep(parameter, DRAG, () => parameter.set(5, DRAG)).ok).toBe(
      true
    );
    parameter.end();
    expect(heard).toEqual(["drag 2", "drag 5", "commit 0 to 5"]);
  });

  it("keeps a gesture it did not open, refused or not", () => {
    const { heard, parameter } = level();
    parameter.begin(KEY);
    parameter.set(1, KEY);
    dragStep(parameter, DRAG, () => parameter.set(8, DRAG));
    expect(parameter.get()).toBe(1);
    parameter.end();
    expect(heard).toEqual(["keyboard 1", "commit 0 to 1"]);
  });

  it("on several models, a first step refused puts back each one it opened, the one it moved too", () => {
    const x = level();
    const y = level();
    const moved = dragStep([x.parameter, y.parameter], DRAG, () => {
      const movedX = x.parameter.set(2, DRAG);
      const movedY = y.parameter.set(8, DRAG);
      return { ok: movedX.ok && movedY.ok };
    });
    expect(moved.ok).toBe(false);
    expect([x.parameter.get(), y.parameter.get()]).toEqual([0, 0]);
    expect(x.heard).toEqual(["drag 2", "cancel 0"]);
    expect(y.heard).toEqual([]);
    // Neither holds a gesture: a key moves each at once.
    x.parameter.set(1, KEY);
    y.parameter.set(1, KEY);
    expect([x.heard.at(-1), y.heard.at(-1)]).toEqual([
      "commit 0 to 1",
      "commit 0 to 1",
    ]);
  });
});

describe("a view's step", () => {
  it("is a step of the gesture, and a change told as a cancel gives it up: the value back, no commit", () => {
    const { heard, parameter } = level();
    expect(viewStep(parameter, DRAG, () => parameter.set(3, DRAG))).toBe(true);
    expect(viewStep(parameter, DRAG, () => parameter.set(4, DRAG))).toBe(true);
    expect(parameter.read()).toMatchObject({ gesture: "drag", value: 4 });
    // What the view reports as it gives the drag up is not set: the gesture's start comes back.
    expect(
      viewStep(parameter, { reason: "cancel", source: "keyboard" }, () =>
        parameter.set(9, KEY)
      )
    ).toBe(true);
    expect(parameter.read()).not.toHaveProperty("gesture");
    expect(parameter.get()).toBe(0);
    expect(heard).toStrictEqual(["drag 3", "drag 4", "cancel 0"]);
  });

  it("says the guard refused a step, and leaves no gesture open", () => {
    const { parameter } = level();
    expect(viewStep(parameter, DRAG, () => parameter.set(8, DRAG))).toBe(false);
    expect(parameter.read()).not.toHaveProperty("gesture");
  });
});

describe("a relay, a gesture carried to the model written to", () => {
  const relayed = () => {
    const from = level().parameter;
    const { heard, parameter: to } = level();
    const relay = createRelay(to);
    from.subscribe((change) =>
      relay.change(change, (origin) => to.set(from.get(), origin))
    );
    return { from, heard, relay, to };
  };
  const drag = (from: ReturnType<typeof relayed>["from"], value: number) =>
    viewStep(from, DRAG, () => from.set(value, DRAG));

  it("commits once what a gesture changed", () => {
    const { from, heard } = relayed();
    drag(from, 1);
    drag(from, 2);
    from.end();
    expect(heard).toEqual(["drag 1", "drag 2", "commit 0 to 2"]);
  });

  it("puts back a gesture given up, and leaves the next change its own", () => {
    const { from, heard, to } = relayed();
    drag(from, 4);
    viewStep(from, { ...DRAG, reason: "cancel" }, () => from.set(0, DRAG));
    expect(to.get()).toBe(0);
    to.set(1, KEY);
    expect(heard).toEqual([
      "drag 4",
      "cancel 0",
      "keyboard 1",
      "commit 0 to 1",
    ]);
  });

  for (const how of ["cancel", "end"] as const) {
    it(`closes with a gesture back where it began, by ${how}`, () => {
      const { from, heard, to } = relayed();
      drag(from, 4);
      drag(from, 0);
      from[how]();
      to.set(1, KEY);
      expect(heard.filter((each) => each.startsWith("commit"))).toEqual([
        "commit 0 to 1",
      ]);
    });
  }

  it("keeps what the others changed when one of a shared gesture is back where it began", () => {
    const parameters = ["pan", "volume"].map((id) => ({ ...LEVEL, id }));
    const tracks = createTracks({ parameters, sequence: twoTracks() });
    const heard: string[] = [];
    tracks.subscribe((change) => heard.push(change.type));
    const relay = createRelay(tracks);
    const [pan, sent] = parameters.map((each) => {
      const from = createParameter(each);
      from.subscribe((change) =>
        relay.change(change, (origin) =>
          tracks.setValue("drums", each.id, from.get(), origin)
        )
      );
      return from;
    }) as [
      ReturnType<typeof createParameter>,
      ReturnType<typeof createParameter>,
    ];
    for (const value of [4, 0]) {
      drag(pan, value);
      drag(sent, 3);
    }
    pan.end();
    sent.end();
    expect(tracks.value("drums", "volume")).toBe(3);
    expect(heard.filter((each) => each === "commit")).toHaveLength(1);
  });

  it("keeps what was changed when it stops in the middle", () => {
    const { from, heard, relay } = relayed();
    drag(from, 2);
    relay.stop();
    expect(heard.at(-1)).toBe("commit 0 to 2");
  });
});

/** What a page sends: a press of the pointer, of a key, a notch of the wheel. */
const page = () => {
  const view = new EventTarget();
  const send = (type: string, init: object = {}) =>
    view.dispatchEvent(Object.assign(new Event(type), init));
  return {
    cancel: (pointerId = 1) => send("pointercancel", { pointerId }),
    down: (pointerId = 1) => send("pointerdown", { pointerId }),
    keyDown: (key: string, repeat = false) => send("keydown", { key, repeat }),
    keyUp: (key: string) => send("keyup", { key }),
    leave: () => send("blur"),
    moveUnpressed: () =>
      send("pointermove", { buttons: 0, pointerId: 1, pointerType: "mouse" }),
    up: (pointerId = 1) => send("pointerup", { pointerId }),
    view,
    wheel: () => send("wheel"),
  };
};

/** The task after this one: what is let go is over by then. */
const next = () => new Promise((resolve) => setTimeout(resolve, 1));

describe("a hold, what turns a control", () => {
  const held = () => {
    const { heard, parameter } = level();
    const user = page();
    const hold = createHold(parameter);
    const stop = hold.watch(user.view);
    const turn = (value: number) =>
      hold.change(() => parameter.set(value, DRAG));
    return { heard, parameter, stop, turn, user };
  };

  it("makes a turn of the pointer one commit, once it is let go", async () => {
    const { heard, turn, user } = held();
    user.down();
    turn(1);
    turn(2);
    user.up();
    // The change a control makes as it is let go, or the click after it, is of the same turn.
    turn(3);
    expect(heard).toEqual(["drag 1", "drag 2", "drag 3"]);
    await next();
    expect(heard.at(-1)).toBe("commit 0 to 3");
    expect(heard).toHaveLength(4);
  });

  it("leaves a change made with nothing held its own commit", () => {
    const { heard, turn } = held();
    turn(1);
    turn(2);
    expect(heard).toEqual([
      "drag 1",
      "commit 0 to 1",
      "drag 2",
      "commit 1 to 2",
    ]);
  });

  it("commits nothing for a press that changes nothing", async () => {
    const { heard, user } = held();
    user.down();
    user.up();
    await next();
    expect(heard).toEqual([]);
  });

  for (const [how, giveUp] of [
    ["Escape", (user: ReturnType<typeof page>) => user.keyDown("Escape")],
    ["a pointercancel", (user: ReturnType<typeof page>) => user.cancel()],
    ["the window left", (user: ReturnType<typeof page>) => user.leave()],
  ] as const) {
    it(`puts back a turn given up by ${how}, with no commit, and takes the next`, async () => {
      const { heard, parameter, turn, user } = held();
      user.down();
      turn(4);
      giveUp(user);
      // The control puts its value back itself, in the same event.
      turn(0);
      user.up();
      await next();
      expect(parameter.get()).toBe(0);
      expect(heard.some((each) => each.startsWith("commit"))).toBe(false);
      user.down();
      turn(2);
      user.up();
      await next();
      expect(heard.at(-1)).toBe("commit 0 to 2");
    });
  }

  it("keeps a quick press that takes the focus from another control", async () => {
    const { heard, parameter } = level();
    const hold = createHold(parameter);
    const stop = hold.watch();
    const other = document.body.appendChild(document.createElement("button"));
    other.focus();
    const press = (type: string) =>
      window.dispatchEvent(Object.assign(new Event(type), { pointerId: 1 }));
    // The browser moves the focus once it is pressed; a tap is let go and clicked in the same task.
    press("pointerdown");
    other.blur();
    press("pointerup");
    hold.change(() => parameter.set(4, DRAG));
    await next();
    expect(parameter.get()).toBe(4);
    expect(heard).toEqual(["drag 4", "commit 0 to 4"]);
    stop();
    other.remove();
  });

  it("holds a control that goes on after Escape as a turn of its own", async () => {
    const { heard, turn, user } = held();
    user.down();
    turn(4);
    user.keyDown("Escape");
    await next();
    turn(1);
    turn(2);
    user.up();
    await next();
    expect(heard.filter((each) => each.startsWith("commit"))).toEqual([
      "commit 0 to 2",
    ]);
  });

  it("makes a key held one commit, and each press its own", async () => {
    const { heard, turn, user } = held();
    user.keyDown("ArrowUp");
    turn(1);
    user.keyDown("ArrowUp", true);
    turn(2);
    user.keyUp("ArrowUp");
    await next();
    user.keyDown("ArrowUp");
    turn(3);
    // Pressed before the last was let go.
    user.keyDown("ArrowDown");
    turn(2);
    user.keyUp("ArrowDown");
    await next();
    expect(heard.filter((each) => each.startsWith("commit"))).toEqual([
      "commit 0 to 2",
      "commit 2 to 3",
      "commit 3 to 2",
    ]);
  });

  it("goes on through a key pressed during a turn of the pointer", async () => {
    const { heard, turn, user } = held();
    user.down();
    turn(1);
    user.keyDown("Shift");
    turn(2);
    user.keyUp("Shift");
    await next();
    turn(3);
    user.up();
    await next();
    expect(heard.filter((each) => each.startsWith("commit"))).toEqual([
      "commit 0 to 3",
    ]);
  });

  it("makes a run of the wheel one commit, a moment after it or at the next press", async () => {
    const { heard, turn, user } = held();
    user.wheel();
    turn(1);
    user.wheel();
    turn(2);
    await next();
    expect(heard.at(-1)).toBe("drag 2");
    user.down();
    expect(heard.at(-1)).toBe("commit 0 to 2");
    user.up();
    user.wheel();
    turn(3);
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(heard.at(-1)).toBe("commit 2 to 3");
  });

  it("ends once the last of two fingers is let go", async () => {
    const { heard, turn, user } = held();
    user.down(1);
    user.down(2);
    turn(1);
    user.up(1);
    await next();
    expect(heard).toEqual(["drag 1"]);
    turn(2);
    user.up(2);
    await next();
    expect(heard.at(-1)).toBe("commit 0 to 2");
  });

  it("ends a turn whose release the page never saw, as the mouse comes back", async () => {
    const { heard, turn, user } = held();
    user.down();
    turn(1);
    user.moveUnpressed();
    await next();
    expect(heard.at(-1)).toBe("commit 0 to 1");
  });

  it("leaves a turn refused from its start no gesture", async () => {
    const { heard, parameter, turn, user } = held();
    user.down();
    turn(9);
    parameter.set(2, KEY);
    expect(heard.at(-1)).toBe("commit 0 to 2");
    user.up();
    await next();
    expect(heard.filter((each) => each.startsWith("commit"))).toHaveLength(1);
  });

  it("leaves another's gesture to whoever opened it", async () => {
    const { heard, parameter, turn, user } = held();
    parameter.begin(DRAG);
    user.down();
    turn(3);
    user.up();
    await next();
    expect(heard).toEqual(["drag 3"]);
    parameter.end();
    expect(heard.at(-1)).toBe("commit 0 to 3");
  });

  it("keeps a run of the wheel once nothing watches it", () => {
    const { heard, stop, turn, user } = held();
    user.wheel();
    turn(3);
    stop();
    expect(heard.at(-1)).toBe("commit 0 to 3");
  });

  it("gives up the turn going on once nothing watches it", () => {
    const { heard, parameter, stop, turn, user } = held();
    user.down();
    turn(3);
    stop();
    expect(parameter.get()).toBe(0);
    turn(5);
    expect(heard.at(-1)).toBe("commit 0 to 5");
  });
});
