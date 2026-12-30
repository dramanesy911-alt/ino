// Shared colours, buttons and fields.
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

export const COLORS = {
  orange: '#FF4D00',
  orangeSoft: '#FFE3D6',
  navy: '#14213D',
  border: '#B8C0CF',
  error: '#B00020',
  white: '#FFFFFF',
};

interface ButtonProps {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  busy?: boolean;
}

export function Button({ label, onPress, secondary = false, busy = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.secondary : styles.primary,
        pressed && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? COLORS.navy : COLORS.white} />
      ) : (
        <Text style={[styles.label, secondary && styles.secondaryLabel]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} {...input} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    borderRadius: 14,
  },
  primary: { backgroundColor: COLORS.orange },
  secondary: { borderWidth: 1, borderColor: COLORS.border },
  pressed: { opacity: 0.7 },
  label: { color: COLORS.white, fontSize: 19, fontWeight: '700' },
  secondaryLabel: { color: COLORS.navy, fontSize: 17, fontWeight: '600' },
  field: { alignSelf: 'stretch', gap: 6 },
  fieldLabel: { color: COLORS.navy, fontWeight: '600', fontSize: 16 },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 18,
    color: COLORS.navy,
  },
});
