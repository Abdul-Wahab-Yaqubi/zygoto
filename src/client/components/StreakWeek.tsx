import { addDays, parseDateKey } from '../../shared/daily';
import { ZygoteMark } from './Characters';

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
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
 * A seven-day slice of the player's streak. Each slice begins on the weekday
 * their streak began, so later slices keep the same weekday alignment.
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

  const streakLength = Math.min(streak, 30);
  const anchor = completedToday ? today : addDays(today, -1);
  const streakStart = streakLength > 0
    ? addDays(anchor, 1 - streakLength)
    : today;
  const streakWeekOffset = streakLength > 0
    ? Math.floor((streakLength - 1) / 7) * 7
    : 0;
  const weekStart = addDays(streakStart, streakWeekOffset);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const played = new Set(
    days.filter((day) => day >= streakStart && day <= anchor)
  );
  if (completedToday && days.includes(today)) played.add(today);

  const formedThisWeek = days.filter((day) => played.has(day)).length;

  return (
    <div
      className={`week-row${compact ? ' is-compact' : ''}${
        className ? ` ${className}` : ''
      }`}
      role="img"
      aria-label={`${streak}-day streak. ${formedThisWeek} of 7 days formed in this streak week.`}
    >
      {days.map((day) => {
        const weekday = parseDateKey(day)?.getUTCDay() ?? 0;
        const done = played.has(day);
        const isToday = day === today;
        const future = day > today;
        return (
          <span
            key={day}
            className="week-day"
            title={`${DAY_NAMES[weekday]} ${day}${done ? ' — zygote formed' : ''}`}
          >
            <span className="week-dow">{DAY_LABELS[weekday]}</span>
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
