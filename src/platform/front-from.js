// src/platform/front-from.js — the front page's one line: its Play link says which site sent the visitor (came-from.js).
import { markPlayLink } from './came-from.js';

markPlayLink(document, window.location);
