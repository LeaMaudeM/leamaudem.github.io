// Each zone is a vertical slice of the screen. Rest the cursor in a slice and the giant
// background word rolls (like an odometer) to the next word; accent colour and caption follow.
// Edit freely: add/remove zones, change words (5 letters max looks best), captions and colours.
export const ZONES = [
  { word: "LM",    caption: "Léa-Maude Montpetit",                         color: "#9db4ff" }, // periwinkle
  { word: "CODE",  caption: "Software developer · CS @ John Abbott College", color: "#c3a6ff" }, // lavender
  { word: "DATA",  caption: "Automated cockpit data extraction @ CAE",     color: "#86d4ff" }, // sky blue
  { word: "AERO",  caption: "Aerospace software @ CAE",                    color: "#ffb3d9" }, // pastel pink
  { word: "SPACE", caption: "Next frontier: space",                        color: "#e0b8ff" }, // lilac
];
