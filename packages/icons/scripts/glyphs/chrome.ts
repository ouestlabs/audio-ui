// An app's chrome, beyond the sound: its files and windows, its history, what it finds, links to and says.
import {
  box,
  C,
  circle,
  dots,
  f,
  type Picture,
  path,
  picture,
  polar,
} from "./kit.ts";

type Point = readonly [number, number];

/**
 * A line through `points`, each turn rounded to `r`, the line going round to its start when `closed`: the
 * corners a sign or a glass has, as soft as a box's.
 */
const rounded = (points: readonly Point[], r: number, closed = false) => {
  const n = points.length;
  const corner = (i: number) => {
    const a = points[(i - 1 + n) % n] as Point;
    const b = points[i] as Point;
    const c = points[(i + 1) % n] as Point;
    const [ax, ay] = [a[0] - b[0], a[1] - b[1]];
    const [cx, cy] = [c[0] - b[0], c[1] - b[1]];
    const [la, lc] = [Math.hypot(ax, ay), Math.hypot(cx, cy)];
    const turn = Math.acos((ax * cx + ay * cy) / (la * lc));
    const t = Math.min(r / Math.tan(turn / 2), la / 2, lc / 2);
    const sweep =
      (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
    const from = `${f(b[0] + (ax / la) * t)} ${f(b[1] + (ay / la) * t)}`;
    const to = `${f(b[0] + (cx / lc) * t)} ${f(b[1] + (cy / lc) * t)}`;
    return { from, to: `A${r} ${r} 0 0 ${sweep ? 1 : 0} ${to}`, end: to };
  };
  if (closed) {
    const corners = points.map((_, i) => corner(i));
    const last = corners[n - 1];
    return `M${last?.end}${corners.map((each) => `L${each.from}${each.to}`).join("")}Z`;
  }
  const [first] = points;
  const turns = points.slice(1, -1).map((_, i) => corner(i + 1));
  const end = points[n - 1] as Point;
  return `M${f(first?.[0] ?? 0)} ${f(first?.[1] ?? 0)}${turns.map((each) => `L${each.from}${each.to}`).join("")}L${f(end[0])} ${f(end[1])}`;
};

/** `n` rays round `cx, cy`, from `r0` out to `r1`, the first straight up. */
const rays = (cx: number, cy: number, r0: number, r1: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (360 / n) * i;
    const [x0, y0] = polar(cx, cy, r0, a);
    const [x1, y1] = polar(cx, cy, r1, a);
    return `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
  }).join("");

export const chrome: Record<string, Picture> = {
  // FILES
  filePlus: picture(
    "A new project: a page, and what is added to it.",
    path("hl", "M5.75 2.75H13.25L18.25 7.75V21.25H5.75ZM13.25 2.75V7.75H18.25"),
    path("hl cy", "M12 11.25V17.25M9 14.25H15")
  ),
  folderOpen: picture(
    "A project opened: a folder, and its flap lifted.",
    path(
      "hl",
      "M2.75 18.75V5.25A1.5 1.5 0 0 1 4.25 3.75H9.25L11.25 6.25H18.25A1.5 1.5 0 0 1 19.75 7.75V9.75"
    ),
    path(
      "hl cy",
      "M2.75 18.75L5.25 11.25A1.5 1.5 0 0 1 6.67 10.25H20.5A1 1 0 0 1 21.45 11.57L19.09 18.73A1.5 1.5 0 0 1 17.67 19.75H3.75A1 1 0 0 1 2.75 18.75Z"
    )
  ),
  save: picture(
    "Save: a disk, its label and its shutter.",
    path(
      "hl",
      "M3.25 4.75A1.5 1.5 0 0 1 4.75 3.25H16.5L20.75 7.5V19.25A1.5 1.5 0 0 1 19.25 20.75H4.75A1.5 1.5 0 0 1 3.25 19.25Z"
    ),
    path("hl sf", "M7.75 3.25V7.75H14.75V3.25"),
    path("hl cy", "M7.25 20.75V14.25H16.75V20.75")
  ),
  saveAs: picture(
    "Save as: the disk, written again under another name.",
    path(
      "hl",
      "M12 20.5H4.25A1.5 1.5 0 0 1 2.75 19V4.5A1.5 1.5 0 0 1 4.25 3H16L20.25 7.25V11.25"
    ),
    path("hl sf", "M7.25 3V7.5H14.25V3"),
    path("hl sf", "M6.75 20.5V14H11"),
    path("hl cy", "M14.25 21V19L19.25 14L21.25 16L16.25 21Z")
  ),
  download: picture(
    "Taken in: an arrow down into the tray it lands in.",
    path(
      "hl",
      "M3.75 15.25V19.25A1.5 1.5 0 0 0 5.25 20.75H18.75A1.5 1.5 0 0 0 20.25 19.25V15.25"
    ),
    path("hl cy", "M12 3.25V14.25M7.75 10L12 14.25L16.25 10")
  ),
  upload: picture(
    "Sent out: an arrow up out of the tray it leaves.",
    path(
      "hl",
      "M3.75 15.25V19.25A1.5 1.5 0 0 0 5.25 20.75H18.75A1.5 1.5 0 0 0 20.25 19.25V15.25"
    ),
    path("hl cy", "M12 14.25V3.25M7.75 7.5L12 3.25L16.25 7.5")
  ),

  // WINDOWS
  slidersHorizontal: picture(
    "Settings: three sliders, each thumb set somewhere along its line.",
    path("hl sf", "M3.5 6H20.5M3.5 12H20.5M3.5 18H20.5"),
    circle("fl ha", 15, 6, 2.5),
    circle("fl cy ha", 8, 12, 2.5),
    circle("fl ha", 13, 18, 2.5)
  ),
  undo: picture(
    "Undo: back the way the last edit came.",
    path("hl cy", "M8.5 4.75L4.25 9L8.5 13.25"),
    path("hl", "M4.25 9H14.25A5.25 5.25 0 0 1 14.25 19.5H8.75")
  ),
  redo: picture(
    "Redo: the edit undone, made again.",
    path("hl cy", "M15.5 4.75L19.75 9L15.5 13.25"),
    path("hl", "M19.75 9H9.75A5.25 5.25 0 0 0 9.75 19.5H15.25")
  ),
  keyboard: picture(
    "The keys: a keyboard, its rows of keys and its space bar.",
    box("hl", 2.75, 5.75, 18.5, 12.5, 2),
    path(
      "br sf rn",
      dots([
        [6.5, 9.5],
        [10, 9.5],
        [14, 9.5],
        [17.5, 9.5],
        [6.5, 12.5],
        [10, 12.5],
        [14, 12.5],
        [17.5, 12.5],
      ]),
      2.5
    ),
    path("hl cy", "M8.5 15.25H15.5")
  ),
  panelLeft: picture(
    "A side panel: the window, its sidebar set apart.",
    box("hl", 2.75, 3.75, 18.5, 16.5, 2),
    path("hl sf", "M5.25 7.5H6.75M5.25 10.5H6.75M5.25 13.5H6.75"),
    path("hl cy", "M9.25 3.75V20.25")
  ),
  x: picture(
    "Close: what is open, shut.",
    path("hl", "M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5", 1.75)
  ),
  search: picture(
    "Search: a lens, and its handle.",
    circle("hl cy", 10, 10, 6.25),
    path("hl", "M14.75 14.75L20 20", 1.75)
  ),
  crop: picture(
    "Crop: two corners that keep what is between them.",
    path("hl", "M6.75 2.75V17.25H21.25"),
    path("hl cy", "M2.75 6.75H17.25V21.25")
  ),
  code: picture(
    "Code: its angle brackets, and the slash between them.",
    path("hl", "M8.5 6.5L3 12L8.5 17.5M15.5 6.5L21 12L15.5 17.5"),
    path("hl cy", "M13.75 4.5L10.25 19.5")
  ),
  maximize: picture(
    "Larger: the four corners pushed out to the edges.",
    path(
      "hl cy",
      "M3.75 9V3.75H9M15 3.75H20.25V9M20.25 15V20.25H15M9 20.25H3.75V15"
    )
  ),
  minimize: picture(
    "Smaller: the four corners brought in.",
    path(
      "hl cy",
      "M9 3.75V9H3.75M15 3.75V9H20.25M20.25 15H15V20.25M3.75 15H9V20.25"
    )
  ),
  menu: picture(
    "A menu: its rows, the one picked lit.",
    path("hl", "M4 6.5H20M4 17.5H20"),
    path("hl cy", "M4 12H20")
  ),
  pin: picture(
    "Pinned: a pin pushed in, holding its place.",
    path(
      "hl",
      "M8.75 3.25H15.25M9.75 3.25V9.25L6.75 13.25V15H17.25V13.25L14.25 9.25V3.25"
    ),
    path("hl cy", "M12 15V21")
  ),

  // SIGNS
  info: picture(
    "Information: a circle, and the letter i in it.",
    circle("hl", C, C, 9),
    path("hl cy", "M12 11V16.75", 1.75),
    path("br rn cy", dots([[12, 7.75]]), 2.5)
  ),
  triangleAlert: picture(
    "A warning: its sign, and the mark that says beware.",
    path(
      "hl",
      rounded(
        [
          [12, 2.25],
          [21.5, 20.25],
          [2.5, 20.25],
        ],
        1.5,
        true
      )
    ),
    path("hl cy", "M12 9V13.25", 1.75),
    path("br rn cy", dots([[12, 16.5]]), 2.5)
  ),
  sun: picture(
    "Light: the sun, and its rays.",
    circle("hl cy", C, C, 4),
    path("hl", rays(C, C, 7, 9.25, 8))
  ),
  moon: picture(
    "Dark: the moon, a crescent.",
    path("hl cy", "M11.88 3A9 9 0 1 0 21 12.12A6.5 6.5 0 0 1 11.88 3Z")
  ),

  // LINKS AND PLACES
  externalLink: picture(
    "Somewhere else: an arrow out of its frame.",
    path(
      "hl",
      "M10.75 3.75H5.25A1.5 1.5 0 0 0 3.75 5.25V18.75A1.5 1.5 0 0 0 5.25 20.25H18.75A1.5 1.5 0 0 0 20.25 18.75V13.25"
    ),
    path("hl cy", "M11 13L20.25 3.75M14 3.75H20.25V10")
  ),
  cornerDownLeft: picture(
    "Enter: the key's arrow, down and back to the start of the line.",
    path("hl", "M19.5 5V12A2.5 2.5 0 0 1 17 14.5H4.5"),
    path("hl cy", "M8.75 10.25L4.5 14.5L8.75 18.75", 1.75)
  ),
  bookOpen: picture(
    "A book, open: its two pages either side of the spine.",
    path(
      "hl",
      "M12 6C10 4.6 7 4 2.75 4.25V18C7 17.75 10 18.35 12 19.75M12 6C14 4.6 17 4 21.25 4.25V18C17 17.75 14 18.35 12 19.75"
    ),
    path("hl cy", "M12 6V19.75")
  ),
  rss: picture(
    "A feed: where it is sent from, and its waves going out.",
    path("br rn cy", dots([[5.75, 18.25]]), 3.5),
    path(
      "hl",
      "M5.75 11.25A7 7 0 0 1 12.75 18.25M5.75 4.75A13.5 13.5 0 0 1 19.25 18.25"
    )
  ),
  fileText: picture(
    "A file: a page, its corner folded, its lines.",
    path("hl", "M5.75 2.75H13.25L18.25 7.75V21.25H5.75ZM13.25 2.75V7.75H18.25"),
    path("hl cy", "M8.75 12.75H15.25M8.75 16.25H13.25")
  ),
  package: picture(
    "A parcel: its box, its lid, and the tape across it.",
    path("hl", "M12 2.75L20.25 7.25V16.75L12 21.25L3.75 16.75V7.25Z"),
    path("hl", "M3.75 7.25L12 11.75L20.25 7.25M12 11.75V21.25"),
    path("hl cy", "M7.88 5L16.13 9.5")
  ),
  component: picture(
    "A component: four pieces set together, the one in use lit.",
    path(
      "hl",
      "M18 8.75L21.25 12L18 15.25L14.75 12ZM12 14.75L15.25 18L12 21.25L8.75 18ZM6 8.75L9.25 12L6 15.25L2.75 12Z"
    ),
    path("hl cy", "M12 2.75L15.25 6L12 9.25L8.75 6Z")
  ),
  cpu: picture(
    "A processor: its chip, its die, and the pins round it.",
    box("hl", 6.25, 6.25, 11.5, 11.5, 2),
    box("hl cy", 10, 10, 4, 4, 1),
    path(
      "hl",
      "M9.5 3.25V6.25M14.5 3.25V6.25M9.5 17.75V20.75M14.5 17.75V20.75M3.25 9.5H6.25M3.25 14.5H6.25M17.75 9.5H20.75M17.75 14.5H20.75"
    )
  ),
  flaskConical: picture(
    "An experiment: a flask, and how full it is.",
    path("hl", "M8.75 3H15.25"),
    path(
      "hl",
      rounded(
        [
          [10, 3],
          [10, 9.25],
          [3.5, 20.75],
          [20.5, 20.75],
          [14, 9.25],
          [14, 3],
        ],
        1.5
      )
    ),
    path("hl cy", "M6.9 14.75H17.1")
  ),
};
