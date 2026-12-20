import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { findAvatar } from "@/lib/avatars";

export interface PieItem {
  userId: string;
  userName: string;
  avatarId: string | null;
  count: number;
  points: number;
}

interface Props {
  items: PieItem[];
  size: number;
  weighted?: boolean;
  showAvatars?: boolean;
  title: string;
}

const chartColors: Record<string, string> = {
  fox: "#FF8246",
  pig: "#F1A2C0",
  frog: "#83C66B",
  chick: "#FFDA36",
  octopus: "#C95B70",
  dolphin: "#60BCE3",
  owl: "#B5916C",
  unicorn: "#AD87D9",
};

export default function StatisticsPie({
  items,
  size,
  weighted = false,
  showAvatars = false,
  title,
}: Props) {
  const values = items
    .map((item) => ({
      ...item,
      amount: weighted ? item.points : item.count,
      color: chartColors[item.avatarId || ""] || "#AAAAAA",
      emoji: findAvatar(item.avatarId)?.emoji || "👤",
    }))
    .filter((item) => item.amount > 0);

  const total = values.reduce((sum, item) => sum + item.amount, 0);

  const center = size / 2;
  const radius = size / 2 - 1;

  let currentAngle = -Math.PI / 2;

  const slices = values.map((value) => {
    const fraction = value.amount / total;

    const startAngle = currentAngle;

    const endAngle = startAngle + fraction * Math.PI * 2;

    currentAngle = endAngle;

    const startX = center + radius * Math.cos(startAngle);

    const startY = center + radius * Math.sin(startAngle);

    const endX = center + radius * Math.cos(endAngle);

    const endY = center + radius * Math.sin(endAngle);

    const middleAngle = (startAngle + endAngle) / 2;

    const largeArc = fraction > 0.5 ? 1 : 0;

    const path = `
      M ${center} ${center}
      L ${startX} ${startY}
      A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY}
      Z
    `;

    const emojiX =
      fraction === 1 ? center : center + radius * 0.6 * Math.cos(middleAngle);

    const emojiY =
      fraction === 1 ? center : center + radius * 0.6 * Math.sin(middleAngle);

    return {
      ...value,
      fraction,
      path,
      emojiX,
      emojiY,
    };
  });

  function showDetails() {
    if (total === 0) {
      Alert.alert(title, "Inga utförda sysslor under perioden.");

      return;
    }

    const details = items
      .map((item) => {
        const amount = weighted ? item.points : item.count;

        const percentage = Math.round((amount / total) * 100);

        return `${item.userName}: ${percentage}%\n${item.count} utförda · ${item.points} poäng`;
      })
      .join("\n\n");

    Alert.alert(title, details);
  }

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Visa statistik för ${title}`}
      onPress={showDetails}
      style={{
        width: size,
        height: size,
      }}
    >
      <Svg width={size} height={size}>
        {total === 0 ? (
          <Circle cx={center} cy={center} r={radius} fill="#E5E5E5" />
        ) : (
          slices.map((slice) =>
            slice.fraction >= 1 ? (
              <Circle
                key={slice.userId}
                cx={center}
                cy={center}
                r={radius}
                fill={slice.color}
              />
            ) : (
              <Path key={slice.userId} d={slice.path} fill={slice.color} />
            ),
          )
        )}
      </Svg>

      {showAvatars &&
        slices
          .filter((slice) => slice.fraction >= 0.08)
          .map((slice) => (
            <View
              key={slice.userId}
              pointerEvents="none"
              style={[
                styles.emojiContainer,
                {
                  left: slice.emojiX - 20,
                  top: slice.emojiY - 20,
                },
              ]}
            >
              <Text style={styles.emoji}>{slice.emoji}</Text>
            </View>
          ))}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  emojiContainer: {
    position: "absolute",
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: {
    fontSize: 28,
  },
});
