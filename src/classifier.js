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

  // Normalize a raw template vector using its own Landmark 9 distance scale
  static normalizeTemplateVector(vector) {
    if (!vector || vector.length < 60) return vector;
    // Landmark 9 (Middle MCP) is at indices 24, 25, 26
    const x = vector[24];
    const y = vector[25];
    const z = vector[26];
    const scale = Math.sqrt(x * x + y * y + z * z) || 1.0;
    return vector.map(val => val / scale);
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
    const rawVector = GestureClassifier.normalizeLandmarks(landmarks);
    if (!rawVector) return false;
    
    // Normalize template vector specifically
    const vector = GestureClassifier.normalizeTemplateVector(rawVector);
    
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
    this.templates = defaultTemplates.map(t => ({
      ...t,
      vector: GestureClassifier.normalizeTemplateVector(t.vector)
    }));
    this.saveToLocalStorage();
  }

  // Load from local storage or fall back to defaults
  loadTemplates(defaultTemplates = []) {
    try {
      const stored = localStorage.getItem('sign_language_templates');
      if (stored) {
        // Ensure stored templates are also normalized
        const loaded = JSON.parse(stored);
        this.templates = loaded.map(t => ({
          ...t,
          vector: GestureClassifier.normalizeTemplateVector(t.vector)
        }));
      } else {
        this.templates = defaultTemplates.map(t => ({
          ...t,
          vector: GestureClassifier.normalizeTemplateVector(t.vector)
        }));
        this.saveToLocalStorage();
      }
    } catch (e) {
      console.error('Failed to load templates from localStorage, using defaults', e);
      this.templates = defaultTemplates.map(t => ({
        ...t,
        vector: GestureClassifier.normalizeTemplateVector(t.vector)
      }));
    }
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem('sign_language_templates', JSON.stringify(this.templates));
    } catch (e) {
      console.error('Failed to save templates to localStorage', e);
    }
  }

  // Classify a single frame with scale and mirror-agnostic calculations
  classify(landmarks, handedness, maxDistanceThreshold = 0.75) {
    const vector = GestureClassifier.normalizeLandmarks(landmarks);
    if (!vector || this.templates.length === 0) return null;

    let bestMatch = null;
    let minDistance = Infinity;

    for (const template of this.templates) {
      // 1. Calculate distance against the original vector
      const distNormal = GestureClassifier.calculateDistance(vector, template.vector);
      
      // 2. Calculate distance against the mirrored vector (for left/right and palm facing variations)
      const mirroredVector = GestureClassifier.mirrorVectorX(template.vector);
      const distMirrored = GestureClassifier.calculateDistance(vector, mirroredVector);
      
      const dist = Math.min(distNormal, distMirrored);
      
      if (dist < minDistance) {
        minDistance = dist;
        bestMatch = {
          name: template.name,
          distance: dist,
          confidence: Math.max(0, Math.min(100, Math.round((1 - (dist / maxDistanceThreshold)) * 100)))
        };
      }
    }

    // Return the match if it's below the threshold
    if (minDistance < maxDistanceThreshold) {
      return bestMatch;
    }

    // Return closest template data for debugging/telemetry even if threshold exceeded
    return {
      name: 'None',
      closest: bestMatch ? bestMatch.name : 'Unknown',
      distance: minDistance,
      confidence: 0
    };
  }

  // Add prediction to rolling buffer and return the smoothed prediction
  smoothPrediction(match) {
    const label = (match && match.name !== 'None') ? match.name : 'Unknown';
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
      return { name: mostFrequent, confidence: 70 }; // Fallback confidence
    }

    return null;
  }
}
