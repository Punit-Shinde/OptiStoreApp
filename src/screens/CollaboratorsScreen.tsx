import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';

type CollaboratorRole = 'Owner' | 'Admin' | 'Editor' | 'Contributor' | 'Viewer';

interface Collaborator {
  id: string;
  name: string;
  email: string;
  role: CollaboratorRole;
  status: 'Active' | 'Pending';
  joinedAt: string;
}

const INITIAL_COLLABORATORS: Collaborator[] = [
  { id: 'c1', name: 'Bruce Wayne', email: 'batman@wayne.com', role: 'Owner', status: 'Active', joinedAt: 'Jan 05, 2026' },
  { id: 'c2', name: 'Alfred Pennyworth', email: 'alfred@wayne.com', role: 'Admin', status: 'Active', joinedAt: 'Jan 12, 2026' },
  { id: 'c3', name: 'Lucius Fox', email: 'lucius@wayne.com', role: 'Editor', status: 'Active', joinedAt: 'Feb 01, 2026' },
  { id: 'c4', name: 'Barbara Gordon', email: 'barbara@gcpd.com', role: 'Contributor', status: 'Active', joinedAt: 'Mar 15, 2026' },
  { id: 'c5', name: 'Tim Drake', email: 'tim@wayne.com', role: 'Viewer', status: 'Pending', joinedAt: 'Aug 20, 2026' },
];

const ROLE_COLORS: Record<CollaboratorRole, { bg: string; text: string }> = {
  Owner: { bg: 'rgba(139,92,246,0.1)', text: '#8B5CF6' },
  Admin: { bg: 'rgba(59,130,246,0.1)', text: '#3B82F6' },
  Editor: { bg: 'rgba(16,185,129,0.1)', text: '#10B981' },
  Contributor: { bg: 'rgba(245,158,11,0.1)', text: '#F59E0B' },
  Viewer: { bg: 'rgba(148,163,184,0.15)', text: '#94A3B8' },
};

export const CollaboratorsScreen: React.FC = () => {
  const { colors, themeMode } = useAppStore();
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  const [collaborators, setCollaborators] = useState<Collaborator[]>(INITIAL_COLLABORATORS);
  const [search, setSearch] = useState('');
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [rolePickerVisible, setRolePickerVisible] = useState<string | null>(null);

  // Invite form
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('Editor');

  const filtered = collaborators.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.role.toLowerCase().includes(search.toLowerCase())
  );

  const handleInvite = () => {
    if (!inviteName.trim() || !inviteEmail.trim()) {
      Alert.alert('Error', 'Please fill in name and email.');
      return;
    }
    const newMember: Collaborator = {
      id: `c-${Date.now()}`,
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      role: inviteRole,
      status: 'Pending',
      joinedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    };
    setCollaborators((prev) => [...prev, newMember]);
    setInviteName('');
    setInviteEmail('');
    setInviteRole('Editor');
    setInviteModalVisible(false);
    Alert.alert('Invitation Sent', `Invitation email sent to ${newMember.email}`);
  };

  const handleRemove = (id: string) => {
    const member = collaborators.find((c) => c.id === id);
    if (!member || member.role === 'Owner') return;
    Alert.alert('Remove Member', `Remove ${member.name} from this workspace?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setCollaborators((prev) => prev.filter((c) => c.id !== id)) },
    ]);
  };

  const handleChangeRole = (id: string, newRole: CollaboratorRole) => {
    setCollaborators((prev) => prev.map((c) => (c.id === id ? { ...c, role: newRole } : c)));
    setRolePickerVisible(null);
  };

  const roleMatrix: { role: string; desc: string; color: string }[] = [
    { role: 'Owner / Admin', desc: 'Full workspace & billing management', color: '#8B5CF6' },
    { role: 'Editor', desc: 'Create & edit products, invoices', color: '#10B981' },
    { role: 'Contributor', desc: 'Draft stock orders, submit for review', color: '#F59E0B' },
    { role: 'Viewer', desc: 'Read-only inventory & sales reports', color: '#94A3B8' },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Team & Access Control</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
            Manage collaborators, role-based access (RBAC), and team invites.
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.outlineBtn, { borderColor: colors.border, flex: 1, marginRight: 6 }]}
          onPress={() => Alert.alert('Copied!', 'Workspace invite link copied to clipboard!')}
        >
          <IconifyIcon name="lucide:copy" size={14} color={colors.textSecondary} />
          <Text style={[styles.outlineBtnText, { color: colors.text }]}>Copy Link</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.primary, flex: 1, marginLeft: 6 }]}
          onPress={() => setInviteModalVisible(true)}
        >
          <IconifyIcon name="lucide:plus" size={14} color={primaryContrast} />
          <Text style={[styles.primaryBtnText, { color: primaryContrast }]}>Invite Member</Text>
        </TouchableOpacity>
      </View>

      {/* Role Matrix Banner */}
      <Card style={styles.sectionCard}>
        <View style={styles.roleGrid}>
          {roleMatrix.map((r, i) => (
            <View key={i} style={[styles.roleItem, { borderBottomColor: colors.divider }]}>
              <View style={[styles.roleIconCircle, { backgroundColor: `${r.color}15` }]}>
                <IconifyIcon name="lucide:shield" size={18} color={r.color} />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.roleTitle, { color: colors.text }]}>{r.role}</Text>
                <Text style={[styles.roleDesc, { color: colors.textSecondary }]}>{r.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <IconifyIcon name="bitcoin-icons:search-outline" size={16} color={colors.textTertiary} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search by name, email, or role..."
          placeholderTextColor={colors.textTertiary}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <Text style={[styles.showingText, { color: colors.textSecondary }]}>
        Showing {filtered.length} team member{filtered.length !== 1 ? 's' : ''}
      </Text>

      {/* Team Roster */}
      {filtered.map((member) => {
        const rc = ROLE_COLORS[member.role];
        return (
          <Card key={member.id} style={styles.memberCard}>
            <View style={styles.memberRow}>
              {/* Avatar */}
              <View style={[styles.memberAvatar, { backgroundColor: rc.bg }]}>
                <Text style={[styles.memberAvatarText, { color: rc.text }]}>{member.name.charAt(0)}</Text>
              </View>

              {/* Info */}
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.memberName, { color: colors.text }]}>{member.name}</Text>
                <Text style={[styles.memberEmail, { color: colors.textSecondary }]}>{member.email}</Text>
                <Text style={[styles.memberJoined, { color: colors.textTertiary }]}>Joined {member.joinedAt}</Text>
              </View>

              {/* Role Badge + Delete */}
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <TouchableOpacity
                  style={[styles.roleBadge, { backgroundColor: rc.bg }]}
                  onPress={() => member.role !== 'Owner' && setRolePickerVisible(member.id)}
                  disabled={member.role === 'Owner'}
                >
                  <Text style={[styles.roleBadgeText, { color: rc.text }]}>{member.role}</Text>
                  {member.role !== 'Owner' && <IconifyIcon name="lucide:chevron-down" size={12} color={rc.text} />}
                </TouchableOpacity>
                {member.role !== 'Owner' && (
                  <TouchableOpacity onPress={() => handleRemove(member.id)}>
                    <IconifyIcon name="lucide:trash-2" size={16} color={colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Inline Role Picker */}
            {rolePickerVisible === member.id && (
              <View style={[styles.rolePicker, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                {(['Admin', 'Editor', 'Contributor', 'Viewer'] as CollaboratorRole[]).map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.rolePickerItem, { borderBottomColor: colors.divider, backgroundColor: member.role === r ? colors.primaryLight : 'transparent' }]}
                    onPress={() => handleChangeRole(member.id, r)}
                  >
                    <Text style={[styles.rolePickerText, { color: member.role === r ? colors.primary : colors.text }]}>{r}</Text>
                    {member.role === r && <IconifyIcon name="lucide:check" size={14} color={colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Card>
        );
      })}

      {filtered.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <IconifyIcon name="lucide:users" size={32} color={colors.textTertiary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No collaborators found.</Text>
        </View>
      )}

      {/* Invite Modal */}
      <Modal visible={inviteModalVisible} title="Invite Team Member" onClose={() => setInviteModalVisible(false)}>
        <View style={styles.formGroup}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Full Name *</Text>
          <TextInput
            style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            placeholder="e.g. Alex Rivera"
            placeholderTextColor={colors.textTertiary}
            value={inviteName}
            onChangeText={setInviteName}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Email Address *</Text>
          <TextInput
            style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            placeholder="alex@company.com"
            placeholderTextColor={colors.textTertiary}
            keyboardType="email-address"
            value={inviteEmail}
            onChangeText={setInviteEmail}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Assign Role</Text>
          <View style={styles.roleOptions}>
            {(['Admin', 'Editor', 'Contributor', 'Viewer'] as CollaboratorRole[]).map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.roleOptionBtn,
                  { backgroundColor: inviteRole === r ? colors.primary : colors.inputBg, borderColor: inviteRole === r ? colors.primary : colors.inputBorder },
                ]}
                onPress={() => setInviteRole(r)}
              >
                <Text style={[styles.roleOptionText, { color: inviteRole === r ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Button title="Cancel" variant="secondary" onPress={() => setInviteModalVisible(false)} style={{ flex: 1 }} />
          <Button title="Send Invitation" onPress={handleInvite} style={{ flex: 1 }} />
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 80 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  pageTitle: { fontSize: 22, fontWeight: '800' },
  pageSubtitle: { fontSize: 12, marginTop: 2, lineHeight: 18 },
  actionRow: { flexDirection: 'row', marginBottom: 14 },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, gap: 6 },
  outlineBtnText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, gap: 6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionCard: { marginBottom: 14 },
  roleGrid: {},
  roleItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  roleIconCircle: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  roleTitle: { fontSize: 13, fontWeight: '700' },
  roleDesc: { fontSize: 11, marginTop: 1 },
  searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 10, marginLeft: 8 },
  showingText: { fontSize: 11, fontWeight: '600', marginBottom: 10 },
  memberCard: { marginBottom: 10 },
  memberRow: { flexDirection: 'row', alignItems: 'flex-start' },
  memberAvatar: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  memberAvatarText: { fontSize: 16, fontWeight: '800' },
  memberName: { fontSize: 14, fontWeight: '700' },
  memberEmail: { fontSize: 11, marginTop: 1 },
  memberJoined: { fontSize: 10, marginTop: 2 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, gap: 3 },
  roleBadgeText: { fontSize: 11, fontWeight: '700' },
  rolePicker: { marginTop: 8, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  rolePickerItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1 },
  rolePickerText: { fontSize: 13, fontWeight: '600' },
  emptyText: { fontSize: 13, marginTop: 8 },
  formGroup: { marginBottom: 12 },
  formLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  formInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  roleOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  roleOptionBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 },
  roleOptionText: { fontSize: 12, fontWeight: '700' },
});
