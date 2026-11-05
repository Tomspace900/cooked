import * as SecureStore from "expo-secure-store";

/** Jetons de session dans le trousseau Android (D-006), au format attendu par Convex Auth. */
export const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};
