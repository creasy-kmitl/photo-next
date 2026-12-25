import { startFakeCreasy } from './fake-creasy';

console.log((await startFakeCreasy(4174)).issuer);
