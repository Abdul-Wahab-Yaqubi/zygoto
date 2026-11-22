import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faArrowDown,
  faArrowLeft,
  faArrowRight,
  faArrowRotateLeft,
  faArrowUp,
  faAward,
  faBookOpen,
  faBoxArchive,
  faChevronRight,
  faCircleQuestion,
  faCrown,
  faCommentDots,
  faCopy,
  faLightbulb,
  faShareNodes,
  faTableCellsLarge,
  faTrophy,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

type IconProps = { className?: string };

const Icon = ({
  glyph,
  className,
}: IconProps & { glyph: IconDefinition }) => (
  <FontAwesomeIcon
    icon={glyph}
    className={`icon ${className ?? ''}`.trim()}
    aria-hidden="true"
    focusable="false"
  />
);

export const UndoIcon = (props: IconProps) =>
  <Icon glyph={faArrowRotateLeft} {...props} />;

export const HintIcon = (props: IconProps) =>
  <Icon glyph={faLightbulb} {...props} />;

export const CloseIcon = (props: IconProps) => <Icon glyph={faXmark} {...props} />;

export const ArrowIcon = (props: IconProps) =>
  <Icon glyph={faArrowRight} {...props} />;

export const UpIcon = (props: IconProps) => <Icon glyph={faArrowUp} {...props} />;

export const DownIcon = (props: IconProps) =>
  <Icon glyph={faArrowDown} {...props} />;

export const LeftIcon = (props: IconProps) =>
  <Icon glyph={faArrowLeft} {...props} />;

export const RightIcon = (props: IconProps) =>
  <Icon glyph={faArrowRight} {...props} />;

export const ChevronIcon = (props: IconProps) =>
  <Icon glyph={faChevronRight} {...props} />;

export const BackIcon = (props: IconProps) =>
  <Icon glyph={faArrowLeft} {...props} />;

export const PracticeIcon = (props: IconProps) =>
  <Icon glyph={faTableCellsLarge} {...props} />;

export const ArchiveIcon = (props: IconProps) =>
  <Icon glyph={faBoxArchive} {...props} />;

export const HelpIcon = (props: IconProps) =>
  <Icon glyph={faCircleQuestion} {...props} />;

export const ChampionIcon = (props: IconProps) =>
  <Icon glyph={faCrown} {...props} />;

export const LessonsIcon = (props: IconProps) =>
  <Icon glyph={faBookOpen} {...props} />;

export const RetryIcon = (props: IconProps) =>
  <Icon glyph={faArrowRotateLeft} {...props} />;

export const ShareIcon = (props: IconProps) =>
  <Icon glyph={faShareNodes} {...props} />;

export const CopyIcon = (props: IconProps) => <Icon glyph={faCopy} {...props} />;

export const CommentIcon = (props: IconProps) =>
  <Icon glyph={faCommentDots} {...props} />;

export const LeaderboardIcon = (props: IconProps) =>
  <Icon glyph={faTrophy} {...props} />;

export const FlairIcon = (props: IconProps) => <Icon glyph={faAward} {...props} />;
