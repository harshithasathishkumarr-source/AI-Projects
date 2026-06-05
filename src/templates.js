// Pre-recorded hand gesture templates for the Sign Language Analyzer.
// These are 60-element vectors representing normalized 3D coordinates (x, y, z) 
// of Landmarks 1 through 20 relative to the Wrist (Landmark 0) at (0,0,0).
// Normalized by the wrist-to-middle-MCP distance.

export const defaultTemplates = [
  {
    name: "Hello",
    handedness: "Right",
    // Open hand, all fingers extended upward and spread out.
    vector: [
      // Thumb (1-4)
      -0.35, -0.15, -0.05,
      -0.55, -0.22, -0.08,
      -0.70, -0.28, -0.10,
      -0.82, -0.32, -0.12,
      // Index (5-8)
      -0.20, -0.45, -0.05,
      -0.28, -0.85, -0.08,
      -0.32, -1.15, -0.10,
      -0.35, -1.38, -0.12,
      // Middle (9-12)
      0.00, -0.50, -0.02,
      0.00, -1.00, -0.04,
      0.00, -1.38, -0.06,
      0.00, -1.68, -0.08,
      // Ring (13-16)
      0.20, -0.45, -0.05,
      0.28, -0.85, -0.08,
      0.32, -1.15, -0.10,
      0.35, -1.38, -0.12,
      // Pinky (17-20)
      0.35, -0.35, -0.08,
      0.50, -0.65, -0.12,
      0.58, -0.85, -0.15,
      0.65, -1.02, -0.18
    ]
  },
  {
    name: "I Love You",
    handedness: "Right",
    // Thumb, Index, and Pinky extended; Middle and Ring curled.
    vector: [
      // Thumb (1-4) - Extended
      -0.35, -0.15, -0.05,
      -0.55, -0.22, -0.08,
      -0.70, -0.28, -0.10,
      -0.82, -0.32, -0.12,
      // Index (5-8) - Extended
      -0.20, -0.45, -0.05,
      -0.28, -0.85, -0.08,
      -0.32, -1.15, -0.10,
      -0.35, -1.38, -0.12,
      // Middle (9-12) - Curled
      0.00, -0.50, -0.02,
      0.02, -0.75, 0.15,
      0.03, -0.52, 0.25,
      0.04, -0.38, 0.20,
      // Ring (13-16) - Curled
      0.20, -0.45, -0.05,
      0.18, -0.68, 0.15,
      0.15, -0.48, 0.25,
      0.12, -0.35, 0.20,
      // Pinky (17-20) - Extended
      0.35, -0.35, -0.08,
      0.50, -0.65, -0.12,
      0.58, -0.85, -0.15,
      0.65, -1.02, -0.18
    ]
  },
  {
    name: "Yes",
    handedness: "Right",
    // Fist gesture (ASL 'S' or similar). All fingers curled tightly over thumb.
    vector: [
      // Thumb (1-4) - Curled across fingers
      -0.15, -0.15, 0.05,
      -0.25, -0.30, 0.10,
      -0.18, -0.42, 0.15,
      -0.08, -0.45, 0.15,
      // Index (5-8) - Curled
      -0.18, -0.42, 0.05,
      -0.15, -0.62, 0.22,
      -0.05, -0.48, 0.28,
      0.02, -0.35, 0.20,
      // Middle (9-12) - Curled
      0.00, -0.48, 0.02,
      0.02, -0.65, 0.22,
      0.05, -0.50, 0.28,
      0.08, -0.38, 0.20,
      // Ring (13-16) - Curled
      0.16, -0.42, 0.02,
      0.15, -0.60, 0.20,
      0.12, -0.48, 0.26,
      0.08, -0.36, 0.18,
      // Pinky (17-20) - Curled
      0.28, -0.32, -0.02,
      0.26, -0.50, 0.15,
      0.20, -0.40, 0.22,
      0.15, -0.30, 0.15
    ]
  },
  {
    name: "No",
    handedness: "Right",
    // ASL 'No': Index and Middle extended together, snapping down onto the Thumb.
    // Thumb tip, Index tip, Middle tip are close. Ring and Pinky curled.
    vector: [
      // Thumb (1-4) - Extended upward
      -0.20, -0.22, -0.02,
      -0.32, -0.40, -0.05,
      -0.30, -0.52, -0.05,
      -0.22, -0.58, -0.04,
      // Index (5-8) - Extended forward/down touching thumb
      -0.16, -0.44, -0.05,
      -0.26, -0.68, -0.08,
      -0.28, -0.72, -0.05,
      -0.24, -0.62, -0.02,
      // Middle (9-12) - Extended forward/down touching thumb
      -0.02, -0.48, -0.02,
      -0.12, -0.70, -0.05,
      -0.16, -0.74, -0.02,
      -0.18, -0.64, 0.00,
      // Ring (13-16) - Curled
      0.16, -0.42, 0.02,
      0.15, -0.60, 0.18,
      0.12, -0.48, 0.24,
      0.08, -0.36, 0.18,
      // Pinky (17-20) - Curled
      0.28, -0.32, -0.02,
      0.26, -0.50, 0.15,
      0.20, -0.40, 0.22,
      0.15, -0.30, 0.15
    ]
  },
  {
    name: "Thank You",
    handedness: "Right",
    // Flat hand, fingers together, pointing slightly forward and up (tilted relative to Hello).
    vector: [
      // Thumb (1-4) - Tucked slightly
      -0.22, -0.20, -0.05,
      -0.35, -0.32, -0.10,
      -0.42, -0.45, -0.15,
      -0.46, -0.52, -0.18,
      // Index (5-8) - Extended together
      -0.15, -0.48, -0.15,
      -0.22, -0.92, -0.28,
      -0.25, -1.22, -0.38,
      -0.26, -1.48, -0.46,
      // Middle (9-12) - Extended together
      0.00, -0.50, -0.12,
      0.00, -1.00, -0.26,
      0.00, -1.38, -0.38,
      0.00, -1.68, -0.46,
      // Ring (13-16) - Extended together
      0.15, -0.46, -0.15,
      0.20, -0.90, -0.28,
      0.22, -1.20, -0.38,
      0.22, -1.45, -0.45,
      // Pinky (17-20) - Extended together
      0.28, -0.38, -0.18,
      0.38, -0.72, -0.30,
      0.42, -0.95, -0.38,
      0.44, -1.14, -0.44
    ]
  },
  {
    name: "Victory",
    handedness: "Right",
    // ASL 'V' / Peace: Index and Middle extended and spread; Thumb, Ring, Pinky curled.
    vector: [
      // Thumb (1-4) - Curled over Ring finger
      -0.18, -0.18, 0.05,
      -0.28, -0.32, 0.10,
      -0.20, -0.45, 0.12,
      -0.10, -0.48, 0.10,
      // Index (5-8) - Extended up-left
      -0.18, -0.45, -0.05,
      -0.32, -0.85, -0.08,
      -0.42, -1.15, -0.10,
      -0.50, -1.38, -0.12,
      // Middle (9-12) - Extended up-right
      0.02, -0.48, -0.02,
      0.12, -0.92, -0.04,
      0.20, -1.25, -0.06,
      0.28, -1.52, -0.08,
      // Ring (13-16) - Curled
      0.18, -0.42, 0.02,
      0.18, -0.65, 0.18,
      0.12, -0.50, 0.24,
      0.08, -0.38, 0.18,
      // Pinky (17-20) - Curled
      0.28, -0.32, -0.02,
      0.26, -0.50, 0.15,
      0.20, -0.40, 0.22,
      0.15, -0.30, 0.15
    ]
  }
];
