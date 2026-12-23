// src/data/text/late/tasks.js — the 'tasks.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { TASKS_TEXT } from '../tasks.js';

addText('tasks', TASKS_TEXT);
