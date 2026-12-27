import { describe, it, expect } from 'vitest';
import { escapeVeremre, legfelsőPopup, nestedEscapeActive } from './escape-verem';

describe('escape-verem: egy Escape csak a legfelső popupot zárja', () => {
  it('a később nyílt popup kapja az Escape-et; bezárása után ismét a külső', () => {
    const külső = {}, belső = {};
    const külsőLe = escapeVeremre(külső);
    expect([legfelsőPopup(külső), nestedEscapeActive()]).toEqual([true, false]);
    const belsőLe = escapeVeremre(belső);
    expect([legfelsőPopup(külső), legfelsőPopup(belső), nestedEscapeActive()]).toEqual([false, true, true]);
    belsőLe();
    expect([legfelsőPopup(külső), nestedEscapeActive()]).toEqual([true, false]);
    külsőLe();
    expect(legfelsőPopup(külső)).toBe(false);
  });

  it('a külső előbb is lekerülhet: a belső marad felül', () => {
    const külső = {}, belső = {};
    const külsőLe = escapeVeremre(külső);
    const belsőLe = escapeVeremre(belső);
    külsőLe();
    külsőLe(); // a második hívás nem vesz le mást
    expect([legfelsőPopup(belső), nestedEscapeActive()]).toEqual([true, false]);
    belsőLe();
  });
});
