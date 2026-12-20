import { useEffect } from 'react';
import { apiUrl } from '../lib/api';

export function useRealtimeSync(onDomainEvent: (eventType: string) => void) {
  useEffect(() => {
    const source = new EventSource(apiUrl('/api/events/stream'));
    source.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        if (parsed?.type && parsed.type !== 'connected') {
          onDomainEvent(parsed.type);
        }
      } catch {
        // Ignore heartbeat or malformed chunks
      }
    };
    return () => {
      source.close();
    };
  }, [onDomainEvent]);
}
