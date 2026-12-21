import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppText from '../AppText/AppText';
import AppIcon from '../AppIcon/AppIcon';
import PressableFeedback from '../PressableFeedback/PressableFeedback';
import { AppTheme, useAppTheme } from '../../constants/theme';
import { flexDirectionRow } from '../../constants/desingSystem';
import { HIT, RADIUS, SPACE, TYPE, uiStyles } from '../../constants/uiTokens';
import type { SheetAction, SheetSpec, SheetTone } from './sheetTypes';

export function toneColors(tone: SheetTone, theme: AppTheme) {
  switch (tone) {
    case 'accent':
      return { fg: theme.accent, bg: theme.accentSoft };
    case 'danger':
      return { fg: theme.danger, bg: theme.dangerSoft };
    case 'success':
      return { fg: theme.success, bg: theme.successSoft };
    case 'neutral':
      return { fg: theme.mutedText, bg: theme.surfaceAlt };
  }
}

type PartProps = { spec: SheetSpec; onAction: (action?: SheetAction) => void };

/** Icon (or badge) in a soft tinted circle, title, one line, status chip. */
export const SheetHeader = ({ spec }: { spec: SheetSpec }) => {
  const theme = useAppTheme();
  const tone = toneColors(spec.tone, theme);
  const status = spec.status && toneColors(spec.status.tone, theme);
  return (
    <View style={styles.header}>
      <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
        {spec.badge ? (
          <Text
            style={[uiStyles.numeric, styles.badgeText, { color: tone.fg }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {spec.badge}
          </Text>
        ) : (
          <AppIcon
            name={spec.icon}
            type="MaterialCommunityIcons"
            size={28}
            color={tone.fg}
          />
        )}
      </View>
      <AppText
        accessibilityRole="header"
        style={[styles.title, uiStyles.textCenter, { color: theme.text }]}
      >
        {spec.title}
      </AppText>
      {!!spec.message && (
        <AppText
          style={[
            styles.message,
            uiStyles.textCenter,
            { color: theme.mutedText },
          ]}
        >
          {spec.message}
        </AppText>
      )}
      {spec.status && status && (
        <View style={[styles.statusChip, { backgroundColor: status.bg }]}>
          <AppIcon
            name={spec.status.icon}
            type="MaterialCommunityIcons"
            size={16}
            color={status.fg}
          />
          <AppText style={[styles.statusText, { color: status.fg }]}>
            {spec.status.text}
          </AppText>
        </View>
      )}
    </View>
  );
};

/** Facts as chips, losses as a tidy list, tips, and menu rows. */
export const SheetBody = ({ spec, onAction }: PartProps) => {
  const theme = useAppTheme();
  return (
    <>
      {!!spec.facts?.length && (
        <View style={styles.facts}>
          {spec.facts.map(fact => (
            <View
              key={fact.label}
              accessible
              accessibilityLabel={`${fact.label}: ${fact.value}`}
              style={[styles.fact, { backgroundColor: theme.surfaceAlt }]}
            >
              <AppIcon
                name={fact.icon}
                type="MaterialCommunityIcons"
                size={20}
                color={theme.accent}
              />
              <View style={styles.factText}>
                <AppText
                  numberOfLines={2}
                  style={[
                    styles.factValue,
                    uiStyles.textRight,
                    { color: theme.text },
                  ]}
                >
                  {fact.value}
                </AppText>
                <AppText
                  numberOfLines={1}
                  style={[
                    styles.factLabel,
                    uiStyles.textRight,
                    { color: theme.mutedText },
                  ]}
                >
                  {fact.label}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      )}

      {!!spec.list?.items.length && (
        <View style={styles.listBlock}>
          <AppText
            style={[
              styles.listTitle,
              uiStyles.textRight,
              { color: theme.text },
            ]}
          >
            {spec.list.title}
          </AppText>
          <View style={[styles.list, { backgroundColor: theme.surfaceAlt }]}>
            {spec.list.items.map((item, i) => (
              <View
                key={item.title}
                accessible
                accessibilityLabel={`${item.title}، ${item.detail}`}
                style={[
                  styles.listRow,
                  i > 0 && {
                    borderTopColor: theme.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <AppText
                  style={[
                    styles.listName,
                    uiStyles.textRight,
                    { color: theme.text },
                  ]}
                >
                  {item.title}
                </AppText>
                <AppText
                  style={[styles.listDetail, { color: theme.mutedText }]}
                >
                  {item.detail}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}

      {!!spec.tips?.length && (
        <View style={styles.tips}>
          {spec.tips.map(tip => (
            <View key={tip.text} style={styles.tip}>
              <AppIcon
                name={tip.icon}
                type="MaterialCommunityIcons"
                size={18}
                color={theme.mutedText}
              />
              <AppText
                style={[
                  styles.tipText,
                  uiStyles.textRight,
                  { color: theme.mutedText },
                ]}
              >
                {tip.text}
              </AppText>
            </View>
          ))}
        </View>
      )}

      {!!spec.menu?.length && (
        <View style={styles.menu}>
          {spec.menu.map(item => {
            const destructive = item.style === 'destructive';
            const color = destructive ? theme.danger : theme.text;
            const tint = destructive ? theme.dangerSoft : theme.accentSoft;
            return (
              <PressableFeedback
                key={item.label}
                scale={false}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityHint={item.accessibilityHint}
                onPress={() => onAction(item)}
                style={[styles.menuRow, { backgroundColor: theme.surfaceAlt }]}
              >
                <View style={[styles.menuIcon, { backgroundColor: tint }]}>
                  <AppIcon
                    name={item.icon ?? 'circle-outline'}
                    type="MaterialCommunityIcons"
                    size={20}
                    color={destructive ? theme.danger : theme.accent}
                  />
                </View>
                <AppText
                  style={[styles.menuLabel, uiStyles.textRight, { color }]}
                >
                  {item.label}
                </AppText>
              </PressableFeedback>
            );
          })}
        </View>
      )}
    </>
  );
};

/** Large full-width buttons: primary on top, cancel below. */
export const SheetFooter = ({ spec, onAction }: PartProps) => {
  const theme = useAppTheme();
  const cancelLabel =
    spec.cancelLabel === undefined ? 'إلغاء' : spec.cancelLabel;
  return (
    <>
      {spec.actions?.map(action => {
        const look =
          action.style === 'destructive'
            ? { bg: theme.danger, fg: theme.onDanger }
            : action.style === 'primary'
            ? { bg: theme.accent, fg: theme.onAccent }
            : { bg: theme.surfaceAlt, fg: theme.text };
        return (
          <SheetButton
            key={action.label}
            label={action.label}
            icon={action.icon}
            hint={action.accessibilityHint}
            bg={look.bg}
            fg={look.fg}
            onPress={() => onAction(action)}
          />
        );
      })}
      {cancelLabel !== null && (
        <SheetButton
          label={cancelLabel}
          bg={theme.surfaceAlt}
          fg={theme.text}
          onPress={() => onAction()}
        />
      )}
    </>
  );
};

const SheetButton = ({
  label,
  icon,
  hint,
  bg,
  fg,
  onPress,
}: {
  label: string;
  icon?: string;
  hint?: string;
  bg: string;
  fg: string;
  onPress: () => void;
}) => (
  <PressableFeedback
    scale={false}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityHint={hint}
    onPress={onPress}
    style={[styles.button, { backgroundColor: bg }]}
  >
    {icon && (
      <AppIcon name={icon} type="MaterialCommunityIcons" size={20} color={fg} />
    )}
    <AppText style={[styles.buttonText, { color: fg }]}>{label}</AppText>
  </PressableFeedback>
);

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    paddingHorizontal: SPACE.xl,
    rowGap: SPACE.sm,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xs,
  },
  badgeText: { fontSize: TYPE.headline, paddingHorizontal: SPACE.xs },
  title: { fontSize: TYPE.headline },
  message: { fontSize: TYPE.body },
  statusChip: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.xs,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
  },
  statusText: { fontSize: TYPE.caption },
  facts: {
    flexDirection: flexDirectionRow,
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  fact: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.sm,
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.sm + 2,
    paddingHorizontal: SPACE.md,
  },
  factText: { flex: 1 },
  factValue: { fontSize: TYPE.body },
  factLabel: { fontSize: TYPE.caption },
  listBlock: { rowGap: SPACE.sm },
  listTitle: { fontSize: TYPE.body },
  list: { borderRadius: RADIUS.md, paddingHorizontal: SPACE.md },
  listRow: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: SPACE.md,
    minHeight: HIT,
    paddingVertical: SPACE.sm,
  },
  listName: { fontSize: TYPE.body, flexShrink: 1 },
  listDetail: { fontSize: TYPE.caption, textAlign: 'left', flexShrink: 1 },
  tips: { rowGap: SPACE.sm },
  tip: {
    flexDirection: flexDirectionRow,
    alignItems: 'flex-start',
    columnGap: SPACE.sm,
  },
  tipText: { flex: 1, fontSize: TYPE.caption },
  menu: { rowGap: SPACE.sm },
  menuRow: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.md,
    minHeight: 56,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { flex: 1, fontSize: TYPE.title },
  button: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: SPACE.sm,
    minHeight: 52,
    borderRadius: RADIUS.md + 2,
    paddingHorizontal: SPACE.lg,
  },
  buttonText: { fontSize: TYPE.title },
});
