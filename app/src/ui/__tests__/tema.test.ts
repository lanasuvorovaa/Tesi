/**
 * Il tema dell'app deve restare allineato al design system in Design/.
 */
import fs from 'fs';
import path from 'path';
import copia from '../tokens.json';
import {colori, spazio, raggio, testo} from '../tema';

const originale = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../Design/tokens.json'), 'utf8'));

test('tokens.json dell\'app è uguale a Design/tokens.json', () => {
  expect(copia).toEqual(originale);
});

test('i valori principali arrivano dai token', () => {
  expect(colori.bg).toBe('#f6f5f2');
  expect(colori.ink).toBe('#17171c');
  expect(colori.assistant).toBe('#b9a7f5');
  expect(spazio.s16).toBe(16);
  expect(raggio.xl).toBe(28);
  expect(testo.display).toMatchObject({fontSize: 32, lineHeight: 34, fontFamily: 'PlusJakartaSans-Bold'});
  expect(testo.display.letterSpacing).toBeCloseTo(-0.96);
});

test('i file dei caratteri sono dentro l\'app', () => {
  for (const f of ['PlusJakartaSans-Regular', 'PlusJakartaSans-Medium', 'PlusJakartaSans-SemiBold', 'PlusJakartaSans-Bold', 'Outfit-ExtraBold']) {
    expect(fs.existsSync(path.join(__dirname, `../../../android/app/src/main/assets/fonts/${f}.ttf`))).toBe(true);
  }
});
