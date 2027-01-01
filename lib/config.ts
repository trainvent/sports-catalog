export const SITE_ORIGIN = 'https://trnvnt.com';
export const LOCALES = ['en', 'de'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const API_BASE = '/api/v1';
export const API_VERSION = 'v1';
export const REQUESTS_PATH = '/api/requests';
export const ADMIN_PATH = '/api/admin';

export const SCHEMA_VERSION = '1.3.1';
export const DATA_RELEASE = '0.4.3';
export const SPORTS_PROFILE_VERSION = '1.2.0';
export const LEVEL_DIFFICULTY_MAPPING_VERSION = '1';

// Real repository URLs are a launch blocker; scripts/check-launch.ts reports them.
export const PUBLIC_REPOSITORY_URL = 'https://github.com/trainvent/sports-catalog';
export const PUBLIC_ISSUES_URL = `${PUBLIC_REPOSITORY_URL}/issues`;
export const SPONSOR_CONTACT = 'finance@trainvent.com';
export const SPONSOR_URL = 'https://github.com/sponsors/leonmarq';
export const SPORTS_SITE_URL = 'https://sports.trainvent.com';

export const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';
export const CACHE_CURRENT = 'public, max-age=300, must-revalidate';
export const CACHE_NONE = 'no-store';

export const MAX_STATIC_ASSET_BYTES = 25 * 1024 * 1024;

export const SUPPORTED_READ_METHODS = ['GET', 'HEAD', 'OPTIONS'] as const;

// hCaptcha's public test sitekey, used by the tests.
export const HCAPTCHA_TEST_SITEKEY = '10000000-ffff-ffff-ffff-000000000001';
export const HCAPTCHA_SITEKEY: string = '81967706-0a96-437e-ab8e-a0e2945eecd6';
export const HCAPTCHA_SCRIPT_URL = 'https://js.hcaptcha.com/1/api.js';

export interface Operator {
  name: string;
  owner: string;
  address: string[];
  email: string;
  phone: string;
  register: string;
  companyNumber: string;
  responsible: string;
}

/** Legal operator for the imprint, as published at https://next.trainvent.com/de/imprint/. */
export const OPERATOR: Operator | null = {
  name: 'Trainvent',
  owner: 'Leon Marquardt',
  address: ['Ravensbergerstraße 75', '33602 Bielefeld', 'Deutschland'],
  email: 'support@trainvent.com',
  phone: '+49 160 3455942',
  register: 'HRA 17633, Amtsgericht Bielefeld',
  companyNumber: '143513874102001',
  responsible: 'Leon Marquardt',
};

/** localStorage key for the German site's exercise-name language ('en' or absent). */
export const BROWSE_PAGE_SIZE = 40;
/** Filter groups longer than this get a search field and show only their most used options at first. */
export const LONG_FILTER = 12;
export const COMMON_FILTER_OPTIONS = 8;

export const NAME_PREFERENCE_KEY = 'sports-catalog:exercise-names';
export const BODY_SEX_PREFERENCE_KEY = 'sports-catalog:body-sex';
