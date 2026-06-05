export class GestureClassifier {
  constructor() {
    this.templates = []; // List of { name: string, vector: number[], handedness: string }
    this.history = []; // Rolling buffer for smoothing
    this.bufferSize = 10; // Size of rolling buffer
  }

  // Normalize 21 landmarks to a 60-element vector (excluding wrist at 0,0,0)
  static normalizeLandmarks(landmarks) {
    if (!landmarks || landmarks.length < 21) return null;
    
    const wrist = landmarks[0];
    const reference = landmarks[9]; // Middle finger MCP joint
    
    // Calculate scale as the Euclidean distance from Wrist to Middle finger MCP
    const dx = reference.x - wrist.x;
    const dy = reference.y - wrist.y;
    const dz = reference.z - wrist.z;
    const scale = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1.0;
    
    const vector = [];
    // Normalize and translate landmarks 1 through 20 relative to wrist
    for (let i = 1; i < 21; i++) {
      vector.push(
        (landmarks[i].x - wrist.x) / scale,
        (landmarks[i].y - wrist.y) / scale,
        (landmarks[i].z - wrist.z) / scale
      );
    }
    return vector;
  }

  // Calculate Euclidean distance between two vectors
  static calculateDistance(v1, v2) {
    let sum = 0;
    for (let i = 0; i < v1.length; i++) {
      const diff = v1[i] - v2[i];
      sum += diff * diff;
    }
    return Math.sqrt(sum);
  }

  // Mirror a vector along the X axis (flips X coordinates)
  static mirrorVectorX(vector) {
    const mirrored = [...vector];
    for (let i = 0; i < mirrored.length; i += 3) {
      mirrored[i] = -mirrored[i]; // Flip the x-axis value
    }
    return mirrored;
  }

  // Add template to memory and localStorage
  addTemplate(name, landmarks, handedness) {
    const vector = GestureClassifier.normalizeLandmarks(landmarks);
    if (!vector) return false;
    
    // Remove duplicate name if exists to overwrite
    this.templates = this.templates.filter(t => t.name.toLowerCase() !== name.toLowerCase());
    
    this.templates.push({ name, vector, handedness });
    this.saveToLocalStorage();
    return true;
  }

  // Remove a template
  removeTemplate(name) {
    this.templates = this.templates.filter(t => t.name.toLowerCase() !== name.toLowerCase());
    this.saveToLocalStorage();
  }

  // Clear all custom templates and reload defaults
  resetToDefaults(defaultTemplates) {
    this.templates = [...defaultTemplates];
    this.saveToLocalStorage();
  }

  // Load from local storage or fall back to defaults
  loadTemplates(defaultTemplates = []) {
    try {
      const stored = localStorage.getItem('sign_language_templates');
      if (stored) {
        this.templates = JSON.parse(stored);
      } else {
        this.templates = [...defaultTemplates];
        this.saveToLocalStorage();
      }
    } catch (e) {
      console.error('Failed to load templates from localStorage, using defaults', e);
      this.templates = [...defaultTemplates];
    }
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem('sign_language_templates', JSON.stringify(this.templates));
    } catch (e) {
      console.error('Failed to save templates to localStorage', e);
    }
  }

  // Classify a single frame
  classify(landmarks, handedness, maxDistanceThreshold = 0.55) {
    const vector = GestureClassifier.normalizeLandmarks(landmarks);
    if (!vector || this.templates.length === 0) return null;

    let bestMatch = null;
    let minDistance = Infinity;

    for (const template of this.templates) {
      let tempVector = template.vector;
      
      // If handedness differs, apply mirroring along X axis to allow matching
      if (template.handedness && handedness && template.handedness !== handedness) {
        tempVector = GestureClassifier.mirrorVectorX(template.vector);
      }

      const dist = GestureClassifier.calculateDistance(vector, tempVector);
      if (dist < minDistance && dist < maxDistanceThreshold) {
        minDistance = dist;
        bestMatch = {
          name: template.name,
          distance: dist,
          confidence: Math.max(0, Math.min(100, Math.round((1 - (dist / maxDistanceThreshold)) * 100)))
        };
      }
    }

    return bestMatch;
  }

  // Add prediction to rolling buffer and return the smoothed prediction
  smoothPrediction(match) {
    const label = match ? match.name : 'Unknown';
    this.history.push(label);
    if (this.history.length > this.bufferSize) {
      this.history.shift();
    }

    // Count frequencies
    const counts = {};
    let maxCount = 0;
    let mostFrequent = 'Unknown';

    for (const item of this.history) {
      counts[item] = (counts[item] || 0) + 1;
      if (counts[item] > maxCount) {
        maxCount = counts[item];
        mostFrequent = item;
      }
    }

    // Require a minimum consistency threshold (e.g., 60% of the buffer size must agree)
    const requiredAgreements = Math.ceil(this.bufferSize * 0.6);
    if (mostFrequent !== 'Unknown' && maxCount >= requiredAgreements) {
      // Find the average confidence for the most frequent match
      if (match && match.name === mostFrequent) {
        return { name: mostFrequent, confidence: match.confidence };
      }
      return { name: mostFrequent, confidence: 75 }; // Fallback confidence
    }

    return null;
  }
}
