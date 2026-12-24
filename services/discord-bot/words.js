// services/discord-bot/words.js — how the bot writes a name and a length, for the commands and the feed.

/** `s` with nothing in it Discord would read as formatting, a mention or a link: a player chose it. */
export const plain = (s) => String(s).replace(/[\\*_~`|>#[\]()<@:-]/g, '\\$&');
export const cut = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

/** A message and its picture (`file`: { name, bytes, alt }) as Discord takes them: a form with the message in `payload_json`, or plain JSON with none. `at` finds the message inside the body. */
export function parcel(body, file, at = (b) => b) {
  if (!file) return { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
  at(body).attachments = [{ id: 0, filename: file.name, description: cut(file.alt || '', 1000) }];
  const form = new FormData();
  form.set('payload_json', JSON.stringify(body));
  form.set('files[0]', new Blob([file.bytes], { type: 'image/png' }), file.name);
  return { body: form, headers: {} };
}
