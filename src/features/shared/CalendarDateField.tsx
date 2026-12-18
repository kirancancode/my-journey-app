import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../journeys/journeyStyles';
import { localClockTime } from '../../domain/dates';

export function CalendarDateField({ label, value, onChange, timeValue, onTimeChange }: { label: string; value: string; onChange: (value: string) => void; timeValue?: string; onTimeChange?: (value: string) => void }) {
  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => parseDate(value) ?? new Date());
  const pickerValue = dateAndTime(value, timeValue);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const cells = [...Array.from({ length: offset }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const openNativeDatePicker = () => DateTimePickerAndroid.open({
    value: pickerValue,
    mode: 'date',
    display: 'calendar',
    onChange: (event, selectedDate) => {
      if (event.type === 'set' && selectedDate) onChange(formatDate(selectedDate));
    },
  });
  const openNativeTimePicker = () => DateTimePickerAndroid.open({
    value: pickerValue,
    mode: 'time',
    display: 'clock',
    is24Hour: true,
    onChange: (event, selectedTime) => {
      if (event.type === 'set' && selectedTime) onTimeChange?.(formatTime(selectedTime));
    },
  });

  if (Platform.OS === 'android') {
    return <View style={styles.androidFields}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label}`} onPress={openNativeDatePicker} style={[styles.field, onTimeChange && styles.androidDateField]}>
        <Text style={styles.value}>{value || 'Choose date'}</Text><Text style={styles.icon}>▦</Text>
      </Pressable>
      {onTimeChange ? <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label} time`} onPress={openNativeTimePicker} style={styles.field}>
        <Text style={styles.value}>{timeValue || 'Choose time'}</Text><Text style={styles.icon}>◷</Text>
      </Pressable> : null}
    </View>;
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label}`} onPress={() => { setMonth(parseDate(value) ?? new Date()); setVisible(true); }} style={styles.field}>
      <Text style={styles.value}>{value || 'Choose date'}{timeValue ? ` · ${timeValue}` : ''}</Text><Text style={styles.icon}>▦</Text>
    </Pressable>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
      <SafeAreaView style={styles.overlay}><Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} /><View style={styles.card}>
        <View style={styles.header}><Pressable onPress={() => setMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}><Text style={styles.arrow}>‹</Text></Pressable><Text style={styles.month}>{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</Text><Pressable onPress={() => setMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}><Text style={styles.arrow}>›</Text></Pressable></View>
        <View style={styles.grid}>{['S','M','T','W','T','F','S'].map((d, i) => <Text key={`${d}${i}`} style={styles.cellLabel}>{d}</Text>)}</View>
        <View style={styles.grid}>{cells.map((day, i) => day ? <Pressable key={i} onPress={() => onChange(`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`)} style={styles.day}><Text style={styles.dayText}>{day}</Text></Pressable> : <View key={i} style={styles.day} />)}</View>
        {onTimeChange ? <View style={styles.time}><Text style={styles.timeTitle}>Time</Text><TimeWheel label="Hour" value={(timeValue ?? currentTime()).split(':')[0] ?? '00'} onStep={(delta) => onTimeChange(shiftTime(timeValue ?? currentTime(), delta * 60))} /><Text style={styles.timeColon}>:</Text><TimeWheel label="Minute" value={(timeValue ?? currentTime()).split(':')[1] ?? '00'} onStep={(delta) => onTimeChange(shiftTime(timeValue ?? currentTime(), delta))} /></View> : null}
        <Pressable onPress={() => setVisible(false)} style={styles.close}><Text style={styles.closeText}>Done</Text></Pressable>
      </View></SafeAreaView>
    </Modal>
  </>;
}

function parseDate(value: string) { const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value); return match ? new Date(Number(match[1]), Number(match[2])-1, 1) : undefined; }
function dateAndTime(value: string, timeValue?: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return new Date();
  const [, year, month, day] = match;
  const [hours = '00', minutes = '00'] = (timeValue ?? localClockTime()).split(':');
  const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes));
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return new Date();
  return date;
}
function formatDate(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function formatTime(date: Date) { return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`; }
function currentTime() { return localClockTime(); }
function shiftTime(value: string, delta: number) { const [hours = '00', minutes = '00'] = value.split(':'); const total = (Number(hours) * 60 + Number(minutes) + delta + 1440) % 1440; return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
function TimeWheel({ label, value, onStep }: { label: string; value: string; onStep: (delta: number) => void }) { return <View style={styles.wheel}><Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label.toLowerCase()}`} onPress={() => onStep(1)}><Text style={styles.wheelButton}>+</Text></Pressable><Text style={styles.wheelValue}>{value}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label.toLowerCase()}`} onPress={() => onStep(-1)}><Text style={styles.wheelButton}>−</Text></Pressable></View>; }
const styles = StyleSheet.create({ androidFields: { flexDirection: 'row', gap: 8 }, androidDateField: { flex: 1 }, field: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 45, paddingHorizontal: 12 }, value: { color: COLORS.ink, fontSize: 14 }, icon: { color: COLORS.terracotta, fontSize: 20 }, overlay: { alignItems: 'center', backgroundColor: '#00000066', flex: 1, justifyContent: 'center', padding: 20 }, card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, width: '100%' }, header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, arrow: { color: COLORS.terracotta, fontSize: 28, paddingHorizontal: 12 }, month: { color: COLORS.ink, fontSize: 16, fontWeight: '800' }, grid: { flexDirection: 'row', flexWrap: 'wrap' }, cellLabel: { color: COLORS.secondary, textAlign: 'center', width: '14.28%' }, day: { alignItems: 'center', justifyContent: 'center', minHeight: 42, width: '14.28%' }, dayText: { color: COLORS.ink }, time: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 12 }, timeTitle: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginRight: 12 }, wheel: { alignItems: 'center', backgroundColor: COLORS.canvas, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 }, wheelButton: { color: COLORS.terracotta, fontSize: 17, fontWeight: '800', paddingHorizontal: 8 }, wheelValue: { color: COLORS.ink, fontSize: 15, fontWeight: '800' }, timeColon: { color: COLORS.ink, fontSize: 18, marginHorizontal: 5 }, close: { alignSelf: 'flex-end', backgroundColor: COLORS.terracotta, borderRadius: 8, marginTop: 14, paddingHorizontal: 18, paddingVertical: 9 }, closeText: { color: COLORS.white, fontWeight: '800' } });
