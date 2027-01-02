import { customAlert as Alert } from '../../../lib/customAlert';
import { type SalaryType, type StaffWithAttendance, saveStaff, deactivateStaff } from '../../../lib/staffData';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import type { StaffRoster } from './useStaffRoster';
import { typed, useFields } from '../../../stores/useFields';

/** The form that adds, edits or deactivates a staff member */
export function useStaffForm(staffRoster: StaffRoster) {
  const { staffList, loadStaffData } = staffRoster;

  const [
    { staffFormVisible, staffFormId, name, phone, role, salaryType, baseSalaryInput },
    {
      staffFormVisible: setStaffFormVisible,
      staffFormId: setStaffFormId,
      name: setName,
      phone: setPhone,
      role: setRole,
      salaryType: setSalaryType,
      baseSalaryInput: setBaseSalaryInput,
    },
  ] = useFields(() => ({
    // Modals
    staffFormVisible: false,
    // New / Edit Staff Form State
    staffFormId: typed<string | null>(null),
    name: '',
    phone: '',
    role: 'Sales Assistant',
    salaryType: typed<SalaryType>('DAILY'),
    baseSalaryInput: '500',
  }));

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
        Alert.alert('Staff Updated', `${name}'s details are saved.`);
      } else {
        setStaffFormVisible(false);
        Alert.alert('Staff Added', `${name} is added to your staff.`);
      }

      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save this staff member.');
    }
  };

  // Soft Deactivate Staff
  const handleDeactivateStaff = (member: StaffWithAttendance) => {
    Alert.alert('Remove Staff', `Remove ${member.name} from your staff? Old attendance and salary records are kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deactivateStaff(member.id);
            await loadStaffData();
            Alert.alert('Staff Removed', `${member.name} is removed from your staff list.`);
          } catch (err: any) {
            Alert.alert('Something Went Wrong', err?.message || 'Could not remove this staff member.');
          }
        },
      },
    ]);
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
