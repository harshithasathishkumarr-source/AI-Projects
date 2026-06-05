# AURA // AI Sign Language Analyzer & Synthesizer

Aura is a modern, responsive web application that detects and analyzes hand gestures in real-time using machine learning. It translates sign language poses, renders dynamic visual feedback overlays, displays corresponding text, and synthesizes audio speech concurrently using the browser's native text-to-speech engine.

Aura runs entirely in the browser. It processes webcam video frames locally using **MediaPipe Hands** to trace landmarks, matches them using a scale/translation-invariant spatial vector algorithm, and plays translated audio without requiring any backend servers.

---

## ⚡ Core Features

- **Real-Time Hand Tracking**: Extracts and displays a 21-point hand skeleton hologram overlay on the camera viewport using hardware-accelerated MediaPipe tracking.
- **Visual HUD Display**: A dashboard showing the detected sign, a recognition stability progress bar, FPS performance telemetry, and system notifications.
- **Text-to-Speech Synthesizer**: Speech output triggered when a sign stabilizes. Includes controls to toggle mute, choose active voices, and adjust pitch/speed rate.
- **In-App Custom Sign Recorder**: Switch to "Trainer Mode", type a label, and record your own hand gesture. Aura averages frames over 3 seconds to register a custom gesture model stored in LocalStorage.
- **Cyberpunk Dark-Mode Design**: Styled with a cyber-industrial dark aesthetic, synthwave colors, glassmorphism cards, glowing status items, and a live terminal event console log.

---

## 🔬 How the Classification Works

Aura does not rely on heavy server-side deep learning models for classification. Instead, it computes matching gestures mathematically on the client-side:

1. **Translation Invariance**: For any hand frame, the wrist coordinate $P_0(x_0, y_0, z_0)$ is subtracted from all other 20 joint coordinates:
   $$P_i' = P_i - P_0 \quad \text{for} \quad i = 1 \dots 20$$
   This centers the hand coordinates with the wrist resting at $(0, 0, 0)$.

2. **Scale Invariance**: The coordinate distance from the wrist to the middle finger MCP joint ($P_9$) is computed as the scale reference:
   $$\text{scale} = \sqrt{(P_9'.x)^2 + (P_9'.y)^2 + (P_9'.z)^2}$$
   All relative coordinates are divided by this scale factor to ensure the hand size remains constant regardless of distance from the camera:
   $$P_i'' = \frac{P_i'}{\text{scale}}$$

3. **Feature Vector Representation**: The 20 normalized coordinates are flattened into a 60-element 1D vector ($20 \text{ joints} \times 3 \text{ dimensions}$).

4. **Ambidextrous Mirroring**: If the tracked hand handedness (Left/Right) differs from the stored template handedness, the $x$-coordinates are mirrored ($x \leftarrow -x$).

5. **Distance Classification**: The live vector is matched against library templates (pre-populated and custom-trained) using the Euclidean distance formula. If the smallest distance lies below a threshold (e.g., $0.55$), the gesture is recognized.

6. **Rolling Buffer Smoothing**: Predictions are sent to a size-10 rolling queue. A gesture is officially updated only when it represents the majority of the queue (frequency agreement $\ge 60\%$) to prevent visual flickering.

---

## 🛠️ Tech Stack

- **Core**: HTML5 semantic structure, modern ES6+ Javascript (Modules).
- **Styling**: Vanilla CSS3 (Custom CSS Grid, Flexbox, keyframe animations, glowing indicators, custom neon theme).
- **AI Models**: MediaPipe Hands JS SDK (loaded via CDN, fetching WASM binaries locally for speed).
- **Audio Output**: Native Web Speech Synthesis API.
- **Dev Environment**: Vite (Fast frontend builder).

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (Version 18 or above recommended)
- A device equipped with a webcam.

### Installation & Run

1. Clone or download this project to your directory.
2. Open terminal in the directory and install dependencies:
   ```bash
   npm install
   ```
3. Boot the Vite development server:
   ```bash
   npm run dev
   ```
4. Click the link printed in terminal (usually `http://localhost:3000`) to open Aura in your browser. Be sure to grant camera permissions!

---

## 📁 Project Structure

```
├── index.html          # Main HTML5 semantic interface
├── package.json        # Node configuration & Vite scripts
├── vite.config.js      # Dev server configuration
├── git-setup.js        # Automatic GitHub creation & deployment script
└── src/
    ├── main.js         # Audio synth, MediaPipe camera loops, UI HUD handlers
    ├── classifier.js   # Landmark normalization, Euclidean distance, smoothing
    ├── templates.js    # Pre-saved coordinates (Hello, I Love You, Yes, No, Victory)
    └── style.css       # Neon variables, terminal styles, animations, layouts
```

---

## 🚢 Deploy to GitHub

You can initialize git and push this repository to GitHub automatically! We provided an interactive deployment CLI helper:

1. Run the deployment script in your terminal:
   ```bash
   node git-setup.js
   ```
2. Choose **Option 1** to create a new repository automatically.
3. Input your GitHub username and a [Personal Access Token (PAT)](https://github.com/settings/tokens/new) (ensure it has `repo` scope).
4. The script will make a REST request to GitHub, initialize the repository, commit the files, push, and securely remove credentials from your local configuration!
