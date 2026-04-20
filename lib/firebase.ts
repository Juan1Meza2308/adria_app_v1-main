import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import storage from '@react-native-firebase/storage';
import functions from '@react-native-firebase/functions';

// @react-native-firebase reads google-services.json / GoogleService-Info.plist automatically.
// No manual initializeApp() needed.

export const firebaseAuth = auth();
export const db = firestore();
export const firebaseStorage = storage();
export const FUNCTIONS_REGION = 'europe-west1';
export const cloudFunctions = functions().app.functions(FUNCTIONS_REGION);
