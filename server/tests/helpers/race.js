import { vi } from 'vitest';
import { Ticket } from '../../src/models/Ticket.js';

// Starts a request and holds it right after it has loaded its ticket, before it saves.
// Another request can then finish first, which is the "someone else saved in between" case,
// reproduced exactly and with no timers. `send` must call a helper that returns a request.
// Call release() to let the held request carry on; response is its eventual answer.
//
// Only the next Ticket.findOne is held. Do not call Ticket.findById (it uses findOne) until
// this function has returned. The spy is undone by vi.restoreAllMocks().
export async function holdAfterLoad(send) {
  const loadTicket = Ticket.findOne.bind(Ticket);
  let release;
  let loaded;
  const gate = new Promise((resolve) => (release = resolve));
  const hasLoaded = new Promise((resolve) => (loaded = resolve));

  vi.spyOn(Ticket, 'findOne').mockImplementationOnce((...args) =>
    loadTicket(...args).then(async (ticket) => {
      loaded();
      await gate;
      return ticket;
    }),
  );

  const response = Promise.resolve(send());
  // If the request ends without ever loading a ticket, fail clearly instead of waiting forever.
  await Promise.race([
    hasLoaded,
    response.then(() => {
      throw new Error('The request finished before it loaded a ticket');
    }),
  ]);

  return { release, response };
}
