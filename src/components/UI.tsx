import { Children, ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  useWindowDimensions,
} from 'react-native';
import { theme } from '../theme';
import { ApiError } from '../api';

type ChildrenProps = { children: ReactNode };

export function Page({ children }: ChildrenProps) {
  const { width } = useWindowDimensions();
  return <View style={[styles.page, width < 640 ? styles.pageCompact : null]}>{children}</View>;
}

export function Heading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
        <Text accessibilityRole="header" style={[styles.headingTitle, width < 640 ? styles.headingTitleCompact : null]}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Card({ children, style }: ChildrenProps & { style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionCopy}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Field({
  label,
  error,
  style,
  multiline,
  ...props
}: TextInputProps & { label: string; error?: string; style?: object }) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#8A9B93"
        style={[styles.input, multiline ? styles.multiline : null, error ? styles.inputError : null]}
        multiline={multiline}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  error,
  placeholder = 'Choose an option',
  style,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  error?: string;
  placeholder?: string;
  style?: object;
}) {
  const nativeRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web' && nativeRef.current) {
      nativeRef.current.value = value;
    }
  }, [value]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.field, style]}>
        <Text style={styles.label}>{label}</Text>
        <select
          ref={nativeRef}
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          style={{
            width: '100%',
            minHeight: 48,
            padding: '0 12px',
            border: `1px solid ${error ? theme.color.danger : theme.color.border}`,
            borderRadius: theme.radius.medium,
            background: '#FCFDFD',
            color: theme.color.ink,
            fontSize: 14,
            fontFamily: 'inherit',
            outlineColor: theme.color.primary,
          }}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.optionRow}
      >
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[styles.option, selected ? styles.optionSelected : null]}
            >
              <Text style={[styles.optionText, selected ? styles.optionTextSelected : null]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'quiet';
  loading?: boolean;
  disabled?: boolean;
  style?: object;
}) {
  const variantStyle = {
    primary: styles.buttonPrimary,
    secondary: styles.buttonSecondary,
    danger: styles.buttonDanger,
    quiet: styles.buttonQuiet,
  }[variant];
  const textStyle = {
    primary: styles.buttonTextPrimary,
    secondary: styles.buttonTextSecondary,
    danger: styles.buttonTextDanger,
    quiet: styles.buttonTextQuiet,
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variantStyle,
        style,
        pressed && !disabled && !loading ? styles.pressed : null,
        disabled || loading ? styles.disabled : null,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={variant === 'primary' ? '#fff' : theme.color.primary} /> : null}
      <Text style={textStyle}>{loading ? 'Please wait…' : title}</Text>
    </Pressable>
  );
}

export function Notice({
  children,
  variant = 'info',
  style,
}: ChildrenProps & { variant?: 'info' | 'warning' | 'danger' | 'success'; style?: object }) {
  const palette = {
    info: [theme.color.infoSurface, theme.color.info],
    warning: [theme.color.warningSurface, theme.color.warning],
    danger: [theme.color.dangerSurface, theme.color.danger],
    success: ['#EAF6EA', '#33754A'],
  }[variant];
  return (
    <View style={[styles.notice, { backgroundColor: palette[0], borderLeftColor: palette[1] }, style]}>
      {Children.map(children, (child) =>
        typeof child === 'string' || typeof child === 'number'
          ? <Text style={[styles.noticeText, { color: palette[1] }]}>{child}</Text>
          : child
      )}
    </View>
  );
}

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const apiError = error instanceof ApiError ? error : null;
  return (
    <Notice variant="danger">
      <Text style={styles.errorHeading}>{apiError?.message ?? 'Something went wrong.'}</Text>
      {apiError?.requestId ? (
        <Text style={styles.errorReference}>Reference: {apiError.requestId}</Text>
      ) : null}
      {onRetry ? <Button title="Try again" onPress={onRetry} variant="quiet" style={styles.retry} /> : null}
    </Notice>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Text style={styles.emptyIconText}>—</Text>
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{description}</Text>
      {action}
    </View>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: ChildrenProps & { variant?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const colors = {
    neutral: ['#EDF1EF', '#50625A'],
    success: ['#EAF6EA', '#33754A'],
    warning: ['#FFF5DF', '#9B650B'],
    danger: ['#FFF1EF', '#B34444'],
  }[variant];
  return (
    <View style={[styles.badge, { backgroundColor: colors[0] }]}>
      {typeof children === 'string' ? (
        <Text style={[styles.badgeText, { color: colors[1] }]}>{children}</Text>
      ) : children}
    </View>
  );
}

export function FilterChips({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {options.map((option) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: value === option.value }}
          key={option.value}
          onPress={() => onChange(option.value)}
          style={[styles.chip, value === option.value ? styles.chipSelected : null]}
        >
          <Text style={[styles.chipText, value === option.value ? styles.chipTextSelected : null]}>
            {option.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function DataRow({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={styles.dataValue}>{value}</Text>
      {detail ? <Text style={styles.dataDetail}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    width: '100%',
    maxWidth: 1360,
    alignSelf: 'center',
    paddingHorizontal: 30,
    paddingTop: 30,
    paddingBottom: 48,
    gap: 22,
  },
  pageCompact: { paddingHorizontal: 16, paddingTop: 22, paddingBottom: 36, gap: 17 },
  heading: {
    minHeight: 76,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 18,
    marginBottom: 3,
  },
  headingCopy: { flex: 1, minWidth: 220 },
  eyebrow: { color: theme.color.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.25, marginBottom: 7 },
  headingTitle: { color: theme.color.ink, fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
  headingTitleCompact: { fontSize: 26 },
  description: { color: theme.color.muted, fontSize: 13, lineHeight: 20, marginTop: 6 },
  card: { backgroundColor: theme.color.surface, borderWidth: 1, borderColor: theme.color.border, borderRadius: theme.radius.large, padding: 22, ...theme.shadow },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 18 },
  sectionCopy: { flex: 1 },
  sectionTitle: { color: theme.color.ink, fontSize: 16, fontWeight: '700' },
  field: { minWidth: 180, marginBottom: 15 },
  label: { color: '#30463C', fontSize: 12, fontWeight: '700', marginBottom: 7 },
  input: {
    width: '100%',
    minHeight: 46,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.medium,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.color.ink,
    fontSize: 13,
    backgroundColor: '#FFFFFF',
  },
  multiline: { minHeight: 94, textAlignVertical: 'top' },
  inputError: { borderColor: theme.color.danger },
  errorText: { color: theme.color.danger, fontSize: 12, marginTop: 5 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: theme.color.border, borderRadius: 10, paddingHorizontal: 14 },
  optionSelected: { backgroundColor: theme.color.primary, borderColor: theme.color.primary },
  optionText: { color: theme.color.ink, fontSize: 13, fontWeight: '600' },
  optionTextSelected: { color: '#FFFFFF' },
  button: { minHeight: 44, borderRadius: theme.radius.medium, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonPrimary: { backgroundColor: theme.color.primary },
  buttonSecondary: { backgroundColor: '#EDF5F0', borderWidth: 1, borderColor: '#D8E9DF' },
  buttonDanger: { backgroundColor: theme.color.dangerSurface, borderWidth: 1, borderColor: '#F0D8D5' },
  buttonQuiet: { backgroundColor: 'transparent', paddingHorizontal: 4, minHeight: 36, justifyContent: 'flex-start' },
  buttonTextPrimary: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  buttonTextSecondary: { color: theme.color.primaryDark, fontSize: 14, fontWeight: '700' },
  buttonTextDanger: { color: theme.color.danger, fontSize: 14, fontWeight: '700' },
  buttonTextQuiet: { color: theme.color.primary, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.55 },
  notice: { borderLeftWidth: 3, borderRadius: theme.radius.medium, padding: 14, gap: 6 },
  noticeText: { fontSize: 13, lineHeight: 20 },
  errorHeading: { color: theme.color.danger, fontSize: 13, lineHeight: 20, fontWeight: '600' },
  errorReference: { color: '#7E514E', fontSize: 11 },
  retry: { alignSelf: 'flex-start', marginTop: 2 },
  empty: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 38 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#EAF2ED', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyIconText: { color: theme.color.primary, fontSize: 21, fontWeight: '700' },
  emptyTitle: { color: theme.color.ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptyText: { color: theme.color.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7, marginBottom: 13, maxWidth: 390 },
  badge: { borderRadius: 30, paddingVertical: 5, paddingHorizontal: 10, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  chipRow: { flexDirection: 'row', gap: 7 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 24, backgroundColor: '#EEF2EF', borderWidth: 1, borderColor: 'transparent' },
  chipSelected: { backgroundColor: '#E6F1EA', borderColor: '#BCD4C4' },
  chipText: { color: '#56695F', fontSize: 12, fontWeight: '600' },
  chipTextSelected: { color: theme.color.primaryDark },
  dataRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEF1EF' },
  dataLabel: { color: '#75877F', fontSize: 11, marginBottom: 5 },
  dataValue: { color: theme.color.ink, fontSize: 14, fontWeight: '600' },
  dataDetail: { color: theme.color.muted, fontSize: 12, marginTop: 4 },
});
