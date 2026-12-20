import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import StatisticsPie, { type PieItem } from "@/components/StatisticsPie";

import type { Completion } from "@/lib/choreHistory";
import type { Chore } from "@/lib/choreService";

interface Props {
  chores: Chore[];
  history: Completion[];
  period: number;
  now: Date;
}

interface StatisticsEvent {
  choreId: string;
  choreTitle: string;
  choreValue: number;
  userId: string;
  userName: string;
  avatarId: string | null;
  completedAt: Date;
}

export function getStatisticsPeriods(now: Date) {
  const year = now.getFullYear();
  const month = now.getMonth();

  const today = new Date(year, month, now.getDate());

  const weekday = (today.getDay() + 6) % 7;

  const monday = new Date(today);

  monday.setDate(today.getDate() - weekday);

  const nextMonday = new Date(monday);

  nextMonday.setDate(monday.getDate() + 7);

  const previousMonday = new Date(monday);

  previousMonday.setDate(monday.getDate() - 7);

  const periods = [
    {
      label: "nuvarande vecka",
      start: monday,
      end: nextMonday,
    },
    {
      label: "förra veckan",
      start: previousMonday,
      end: monday,
    },
  ];

  // Nuvarande månad och de senaste 12 månaderna.
  for (let offset = 0; offset <= 12; offset++) {
    const start = new Date(year, month - offset, 1);

    const end = new Date(year, month - offset + 1, 1);

    const label = start.toLocaleDateString(
      "sv-SE",
      start.getFullYear() === year
        ? { month: "long" }
        : { month: "long", year: "numeric" },
    );

    periods.push({
      label,
      start,
      end,
    });
  }

  // Nuvarande år och fem tidigare år.
  for (let offset = 0; offset <= 5; offset++) {
    const selectedYear = year - offset;

    periods.push({
      label: String(selectedYear),
      start: new Date(selectedYear, 0, 1),
      end: new Date(selectedYear + 1, 0, 1),
    });
  }

  return periods;
}

function calculateDistribution(events: StatisticsEvent[]): PieItem[] {
  const users = new Map<string, PieItem>();

  events.forEach((event) => {
    const existing = users.get(event.userId);

    if (existing) {
      existing.count += 1;
      existing.points += event.choreValue;
    } else {
      users.set(event.userId, {
        userId: event.userId,
        userName: event.userName,
        avatarId: event.avatarId,
        count: 1,
        points: event.choreValue,
      });
    }
  });

  return Array.from(users.values()).sort((a, b) =>
    a.userId.localeCompare(b.userId),
  );
}

export default function ChoreStatistics({
  chores,
  history,
  period,
  now,
}: Props) {
  const { width } = useWindowDimensions();

  const periods = getStatisticsPeriods(now);

  const range = periods[period - 1] ?? periods[0];

  const { start, end } = range;

  const events: StatisticsEvent[] = [];

  let estimatedValues = 0;
  let unknownValues = 0;

  // Hämtar utförda sysslor inom perioden.
  history.forEach((event) => {
    if (!event.completedAt) return;

    const completedAt = event.completedAt.toDate();

    if (completedAt < start || completedAt >= end) {
      return;
    }

    const chore = chores.find((item) => item.id === event.choreId);

    if (event.choreValue == null) {
      if (chore) {
        estimatedValues++;
      } else {
        unknownValues++;
      }
    }

    events.push({
      choreId: event.choreId,
      choreTitle: event.choreTitle ?? chore?.title ?? "Borttagen syssla",
      choreValue: event.choreValue ?? chore?.value ?? 0,
      userId: event.userId,
      userName: event.userName,
      avatarId: event.avatarId,
      completedAt,
    });
  });

  // Stöd för tidigare sparade utföranden.
  chores.forEach((chore) => {
    if (!chore.completed || !chore.completedBy || !chore.completedAt) {
      return;
    }

    const completedAt = chore.completedAt.toDate();

    if (completedAt < start || completedAt >= end) {
      return;
    }

    estimatedValues++;

    events.push({
      choreId: chore.id,
      choreTitle: chore.title,
      choreValue: chore.value,
      userId: chore.completedBy,
      userName: chore.completedByName || "Medlem",
      avatarId: chore.completedAvatarId,
      completedAt,
    });
  });

  // Senaste utförandet används för användarens
  // namn och avatar under vald period.
  events.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());

  const totalDistribution = calculateDistribution(events);

  const totalPoints = totalDistribution.reduce(
    (sum, user) => sum + user.points,
    0,
  );

  const choreList = new Map<string, string>();

  // Även sysslor utan utföranden ska visas.
  chores.forEach((chore) => {
    choreList.set(chore.id, chore.title);
  });

  // Bevarar statistik för borttagna sysslor.
  events.forEach((event) => {
    if (!choreList.has(event.choreId)) {
      choreList.set(event.choreId, event.choreTitle);
    }
  });

  const smallSize = Math.min(115, Math.floor((width - 48) / 3));

  const largeSize = Math.min(195, width - 48);

  return (
    <View style={styles.container}>
      {/* Stort viktat cirkeldiagram */}

      <View style={styles.totalSection}>
        <StatisticsPie
          items={totalDistribution}
          size={largeSize}
          weighted={true}
          showAvatars={true}
          title="Total fördelning"
        />

        <Text style={styles.totalTitle}>Totalt</Text>

        {events.length > 0 && (
          <Text style={styles.totalInfo}>{totalPoints} poäng</Text>
        )}

        {events.length === 0 && (
          <Text style={styles.emptyText}>Inga utförda sysslor</Text>
        )}
      </View>

      {/* Tre mindre cirkeldiagram per rad */}

      <View style={styles.grid}>
        {Array.from(choreList.entries()).map(([choreId, title]) => {
          const choreEvents = events.filter(
            (event) => event.choreId === choreId,
          );

          const distribution = calculateDistribution(choreEvents).map(
            (person) => {
              const identity = totalDistribution.find(
                (item) => item.userId === person.userId,
              );

              return {
                ...person,
                avatarId: identity?.avatarId ?? person.avatarId,
                userName: identity?.userName ?? person.userName,
              };
            },
          );

          return (
            <View key={choreId} style={styles.gridItem}>
              <StatisticsPie
                items={distribution}
                size={smallSize}
                title={title}
              />

              <Text style={styles.choreTitle}>{title}</Text>
            </View>
          );
        })}
      </View>

      {estimatedValues > 0 && (
        <Text style={styles.notice}>
          Äldre utföranden utan sparat värde beräknas utifrån sysslans nuvarande
          värde.
        </Text>
      )}

      {unknownValues > 0 && (
        <Text style={styles.notice}>
          {unknownValues} äldre utföranden saknar känt värde och ingår inte i
          poängsumman.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 12,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  totalSection: {
    alignItems: "center",
    marginBottom: 28,
  },
  totalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#222222",
    marginTop: 6,
  },
  totalInfo: {
    fontSize: 12,
    color: "#888888",
    marginTop: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridItem: {
    width: "33.333%",
    alignItems: "center",
    marginBottom: 20,
  },
  choreTitle: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    color: "#222222",
    marginTop: 6,
    paddingHorizontal: 3,
  },
  emptyText: {
    fontSize: 13,
    color: "#888888",
    marginTop: 5,
  },
  notice: {
    fontSize: 12,
    textAlign: "center",
    color: "#888888",
    marginHorizontal: 15,
    marginTop: 10,
  },
});
