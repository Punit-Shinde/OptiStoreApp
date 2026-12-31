import { useState } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import { type SalaryType, type StaffWithAttendance, saveStaff, deactivateStaff } from '../../../lib/staffData';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import type { StaffRoster } from './useStaffRoster';

/** The form that adds, edits or deactivates a staff member */
export function useStaffForm(staffRoster: StaffRoster) {
  const { staffList, loadStaffData } = staffRoster;

  // Modals
  const [staffFormVisible, setStaffFormVisible] = useState(false);

  // New / Edit Staff Form State
  const [staffFormId, setStaffFormId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Sales Assistant');
  const [salaryType, setSalaryType] = useState<SalaryType>('DAILY');
  const [baseSalaryInput, setBaseSalaryInput] = useState('500');

  // Add / Edit Staff Member
  const handleOpenNewStaffModal = () => {
    setStaffFormId(null);
    setName('');
    setPhone('');
    setRole('Sales Assistant');
    setSalaryType('DAILY');
    setBaseSalaryInput('500');
    setStaffFormVisible(true);
  };

  const handleOpenEditStaffModal = (member: StaffWithAttendance) => {
    setStaffFormId(member.id);
    setName(member.name);
    setPhone(member.phone);
    setRole(member.role);
    setSalaryType(member.salary_type as SalaryType);
    setBaseSalaryInput(String(member.base_salary / 100));
    setStaffFormVisible(true);
  };

  const { fail, field } = useFieldErrors(staffFormVisible);

  const editedStaff = staffList.find((member) => member.id === staffFormId);

  const handleSaveStaff = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the staff name.');
    }
    const wageNum = parseAmount(baseSalaryInput);
    if (wageNum <= 0) {
      return fail('salary', 'Enter an amount above 0.');
    }

    try {
      await saveStaff(staffFormId, {
        name,
        phone,
        role,
        salaryType,
        baseSalaryPaise: Math.round(wageNum * 100),
      });
      if (staffFormId) {
        setStaffFormVisible(false);
        Alert.alert('Staff Updated', `${name}'s profile and wage parameters were updated.`);
      } else {
        setStaffFormVisible(false);
        Alert.alert('Staff Added', `${name} successfully added to the staff directory.`);
      }

      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save staff member.');
    }
  };

  // Soft Deactivate Staff
  const handleDeactivateStaff = (member: StaffWithAttendance) => {
    Alert.alert(
      'Deactivate Staff',
      `Are you sure you want to deactivate ${member.name}? Historical attendance, wage calculations, and advance ledgers will remain completely preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await deactivateStaff(member.id);
              await loadStaffData();
              Alert.alert('Staff Deactivated', `${member.name} has been archived.`);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to deactivate staff member.');
            }
          },
        },
      ],
    );
  };

  return {
    staffFormVisible,
    setStaffFormVisible,
    staffFormId,
    name,
    setName,
    phone,
    setPhone,
    role,
    setRole,
    salaryType,
    setSalaryType,
    baseSalaryInput,
    setBaseSalaryInput,
    handleOpenNewStaffModal,
    handleOpenEditStaffModal,
    field,
    editedStaff,
    handleSaveStaff,
    handleDeactivateStaff,
  };
}

export type StaffForm = ReturnType<typeof useStaffForm>;
