// The layout, in CSS px. The canvas fills the view; the track headers and rulers are DOM
// laid over it with these same numbers, so the quads and the text line up.
export const NAME_W = 190 // the track headers
export const RULER = 26 // the bar numbers
export const DRAG_PX = 4 // a pointer move on the ruler shorter than this is a click, a longer one picks the loop's bars
export const MARKER_GRAB = 12 // how close to a loop marker (px) a press takes hold of it
export const SCRUB_MS = 80 // a drag that moves the playhead asks the engine to seek at most this often (ms)
export const FOOT = 26 // the minutes and seconds
export const TOOLS = 34 // the zoom and follow buttons, under the foot
export const BOTTOM = FOOT + TOOLS // what the tracks stop short of
export const TOP = RULER // the tracks start under the bar numbers
export const MARGIN = 14 // right of the last bar
export const MIN_ROW = 56 // a row never gets shorter; past this many parts the rows scroll
export const TITLE = 17 // a clip's name, above its notes
export const MIN_SPAN = 4 // the fewest bars the width can show
export const ZOOM = 1.6 // one zoom button press
export const AHEAD = 32 // a track without BARS: bars shown past the playhead
export const DENSE = 6 // under this many px a bar, draw each bar's pitch range instead of its notes
export const STEP_MS = 8 // query time per frame while a song is being read
export const METER_TAIL = 1 // bars a part's meter stays live after its last note, where its orbit is shared

// clips are solid, as in a DAW; the first is the purple of the design
export const CLIPS = ['#6f5bde', '#2f9bb5', '#d1783c', '#4f9d69', '#b5538f', '#9a8a2f', '#5a74d6', '#8a6f5a']

// the first of these that leaves labels `gap` px apart
export const BAR_STEPS = [1, 2, 4, 8, 16, 32, 64, 128]
export const SEC_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600]
export const MINOR_BAR = 5 // from this many px a bar, every bar gets a line, not just the labelled ones
