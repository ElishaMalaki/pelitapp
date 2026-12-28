import AsyncStorage from '@react-native-async-storage/async-storage';
const FARM_KEY = '@pelit/farm';
export type Farm = { id?: string; name: string; type: 'crop' | 'livestock' | 'mixed' };
export async function loadFarm(): Promise<Farm | null> { const value = await AsyncStorage.getItem(FARM_KEY); return value ? JSON.parse(value) as Farm : null; }
export async function saveFarm(farm: Farm): Promise<void> { await AsyncStorage.setItem(FARM_KEY, JSON.stringify(farm)); }
