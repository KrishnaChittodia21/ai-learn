// Playground scenes (src/playground/topics/<topic-id>.ts): each belongs to a real topic and tells one chapter per
// Learn section. The registry finds scenes by file name; the stage refuses a scene whose chapters and marks differ.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TOPICS } from './helpers.ts';

// the scenes import the engine Vite-style (no .ts extensions), so read each script's `marks: [...]` from its source
const dir = new URL('../src/playground/topics/', import.meta.url);
const scenes = readdirSync(dir)
  .filter((f) => f.endsWith('.ts'))
  .map((f) => {
    const src = readFileSync(new URL(f, dir), 'utf8');
    const list = /^\s*marks: \[([^\]]*)\],$/m.exec(src)?.[1];
    return { id: f.slice(0, -3), src, marks: list === undefined ? null : [...list.matchAll(/'([^']*)'/g)].map((x) => x[1]) };
  });

test('there are playground scenes', () => assert.ok(scenes.length >= 3));

test('every scene maps to a real topic and has exactly one chapter mark per section', () => {
  for (const { id, src, marks } of scenes) {
    const topic = TOPICS.find((t) => t.id === id);
    assert.ok(topic, `${id}.ts names no topic`);
    assert.ok(marks, `${id}: has a one-line marks: [...] list`);
    assert.equal(marks.length, topic.sections.length, `${id}: ${marks.length} chapters for ${topic.sections.length} sections`);
    assert.ok(marks.every((m) => m.trim()), `${id}: every chapter has a mark`);
    // chapters are objects with a title in the scene's `chapters` array: one per mark
    assert.equal(src.match(/^ {6}title: '/gm)?.length, marks.length, `${id}: one chapter (title) per mark`);
    assert.match(src, /label:/, `${id}: has an accessible label`);
  }
});
