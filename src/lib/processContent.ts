const YOUTUBE_ID_RE = /(?:youtu\.be\/|(?:www\.)?youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/))([a-zA-Z0-9_-]{11})/i;

export function extractYouTubeId(html: string): string | null {
  const match = html.match(YOUTUBE_ID_RE);
  return match ? match[1] : null;
}

import { embedInstagramLinks } from './instagramEmbed';

export function processContent(html: string): string {
  const toEmbed = (_: string, id: string) =>
    `<div class="yt-embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" allowfullscreen></iframe></div>`;
  const toTweet = (url: string) =>
    `<blockquote class="twitter-tweet" data-dnt="true"><a href="${url}"></a></blockquote>`;

  // Convert anchor tags wrapping YouTube URLs
  let out = html.replace(
    /<a[^>]+href="https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})[^"]*"[^>]*>.*?<\/a>/gi,
    toEmbed
  );
  // Convert bare YouTube URLs in text (skip URLs already inside attribute values)
  out = out.replace(
    /https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})[^\s<"']*/gi,
    (match, id, offset, str) => {
      const before = str.slice(Math.max(0, offset - 2), offset);
      if (before.endsWith('="') || before.endsWith("='")) return match;
      return toEmbed(match, id);
    }
  );
  // Fix existing iframes with non-embed YouTube URL (e.g. Quill saved watch?v= in src)
  out = out.replace(
    /<iframe([^>]*)\ssrc="https?:\/\/(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})[^"]*"([^>]*)>/gi,
    (_: string, before: string, id: string, after: string) =>
      `<iframe${before} src="https://www.youtube-nocookie.com/embed/${id}"${after}>`
  );
  // Convert anchor tags wrapping Twitter/X tweet URLs
  out = out.replace(
    /<a[^>]+href="(https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/\w+\/status\/\d+[^"]*)"[^>]*>.*?<\/a>/gi,
    (_, url) => toTweet(url)
  );
  // Convert bare Twitter/X tweet URLs
  out = out.replace(
    /https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/\w+\/status\/\d+[^\s<"']*/gi,
    (match, offset, str) => {
      const before = str.slice(Math.max(0, offset - 2), offset);
      if (before.endsWith('="') || before.endsWith("='")) return match;
      return toTweet(match);
    }
  );
  // Strip soft hyphens (&shy; / ­) — browser uses them to break words
  out = out.replace(/­/g, '');
  // Replace &nbsp; and unicode non-breaking spaces with regular spaces
  out = out.replace(/&nbsp;/g, ' ').replace(/ /g, ' ');
  return embedInstagramLinks(out);
}
