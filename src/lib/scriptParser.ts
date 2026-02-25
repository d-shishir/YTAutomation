export interface ParsedScene {
  narration: string;
  prompt: string;
}

export function parseScriptToScenes(script: string): ParsedScene[] {
  if (!script || script.trim() === "") return [];

  // 1. Check for timestamp chunks (e.g., 00:00, [01:23] or 01:23-01:30)
  // A simple regex to see if there are multiple timestamps
  const timestampRegex = /(\[?\d{1,2}:\d{2}(?::\d{2})?(?:[ \-–]+\d{1,2}:\d{2}(?::\d{2})?)?\]?)/g;
  const hasTimestamps = script.match(timestampRegex);

  if (hasTimestamps && hasTimestamps.length > 1) {
    // Split by timestamps
    const splitByTime = script.split(timestampRegex).filter(Boolean);
    const scenes: ParsedScene[] = [];
    
    let currentNarration = "";
    for (let i = 0; i < splitByTime.length; i++) {
      const part = splitByTime[i];
      if (timestampRegex.test(part)) {
        // It's a timestamp, if we already have narration, save it
        if (currentNarration.trim()) {
            scenes.push({ narration: currentNarration.trim(), prompt: currentNarration.trim() });
            currentNarration = "";
        }
      } else {
        currentNarration += part;
      }
    }
    // push last
    if (currentNarration.trim()) {
        scenes.push({ narration: currentNarration.trim(), prompt: currentNarration.trim() });
    }
    
    if (scenes.length > 0) return scenes;
  }

  // 2. Split by blank lines
  const blocks = script.split(/\n\s*\n/).filter(b => b.trim().length > 0);
  if (blocks.length > 1) {
    return blocks.map(b => ({ narration: b.trim(), prompt: b.trim() }));
  }

  // 3. Fallback to sentence grouping (max ~2 sentences per scene)
  const sentences = script.split(/(?<=[.?!])\s+/).filter(s => s.trim().length > 0);
  const scenes: ParsedScene[] = [];
  
  for (let i = 0; i < sentences.length; i += 2) {
    const chunk = sentences.slice(i, i + 2).join(' ').trim();
    if (chunk) {
      scenes.push({ narration: chunk, prompt: chunk });
    }
  }

  return scenes.length > 0 ? scenes : [{ narration: script.trim(), prompt: script.trim() }];
}
