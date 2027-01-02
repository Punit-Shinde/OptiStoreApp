import { StyleSheet } from 'react-native';
import { RADII } from '../global';

/** The assistant button in the header, and the waves around it. The waves fit the header's height. */
export const ORB_BUTTON = 36;
export const ORB_WAVES = 62;

export const storeAssistantStyles = StyleSheet.create({
  container: { gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerButtons: { flexDirection: 'row', gap: 4 },
  note: { fontSize: 13, lineHeight: 19 },
  small: { fontSize: 12, lineHeight: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: RADII.notice, padding: 14 },
  // Each bubble is nearly square at the corner nearest whoever said it
  reply: { borderWidth: 1, borderRadius: RADII.notice, borderBottomLeftRadius: 4, padding: 14, marginRight: 28 },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    borderRadius: RADII.notice,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  answerText: { fontSize: 14, lineHeight: 21 },
  line: { fontSize: 13, lineHeight: 20, marginTop: 2 },
  confirmBtn: {
    minHeight: 36,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: RADII.notice,
    justifyContent: 'center',
  },
  confirmText: { fontSize: 13, fontWeight: '700' },
  option: {
    borderRadius: RADII.notice,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  assistant: { gap: 12 },
  optionLabel: { fontSize: 14, fontWeight: '600' },
  nameInput: { borderWidth: 1, borderRadius: RADII.notice, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  // Below the reply's bubble, close to it
  readBtn: {
    alignSelf: 'flex-end',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
  },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, gap: 6 },
  inputBox: { borderWidth: 1, borderRadius: RADII.notice, padding: 6 },
  input: { fontSize: 15, paddingHorizontal: 10, paddingVertical: 8 },
  plusMenu: { borderRadius: RADII.notice, paddingVertical: 4 },
  plusOption: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 14 },
  // Scrolls, so it also fits above the keyboard of a small phone
  modelMenu: { borderRadius: RADII.notice, maxHeight: 380, flexGrow: 0 },
  modelMenuInner: { padding: 6, gap: 2 },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.field,
  },
  modelGroup: { paddingHorizontal: 10, paddingVertical: 4 },
  // The name gives way first when the row is too narrow
  modelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 10,
    flexShrink: 1,
    minWidth: 38,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderRadius: RADII.notice,
    paddingLeft: 8,
    marginBottom: 2,
  },
  thumb: { width: 40, height: 40, borderRadius: RADII.field, marginVertical: 6 },
  sentPhoto: { width: 160, height: 160, borderRadius: RADII.field, marginVertical: 4 },
  orb: { width: ORB_BUTTON, height: ORB_BUTTON },
  // Reaches past the button on every side, without moving the title
  orbWaves: { position: 'absolute', left: (ORB_BUTTON - ORB_WAVES) / 2, top: (ORB_BUTTON - ORB_WAVES) / 2 },
  orbButton: {
    width: ORB_BUTTON,
    height: ORB_BUTTON,
    borderRadius: ORB_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  disclaimer: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
