import { Platform } from 'react-native';

export const pagesBase = Platform.OS === 'web' ? process.env.EXPO_PUBLIC_PAGES_BASE || '' : '';
export const storagePrefix = pagesBase ? 'pages' + pagesBase : 'test-museum';
