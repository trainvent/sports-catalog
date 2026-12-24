interface Exercise {
  part: number;
  group: string;
  stage: number;
  difficulty: number;
  sets: number;
  amount: number;
  weight: number;
  prescription: string;
}

export interface WeeklySuggestion {
  minutes: number;
  formula: string;
  focus?: string;
  goal?: string;
}

function increased(current: Exercise, previous?: Exercise) {
  if (!previous) return false;
  if (current.stage !== previous.stage) return current.stage > previous.stage;
  return current.amount > previous.amount || current.sets > previous.sets || current.weight > previous.weight;
}

export function weeklySuggestions(duration: number) {
  const weeks = Array.from({ length: duration }, () => ({
    minutes: 0,
    sets: new Map<string, number>(),
    exercises: new Map<string, Exercise>(),
  }));
  function exercise(week: number, entry: Exercise) {
    const { sets, exercises } = weeks[week - 1]!;
    sets.set(entry.group, (sets.get(entry.group) ?? 0) + entry.sets);
    exercises.set(entry.part + ":" + entry.group, entry);
  }
  function session(week: number, minutes: number) {
    weeks[week - 1]!.minutes += minutes;
  }
  function summaries(diary: string, last: number): WeeklySuggestion[] {
    return weeks.map(({ minutes, sets, exercises }, i) => {
      const previous = weeks[i - 1]?.exercises;
      const focus = [...sets].sort((a, b) => b[1] - a[1])[0]?.[0];
      const ranked = [...exercises].map(([key, item]) => ({
        item, progress: Number(increased(item, previous?.get(key))),
      })).sort((a, b) => b.progress - a.progress || b.item.difficulty - a.item.difficulty);
      return {
        minutes, focus, goal: ranked[0]?.item.prescription,
        formula: `SUMIF(${diary}$B$3:$B$${last},B${i + 3},${diary}$E$3:$E$${last})`,
      };
    });
  }
  return { exercise, session, summaries };
}
