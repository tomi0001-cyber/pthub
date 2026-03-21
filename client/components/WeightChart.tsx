import React from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import Svg, { Path, Circle, Line, Text as SvgText } from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

interface DataPoint {
  date: string;
  weight: number;
  source?: "trainer" | "health";
}

interface MuscleDataPoint {
  date: string;
  muscleMass: number;
}

interface WeightChartProps {
  data: DataPoint[];
  muscleData?: MuscleDataPoint[];
  height?: number;
}

const MUSCLE_COLOR_LIGHT = "#FF9800";
const MUSCLE_COLOR_DARK = "#FFB74D";

export function WeightChart({ data, muscleData = [], height = 180 }: WeightChartProps) {
  const { theme, isDark } = useTheme();
  const MUSCLE_COLOR = isDark ? MUSCLE_COLOR_DARK : MUSCLE_COLOR_LIGHT;
  const screenWidth = Dimensions.get("window").width - Spacing.lg * 2 - Spacing.lg * 2;
  const chartWidth = screenWidth;
  const chartHeight = height - 40;
  const paddingTop = 20;
  const paddingBottom = 30;
  const paddingLeft = 45;
  const paddingRight = muscleData.length > 0 ? 45 : 20;

  if (data.length === 0) {
    return (
      <View style={[styles.emptyContainer, { height }]}>
        <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
          Noch keine Gewichtsdaten vorhanden
        </ThemedText>
      </View>
    );
  }

  const sortedData = [...data].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const weights = sortedData.map((d) => d.weight);
  const minWeight = Math.min(...weights) - 1;
  const maxWeight = Math.max(...weights) + 1;
  const weightRange = maxWeight - minWeight || 1;

  const graphWidth = chartWidth - paddingLeft - paddingRight;
  const graphHeight = chartHeight - paddingTop - paddingBottom;

  const getX = (index: number) => {
    if (sortedData.length === 1) return paddingLeft + graphWidth / 2;
    return paddingLeft + (index / (sortedData.length - 1)) * graphWidth;
  };

  const getY = (weight: number) => {
    return paddingTop + graphHeight - ((weight - minWeight) / weightRange) * graphHeight;
  };

  const pathData = sortedData
    .map((point, i) => {
      const x = getX(i);
      const y = getY(point.weight);
      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return `${date.getDate()}.${date.getMonth() + 1}`;
  };

  const yAxisLabels = [];
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const weight = minWeight + (weightRange / steps) * i;
    yAxisLabels.push({
      value: weight.toFixed(1),
      y: getY(weight),
    });
  }

  // Muscle mass data processing (secondary Y-axis)
  const sortedMuscleData = [...muscleData].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  
  const hasMuscleData = sortedMuscleData.length > 0;
  
  let muscleMin = 0, muscleMax = 100, muscleRange = 100;
  let getMuscleY: (value: number) => number = () => 0;
  let musclePathData = "";
  let muscleYAxisLabels: Array<{ value: string; y: number }> = [];
  
  if (hasMuscleData) {
    const muscleValues = sortedMuscleData.map((d) => d.muscleMass);
    muscleMin = Math.min(...muscleValues) - 2;
    muscleMax = Math.max(...muscleValues) + 2;
    muscleRange = muscleMax - muscleMin || 1;
    
    getMuscleY = (value: number) => {
      return paddingTop + graphHeight - ((value - muscleMin) / muscleRange) * graphHeight;
    };
    
    // Create muscle path data based on dates aligned with weight data
    musclePathData = sortedMuscleData
      .map((point, i) => {
        // Find index in sorted data that matches closest to this date
        const targetTime = new Date(point.date).getTime();
        let closestIndex = 0;
        let closestDiff = Infinity;
        sortedData.forEach((d, idx) => {
          const diff = Math.abs(new Date(d.date).getTime() - targetTime);
          if (diff < closestDiff) {
            closestDiff = diff;
            closestIndex = idx;
          }
        });
        const x = getX(closestIndex);
        const y = getMuscleY(point.muscleMass);
        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");
    
    // Muscle Y-axis labels (right side)
    for (let i = 0; i <= steps; i++) {
      const muscle = muscleMin + (muscleRange / steps) * i;
      muscleYAxisLabels.push({
        value: muscle.toFixed(1),
        y: getMuscleY(muscle),
      });
    }
  }

  return (
    <View style={styles.container}>
      <Svg width={chartWidth} height={chartHeight}>
        {yAxisLabels.map((label, i) => (
          <React.Fragment key={i}>
            <Line
              x1={paddingLeft}
              y1={label.y}
              x2={chartWidth - paddingRight}
              y2={label.y}
              stroke={theme.border}
              strokeWidth={1}
              strokeDasharray="3,3"
            />
            <SvgText
              x={paddingLeft - 8}
              y={label.y + 4}
              fontSize={10}
              fill={theme.textSecondary}
              textAnchor="end"
            >
              {label.value}
            </SvgText>
          </React.Fragment>
        ))}

        <Path
          d={pathData}
          stroke={theme.primary}
          strokeWidth={2.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {sortedData.map((point, i) => (
          <Circle
            key={i}
            cx={getX(i)}
            cy={getY(point.weight)}
            r={5}
            fill={point.source === "health" ? theme.success : theme.primary}
            stroke={theme.textPrimary}
            strokeWidth={2}
          />
        ))}

        {/* Muscle mass line and points (secondary axis) */}
        {hasMuscleData && (
          <>
            {/* Right Y-axis labels */}
            {muscleYAxisLabels.map((label, i) => (
              <SvgText
                key={`muscle-label-${i}`}
                x={chartWidth - paddingRight + 8}
                y={label.y + 4}
                fontSize={10}
                fill={MUSCLE_COLOR}
                textAnchor="start"
              >
                {label.value}%
              </SvgText>
            ))}

            {/* Muscle mass line */}
            <Path
              d={musclePathData}
              stroke={MUSCLE_COLOR}
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6,3"
            />

            {/* Muscle mass points */}
            {sortedMuscleData.map((point, i) => {
              const targetTime = new Date(point.date).getTime();
              let closestIndex = 0;
              let closestDiff = Infinity;
              sortedData.forEach((d, idx) => {
                const diff = Math.abs(new Date(d.date).getTime() - targetTime);
                if (diff < closestDiff) {
                  closestDiff = diff;
                  closestIndex = idx;
                }
              });
              return (
                <Circle
                  key={`muscle-${i}`}
                  cx={getX(closestIndex)}
                  cy={getMuscleY(point.muscleMass)}
                  r={5}
                  fill={MUSCLE_COLOR}
                  stroke={theme.textPrimary}
                  strokeWidth={2}
                />
              );
            })}
          </>
        )}

        {sortedData.length <= 7 ? (
          sortedData.map((point, i) => (
            <SvgText
              key={`label-${i}`}
              x={getX(i)}
              y={chartHeight - 8}
              fontSize={9}
              fill={theme.textSecondary}
              textAnchor="middle"
            >
              {formatDate(point.date)}
            </SvgText>
          ))
        ) : (
          <>
            <SvgText
              x={getX(0)}
              y={chartHeight - 8}
              fontSize={9}
              fill={theme.textSecondary}
              textAnchor="start"
            >
              {formatDate(sortedData[0].date)}
            </SvgText>
            <SvgText
              x={getX(sortedData.length - 1)}
              y={chartHeight - 8}
              fontSize={9}
              fill={theme.textSecondary}
              textAnchor="end"
            >
              {formatDate(sortedData[sortedData.length - 1].date)}
            </SvgText>
          </>
        )}
      </Svg>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.primary }]} />
          <ThemedText style={[styles.legendText, { color: theme.textSecondary }]}>
            Trainer-Messung
          </ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.success }]} />
          <ThemedText style={[styles.legendText, { color: theme.textSecondary }]}>
            Meine Messung
          </ThemedText>
        </View>
        {hasMuscleData ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: MUSCLE_COLOR }]} />
            <ThemedText style={[styles.legendText, { color: theme.textSecondary }]}>
              Muskelmasse %
            </ThemedText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing.sm,
  },
  emptyContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.lg,
    marginTop: Spacing.sm,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
  },
});
