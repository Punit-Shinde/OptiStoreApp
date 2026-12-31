/**
 * Test tools (skip login, sample store, test date) can wipe or fake store data, so they exist only
 * while developing and in preview builds. Production builds leave EXPO_PUBLIC_DEV_TOOLS unset.
 */
export const TEST_TOOLS_ALLOWED: boolean = __DEV__ || process.env.EXPO_PUBLIC_DEV_TOOLS === '1';
