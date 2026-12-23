// The one door for every chat message (Dec 22, Lukas): cleans it, or refuses it.
// guardChat(redis, pid, text) -> { text } to send, or { error, muted, until } = don't send.
// - Rude words: stars, sent (api/_filter.js). Links, phone numbers, emails: refused, no strike.
// - Racist or homophobic words, threats, very heavy insults: refused. The first time is a warning; again within 30 days = no chat for 24 h.
//   Emotes keep working while muted.
// Keys: cwarn:<pid> (had a warning, 30 days)  cmute:<pid> = when the mute ends (24 h)
import { filterText, isHate, hasContact } from './_filter.js';

export const MUTE_S = 24 * 3600, WARN_S = 30 * 86400;
const MUTED = until => ({ error: 'You can\'t write in the chat for 24 hours. Emotes still work.', muted: true, until });

export async function guardChat(redis, pid, text) {
  const who = String(pid || '');
  if (who) {
    const [m] = await redis([['GET', 'cmute:' + who]]);
    if (Number(m) > Date.now()) return MUTED(Number(m));
  }
  if (isHate(text)) {
    const WARN = { error: 'Message not sent. Insults, hate and threats are not allowed. Next time: no chat for 24 hours.', warned: true };
    if (!who) return WARN;
    const [first] = await redis([['SET', 'cwarn:' + who, '1', 'EX', String(WARN_S), 'NX']]);
    if (first) return WARN;
    const until = Date.now() + MUTE_S * 1000;
    await redis([['SET', 'cmute:' + who, String(until), 'EX', String(MUTE_S)]]);
    return MUTED(until);
  }
  if (hasContact(text)) return { error: 'Links, phone numbers and emails can\'t be sent in the chat.' };
  return { text: filterText(text) };
}
