/** Small inline icons in the Font Awesome style, so no icon package is needed. */

import type { ReactNode } from 'react';

type IconProps = { className?: string };

const Svg = ({
  children,
  className,
}: { children: ReactNode; className: string }) => (
  <svg
    className={`icon ${className}`.trim()}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

export const UndoIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M12 5V2.2L7 6.7l5 4.5V8a5 5 0 1 1-4.9 6H4.9A7.2 7.2 0 1 0 12 5Z"
    />
  </Svg>
);

export const RestartIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M12 5V2.2l5 4.5-5 4.5V8a5 5 0 1 0 4.9 6h2.2A7.2 7.2 0 1 1 12 5Z"
    />
  </Svg>
);

export const HintIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M12 2a7 7 0 0 0-4.2 12.6c.5.4.8 1 .8 1.6v.4h6.8v-.4c0-.6.3-1.2.8-1.6A7 7 0 0 0 12 2Zm-3 17h6v1.2a1.8 1.8 0 0 1-1.8 1.8h-2.4A1.8 1.8 0 0 1 9 20.2V19Z"
    />
  </Svg>
);

export const CloseIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M6.2 4.8 12 10.6l5.8-5.8 1.4 1.4L13.4 12l5.8 5.8-1.4 1.4L12 13.4l-5.8 5.8-1.4-1.4L10.6 12 4.8 6.2z"
    />
  </Svg>
);

export const ArrowIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M13.2 4.6 20.6 12l-7.4 7.4-1.5-1.5 4.9-4.9H3.4v-2h13.2l-4.9-4.9z"
    />
  </Svg>
);

export const ChevronIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M9.3 4.6 16.7 12l-7.4 7.4-1.5-1.5 4.9-4.9-4.9-4.9z"
    />
  </Svg>
);

export const BackIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M10.8 4.6 3.4 12l7.4 7.4 1.5-1.5-4.9-4.9h13.2v-2H7.4l4.9-4.9z"
    />
  </Svg>
);

export const PracticeIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z"
    />
  </Svg>
);

export const RetryIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M12 4a8 8 0 1 1-7.4 5H2.5l4-4.6 4 4.6H7.1A6 6 0 1 0 12 6V4Z"
    />
  </Svg>
);

export const ShareIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M15.4 3.4 21 9l-5.6 5.6-1.4-1.4 3.2-3.2H10a3 3 0 0 0-3 3v7H5v-7a5 5 0 0 1 5-5h7.2l-3.2-3.2 1.4-1.4Z"
    />
  </Svg>
);

export const CopyIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M8 3h10a2 2 0 0 1 2 2v10h-2V5H8V3ZM4 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm0 2v10h10V9H4Z"
    />
  </Svg>
);

export const DiscussIcon = ({ className }: IconProps) => (
  <Svg className={className ?? ''}>
    <path
      fill="currentColor"
      d="M4 3h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm1 2v9h14V5H5Z"
    />
  </Svg>
);
