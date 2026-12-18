/**
 * useHashSelection Hook
 * =============================================================================
 *
 * PURPOSE:
 * Keeps the selected building part of the layer explorer in step with the
 * URL fragment, so a part (`#wall`) or a single layer (`#walls-frame`) can be
 * linked to and the link survives tab changes.
 *
 * BEHAVIOUR:
 * - On mount, the hash is read once and treated as untrusted input: it must
 *   be a string, decode cleanly and name a known part or layer id exactly.
 *   Anything else leaves the default part selected.
 * - A part hash selects that part; a layer hash selects the layer's part and
 *   reports the layer as `initialLayerId`, so the explorer can scroll to it.
 * - `selectPart` writes `#<part id>` with `history.replaceState`, keeping the
 *   path and query: no history entry is added and the page does not scroll.
 *
 * SSR:
 * The hash is read in an effect, so the first render (and the prerendered
 * HTML) always shows the default part and hydration matches; `selectPart`
 * checks for `window` before touching the history.
 *
 * ARCHITECTURE:
 * - `resolveHashTarget` is a pure, exported function holding the parsing and
 *   lookup rules; the hook adds React state and the history write.
 *
 * EXTENSION POINTS:
 * - New parts and layers need no change: ids are looked up in `parts`.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useHashSelection,
 * and section "3.2 New components", LayerExplorer (hash bullet);
 * specs/014-info-page/implementation-script.md, section "Worklist", task T10.
 *
 * =============================================================================
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BuildPart, BuildPartId } from './layer-explorer.types';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/** Options of useHashSelection. */
export interface UseHashSelectionOptions {
  /** Parts of the explorer; their ids and layer ids are the accepted hashes. */
  parts: ReadonlyArray<BuildPart>;
  /** Part selected when the hash names nothing known. */
  defaultPartId: BuildPartId;
}

/** Result of useHashSelection. */
export interface UseHashSelectionResult {
  /** Currently selected part id. */
  activePartId: BuildPartId;
  /** Selects a known part and writes its id to the hash; unknown ids are ignored. */
  selectPart: (partId: BuildPartId) => void;
  /** Layer id named by the hash on mount, or null when the hash named a part or nothing. */
  initialLayerId: string | null;
}

/** Part and optional layer named by a hash. */
export interface HashTarget {
  /** Part to select. */
  partId: BuildPartId;
  /** Layer named by the hash, or null for a part hash. */
  layerId: string | null;
}

/* =============================================================================
   SECTION 2: PARSING
   ============================================================================= */

/** Accepted id shape: lower-case letters, digits and hyphens. */
const ID_PATTERN = /^[a-z0-9-]+$/;

/**
 * Type guard for a usable id taken from a hash: a non-empty string of the
 * accepted id shape.
 */
function isIdCandidate(value: string): boolean {
  return ID_PATTERN.test(value);
}

/**
 * Decodes a hash value; returns null for malformed percent-encoding.
 */
function decodeHash(hash: string): string | null {
  try {
    return decodeURIComponent(hash.startsWith('#') ? hash.slice(1) : hash);
  } catch {
    return null;
  }
}

/**
 * Resolves a raw hash value to the part and layer it names.
 *
 * @param hash - Untrusted value, normally `window.location.hash`; the leading
 *   '#' is optional.
 * @param parts - Parts whose ids and layer ids are accepted.
 * @returns The target, or null when the value names nothing known.
 */
export function resolveHashTarget(hash: unknown, parts: ReadonlyArray<BuildPart>): HashTarget | null {
  if (typeof hash !== 'string') {
    return null;
  }
  const id = decodeHash(hash);
  if (id === null || !isIdCandidate(id)) {
    return null;
  }
  for (const part of parts) {
    if (part.id === id) {
      return { partId: part.id, layerId: null };
    }
    if (part.layers.some((layer) => layer.id === id)) {
      return { partId: part.id, layerId: id };
    }
  }
  return null;
}

/* =============================================================================
   SECTION 3: HOOK
   ============================================================================= */

/**
 * Maps the URL hash to the selected part and back.
 *
 * @param options - Parts and default part id.
 * @returns Selected part, a selector that updates the hash, and the layer
 *   named by the hash on mount.
 */
export function useHashSelection({ parts, defaultPartId }: UseHashSelectionOptions): UseHashSelectionResult {
  const [activePartId, setActivePartId] = useState<BuildPartId>(defaultPartId);
  const [initialLayerId, setInitialLayerId] = useState<string | null>(null);

  // Read the hash once after mount. The parts at mount time are kept in a
  // ref, so the empty dependency list is exact: later changes to `parts`
  // (static page data) do not re-read the hash.
  const mountPartsRef = useRef(parts);
  useEffect(() => {
    const target = resolveHashTarget(window.location.hash, mountPartsRef.current);
    if (target) {
      setActivePartId(target.partId);
      setInitialLayerId(target.layerId);
    }
  }, []);

  const selectPart = useCallback(
    (partId: BuildPartId) => {
      if (!parts.some((part) => part.id === partId)) {
        return;
      }
      setActivePartId(partId);
      if (typeof window !== 'undefined') {
        const { pathname, search } = window.location;
        window.history.replaceState(window.history.state, '', `${pathname}${search}#${partId}`);
      }
    },
    [parts],
  );

  return { activePartId, selectPart, initialLayerId };
}
