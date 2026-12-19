import { EventEmitter } from 'node:events';

export interface RealtimeDomainEvent {
  type:
    | 'inventory_updated'
    | 'product_updated'
    | 'order_updated'
    | 'sale_created'
    | 'currency_updated'
    | 'settings_updated';
  payload?: Record<string, unknown>;
  timestamp: string;
}

class DomainEventBus extends EventEmitter {}

declare global {
  var _domainEventBus: DomainEventBus | undefined;
}

export const domainEvents = global._domainEventBus ?? new DomainEventBus();
domainEvents.setMaxListeners(100);
global._domainEventBus = domainEvents;

export function emitDomainEvent(
  type: RealtimeDomainEvent['type'],
  payload?: Record<string, unknown>
) {
  const event: RealtimeDomainEvent = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };
  domainEvents.emit('domain_event', event);
}
