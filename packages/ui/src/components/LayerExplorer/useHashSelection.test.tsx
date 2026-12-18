/**
 * useHashSelection Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the mapping between `window.location.hash` and the selected
 * building part: a part hash selects the part, a layer hash selects its part
 * and reports the layer, anything else falls back to the default, selecting a
 * part rewrites the hash without a new history entry, and server rendering
 * does not touch `window`.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useHashSelection, and
 * section "3.2 New components", LayerExplorer (hash bullet);
 * specs/014-info-page/implementation-script.md, section "Worklist", task T10.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). Each case sets the hash with
 * `history.replaceState` and restores the original URL afterwards.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { useHashSelection, resolveHashTarget } from './useHashSelection';
import type { BuildLayer, BuildPart } from './layer-explorer.types';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** Builds a minimal layer with the given id. */
function layer(id: string, marker: string): BuildLayer {
  return {
    id,
    marker,
    name: id,
    whatItIs: 'what',
    whyItMatters: 'why',
    questionToAsk: 'ask',
    illustration: { src: `/fixture/${id}.svg`, width: 10, height: 10, alt: id },
  };
}

/** Builds a minimal part with the given layers. */
function part(id: string, layers: ReadonlyArray<BuildLayer>): BuildPart {
  return { id, tabLabel: id, title: id, lead: 'lead', summary: 'summary', layers };
}

const PARTS: ReadonlyArray<BuildPart> = [
  part('foundation', [layer('floor-block', '1')]),
  part('wall', [layer('walls-clad', '1A'), layer('walls-frame', '6')]),
  part('roof', [layer('roof-epdm', '1')]),
];

/** URL at the start of the test file, restored after each case. */
const ORIGINAL_URL = window.location.href;

/** Replaces the current hash without adding a history entry. */
function setHash(hash: string): void {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
}

/** Renders the hook against the fixture parts with Foundation as default. */
function renderSelection() {
  return renderHook(() => useHashSelection({ parts: PARTS, defaultPartId: 'foundation' }));
}

/* =============================================================================
   TESTS
   ============================================================================= */

describe('useHashSelection', () => {
  beforeEach(() => {
    setHash('');
  });

  afterEach(() => {
    window.history.replaceState(window.history.state, '', ORIGINAL_URL);
  });

  it('selects the part named by a part hash', () => {
    setHash('#wall');

    const { result } = renderSelection();

    expect(result.current.activePartId).toBe('wall');
    expect(result.current.initialLayerId).toBeNull();
  });

  it('selects the part of a layer hash and returns that layer id', () => {
    setHash('#walls-frame');

    const { result } = renderSelection();

    expect(result.current.activePartId).toBe('wall');
    expect(result.current.initialLayerId).toBe('walls-frame');
  });

  it.each(['#<script>', '#', '', '#windows', '#%E0%A4%A', '#WALL'])('falls back to the default for %j', (hash) => {
    setHash(hash);

    const { result } = renderSelection();

    expect(result.current.activePartId).toBe('foundation');
    expect(result.current.initialLayerId).toBeNull();
  });

  it('selectPart updates the state and the hash without adding a history entry', () => {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?keep=1`);
    const lengthBefore = window.history.length;
    const { result } = renderSelection();

    act(() => {
      result.current.selectPart('roof');
    });

    expect(result.current.activePartId).toBe('roof');
    expect(window.location.hash).toBe('#roof');
    expect(window.location.search).toBe('?keep=1');
    expect(window.history.length).toBe(lengthBefore);
  });

  it('selectPart ignores an id that is not a known part', () => {
    const { result } = renderSelection();

    act(() => {
      result.current.selectPart('windows');
    });

    expect(result.current.activePartId).toBe('foundation');
    expect(window.location.hash).toBe('');
  });

  it('renders on the server with the default part and without throwing', () => {
    setHash('#roof');
    let rendered = '';

    /** Renders the active part id so the server output can be checked. */
    function Probe() {
      const { activePartId } = useHashSelection({ parts: PARTS, defaultPartId: 'foundation' });
      return <span>{activePartId}</span>;
    }

    expect(() => {
      rendered = renderToString(<Probe />);
    }).not.toThrow();
    // The hash is read after mount, so the server output matches every hash.
    expect(rendered).toBe('<span>foundation</span>');
  });
});

describe('resolveHashTarget', () => {
  it('returns null for values that are not strings', () => {
    expect(resolveHashTarget(undefined, PARTS)).toBeNull();
    expect(resolveHashTarget(42, PARTS)).toBeNull();
  });

  it('resolves a part and a layer hash, with or without the leading #', () => {
    expect(resolveHashTarget('#roof', PARTS)).toEqual({ partId: 'roof', layerId: null });
    expect(resolveHashTarget('walls-clad', PARTS)).toEqual({ partId: 'wall', layerId: 'walls-clad' });
  });
});
