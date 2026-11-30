import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sheet from './sheet.js';
import * as model from '../scenes/kantar/model.js';

test('the sheet is the Kantar scene\'s sheet', () => {
  assert.deepEqual({ W: sheet.W, H: sheet.H, OPEN: sheet.OPEN, APRON: sheet.APRON }, { W: model.W, H: model.H, OPEN: model.OPEN, APRON: model.APRON });
});

test('red control: a moved opening would not match', () => {
  assert.notDeepEqual({ ...sheet.OPEN, y1: sheet.OPEN.y1 + 1 }, model.OPEN);
});
