import {version} from '../package.json';

// package.json is the single source of the version; only bin/release changes it.
export const appVersion = `v${version}`;
