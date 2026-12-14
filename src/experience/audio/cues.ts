/**
 * Zone-specific 92 BPM D-major musical motif & ambient texture triggers (Section 17).
 */

export type ZoneCueProfile = {
  zoneIndex: number;
  notesHz: number[];
  waveform: OscillatorType;
  filterHz: number;
};

// D major pentatonic/diatonic voicings matched to each zone's mood
export const ZONE_CUE_PROFILES: ZoneCueProfile[] = [
  { zoneIndex: 0, notesHz: [293.66, 369.99, 440.0, 587.33], waveform: 'triangle', filterHz: 950 }, // Hello Street (warm acoustic)
  { zoneIndex: 1, notesHz: [293.66, 329.63, 440.0, 554.37], waveform: 'sine', filterHz: 1100 }, // Campus Quad (piano)
  { zoneIndex: 2, notesHz: [146.83, 220.0, 293.66, 369.99], waveform: 'sawtooth', filterHz: 680 }, // Broadcast Circuit (synth bass)
  { zoneIndex: 3, notesHz: [293.66, 369.99, 493.88, 587.33], waveform: 'square', filterHz: 750 }, // Page Yard (percussive)
  { zoneIndex: 4, notesHz: [220.0, 277.18, 329.63, 440.0], waveform: 'sine', filterHz: 600 }, // XR Lab (ambient pad)
  { zoneIndex: 5, notesHz: [293.66, 369.99, 440.0, 554.37], waveform: 'triangle', filterHz: 900 }, // Project District (lofi)
  { zoneIndex: 6, notesHz: [246.94, 293.66, 369.99, 493.88], waveform: 'sine', filterHz: 850 }, // Paper Hall (strings)
  { zoneIndex: 7, notesHz: [369.99, 440.0, 554.37, 659.25], waveform: 'sine', filterHz: 1300 }, // Toolbox Market (marimba)
  { zoneIndex: 8, notesHz: [293.66, 369.99, 440.0, 587.33], waveform: 'sawtooth', filterHz: 1050 }, // Trophy Plaza (brass)
  { zoneIndex: 9, notesHz: [220.0, 293.66, 369.99, 440.0], waveform: 'triangle', filterHz: 880 }, // Club Street
  { zoneIndex: 10, notesHz: [293.66, 369.99, 440.0, 587.33], waveform: 'triangle', filterHz: 980 }, // Lighthouse Point (ukulele)
];
