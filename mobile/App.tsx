import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StatusBar, View } from 'react-native';
import { ApiError, fetchQuote, refresh, type Session, type User } from './src/api';
import type { Place } from './src/places';
import { Home } from './src/quote';
import { EmailLogin, PhoneLogin, Welcome } from './src/screens';
import { clearToken, readToken, saveToken } from './src/storage';
import { COLORS } from './src/ui';

type Screen = 'loading' | 'welcome' | 'phone' | 'email';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>('loading');

  const session = useRef<Session | null>(null);

  function open(next: Session) {
    session.current = next;
    void saveToken(next.refreshToken);
    setUser(next.user);
  }

  function logout() {
    session.current = null;
    void clearToken();
    setUser(null);
    setScreen('welcome');
  }

  // The access token lasts 15 minutes: on 401, renew it once and ask again.
  async function getQuote(pickup: Place, dropoff: Place) {
    const current = session.current;
    if (!current) throw new Error('Reconnectez-vous.');
    try {
      return await fetchQuote(current.accessToken, pickup, dropoff);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
    }
    try {
      open(await refresh(current.refreshToken));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) logout();
      throw err;
    }
    return fetchQuote(session.current!.accessToken, pickup, dropoff);
  }

  // Reopens the last session.
  useEffect(() => {
    void (async () => {
      const token = await readToken();
      if (token) {
        try {
          open(await refresh(token));
        } catch (err) {
          // Keep the token when the network is down; drop it when refused.
          if (err instanceof ApiError && err.status === 401) await clearToken();
        }
      }
      setScreen('welcome');
    })();
  }, []);

  // Android back button.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen !== 'phone' && screen !== 'email') return false;
      setScreen('welcome');
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  const back = () => setScreen('welcome');

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.white }}>
      <StatusBar barStyle="dark-content" />
      {user ? (
        <Home user={user} getQuote={getQuote} onLogout={logout} />
      ) : screen === 'loading' ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" color={COLORS.orange} />
      ) : screen === 'phone' ? (
        <PhoneLogin onDone={open} onBack={back} />
      ) : screen === 'email' ? (
        <EmailLogin onDone={open} onBack={back} />
      ) : (
        <Welcome onPhone={() => setScreen('phone')} onEmail={() => setScreen('email')} />
      )}
    </View>
  );
}
