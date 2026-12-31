// Imported first in index.js: the test date must be set before any other file reads the date.
import { installTestDate } from './clock';

installTestDate();
