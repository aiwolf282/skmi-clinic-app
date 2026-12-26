export type PatientLang = 'en' | 'ta';

export const PATIENT_COPY = {
  en: {
    brand: 'myClinic',
    signInTitle: 'Sign in with phone or register number',
    signUpTitle: 'Create your account',
    phoneOrReg: 'Phone Number or Register Number',
    phoneOrRegPlaceholder: 'e.g. 9894047743 or 101',
    password: 'Password (optional for quick lookup)',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    noAccount: "Don't have an account?",
    haveAccount: 'Already have an account?',
    fullName: 'Full Name',
    fullNamePlaceholder: 'Enter your name',
    phone: 'Phone Number',
    regNoOptional: 'Register Number (Optional)',
    regNoPlaceholder: 'Enter Reg No if provided by clinic',
    role: 'Account Role',
    patient: 'Patient',
    clinicOwner: 'Clinic Owner',
    consent: 'I agree to Terms & Conditions and Privacy Notice for clinic queue & token management.',
    completeProfileTitle: 'Complete your patient profile',
    completeProfileSub: 'We found your lookup key, or you are new. Please confirm your details to continue.',
    saveAndContinue: 'Save & Continue',
    searchPlaceholder: 'Search clinics by name or specialty...',
    favorites: 'Favorites',
    all: 'All',
    inQueue: 'In Queue',
    patients: 'Patients',
    estWait: 'Est. Wait',
    joinQueue: 'Join Queue',
    preBook: 'Pre-Book Token',
    signOut: 'Sign Out',
    joinedNotice: 'Joined queue! Token assigned:',
    lookupNotFound: 'Profile incomplete or not found. Please enter your Full Name to continue.',
    missingIdentifier: 'Please enter your Phone Number or Register Number.',
  },
  ta: {
    brand: 'myClinic',
    signInTitle: 'மொபைல் எண் அல்லது பதிவு எண்ணுடன் உள்நுழைக',
    signUpTitle: 'புதிய கணக்கை உருவாக்கவும்',
    phoneOrReg: 'மொபைல் எண் அல்லது பதிவு எண்',
    phoneOrRegPlaceholder: 'உதா: 9894047743 அல்லது 101',
    password: 'கடவுச்சொல் (விரைவுத் தேடலுக்கு விருப்பம்)',
    signIn: 'உள்நுழைக',
    signUp: 'பதிவு செய்க',
    noAccount: 'கணக்கு இல்லையா?',
    haveAccount: 'ஏற்கனவே கணக்கு உள்ளதா?',
    fullName: 'முழுப் பெயர்',
    fullNamePlaceholder: 'உங்கள் பெயரை உள்ளிடவும்',
    phone: 'மொபைல் எண்',
    regNoOptional: 'பதிவு எண் (விரும்பினால்)',
    regNoPlaceholder: 'கிளினிக் வழங்கிய பதிவு எண்',
    role: 'கணக்கு வகை',
    patient: 'நோயாளி',
    clinicOwner: 'கிளினிக் உரிமையாளர்',
    consent: 'டோக்கன் மற்றும் வரிசை மேலாண்மைக்கு விதிமுறைகள் மற்றும் தனியுரிமை அறிவிப்பை ஏற்கிறேன்.',
    completeProfileTitle: 'நோயாளி விவரங்களை பூர்த்தி செய்யவும்',
    completeProfileSub: 'தொடர உங்கள் முழுப் பெயர் மற்றும் தொடர்பு விவரங்களை உள்ளிடவும்.',
    saveAndContinue: 'சேமித்து தொடரவும்',
    searchPlaceholder: 'கிளினிக் அல்லது மருத்துவப் பிரிவைத் தேடவும்...',
    favorites: 'விருப்பமானவை',
    all: 'அனைத்தும்',
    inQueue: 'வரிசையில்',
    patients: 'நோயாளிகள்',
    estWait: 'காத்திருப்பு நேரம்',
    joinQueue: 'வரிசையில் சேரவும்',
    preBook: 'முன்பதிவு டோக்கன்',
    signOut: 'வெளியேறு',
    joinedNotice: 'வரிசையில் சேர்க்கப்பட்டது! டோக்கன்:',
    lookupNotFound: 'முழுப் பெயர் இல்லை. தொடர உங்கள் விவரங்களை பூர்த்தி செய்யவும்.',
    missingIdentifier: 'மொபைல் எண் அல்லது பதிவு எண்ணை உள்ளிடவும்.',
  },
} as const;

export interface PatientSession {
  id?: string;
  reg_no?: string;
  full_name: string;
  phone?: string;
  address?: string;
  age_gender?: string;
  branch?: string;
}

export const PATIENT_SESSION_KEY = 'skmi_patient_session';

export function readPatientSession(): PatientSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PATIENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PatientSession;
    return parsed?.full_name?.trim() ? parsed : null;
  } catch {
    return null;
  }
}

export function writePatientSession(session: PatientSession) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PATIENT_SESSION_KEY, JSON.stringify(session));
}

export function clearPatientSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(PATIENT_SESSION_KEY);
}
