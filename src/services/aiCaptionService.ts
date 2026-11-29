/**
 * AI Romantic Scene & Caption Intelligence Service
 * Generates varied, poetic, playful, and heartfelt titles & comments for
 * uploaded photos and videos, ensuring raw camera filenames or numbers
 * (e.g. "107752", "65392", "IMG_...") are never shown directly.
 */

export interface RomanticSuggestion {
  title: string;
  caption: string;
}

type SceneTone = 'warm' | 'twilight' | 'bright' | 'nature' | 'cozy';

const SCENE_DICTIONARIES: Record<SceneTone, { titles: string[]; captions: string[] }> = {
  twilight: {
    titles: [
      'Evening Stroll & Late Talks ♡',
      'Dreamy Night Whispers',
      'Under the Soft City Lights',
      'A Quiet Stolen Moment',
      'Night Vibes & Warm Hearts',
      'Midnight Calm With You',
      'Moonlit Serenity ♡',
      'Soft Glow After Dark',
      'Starry-Eyed Evening',
      'After-Hours Magic',
      'Just Us & the Night Air',
      'Where Time Slows Down',
      'Stillness Under the Moon ♡',
      'Late-Night Comfort',
      'Lanterns, Laughter & You',
      'Deep Talks in Dim Light',
      'Our Peaceful Night Corner',
      'Drifting Into Calm',
    ],
    captions: [
      'The quiet beauty of late evenings and talking about everything without watching the clock.',
      'Under the calm night sky, every quiet second beside you feels effortless.',
      'City lights glowing in the dark, yet nothing in the frame shines warmer than you.',
      'Late hours, soft voices, and the kind of peace you only find with your favorite person.',
      'Some nights pass in a blur, and then there are nights like this you keep forever.',
      'No rush, no noise—just the comfort of sharing the end of the day together.',
      'Even in the dimmest light, you bring an easy warmth into every single frame.',
      'The world feels wonderfully small whenever evening finds us in our own bubble.',
      'Holding onto the quiet magic of after-dark conversations and easy smiles.',
      'Soft shadows, calm hearts, and one more memory pinned to our sky.',
      'Everything slows to the exact right pace when night settles in with you.',
      'Proof that the best part of the night is never the place—it is the company.',
      'Wrapped in twilight warmth and a laugh that lingered long after the camera clicked.',
      'A little pocket of midnight calm saved right where we can always revisit it.',
      'Gentle lights, unhurried words, and a feeling I never want to outgrow.',
      'Peace looks like late air, lowered shoulders, and your face right across from mine.',
      'Somewhere between dusk and midnight, this turned into one of my favorite frames.',
      'Nighttime captures are my weakness when you are the one inside them.',
    ],
  },
  warm: {
    titles: [
      'Golden Hour Glow ♡',
      'Warmth & Sweet Smiles',
      'Sun-Kissed Memories',
      'A Stolen Afternoon ♡',
      'That Gentle Golden Light',
      'Honeyed Sunlight',
      'Warm Amber Moments',
      'Caught in the Sunset Glow',
      'Everything Glowing Softly',
      'Sunsets & Side Glances',
      'Velvet Afternoon Light',
      'My Favorite Kind of Warmth',
      'Gold Dust & Good Vibes',
      'End-of-Day Radiance ♡',
      'Glowing Without Trying',
      'Soft Amber & You',
      'Sunset Made Us Pause',
      'Warmth Kept in Bloom',
    ],
    captions: [
      'That magical golden glow where everything feels tender, warm, and timeless.',
      'Golden hour has nothing on the warmth your smile brings into an ordinary day.',
      'Soft sunshine catching your laugh—easily my favorite view in the entire world.',
      'A sunset frame that practically radiates how good this moment felt in real life.',
      'Amber light, relaxed hearts, and the effortless ease we always fall back into.',
      'The sun dropped low just in time to frame a smile I could look at all week.',
      'Some light flatters the camera; you somehow make the whole hour glow back.',
      'Warmth on our skin, peace in our minds, and nowhere else we needed to be.',
      'A candid afternoon pause soaked in sunset color and quiet gratitude.',
      'Held onto this frame because the warmth in it still reaches straight off the screen.',
      'Every detail in soft amber feels like a postcard from our happiest chapter.',
      'Gentle late light turning a simple hangout into something cinematic and ours.',
      'No script needed—just sunset timing, sweet conversation, and genuine smiles.',
      'Looks like late sunlight; actually feels like home in human form.',
      'Caught mid-smile right when the afternoon turned gold around us.',
      'Adding another sun-warmed memory to the collection we will smile over years from now.',
      'The kind of glow you cannot edit in—it only shows up when the vibe is real.',
      'Soft heat, easy laughter, and a sunset worth remembering detail for detail.',
    ],
  },
  bright: {
    titles: [
      'Bright Skies & Good Energy ♡',
      'Pure Joy & Sunshine',
      'Effortless Laughter',
      'A Beautiful Day Out',
      'Lighthearted & Free ♡',
      'Wide Smiles, Clear Skies',
      'Fresh Air & Sunshine',
      'Crisp Morning Happiness',
      'Unfiltered Good Mood',
      'Sunlight in Your Eyes',
      'Open Skies & Easy Days',
      'Our Sunny Chapter',
      'Bright & Unapologetic ♡',
      'Daylight Keepsake',
      'Pure Main-Character Glow',
      'Zero Clouds, Full Hearts',
      'Catching Good Vibes',
      'Morning Light & You',
    ],
    captions: [
      'Clear skies and effortless energy—you always manage to make daylight brighter.',
      'No filters needed when happiness looks this genuine, open, and contagious.',
      'Capturing this rush of pure sunshine and tucking it safely into our album.',
      'Bright skies, loud laughs, and the kind of lightness that stays all week.',
      'When the sun hits right and the vibe is even better—had to save this one.',
      'An easy morning mood full of playful teasing, warm air, and bright eyes.',
      'The camera practically cheered capturing this level of unfiltered joy.',
      'Open sky overhead and a smile beside me that beats every view around us.',
      'Days like this remind me how fun even the simplest outing becomes with you.',
      'Fresh air, clean light, and zero stress—just two people enjoying the moment.',
      'Saved so we never forget how crisp, cheerful, and alive this day felt.',
      'There is something undefeated about good light catching an honest laugh.',
      'Radiant energy from corner to corner, anchored by your favorite expression.',
      'Every bright afternoon together leaves me hoping the next one comes fast.',
      'Turning an ordinary daytime snapshot into a favorite little souvenir.',
      'Blue skies outside, sunny mood inside—exactly how life feels around you.',
      'Crisp, lively, and full of spark—just like every hangout we share.',
      'One tap of the shutter and all this good energy became permanent.',
    ],
  },
  nature: {
    titles: [
      'In Full Bloom ♡',
      'Garden Breeze & Us',
      'Rooted in Soft Moments',
      'Fresh Leaves, Calm Minds',
      'Wandering Somewhere Green',
      'Where Quiet Things Grow',
      'Earthy Peace & Laughter',
      'Blossoms Along the Path',
      'Still Air & Wildflower Light',
      'Open Air Serenade ♡',
      'Breath of Fresh Peace',
      'Side by Side Outdoors',
      'Petals & Gentle Steps',
      'Green Shade, Soft Smiles',
      'Walking Nowhere Fast',
    ],
    captions: [
      'Fresh air, quiet greenery, and the peaceful feeling of walking without any hurry.',
      'Like stepping into a calm garden corner where only soft moments grow.',
      'Nature set the backdrop, and you casually became the best view in it.',
      'Cool breeze, gentle shade, and easy conversation along the way.',
      'A grounded, peaceful outdoor frame filled with quiet happiness.',
      'Everything blooming around us felt right in step with how good we felt.',
      'Slow steps, light hearts, and outdoor calm preserved in one clean shot.',
      'Even ordinary outdoor walks turn memorable when shared side by side.',
      'Holding onto the fresh breeze and gentle ease tucked inside this frame.',
      'Surrounded by calm colors while you kept stealing the spotlight anyway.',
      'Green leaves, open sky, and zero distractions from just enjoying your company.',
      'A sweet outdoor pause worth pinning right beside our favorite blooms.',
      'Proof that fresh air plus the right person fixes almost any week.',
      'Caught in the middle of an unhurried walk that felt longer and lighter than time.',
      'Quiet beauty outdoors—soft on the eyes and even softer on the heart.',
    ],
  },
  cozy: {
    titles: [
      'A Stolen Sweet Moment ♡',
      'Unfiltered & Real',
      'Soft Laughter & Peace',
      'Everyday Magic With You',
      'Signature Energy ♡',
      'Right Where I Wanna Be',
      'Candid Comfort',
      'Little Slice of Home',
      'My Favorite Frame Today',
      'Just Us Being Us ♡',
      'Zero Pose, Pure Charm',
      'Cozy Corners & Grins',
      'Heart-Full Snapshot',
      'Timeless Keepsake ♡',
      'Close & Carefree',
      'Details I Never Miss',
      'Soft Spoken Joy',
      'Worth Every Second',
    ],
    captions: [
      'A quiet candid moment that made time pause for just a second.',
      'Every ordinary minute spent laughing with you turns into my favorite memory.',
      'No staging, no second take—just real comfort and effortless chemistry.',
      'Holding onto this simple, cozy capture and keeping it close to my heart.',
      'A little glimpse into why hanging out with you never gets old.',
      'The kind of snapshot you stumble on months later and immediately grin.',
      'Comfortable silence, playful eyes, and that familiar feeling of being understood.',
      'Just you, me, and an unplanned frame that somehow says everything.',
      'Pinned because small candid moments always end up meaning the most.',
      'You never even have to try—your natural energy carries the whole frame.',
      'Cozy atmosphere, genuine smiles, and one more piece of our story saved safely.',
      'Captured softly in our garden—another quiet reminder of why I adore you.',
      'Real, relaxed, and full of warmth from the moment the shutter clicked.',
      'One of those tiny everyday scenes I never want to forget.',
      'Side by side, zero pressure, pure appreciation for this season together.',
      'Looks effortless because around you, being myself actually is effortless.',
      'Sweet in the smallest ways—the exact vibe our archive was built to keep.',
      'Saved with love: ordinary timing turned into an extraordinary little keepsake.',
    ],
  },
};

const GENERAL_TITLES = [
  'Our Favorite Kind of Day ♡',
  'Always Worth Keeping',
  'In Love With This Memory',
  'Heartbeats & Highlights',
  'Quiet Wonder',
  'Happiness Looks Like This',
  'Every Little Detail ♡',
  'Snapshots of Us',
  'Pure Serendipity',
  'Cherished Chapter',
  'Moments That Stick',
  'Sweet & Unhurried',
  'All Smiles Here ♡',
  'Written in Real Time',
];

const GENERAL_CAPTIONS = [
  'Holding onto the warmth tucked inside this moment so it never fades away.',
  'One of those days I wish we could press pause on and live inside twice.',
  'Captured softly in our garden—a little reminder of how much joy you bring.',
  'No matter how busy life gets, moments like this always feel effortless with you.',
  'Every glance back at this frame brings the exact same warmth right back.',
  'Proof that happiness is mostly made of small, shared moments done right.',
  'Just the right blend of laughter, closeness, and genuine calm.',
  'Saving this because some smiles deserve their own permanent place in the album.',
  'A gentle piece of our timeline that still feels warm just looking at it.',
  'Because the best memories are always the ones we never even had to force.',
  'Here’s to many more unplanned laughs, soft talks, and snapshots just like this.',
  'Kept safely where we can always look back and remember exactly how this felt.',
];

// Session anti-repeat ring buffers so consecutive AI suggestions never repeat immediately
const recentTitles: string[] = [];
const recentCaptions: string[] = [];

function pickFreshItem(pool: string[], recent: string[], seedHint?: string): string {
  const freshPool = pool.filter((item) => !recent.includes(item));
  const candidates = freshPool.length > 0 ? freshPool : pool;

  const timeJitter = Math.floor(Math.random() * candidates.length);
  const seedHash = seedHint
    ? seedHint.split('').reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 3), 0)
    : 0;
  const chosen = candidates[(seedHash + timeJitter) % candidates.length];

  recent.push(chosen);
  if (recent.length > Math.max(8, Math.floor(pool.length * 0.65))) {
    recent.shift();
  }
  return chosen;
}

/**
 * Checks if a string looks like a raw machine filename or number
 * (e.g. "107752", "65392", "IMG_20261024", "WhatsApp Image...")
 */
export const isRawMachineName = (name: string): boolean => {
  if (!name) return true;
  const trimmed = name.trim();
  if (!trimmed) return true;
  const base = trimmed.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  if (!base) return true;
  if (/^\d[\d_-]*$/.test(base)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/i.test(base)) return true;
  if (/^(img|pxl|dsc|vid|mvimg|fb_img|snapchat|signal|received|whatsapp[ _-]?image|whatsapp[ _-]?video|screenshot|screen[ _-]?recording|photo|video|camera)[_-]?\d*/i.test(base)) return true;
  if (/^(treasured keepsake|special day|pinned)/i.test(base)) return true;
  return false;
};

/**
 * Analyzes color warmth, brightness, and foliage/greenery hints from an image URL via canvas.
 */
const analyzeImageTones = async (dataUrl: string): Promise<SceneTone> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !dataUrl.startsWith('data:image')) {
      return resolve('warm');
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 40;
        canvas.height = 40;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve('warm');
        ctx.drawImage(img, 0, 0, 40, 40);
        const data = ctx.getImageData(0, 0, 40, 40).data;
        let rTotal = 0;
        let gTotal = 0;
        let bTotal = 0;
        const totalPixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          rTotal += data[i];
          gTotal += data[i + 1];
          bTotal += data[i + 2];
        }
        const rAvg = rTotal / totalPixels;
        const gAvg = gTotal / totalPixels;
        const bAvg = bTotal / totalPixels;
        const brightness = (rAvg + gAvg + bAvg) / 3;

        if (brightness < 65) return resolve('twilight');
        if (gAvg > rAvg + 12 && gAvg > bAvg + 12) return resolve('nature');
        if (rAvg > bAvg + 22) return resolve('warm');
        if (brightness > 168) return resolve('bright');
        return resolve('cozy');
      } catch {
        resolve('cozy');
      }
    };
    img.onerror = () => resolve('cozy');
    img.src = dataUrl;
  });
};

export function getCaptionDictionaryStats(): { titleCount: number; captionCount: number } {
  const toneEntries = Object.values(SCENE_DICTIONARIES);
  const titleSet = new Set<string>(GENERAL_TITLES);
  const captionSet = new Set<string>(GENERAL_CAPTIONS);
  for (const entry of toneEntries) {
    entry.titles.forEach((t) => titleSet.add(t));
    entry.captions.forEach((c) => captionSet.add(c));
  }
  return { titleCount: titleSet.size, captionCount: captionSet.size };
}

export const generateRomanticMetadata = async (
  imageDataUrl?: string,
  existingName?: string
): Promise<RomanticSuggestion> => {
  // 1. Try Gemini Vision if API key is configured
  const geminiKey =
    typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GEMINI_API_KEY;
  if (geminiKey && imageDataUrl && imageDataUrl.startsWith('data:image')) {
    try {
      const base64Data = imageDataUrl.split(',')[1];
      const mimeType = imageDataUrl.split(';')[0].replace('data:', '') || 'image/jpeg';
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'You are a warm, deeply romantic couple\'s memory journal AI. Look at this picture and output a JSON object with: 1) "title": a sweet romantic title (under 5 words, e.g. "Sunset By the Lake ♡"), 2) "caption": one tender poetic sentence describing the love, warmth, or joy in this moment. Output JSON only, no markdown.',
                  },
                  {
                    inlineData: {
                      mimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );
      if (response.ok) {
        const json = await response.json();
        const candidateText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          const cleanJson = candidateText.replace(/```json/g, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanJson);
          if (parsed.title && parsed.caption) {
            return {
              title: parsed.title.trim(),
              caption: parsed.caption.trim(),
            };
          }
        }
      }
    } catch (e) {
      console.warn('[AI Caption] Gemini Vision unavailable, using romantic intelligence engine:', e);
    }
  }

  // 2. Client-side Romantic Intelligence Engine
  let tone: SceneTone = 'cozy';
  if (imageDataUrl) {
    try {
      tone = await analyzeImageTones(imageDataUrl);
    } catch {
      tone = 'cozy';
    }
  } else {
    const hour = new Date().getHours();
    if (hour >= 19 || hour < 5) tone = 'twilight';
    else if (hour >= 16) tone = 'warm';
    else if (hour >= 7 && hour < 12) tone = 'bright';
  }

  const bucket = SCENE_DICTIONARIES[tone];
  const combinedTitles = [...bucket.titles, ...GENERAL_TITLES];
  const combinedCaptions = [...bucket.captions, ...GENERAL_CAPTIONS];

  const title = pickFreshItem(combinedTitles, recentTitles, existingName);
  const caption = pickFreshItem(combinedCaptions, recentCaptions, existingName);

  return { title, caption };
};
