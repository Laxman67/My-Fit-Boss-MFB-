import { brnClasses, type BrnClassesOptions } from '@spartan-ng/brain/core';
import { type ClassValue, cn } from 'cn';

/** Merge Tailwind class values and resolve conflicts. */
export const hlm = cn;

/**
 * Adds/removes classes on the host element without clobbering other class bindings.
 * Used by the generated Helm directives.
 */
export function classes(
  computed: () => ClassValue[] | string,
  options: Omit<BrnClassesOptions, 'merge'> = {},
) {
  brnClasses(computed, { ...options, merge: hlm });
}
