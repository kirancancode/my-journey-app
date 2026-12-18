import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';

interface Props {
  message: string;
  onDismiss: () => void;
  textStyle?: StyleProp<TextStyle>;
}

export function DismissibleNotice({ message, onDismiss, textStyle }: Props) {
  if (!message) return null;
  return <View style={styles.row}>
    <Text accessibilityRole="alert" style={[styles.message, textStyle]}>{message}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss notification" onPress={onDismiss} hitSlop={8} style={styles.close}>
      <Text style={styles.closeText}>×</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  message: { flex: 1 },
  close: { paddingHorizontal: 10, paddingVertical: 6 },
  closeText: { fontSize: 22, color: '#657176' },
});
