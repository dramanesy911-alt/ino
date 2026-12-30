// Keeps the refresh token in the phone's secure storage. In a web preview the
// storage does not exist: the person simply logs in again.
import * as SecureStore from 'expo-secure-store';

const KEY = 'ino.refreshToken';

export async function readToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function saveToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, token);
  } catch {
    // Web preview.
  }
}

export async function clearToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Web preview.
  }
}
