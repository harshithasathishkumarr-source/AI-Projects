export class GestureClassifier {
  constructor() {
    this.templates = []; // List of { name: string, vector: number[], handedness: string }
    this.history = []; // Rolling buffer for smoothing
    this.bufferSize = 10; // Size of rolling buffer
  }

  // Helper to calculate 3D Euclidean distance between two landmarks
  static getDistance3D(p1, p2) {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dz = p1.z - p2.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // Normalize 21 landmarks to a 60-element vector (excluding wrist at 0,0,0)
  static normalizeLandmarks(landmarks) {
    if (!landmarks || landmarks.length < 21) return null;
    
    const wrist = landmarks[0];
    const reference = landmarks[9]; // Middle finger MCP joint
    
    const scale = GestureClassifier.getDistance3D(wrist, reference) || 1.0;
    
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
    // For defaults, we only store custom ones in localStorage. System ones are rule-based.
    this.templates = [];
    this.saveToLocalStorage();
  }

  // Load from local storage or fall back to defaults
  loadTemplates(defaultTemplates = []) {
    try {
      const stored = localStorage.getItem('sign_language_templates');
      if (stored) {
        const loaded = JSON.parse(stored);
        // We filter out any default templates that might have been saved in LocalStorage
        // since we now classify them using high-precision geometric rules
        this.templates = loaded.filter(t => !defaultTemplates.some(dt => dt.name === t.name)).map(t => ({
          ...t,
          vector: GestureClassifier.normalizeTemplateVector(t.vector)
        }));
      } else {
        this.templates = [];
        this.saveToLocalStorage();
      }
    } catch (e) {
      console.error('Failed to load templates from localStorage', e);
      this.templates = [];
    }
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem('sign_language_templates', JSON.stringify(this.templates));
    } catch (e) {
      console.error('Failed to save templates to localStorage', e);
    }
  }

  // Real-time geometric rule-based classifier (extremely robust & invariant to hand shape/camera)
  classifyRules(landmarks) {
    if (!landmarks || landmarks.length < 21) return null;

    const p = landmarks;
    const scale = GestureClassifier.getDistance3D(p[0], p[9]) || 1.0; // Wrist to Middle MCP

    // Distance normalized by wrist-to-middle-MCP scale
    const distNorm = (i, j) => GestureClassifier.getDistance3D(p[i], p[j]) / scale;
    const dWrist = (i) => GestureClassifier.getDistance3D(p[i], p[0]);

    // Check if fingers are extended relative to their MCP joint distance from wrist
    // If tip distance from wrist is > 1.35 * MCP distance from wrist, it's extended
    const isIndexOpen = dWrist(8) > 1.35 * dWrist(5);
    const isMiddleOpen = dWrist(12) > 1.35 * dWrist(9);
    const isRingOpen = dWrist(16) > 1.35 * dWrist(13);
    const isPinkyOpen = dWrist(20) > 1.35 * dWrist(17);

    // Thumb check: distance from tip (4) to Index MCP (5)
    // Extended thumb is far from index MCP, tucked thumb is close
    const isThumbOpen = distNorm(4, 5) > 0.52;

    const distIndexMiddle = distNorm(8, 12);
    const distIndexPinky = distNorm(8, 20);
    const distThumbIndex = distNorm(4, 8); // Thumb tip to Index tip (for OK sign check)

    // 1. Yes (✊ Fist)
    // All fingers and thumb curled tight
    if (!isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && !isThumbOpen) {
      return { name: 'Yes', confidence: 98, distance: 0.05 };
    }

    // 2. How are you? (👍 Thumbs Up)
    // Only thumb extended, all other fingers closed
    if (!isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && isThumbOpen) {
      return { name: 'How are you?', confidence: 98, distance: 0.05 };
    }

    // 3. Goodbye (🤙 Shaka Sign)
    // Only thumb and pinky extended, middle fingers closed
    if (!isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen && isThumbOpen) {
      return { name: 'Goodbye', confidence: 98, distance: 0.05 };
    }

    // 4. Help (☝️ L-Shape / Gun Sign)
    // Only thumb and index extended, others closed
    if (isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && isThumbOpen) {
      return { name: 'Help', confidence: 98, distance: 0.05 };
    }

    // 5. I Love You (🤟 ASL ILY Sign)
    // Thumb, Index, Pinky extended, middle/ring closed
    if (isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen && isThumbOpen) {
      return { name: 'I Love You', confidence: 98, distance: 0.05 };
    }

    // 6. Nice to meet you (🤘 Horns Sign / Rock on)
    // Index & Pinky extended, thumb closed, middle/ring closed
    if (isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen && !isThumbOpen) {
      return { name: 'Nice to meet you', confidence: 98, distance: 0.05 };
    }

    // 7. No (✌️ Squeezed Index & Middle)
    // Index & Middle open but close together, ring/pinky closed
    if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && distIndexMiddle <= 0.32) {
      return { name: 'No', confidence: 95, distance: 0.08 };
    }

    // 8. Victory (✌️ Peace Sign - spread)
    // Index & Middle open and spread apart, ring/pinky closed
    if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && distIndexMiddle > 0.32) {
      return { name: 'Victory', confidence: 95, distance: 0.08 };
    }

    // 9. I am fine (👌 OK Sign)
    // Thumb and Index tip touching, other three fingers extended
    if (!isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen && distThumbIndex < 0.25) {
      return { name: 'I am fine', confidence: 96, distance: 0.06 };
    }

    // 10. Hello (🖐️ Open Hand, fingers spread apart)
    if (isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen && distIndexPinky > 1.1) {
      return { name: 'Hello', confidence: 98, distance: 0.05 };
    }

    // 11. Thank You (✋ Flat Hand, fingers close together flat)
    if (isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen && distIndexPinky <= 1.1) {
      return { name: 'Thank You', confidence: 95, distance: 0.08 };
    }

    return null;
  }

  // Classify a single frame with rule check and template fallback
  classify(landmarks, handedness, maxDistanceThreshold = 0.75) {
    // 1. Try high-precision geometric rules first (zero-calibration)
    const ruleMatch = this.classifyRules(landmarks);
    if (ruleMatch) {
      return ruleMatch;
    }

    // 2. Fall back to custom template matching (Euclidean distance)
    const vector = GestureClassifier.normalizeLandmarks(landmarks);
    if (!vector || this.templates.length === 0) return null;

    let bestMatch = null;
    let minDistance = Infinity;

    for (const template of this.templates) {
      const distNormal = GestureClassifier.calculateDistance(vector, template.vector);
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

    if (minDistance < maxDistanceThreshold) {
      return bestMatch;
    }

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

    const requiredAgreements = Math.ceil(this.bufferSize * 0.6);
    if (mostFrequent !== 'Unknown' && maxCount >= requiredAgreements) {
      if (match && match.name === mostFrequent) {
        return { name: mostFrequent, confidence: match.confidence };
      }
      return { name: mostFrequent, confidence: 90 };
    }

    return null;
  }
}
