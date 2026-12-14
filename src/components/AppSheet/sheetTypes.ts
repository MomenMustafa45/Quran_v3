/** Plain data describing a sheet; no React, so content builders stay testable. */

export type SheetTone = 'accent' | 'danger' | 'success' | 'neutral';

/** A scannable fact: "١٢ صفحة" with a label and an icon. */
export type SheetFact = { icon: string; label: string; value: string };

export type SheetListItem = { title: string; detail: string };

export type SheetTip = { icon: string; text: string };

export type SheetActionStyle = 'primary' | 'destructive' | 'default';

export type SheetAction = {
  label: string;
  icon?: string;
  style?: SheetActionStyle;
  /** Runs after the sheet has closed, so it may open another sheet. */
  onPress?: () => void;
  accessibilityHint?: string;
};

export type SheetSpec = {
  /** Icon in the tinted circle (ignored when `badge` is set). */
  icon: string;
  /** Short text shown in the circle instead of the icon, e.g. a page number. */
  badge?: string;
  tone: SheetTone;
  title: string;
  /** One short line under the title. */
  message?: string;
  /** A state chip under the title (icon + text, never color alone). */
  status?: { icon: string; text: string; tone: SheetTone };
  facts?: SheetFact[];
  list?: { title: string; items: SheetListItem[] };
  tips?: SheetTip[];
  /** Action rows with icons (a menu). */
  menu?: SheetAction[];
  /** Large full-width buttons, primary first. */
  actions?: SheetAction[];
  /** Text of the bottom button that only closes; null hides it. */
  cancelLabel?: string | null;
};
