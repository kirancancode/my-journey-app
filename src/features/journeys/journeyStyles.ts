import { StyleSheet } from 'react-native';
import type { TravelMode } from '../../domain/journey';

export const COLORS = {
  canvas: '#F7F5F0',
  white: '#FFFFFF',
  ink: '#232C30',
  secondary: '#657176',
  muted: '#929B9D',
  line: '#E6E8E5',
  terracotta: '#B65D42',
  softTerracotta: '#F7EAE5',
  green: '#3E7B62',
  softGreen: '#EAF3ED',
  gold: '#9A7232',
  softGold: '#F5F0E4',
  danger: '#A33F39',
  softDanger: '#F9EDEA',
} as const;

export const MODE_LABELS: Record<TravelMode, string> = {
  motorcycle: 'Motorcycle',
  car: 'Car',
  bicycle: 'Bicycle',
  walking: 'Walking',
  public_transportation: 'Public transport',
  other: 'Other',
};

export const sharedStyles = StyleSheet.create({
  primaryButton: {
    alignItems: 'center',
    backgroundColor: COLORS.terracotta,
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 20,
    width: '100%',
  },
  primaryButtonText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
});
