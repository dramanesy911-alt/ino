import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StatusBar, View } from 'react-native';
import { ApiError, refresh, type Session, type User } from './src/api';
import { EmailLogin, Home, PhoneLogin, Welcome } from './src/screens';
import { clearToken, readToken, saveToken } from './src/storage';
import { COLORS } from './src/ui';

type Screen = 'loading' | 'welcome' | 'phone' | 'email';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>('loading');

  function open(session: Session) {
    void saveToken(session.refreshToken);
    setUser(session.user);
  }

  function logout() {
    void clearToken();
    setUser(null);
    setScreen('welcome');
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
        <Home user={user} onLogout={logout} />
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
