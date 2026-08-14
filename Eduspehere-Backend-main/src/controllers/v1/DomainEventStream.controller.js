import { domainEventStreamBroker } from '@/services/core/DomainEventStream.service.js';

export class DomainEventStreamController {
  static async stream(req, res) {
    res.status(200);
    res.set({
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Content-Type': 'text/event-stream; charset=utf-8',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 5000\n\n');

    let unsubscribe = () => {};
    try {
      unsubscribe = await domainEventStreamBroker.subscribe({
        identity: req.user,
        response: res,
        lastEventId: req.get('Last-Event-ID'),
      });
    } catch (error) {
      req.logger?.error('Realtime stream could not start', {
        message: error.message,
      });
      res.end();
      return;
    }

    req.on('close', unsubscribe);
    req.on('aborted', unsubscribe);
  }
}
