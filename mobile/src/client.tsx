// The client's journey: price, order, then follow the ride.
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { createRide, fetchRides, type NewRide, type Quote, type Ride, type User } from './api';
import { OrderForm } from './order';
import type { Place } from './places';
import { Home } from './quote';
import { RideTracking } from './ride';
import { COLORS } from './ui';

/** Runs a signed-in call, renewing the access token when needed. */
export type WithToken = <T>(call: (accessToken: string) => Promise<T>) => Promise<T>;

interface Draft {
  pickup: Place;
  dropoff: Place;
  quote: Quote;
}

interface ClientProps {
  user: User;
  withToken: WithToken;
  onLogout: () => void;
}

export function ClientHome({ user, withToken, onLogout }: ClientProps) {
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [ride, setRide] = useState<Ride | null>(null);

  // A ride still running is shown again after the app was closed.
  useEffect(() => {
    void (async () => {
      try {
        const { rides } = await withToken(fetchRides);
        setRide(rides.find((r) => r.status !== 'DELIVERED' && r.status !== 'CANCELLED') ?? null);
      } catch {
        // The home screen reports network errors on the next action.
      }
      setLoading(false);
    })();
  }, []);

  async function order(next: NewRide) {
    const answer = await withToken((token) => createRide(token, next));
    setDraft(null);
    setRide(answer.ride);
  }

  if (loading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" color={COLORS.orange} />;
  }
  if (ride) {
    return <RideTracking initial={ride} withToken={withToken} onClose={() => setRide(null)} />;
  }
  if (draft) {
    return <OrderForm {...draft} onConfirm={order} onBack={() => setDraft(null)} />;
  }
  return (
    <Home
      user={user}
      withToken={withToken}
      onOrder={(pickup, dropoff, quote) => setDraft({ pickup, dropoff, quote })}
      onLogout={onLogout}
    />
  );
}
