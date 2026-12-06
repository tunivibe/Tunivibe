import { describe, expect, it } from 'vitest';
import { searchable, slugify } from './text.js';

describe('searchable', () => {
  it.each([
    ['  Été à  La MARSA ', 'ete a la marsa'],
    ['Cœur', 'coeur'],
    ['10%', '10%'],
    ['عفسة', 'عفسة'],
  ])('turns %j into %j', (text, expected) => {
    expect(searchable(text)).toBe(expected);
  });
});

describe('slugify', () => {
  it.each([
    ['Été à La Marsa', 'ete-a-la-marsa'],
    ["L'œuvre n°1", 'l-oeuvre-n-1'],
    ['--Noir--', 'noir'],
    ['عفسة', 'hoodie'],
    ['🔥', 'hoodie'],
  ])('makes %j the address %j', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});
