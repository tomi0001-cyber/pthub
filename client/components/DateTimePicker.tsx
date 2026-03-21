import React, { useState, useMemo } from "react";
import { View, Pressable, StyleSheet, Modal, ScrollView, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

interface DateTimePickerProps {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  mode?: "date" | "time" | "datetime";
  minimumDate?: Date;
  maximumDate?: Date;
}

const WEEKDAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONTH_NAMES = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells: { day: number; inMonth: boolean; date: Date }[] = [];

  for (let i = startDow - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    cells.push({ day: d, inMonth: false, date: new Date(year, month - 1, d) });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, inMonth: true, date: new Date(year, month, d) });
  }

  const remaining = 7 - (cells.length % 7);
  if (remaining < 7) {
    for (let d = 1; d <= remaining; d++) {
      cells.push({ day: d, inMonth: false, date: new Date(year, month + 1, d) });
    }
  }

  return cells;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isToday(d: Date) {
  return isSameDay(d, new Date());
}

function roundToFive(m: number) {
  return Math.round(m / 5) * 5 % 60;
}

function TimePicker({
  hours,
  minutes,
  onChangeHours,
  onChangeMinutes,
  theme,
}: {
  hours: number;
  minutes: number;
  onChangeHours: (h: number) => void;
  onChangeMinutes: (m: number) => void;
  theme: any;
}) {
  return (
    <View style={timeStyles.container}>
      <View style={timeStyles.column}>
        <Pressable onPress={() => onChangeHours((hours + 1) % 24)} hitSlop={8}>
          <Feather name="chevron-up" size={24} color={theme.textSecondary} />
        </Pressable>
        <View style={[timeStyles.valueBox, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
          <ThemedText style={timeStyles.valueText}>{String(hours).padStart(2, "0")}</ThemedText>
        </View>
        <Pressable onPress={() => onChangeHours((hours - 1 + 24) % 24)} hitSlop={8}>
          <Feather name="chevron-down" size={24} color={theme.textSecondary} />
        </Pressable>
      </View>

      <ThemedText style={timeStyles.separator}>:</ThemedText>

      <View style={timeStyles.column}>
        <Pressable onPress={() => onChangeMinutes((minutes + 5) % 60)} hitSlop={8}>
          <Feather name="chevron-up" size={24} color={theme.textSecondary} />
        </Pressable>
        <View style={[timeStyles.valueBox, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
          <ThemedText style={timeStyles.valueText}>{String(minutes).padStart(2, "0")}</ThemedText>
        </View>
        <Pressable onPress={() => onChangeMinutes((minutes - 5 + 60) % 60)} hitSlop={8}>
          <Feather name="chevron-down" size={24} color={theme.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

export function DateTimePicker({
  label,
  value,
  onChange,
  mode = "date",
  minimumDate,
  maximumDate,
}: DateTimePickerProps) {
  const { theme, isDark } = useTheme();
  const [showPicker, setShowPicker] = useState(false);
  const [viewYear, setViewYear] = useState(value.getFullYear());
  const [viewMonth, setViewMonth] = useState(value.getMonth());
  const [selectedDate, setSelectedDate] = useState(value);
  const [tempHours, setTempHours] = useState(value.getHours());
  const [tempMinutes, setTempMinutes] = useState(roundToFive(value.getMinutes()));
  const [showTimePart, setShowTimePart] = useState(false);

  const cells = useMemo(() => getMonthDays(viewYear, viewMonth), [viewYear, viewMonth]);

  const formatDate = (date: Date) => {
    const weekdays = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const dayName = weekdays[date.getDay()];
    const dateStr = date.toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    return `${dayName}, ${dateStr}`;
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const openPicker = () => {
    setViewYear(value.getFullYear());
    setViewMonth(value.getMonth());
    setSelectedDate(value);
    setTempHours(value.getHours());
    setTempMinutes(roundToFive(value.getMinutes()));
    setShowTimePart(mode === "time");
    setShowPicker(true);
  };

  const goToPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleDayPress = (cell: { day: number; inMonth: boolean; date: Date }) => {
    if (!cell.inMonth) return;
    if (minimumDate && cell.date < new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate())) return;
    if (maximumDate && cell.date > new Date(maximumDate.getFullYear(), maximumDate.getMonth(), maximumDate.getDate())) return;

    const newDate = new Date(cell.date);
    newDate.setHours(tempHours);
    newDate.setMinutes(tempMinutes);
    setSelectedDate(newDate);
  };

  const handleConfirm = () => {
    const finalDate = new Date(selectedDate);
    if (mode === "datetime" || mode === "time") {
      finalDate.setHours(tempHours);
      finalDate.setMinutes(tempMinutes);
    }
    onChange(finalDate);
    setShowPicker(false);
    setShowTimePart(false);
  };

  const handleCancel = () => {
    setShowPicker(false);
    setShowTimePart(false);
  };

  const isDayDisabled = (cell: { date: Date; inMonth: boolean }) => {
    if (!cell.inMonth) return true;
    if (minimumDate && cell.date < new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate())) return true;
    if (maximumDate && cell.date > new Date(maximumDate.getFullYear(), maximumDate.getMonth(), maximumDate.getDate())) return true;
    return false;
  };

  const renderCalendar = () => (
    <View>
      <View style={calStyles.monthNav}>
        <Pressable onPress={goToPrevMonth} hitSlop={12} style={calStyles.navButton}>
          <Feather name="chevron-left" size={22} color={theme.primary} />
        </Pressable>
        <ThemedText style={calStyles.monthLabel}>
          {MONTH_NAMES[viewMonth]} {viewYear}
        </ThemedText>
        <Pressable onPress={goToNextMonth} hitSlop={12} style={calStyles.navButton}>
          <Feather name="chevron-right" size={22} color={theme.primary} />
        </Pressable>
      </View>

      <View style={calStyles.weekdayRow}>
        {WEEKDAY_LABELS.map((wd) => (
          <View key={wd} style={calStyles.weekdayCell}>
            <ThemedText style={[calStyles.weekdayText, { color: theme.textSecondary }]}>{wd}</ThemedText>
          </View>
        ))}
      </View>

      <View style={calStyles.daysGrid}>
        {cells.map((cell, idx) => {
          const selected = cell.inMonth && isSameDay(cell.date, selectedDate);
          const today = cell.inMonth && isToday(cell.date);
          const disabled = isDayDisabled(cell);

          return (
            <Pressable
              key={idx}
              style={[
                calStyles.dayCell,
                selected ? [calStyles.dayCellSelected, { backgroundColor: theme.primary }] : null,
                today && !selected ? [calStyles.dayCellToday, { borderColor: theme.primary }] : null,
              ]}
              onPress={() => handleDayPress(cell)}
              disabled={disabled}
            >
              <ThemedText
                style={[
                  calStyles.dayText,
                  selected ? calStyles.dayTextSelected : null,
                  disabled ? { opacity: 0.3 } : null,
                  today && !selected ? { color: theme.primary, fontWeight: "600" } : null,
                ]}
              >
                {cell.day}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
        {label}
      </ThemedText>
      <Pressable
        style={[
          styles.inputContainer,
          { backgroundColor: theme.backgroundSecondary, borderColor: theme.border },
        ]}
        onPress={openPicker}
      >
        <Feather
          name={mode === "time" ? "clock" : "calendar"}
          size={20}
          color={theme.textSecondary}
          style={styles.icon}
        />
        <ThemedText style={styles.valueText}>
          {mode === "time"
            ? formatTime(value)
            : mode === "datetime"
            ? `${formatDate(value)} ${formatTime(value)}`
            : formatDate(value)}
        </ThemedText>
        <Feather name="chevron-down" size={20} color={theme.textSecondary} />
      </Pressable>

      <Modal visible={showPicker} transparent animationType="fade">
        <Pressable style={modalStyles.overlay} onPress={handleCancel}>
          <Pressable style={[modalStyles.content, { backgroundColor: theme.cardBg }]} onPress={(e) => e.stopPropagation()}>
            <View style={modalStyles.header}>
              <Pressable onPress={handleCancel}>
                <ThemedText style={{ color: theme.textSecondary }}>Abbrechen</ThemedText>
              </Pressable>
              <ThemedText type="h4">{label}</ThemedText>
              <Pressable onPress={handleConfirm}>
                <ThemedText style={{ color: theme.primary, fontWeight: "600" }}>Fertig</ThemedText>
              </Pressable>
            </View>

            {mode === "datetime" && !showTimePart ? (
              <>
                {renderCalendar()}
                <Pressable
                  style={[modalStyles.nextButton, { backgroundColor: theme.primary }]}
                  onPress={() => setShowTimePart(true)}
                >
                  <ThemedText style={{ color: "#fff", fontWeight: "600" }}>Weiter zur Uhrzeit</ThemedText>
                </Pressable>
              </>
            ) : mode === "datetime" && showTimePart ? (
              <>
                <View style={modalStyles.timeSection}>
                  <ThemedText style={[modalStyles.timeLabel, { color: theme.textSecondary }]}>
                    {formatDate(selectedDate)}
                  </ThemedText>
                  <TimePicker
                    hours={tempHours}
                    minutes={tempMinutes}
                    onChangeHours={setTempHours}
                    onChangeMinutes={setTempMinutes}
                    theme={theme}
                  />
                </View>
                <Pressable
                  style={[modalStyles.backButton, { borderColor: theme.border }]}
                  onPress={() => setShowTimePart(false)}
                >
                  <ThemedText>Zurück zum Datum</ThemedText>
                </Pressable>
              </>
            ) : mode === "time" ? (
              <View style={modalStyles.timeSection}>
                <TimePicker
                  hours={tempHours}
                  minutes={tempMinutes}
                  onChangeHours={setTempHours}
                  onChangeMinutes={setTempMinutes}
                  theme={theme}
                />
              </View>
            ) : (
              renderCalendar()
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: Spacing.xs,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.md,
  },
  icon: {
    marginRight: Spacing.md,
  },
  valueText: {
    flex: 1,
    fontSize: 16,
  },
});

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: Spacing.xl,
  },
  content: {
    borderRadius: BorderRadius.lg,
    width: "100%",
    maxWidth: 380,
    paddingBottom: Spacing.xl,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(128, 128, 128, 0.3)",
  },
  nextButton: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  backButton: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    alignItems: "center",
  },
  timeSection: {
    paddingVertical: Spacing["2xl"],
    alignItems: "center",
  },
  timeLabel: {
    fontSize: 14,
    marginBottom: Spacing.lg,
  },
});

const calStyles = StyleSheet.create({
  monthNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  navButton: {
    padding: Spacing.xs,
  },
  monthLabel: {
    fontSize: 17,
    fontWeight: "600",
  },
  weekdayRow: {
    flexDirection: "row",
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.xs,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: Spacing.sm,
  },
  dayCell: {
    width: "14.285%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCellSelected: {
    borderRadius: 999,
  },
  dayCellToday: {
    borderRadius: 999,
    borderWidth: 1.5,
  },
  dayText: {
    fontSize: 15,
  },
  dayTextSelected: {
    color: "#fff",
    fontWeight: "700",
  },
});

const timeStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
  },
  column: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  valueBox: {
    width: 64,
    height: 56,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  valueText: {
    fontSize: 28,
    fontWeight: "700",
  },
  separator: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 2,
  },
});
