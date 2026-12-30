// What the rider needs to know before the ride is ordered.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NewRide, Quote } from './api';
import type { Place } from './places';
import { Button, COLORS, Field } from './ui';

interface OrderProps {
  pickup: Place;
  dropoff: Place;
  quote: Quote;
  onConfirm: (ride: NewRide) => Promise<void>;
  onBack: () => void;
}

const DIRECTIONS = [
  { value: 'SEND', label: 'J’envoie un colis' },
  { value: 'RECEIVE', label: 'Je reçois un colis' },
] as const;

export function OrderForm({ pickup, dropoff, quote, onConfirm, onBack }: OrderProps) {
  const [direction, setDirection] = useState<NewRide['direction']>('SEND');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [phone, setPhone] = useState('');
  const [parcel, setParcel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!from.trim() || !to.trim() || !phone.trim() || !parcel.trim()) {
      return setError('Remplissez tous les champs.');
    }
    setBusy(true);
    setError('');
    try {
      await onConfirm({
        direction,
        pickup: { lat: pickup.lat, lng: pickup.lng },
        dropoff: { lat: dropoff.lat, lng: dropoff.lng },
        pickupAddress: `${pickup.name} : ${from.trim()}`,
        dropoffAddress: `${dropoff.name} : ${to.trim()}`,
        contactPhone: phone,
        parcelType: parcel.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Votre course</Text>
      <Text style={styles.summary}>
        {pickup.name} → {dropoff.name} · {quote.price} F CFA
      </Text>
      <View style={styles.row}>
        {DIRECTIONS.map((d) => (
          <Pressable
            key={d.value}
            accessibilityRole="button"
            accessibilityState={{ selected: direction === d.value }}
            onPress={() => setDirection(d.value)}
            style={[styles.choice, direction === d.value && styles.chosen]}
          >
            <Text style={[styles.choiceText, direction === d.value && styles.chosenText]}>
              {d.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Field
        label={`Lieu exact à ${pickup.name}`}
        value={from}
        onChangeText={setFrom}
        maxLength={150}
        placeholder="Rue, repère…"
      />
      <Field
        label={`Lieu exact à ${dropoff.name}`}
        value={to}
        onChangeText={setTo}
        maxLength={150}
        placeholder="Rue, repère…"
      />
      <Field
        label={direction === 'SEND' ? 'Téléphone du destinataire' : 'Téléphone de l’expéditeur'}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="77 123 45 67"
      />
      <Field
        label="Que contient le colis ?"
        value={parcel}
        onChangeText={setParcel}
        maxLength={100}
        placeholder="Documents, vêtements…"
      />
      <Text style={styles.warning}>
        Interdits : les produits illicites et les colis trop grands pour une moto. Paiement en
        espèces au motard.
      </Text>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button label="Confirmer la commande" busy={busy} onPress={() => void confirm()} />
      <Button label="Retour" onPress={onBack} secondary />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 320,
    backgroundColor: COLORS.white,
  },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.navy },
  summary: { fontSize: 17, color: COLORS.navy, textAlign: 'center' },
  row: { alignSelf: 'stretch', flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chosen: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  choiceText: { color: COLORS.navy, fontSize: 15 },
  chosenText: { color: COLORS.white, fontWeight: '700' },
  warning: { fontSize: 14, color: COLORS.navy },
  error: { alignSelf: 'stretch', color: COLORS.error, fontSize: 16 },
});
