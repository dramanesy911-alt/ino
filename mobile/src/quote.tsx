// Home of a signed-in client: pick two districts, see distance, time and price.
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchQuote, type Quote, type User } from './api';
import type { WithToken } from './client';
import { PLACES, type Place } from './places';
import { Button, COLORS } from './ui';

const logo = require('../assets/logo.png');

interface PickerProps {
  label: string;
  value: Place | null;
  onChange: (place: Place) => void;
}

function PlacePicker({ label, value, onChange }: PickerProps) {
  return (
    <View style={styles.picker}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {PLACES.map((place) => {
          const selected = value?.name === place.name;
          return (
            <Pressable
              key={place.name}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChange(place)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {place.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface HomeProps {
  user: User;
  withToken: WithToken;
  onOrder: (pickup: Place, dropoff: Place, quote: Quote) => void;
  onLogout: () => void;
}

export function Home({ user, withToken, onOrder, onLogout }: HomeProps) {
  const [pickup, setPickup] = useState<Place | null>(null);
  const [dropoff, setDropoff] = useState<Place | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // A price belongs to one route: changing a district clears it.
  function choose(set: (place: Place) => void, place: Place) {
    set(place);
    setQuote(null);
    setError('');
  }

  async function calculate() {
    if (!pickup || !dropoff) return setError('Choisissez le départ et l’arrivée.');
    if (pickup.name === dropoff.name) return setError('Choisissez deux quartiers différents.');
    setBusy(true);
    setError('');
    try {
      setQuote(await withToken((token) => fetchQuote(token, pickup, dropoff)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="INO" />
      <Text style={styles.hello}>Bonjour {user.name ?? user.phone ?? user.email}</Text>
      <PlacePicker
        label="Où prendre le colis ?"
        value={pickup}
        onChange={(place) => choose(setPickup, place)}
      />
      <PlacePicker
        label="Où le livrer ?"
        value={dropoff}
        onChange={(place) => choose(setDropoff, place)}
      />
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {quote && (
        <View style={styles.result} accessibilityLiveRegion="polite">
          <Text style={styles.price}>{quote.price} F CFA</Text>
          <Text style={styles.detail}>
            Environ {(quote.distanceMeters / 1000).toFixed(1)} km ·{' '}
            {Math.max(1, Math.round(quote.durationSeconds / 60))} min
          </Text>
        </View>
      )}
      {quote && pickup && dropoff ? (
        <Button label="Commander" onPress={() => onOrder(pickup, dropoff, quote)} />
      ) : (
        <Button label="Voir le prix" busy={busy} onPress={() => void calculate()} />
      )}
      <Button label="Se déconnecter" onPress={onLogout} secondary />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    alignItems: 'center',
    gap: 16,
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 32,
    backgroundColor: COLORS.white,
  },
  logo: { width: 100, height: 46 },
  hello: { fontSize: 17, color: COLORS.navy },
  picker: { alignSelf: 'stretch', gap: 8 },
  label: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  chipText: { color: COLORS.navy, fontSize: 15 },
  chipTextSelected: { color: COLORS.white, fontWeight: '700' },
  result: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 4,
    padding: 18,
    borderRadius: 16,
    backgroundColor: COLORS.orangeSoft,
  },
  price: { fontSize: 34, fontWeight: '700', color: COLORS.navy },
  detail: { fontSize: 16, color: COLORS.navy },
  error: { alignSelf: 'stretch', color: COLORS.error, fontSize: 16 },
});
