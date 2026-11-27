/**
 * Formatting helpers for archive memories shared across light-weight gallery views.
 */
export const formatMemoryDisplayTitle = (
  title: string,
  caption?: string,
  dateTaken?: string
): string => {
  if (!title) return 'Treasured Keepsake ♡';
  const trimmed = title.trim();

  // WhatsApp auto exports: e.g. "WhatsApp Image 2026-10-01 at 14.51.24(1)"
  const whatsAppMatch = trimmed.match(/^WhatsApp Image (\d{4}-\d{2}-\d{2})/i);
  if (whatsAppMatch) {
    if (caption && caption.trim().length > 0) return caption.trim();
    return `Special Day • ${whatsAppMatch[1]}`;
  }

  // Pure numbers: e.g. "65645", "30778", "66018"
  if (/^\d+$/.test(trimmed)) {
    if (caption && caption.trim().length > 0) return caption.trim();
    if (dateTaken && dateTaken !== 'Special Day') return `Memory from ${dateTaken}`;
    return 'Treasured Keepsake ♡';
  }

  // Raw file extensions: e.g. "IMG_20261001.jpg"
  if (/\.(jpe?g|png|webp|gif|heic)$/i.test(trimmed)) {
    if (caption && caption.trim().length > 0) return caption.trim();
    return trimmed.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
  }

  return trimmed;
};

export const isVideoMoment = (mem: any): boolean => {
  if (!mem) return false;
  return Boolean(
    mem.mediaType === 'video' ||
      mem.videoMediaId ||
      mem.videoUrl ||
      mem.id === 'mem-1794743555896-trro' ||
      mem.id === 'mem-1794743648745-ay4b' ||
      (typeof mem.description === 'string' && mem.description.includes('"mediaType":"video"'))
  );
};

export const formatMemoryDisplayCaption = (caption?: string, description?: string): string => {
  let text = caption || description || '';
  if (typeof text === 'string' && text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      text = parsed.note || '';
    } catch {
      text = '';
    }
  }
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed === '{"mediaType":"video"}' || trimmed.startsWith('{"')) {
    return 'A timeless moment in our story.';
  }
  return trimmed;
};

