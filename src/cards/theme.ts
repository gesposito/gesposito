// The colours of a card. An image cannot follow the theme of the page it is on,
// so every card is drawn twice, and the page picks one.

export interface Theme {
  name: "light" | "dark";
  /** The card itself, a shade off GitHub's page. */
  surface: string;
  edge: string;
  text: string;
  muted: string;
  /** Hairlines, and the empty part of a track or a grid. */
  line: string;
  track: string;
  public: string;
  private: string;
  /** One hue in five steps, from a little to a lot. */
  ramp: [string, string, string, string, string];
  /** One hue for each thing told apart, in an order that keeps neighbours distinct. */
  series: [string, string, string, string, string, string, string];
}

// Inks are GitHub's own, so the cards sit in the page. The two series colours
// pass the colour-blindness checks against both surfaces, and the ramp runs
// towards the ink: darker for more on the light card, lighter on the dark one.
// The hues of a series pass them between neighbours, in this order and no other.
export const THEMES: [Theme, Theme] = [
  {
    name: "light",
    surface: "#f6f8fa",
    edge: "#e4e9ee",
    text: "#1f2328",
    muted: "#59636e",
    line: "#dce2e8",
    track: "#e3e8ed",
    public: "#257de0",
    private: "#f47230",
    ramp: ["#b6d5f8", "#6aabf1", "#257de0", "#1757ac", "#0e3d7e"],
    series: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2"],
  },
  {
    name: "dark",
    surface: "#151b23",
    edge: "#262c36",
    text: "#f0f6fc",
    muted: "#9198a1",
    line: "#2a313c",
    track: "#232a34",
    public: "#338ced",
    private: "#e76624",
    ramp: ["#0f4a96", "#1b64be", "#338ced", "#84b9f3", "#cce3fd"],
    series: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef"],
  },
];
