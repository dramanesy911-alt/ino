import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { loginWithEmail, requestCode, verifyCode, type Session, type User } from './api';
import { Button, COLORS, Field } from './ui';

const logo = require('../assets/logo.png');
const lion = require('../assets/lion.png');

export function Welcome({ onPhone, onEmail }: { onPhone: () => void; onEmail: () => void }) {
  const { width, height } = useWindowDimensions();
  // The lion sits in the middle and never covers the title or the buttons.
  const circle = Math.min(width - 64, height * 0.38, 320);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="INO" />
      <Text style={styles.title}>Vos colis à moto, partout à Dakar</Text>
      <View style={styles.middle}>
        <View style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
          <Image
            source={lion}
            style={{ width: circle * 0.86, height: circle }}
            resizeMode="contain"
            accessibilityLabel="Le lion INO sur sa moto"
          />
        </View>
      </View>
      <Button label="Continuer avec mon numéro" onPress={onPhone} />
      <Button label="Se connecter par e-mail" onPress={onEmail} secondary />
    </ScrollView>
  );
}

interface FormProps {
  onDone: (session: Session) => void;
  onBack: () => void;
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, submit };
}

export function PhoneLogin({ onDone, onBack }: FormProps) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, submit } = useSubmit();

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{sent ? 'Entrez le code reçu' : 'Votre numéro'}</Text>
      {sent ? (
        <Field
          label="Code à 6 chiffres"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
        />
      ) : (
        <Field
          label="Téléphone (+221)"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="77 123 45 67"
        />
      )}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button
        label={sent ? 'Valider' : 'Recevoir le code'}
        busy={busy}
        onPress={() =>
          void submit(async () => {
            if (sent) return onDone(await verifyCode(phone, code));
            await requestCode(phone);
            setSent(true);
          })
        }
      />
      <Button label="Retour" onPress={onBack} secondary />
    </ScrollView>
  );
}

export function EmailLogin({ onDone, onBack }: FormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit();

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Connexion</Text>
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry />
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button
        label="Se connecter"
        busy={busy}
        onPress={() =>
          void submit(async () => onDone(await loginWithEmail(email.trim(), password)))
        }
      />
      <Button label="Retour" onPress={onBack} secondary />
    </ScrollView>
  );
}

export function Home({ user, onLogout }: { user: User; onLogout: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="INO" />
      <Text style={styles.title}>Bienvenue sur INO</Text>
      <Text style={styles.text}>{user.name ?? user.phone ?? user.email}</Text>
      <Text style={styles.text}>La commande d’une course arrive à la prochaine étape.</Text>
      <Button label="Se déconnecter" onPress={onLogout} secondary />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    alignItems: 'center',
    gap: 14,
    paddingTop: 56,
    paddingHorizontal: 24,
    paddingBottom: 32,
    backgroundColor: COLORS.white,
  },
  logo: { width: 120, height: 56 },
  title: { fontSize: 28, fontWeight: '700', color: COLORS.navy, textAlign: 'center' },
  text: { fontSize: 17, color: COLORS.navy, textAlign: 'center' },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  circle: { backgroundColor: COLORS.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  error: { alignSelf: 'stretch', color: COLORS.error, fontSize: 16 },
});
