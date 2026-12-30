// Follows one ride. Asking the server every few seconds is also what moves the
// offer on to the next rider after 1 min 30.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cancelRide, fetchRide, type Ride, type RideStatus } from './api';
import type { WithToken } from './client';
import { Button, COLORS } from './ui';

const TITLES: Record<RideStatus, string> = {
  SEARCHING: 'Recherche d’un motard…',
  ACCEPTED: 'Un motard a accepté',
  PICKED_UP: 'Colis en route',
  DELIVERED: 'Colis livré',
  CANCELLED: 'Course annulée',
};

interface RideProps {
  initial: Ride;
  withToken: WithToken;
  onClose: () => void;
}

export function RideTracking({ initial, withToken, onClose }: RideProps) {
  const [ride, setRide] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const over = ride.status === 'DELIVERED' || ride.status === 'CANCELLED';

  useEffect(() => {
    if (over) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    // One request at a time: the next one is planned after the answer.
    async function poll() {
      try {
        const answer = await withToken((token) => fetchRide(token, initial.id));
        if (stopped) return;
        setRide(answer.ride);
        setError('');
      } catch (err) {
        if (stopped) return;
        setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
      }
      timer = setTimeout(() => void poll(), 5000);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [initial.id, over]);

  async function cancel() {
    setBusy(true);
    setError('');
    try {
      await withToken((token) => cancelRide(token, ride.id));
      setRide({ ...ride, status: 'CANCELLED' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  const phone = ride.rider?.user.phone;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.title} accessibilityLiveRegion="polite">
        {TITLES[ride.status]}
      </Text>
      {ride.status === 'SEARCHING' && (
        <>
          <ActivityIndicator size="large" color={COLORS.orange} />
          <Text style={styles.text}>
            Le motard disponible le plus proche du colis est contacté en premier.
          </Text>
        </>
      )}
      <View style={styles.card}>
        <Text style={styles.text}>Départ : {ride.pickupAddress}</Text>
        <Text style={styles.text}>Arrivée : {ride.dropoffAddress}</Text>
        <Text style={styles.price}>{ride.price} F CFA</Text>
      </View>
      {ride.rider && !over && (
        <View style={styles.card}>
          <Text style={styles.text}>Motard : {ride.rider.user.name ?? 'INO'}</Text>
          <Text style={styles.text}>Plaque : {ride.rider.plateNumber}</Text>
          {phone ? (
            <Button
              label="Appeler le motard"
              onPress={() => void Linking.openURL(`tel:${phone}`)}
            />
          ) : null}
        </View>
      )}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {(ride.status === 'SEARCHING' || ride.status === 'ACCEPTED') && (
        <Button label="Annuler la course" busy={busy} onPress={() => void cancel()} secondary />
      )}
      {over && <Button label="Nouvelle course" onPress={onClose} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    alignItems: 'center',
    gap: 16,
    paddingTop: 80,
    paddingHorizontal: 20,
    paddingBottom: 32,
    backgroundColor: COLORS.white,
  },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.navy, textAlign: 'center' },
  text: { fontSize: 16, color: COLORS.navy, textAlign: 'center' },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 8,
    padding: 18,
    borderRadius: 16,
    backgroundColor: COLORS.orangeSoft,
  },
  price: { fontSize: 28, fontWeight: '700', color: COLORS.navy },
  error: { alignSelf: 'stretch', color: COLORS.error, fontSize: 16 },
});
