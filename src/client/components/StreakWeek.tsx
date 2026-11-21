import { addDays, parseDateKey } from '../../shared/daily';
import { ZygoteMark } from './Characters';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

type StreakWeekProps = {
  today: string | null;
  streak: number;
  completedToday: boolean;
  animateToday?: boolean;
  compact?: boolean;
  className?: string;
};

/**
 * A Monday-to-Sunday row of cells. Days that were finished hold a formed
 * zygote; the rest stay empty. The streak count is anchored to the most recent
 * finished day, so yesterday's streak still fills the right cells before
 * today's chamber is solved.
 */
export const StreakWeek = ({
  today,
  streak,
  completedToday,
  animateToday = false,
  compact = false,
  className = '',
}: StreakWeekProps) => {
  const date = today ? parseDateKey(today) : null;
  if (!today || !date) return null;

  const mondayOffset = (date.getUTCDay() + 6) % 7;
  const monday = addDays(today, -mondayOffset);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));

  const played = new Set<string>();
  if (completedToday) played.add(today);
  const anchor = completedToday ? today : addDays(today, -1);
  for (let index = 0; index < Math.min(streak, 30); index += 1) {
    played.add(addDays(anchor, -index));
  }

  const formedThisWeek = days.filter((day) => played.has(day)).length;

  return (
    <div
      className={`week-row${compact ? ' is-compact' : ''}${
        className ? ` ${className}` : ''
      }`}
      role="img"
      aria-label={`${streak}-day streak. ${formedThisWeek} of 7 days formed this week.`}
    >
      {days.map((day, index) => {
        const done = played.has(day);
        const isToday = day === today;
        const future = day > today;
        return (
          <span
            key={day}
            className="week-day"
            title={`${DAY_NAMES[index]} ${day}${done ? ' — zygote formed' : ''}`}
          >
            <span className="week-dow">{DAY_LABELS[index]}</span>
            <span
              className={`week-cell${done ? ' is-played' : ''}${
                isToday ? ' is-today' : ''
              }${future ? ' is-future' : ''}`}
            >
              {done ? (
                <ZygoteMark
                  className={isToday && animateToday ? 'is-forming' : ''}
                />
              ) : null}
            </span>
          </span>
        );
      })}
    </div>
  );
};
