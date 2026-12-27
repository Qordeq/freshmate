// Моки нативних модулів для Jest.
// MMKV сам перемикається на in-memory реалізацію в Jest (isTest), але імпортує nitro-модулі.
jest.mock('react-native-nitro-modules', () => ({
  NitroModules: { createHybridObject: jest.fn() },
}));
// AsyncStorage (сесія Supabase) — офіційний in-memory мок.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Жести (свайп рядків): у Jest немає нативного UI-потоку, до якого бібліотека під'єднується на старті.
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings: jest.fn(),
}));
